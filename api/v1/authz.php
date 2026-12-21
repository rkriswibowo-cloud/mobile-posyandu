<?php
declare(strict_types=1);

/**
 * Fase 3 — Modul Otorisasi Terpusat (RBAC + Territory + Assignment + Professional Permission).
 * 3 role sistem utama:
 * - 'admin' (Superadmin): akses seluruh wilayah.
 * - 'kader' (Kader Posyandu / Bidan / Nakes Desa): akses terbatas pada penugasan aktif.
 * - 'user'  (Masyarakat): akses terbatas pada data pribadi & anak terhubung.
 */

function canonicalRole(string $role): string {
    return match ($role) {
        'admin', 'superadmin' => 'superadmin',
        'kader', 'bidan' => 'kader',
        default => 'masyarakat',
    };
}

function roleLabel(string $role, ?string $jenisPetugas = null): string {
    if ($role === 'admin' || $role === 'superadmin') return 'Superadmin';
    if ($role === 'kader' || $role === 'bidan') {
        return match ($jenisPetugas) {
            'bidan' => 'Kader Posyandu (Bidan)',
            'nakes_desa' => 'Kader Posyandu (Nakes Desa)',
            default => 'Kader Posyandu',
        };
    }
    return 'Masyarakat';
}

function isSuperadmin(array $user): bool {
    return in_array($user['role'] ?? '', ['admin', 'superadmin'], true);
}

function isKader(array $user): bool {
    return ($user['role'] ?? '') === 'kader';
}

function isStaffRole(array $user): bool {
    return isSuperadmin($user) || isKader($user);
}

function canPerformClinicalAction(array $user): bool {
    if (isSuperadmin($user)) return true;
    if (!isKader($user)) return false;
    $jenis = $user['jenis_petugas'] ?? 'kader';
    return !empty($user['izin_tindakan_klinis']) || in_array($jenis, ['bidan', 'nakes_desa'], true);
}

/**
 * Memuat seluruh penugasan aktif petugas berdasarkan tanggal hari ini.
 */
function loadActiveAssignments(PDO $db, int $userId): array {
    return query(
        $db,
        "SELECT pg.id, pg.jenis_cakupan, pg.kode_desa, w.nama AS nama_desa,
                pg.posyandu_id, py.nama AS nama_posyandu,
                pg.puskesmas_id, p.nama AS nama_puskesmas,
                pg.tanggal_mulai, pg.tanggal_selesai
         FROM penugasan_petugas pg
         LEFT JOIN master_wilayah w ON w.kode = pg.kode_desa
         LEFT JOIN master_posyandu py ON py.id = pg.posyandu_id
         LEFT JOIN master_puskesmas p ON p.id = pg.puskesmas_id
         WHERE pg.user_id = ?
           AND pg.aktif = 1
           AND pg.tanggal_mulai <= CURDATE()
           AND (pg.tanggal_selesai IS NULL OR pg.tanggal_selesai >= CURDATE())
         ORDER BY pg.id ASC",
        [$userId]
    )->fetchAll();
}

/**
 * Melengkapi array $user dengan profil_petugas, label role, dan penugasan aktif.
 */
function hydrateUserContext(PDO $db, array $user): array {
    $userId = (int)$user['id'];
    $profil = query(
        $db,
        'SELECT jenis_petugas, nomor_str, nomor_sip, izin_tindakan_klinis
         FROM profil_petugas
         WHERE user_id = ? AND aktif = 1',
        [$userId]
    )->fetch();

    $jenis = $profil['jenis_petugas'] ?? (isKader($user) ? 'kader' : null);
    $user['jenis_petugas'] = $jenis;
    $user['izin_tindakan_klinis'] = $profil ? (int)$profil['izin_tindakan_klinis'] : 0;
    $user['canonical_role'] = canonicalRole((string)$user['role']);
    $user['role_label'] = roleLabel((string)$user['role'], $jenis);
    $user['penugasan'] = isKader($user) ? loadActiveAssignments($db, $userId) : [];
    return $user;
}

/**
 * Menghasilkan kondisi SQL WHERE untuk isolasi wilayah berdasarkan penugasan aktif petugas.
 * - Superadmin: "1 = 1"
 * - Kader dengan penugasan aktif: hanya desa/posyandu sesuai cakupan penugasan aktif.
 * - Kader tanpa penugasan aktif: "1 = 0" (tidak boleh mengakses data masyarakat).
 */
function buildTerritoryScopeSql(array $user, string $alias, array &$params): string {
    if (isSuperadmin($user)) {
        return '1 = 1';
    }
    if (!isKader($user)) {
        return '1 = 0';
    }
    $assignments = $user['penugasan'] ?? [];
    if (!$assignments) {
        return '1 = 0';
    }

    $desaCodes = [];
    $posyanduIds = [];
    foreach ($assignments as $a) {
        if ($a['jenis_cakupan'] === 'desa' && !empty($a['kode_desa'])) {
            $desaCodes[$a['kode_desa']] = true;
        } elseif ($a['jenis_cakupan'] === 'posyandu' && !empty($a['posyandu_id'])) {
            $posyanduIds[(int)$a['posyandu_id']] = true;
        }
    }

    $clauses = [];
    if ($desaCodes) {
        $codes = array_keys($desaCodes);
        $clauses[] = "$alias.kode_desa IN (" . implode(',', array_fill(0, count($codes), '?')) . ')';
        array_push($params, ...$codes);
    }
    if ($posyanduIds) {
        $ids = array_keys($posyanduIds);
        $clauses[] = "$alias.posyandu_id IN (" . implode(',', array_fill(0, count($ids), '?')) . ')';
        array_push($params, ...$ids);
    }

    return $clauses ? '(' . implode(' OR ', $clauses) . ')' : '1 = 0';
}

/**
 * Memastikan suatu record (dengan kode_desa & posyandu_id) berada dalam cakupan penugasan aktif petugas.
 */
function isRecordInTerritoryScope(array $user, ?string $kodeDesa, ?int $posyanduId): bool {
    if (isSuperadmin($user)) return true;
    if (!isKader($user)) return false;
    $assignments = $user['penugasan'] ?? [];
    if (!$assignments) return false;

    foreach ($assignments as $a) {
        if ($a['jenis_cakupan'] === 'desa' && $kodeDesa !== null && $a['kode_desa'] === $kodeDesa) {
            return true;
        }
        if ($a['jenis_cakupan'] === 'posyandu' && $posyanduId !== null && (int)$a['posyandu_id'] === $posyanduId) {
            return true;
        }
    }
    return false;
}

function assertTerritoryAccess(array $user, ?string $kodeDesa, ?int $posyanduId, string $context = 'data'): void {
    if (isSuperadmin($user)) return;
    if (!isKader($user)) {
        fail(403, "Anda tidak memiliki akses ke $context ini.");
    }
    if (empty($user['penugasan'])) {
        fail(403, 'Akun petugas belum memiliki penugasan wilayah aktif.');
    }
    if (!isRecordInTerritoryScope($user, $kodeDesa, $posyanduId)) {
        fail(403, "Akses ditolak: $context berada di luar wilayah penugasan Anda.");
    }
}
