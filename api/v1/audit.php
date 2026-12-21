<?php
declare(strict_types=1);

/**
 * Mencatat aktivitas penting ke tabel audit_log tanpa menyimpan NIK, password, atau token.
 */
function writeAuditLog(
    PDO $db,
    ?int $actorUserId,
    string $aksi,
    string $entitas,
    string|int|null $entitasId,
    string $ringkasan,
    ?array $metadata = null
): void {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? substr((string)$_SERVER['REMOTE_ADDR'], 0, 45) : null;
    $metaJson = null;
    if ($metadata !== null) {
        $metaJson = json_encode($metadata, JSON_UNESCAPED_UNICODE);
        if ($metaJson === false) {
            $metaJson = null;
        }
    }
    query(
        $db,
        'INSERT INTO audit_log (actor_user_id, aksi, entitas, entitas_id, ringkasan, metadata_json, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
            $actorUserId,
            substr($aksi, 0, 80),
            substr($entitas, 0, 80),
            $entitasId !== null ? substr((string)$entitasId, 0, 64) : null,
            substr($ringkasan, 0, 255),
            $metaJson,
            $ip,
        ]
    );
}
