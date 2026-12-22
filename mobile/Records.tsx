import { useEffect, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { ApiUnavailable, request, type Assignment, type Child, type User } from './api';
import { TerritorySelector } from './TerritorySelector';
import {
  Button,
  Card,
  Choices,
  ConfirmModal,
  DatePickerField,
  EmptyState,
  Field,
  FieldGrid,
  FormActions,
  Icon,
  palette,
  PanelTitle,
  styles,
  SuccessModal,
  Tag,
  today,
  type IconName,
  type ScreenActions,
} from './ui';

type FieldSpec = {
  key: string; label: string; kind?: 'number' | 'decimal' | 'password' | 'date';
  options?: { value: string; label: string }[];
};
type Link = { balita_id: number; hubungan: string };
type Row = { id: number; relasi_balita?: Link[] } & Record<string, unknown>;
type TerritoryDraft = { kode_desa?: string | null; puskesmas_id?: number | null; posyandu_id?: number | null; label?: string };
type Draft = { id?: number; values: Record<string, string>; links: Link[]; territory?: TerritoryDraft };
const formatTerritoryLabel = (row: Record<string, unknown>) => {
  const py = typeof row.nama_posyandu === 'string' && row.nama_posyandu ? `Posyandu ${row.nama_posyandu}` : '';
  const ds = typeof row.nama_desa === 'string' && row.nama_desa ? `Desa ${row.nama_desa}` : '';
  const pkm = typeof row.nama_puskesmas === 'string' && row.nama_puskesmas ? `PKM ${row.nama_puskesmas}` : '';
  return [py, ds, pkm].filter(Boolean).join(' · ');
};
const choices = (values: string[]) => values.map((value) => ({ value, label: value }));
const accountRoles: Record<string, string> = {
  admin: 'Admin', kader: 'Kader', bidan: 'Bidan', user: 'Orang tua / wali',
};

const identity: FieldSpec[] = [
  { key: 'nama', label: 'Nama' },
  { key: 'nik', label: 'NIK (opsional)' },
  { key: 'tanggal_lahir', label: 'Tanggal lahir', kind: 'date' },
  { key: 'alamat', label: 'Alamat (opsional)' },
  { key: 'no_hp', label: 'Nomor HP (opsional)' },
];

export const resources = {
  balita: {
    title: 'Data balita', primary: 'nama', detail: ['tanggal_lahir', 'nama_ibu', 'nama_ayah'],
    fields: [...identity, { key: 'jenis_kelamin', label: 'Jenis kelamin', options: [
      { value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' },
    ] }, { key: 'nama_ayah', label: 'Nama ayah (opsional)' }, { key: 'nama_ibu', label: 'Nama ibu (opsional)' }],
    defaults: {},
  },
  'ibu-hamil': {
    title: 'Ibu hamil', primary: 'nama', detail: ['usia_kehamilan', 'tekanan_darah', 'berat_badan', 'catatan'],
    fields: [...identity.map((field) => field.key === 'tanggal_lahir' ? { ...field, label: 'Tanggal lahir (opsional)' } : field),
      { key: 'hpht', label: 'HPHT', kind: 'date' }, { key: 'hpl', label: 'HPL', kind: 'date' },
      { key: 'usia_kehamilan', label: 'Usia kehamilan (minggu)', kind: 'number' },
      { key: 'tekanan_darah', label: 'Tekanan darah (contoh 120/80)' },
      { key: 'berat_badan', label: 'Berat badan (kg, opsional)', kind: 'decimal' },
      { key: 'catatan', label: 'Catatan (opsional)' },
    ],
    defaults: { usia_kehamilan: '0' },
  },
  jadwal: {
    title: 'Jadwal posyandu', primary: 'kegiatan', detail: ['tanggal', 'jam', 'lokasi', 'keterangan'],
    fields: [
      { key: 'kegiatan', label: 'Nama kegiatan' }, { key: 'tanggal', label: 'Tanggal', kind: 'date' },
      { key: 'jam', label: 'Jam (HH:MM)' }, { key: 'lokasi', label: 'Lokasi (opsional)' },
      { key: 'keterangan', label: 'Keterangan (opsional)' },
    ],
    defaults: { jam: '08:00' },
  },
  'jenis-imunisasi': {
    title: 'Jenis imunisasi', primary: 'nama', detail: ['usia_bulan', 'keterangan'],
    fields: [{ key: 'nama', label: 'Nama imunisasi' }, { key: 'usia_bulan', label: 'Usia (bulan)', kind: 'number' },
      { key: 'keterangan', label: 'Keterangan (opsional)' }],
    defaults: { usia_bulan: '0' },
  },
  pengguna: {
    title: 'Akun pengguna', primary: 'nama', detail: ['username', 'role'],
    fields: [
      { key: 'nama', label: 'Nama lengkap' }, { key: 'username', label: 'Nama pengguna' },
      { key: 'role', label: 'Peran', options: [
        { value: 'admin', label: 'Admin' }, { value: 'kader', label: 'Kader' },
        { value: 'bidan', label: 'Bidan' }, { value: 'user', label: 'Wali' },
      ] },
      { key: 'password', label: 'Kata sandi baru', kind: 'password' },
    ],
    defaults: { role: 'kader' },
  },
} satisfies Record<string, { title: string; primary: string; detail: string[]; fields: FieldSpec[]; defaults: Record<string, string> }>;

export type Resource = keyof typeof resources;
export const resourceIcons: Record<Resource, IconName> = {
  balita: 'people-outline', 'ibu-hamil': 'heart-outline', jadwal: 'calendar-outline',
  'jenis-imunisasi': 'shield-checkmark-outline', pengguna: 'person-circle-outline',
};
const resourceNames: Record<Resource, string> = {
  balita: 'balita', 'ibu-hamil': 'ibu hamil', jadwal: 'kegiatan', 'jenis-imunisasi': 'jenis imunisasi', pengguna: 'akun',
};

export function canEdit(role: User['role'], resource: Resource) {
  if (resource === 'pengguna' || resource === 'jenis-imunisasi') return role === 'admin';
  return role === 'admin' || role === 'kader';
}

export function Records({ token, busy, run, name, role, children, assignments, onChild, onChildrenChanged, onViewChange }: ScreenActions & {
  name: Resource; role: User['role']; children: Child[]; assignments?: Assignment[]; onChild: (child: Child) => void;
  onChildrenChanged: (rows: Child[]) => void; onViewChange: () => void;
}) {
  const isTerritorial = name === 'balita' || name === 'ibu-hamil' || name === 'jadwal';
  const spec = resources[name];
  const editable = canEdit(role, name);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [detail, setDetail] = useState<Row | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [filter, setFilter] = useState('');
  const [feedback, setFeedback] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  async function load() {
    if (name === 'balita') {
      try {
        const { balita } = await request<{ balita: Child[] }>(name, token);
        onChildrenChanged(balita);
        setRows(balita);
      } catch (error) {
        if (error instanceof ApiUnavailable && !rows) setRows(children);
        throw error;
      }
    } else {
      const response = await request<{ data: Row[] }>(name, token);
      setRows(response.data);
    }
  }

  useEffect(() => { void run(load); }, []);
  const editorOpen = !!draft || !!detail;
  useEffect(() => { if (editorOpen) onViewChange(); }, [editorOpen, onViewChange]);

  function start(row?: Row) {
    setFeedback('');
    if (!row) {
      const firstAssign = isTerritorial && role === 'kader' ? assignments?.[0] : undefined;
      const defaultTerritory: TerritoryDraft | undefined = firstAssign
        ? {
            kode_desa: firstAssign.kode_desa,
            puskesmas_id: firstAssign.puskesmas_id,
            posyandu_id: firstAssign.posyandu_id,
            label: formatTerritoryLabel(firstAssign as unknown as Record<string, unknown>),
          }
        : isTerritorial
          ? {}
          : undefined;
      setDraft({ values: { ...spec.defaults, ...(name === 'jadwal' ? { tanggal: today() } : {}) }, links: [], territory: defaultTerritory });
      return;
    }
    void run(async () => {
      const { data } = await request<{ data: Row }>(`${name}/${row.id}`, token);
      setDraft({
        id: row.id,
        values: Object.fromEntries(spec.fields.map(({ key }) => [key, String(data[key] ?? '')])),
        links: data.relasi_balita ?? [],
        territory: isTerritorial
          ? {
              kode_desa: typeof data.kode_desa === 'string' ? data.kode_desa : null,
              puskesmas_id: typeof data.puskesmas_id === 'number' ? data.puskesmas_id : null,
              posyandu_id: typeof data.posyandu_id === 'number' ? data.posyandu_id : null,
              label: formatTerritoryLabel(data),
            }
          : undefined,
      });
    });
  }

  function openDetail(row: Row) {
    void run(async () => {
      const { data } = await request<{ data: Row }>(`${name}/${row.id}`, token);
      setDetail(data);
    });
  }

  async function save(selected: Draft) {
    const payload = Object.fromEntries(spec.fields.map((field: FieldSpec) => {
      const value = selected.values[field.key] ?? '';
      return [field.key, field.kind === 'decimal' ? value.replace(',', '.') || null : value];
    }));
    if (name === 'pengguna') {
      if (selected.id && !payload.password) delete payload.password;
      if (payload.role === 'user') Object.assign(payload, { relasi_balita: selected.links });
    }
    if (isTerritorial && selected.territory) {
      Object.assign(payload, {
        kode_desa: selected.territory.kode_desa ?? null,
        puskesmas_id: selected.territory.puskesmas_id ?? null,
        posyandu_id: selected.territory.posyandu_id ?? null,
      });
    }
    const isUpdate = Boolean(selected.id);
    await request(selected.id ? `${name}/${selected.id}` : name, token, payload, isUpdate ? 'PUT' : 'POST');
    setDraft(null);
    const label = name === 'pengguna' ? 'pengguna' : resourceNames[name];
    const message = isUpdate ? `Data ${label} berhasil diperbarui.` : `Data ${label} berhasil ditambahkan.`;
    setFeedback(message);
    setSuccessMessage(message);
    await load();
  }

  function remove(row: Row) {
    setDeleteTarget(row);
  }

  function confirmRemove() {
    if (!deleteTarget) return;
    const row = deleteTarget;
    void run(async () => {
      await request(`${name}/${row.id}`, token, undefined, 'DELETE');
      setRows((current) => current?.filter(({ id }) => id !== row.id) ?? null);
      setDeleteTarget(null);
      const label = name === 'pengguna' ? 'pengguna' : resourceNames[name];
      const message = `Data ${label} berhasil dihapus.`;
      setFeedback(message);
      setSuccessMessage(message);
      await load();
    });
  }

  if (draft) return <Card>
    <PanelTitle icon={draft.id ? 'create-outline' : 'add-circle-outline'}
      title={`${draft.id ? 'Ubah' : 'Tambah'} ${resourceNames[name]}`} />
    <FieldGrid>{spec.fields.map((field: FieldSpec) => {
      const value = draft.values[field.key] ?? '';
      const change = (next: string) => setDraft({ ...draft, values: { ...draft.values, [field.key]: next } });
      if (field.options) return <Choices key={field.key} label={field.label} options={field.options} value={value} onChange={change} disabled={busy} />;
      if (field.kind === 'date') {
        return <DatePickerField key={field.key} label={field.label} value={value} onChange={change} disabled={busy}
          optional={field.label.toLowerCase().includes('opsional')} />;
      }
      return <Field key={field.key} label={field.kind === 'password' && draft.id ? 'Kata sandi baru (opsional)' : field.label}
        value={value} onChangeText={change} editable={!busy} secureTextEntry={field.kind === 'password'}
        multiline={['alamat', 'catatan', 'keterangan'].includes(field.key)}
        autoCapitalize={field.kind === 'password' || field.key === 'username' ? 'none' : 'sentences'}
        keyboardType={field.kind === 'number' ? 'number-pad' : field.kind === 'decimal' ? 'decimal-pad' : 'default'} />;
    })}</FieldGrid>
    {name === 'pengguna' && draft.values.role === 'user' && <>
      <PanelTitle icon="link-outline" title="Relasi balita" description="Pilih hubungan akun dengan setiap anak yang terhubung." />
      {children.length === 0 && <Text style={styles.muted}>Daftarkan balita terlebih dahulu.</Text>}
      {children.map((child) => <Choices key={child.id} label={child.nama} disabled={busy}
        options={[{ value: '', label: 'Tanpa relasi' }, ...choices(['Ayah', 'Ibu', 'Wali'])]}
        value={draft.links.find(({ balita_id }) => balita_id === child.id)?.hubungan ?? ''}
        onChange={(value) => setDraft({ ...draft, links: [
          ...draft.links.filter(({ balita_id }) => balita_id !== child.id),
          ...(value ? [{ balita_id: child.id, hubungan: value }] : []),
        ] })} />)}
    </>}
    {isTerritorial && (
      <View style={{ gap: 8, marginTop: 4 }}>
        <PanelTitle icon="location-outline" title="Ploting Wilayah & Posyandu" />
        {!!draft.territory?.label && <Tag text={draft.territory.label} tone="green" />}
        {!draft.territory?.label && <Tag text="Belum diplot wilayah" tone="gold" />}
        {role === 'kader' ? (
          (assignments ?? []).length > 0 ? (
            <Choices
              label="Pilih Wilayah Penugasan"
              disabled={busy}
              value={String(draft.territory?.posyandu_id ?? draft.territory?.kode_desa ?? '')}
              onChange={(val) => {
                const found = (assignments ?? []).find(
                  (a) => String(a.posyandu_id ?? a.kode_desa ?? '') === val,
                );
                if (found) {
                  setDraft({
                    ...draft,
                    territory: {
                      kode_desa: found.kode_desa,
                      puskesmas_id: found.puskesmas_id,
                      posyandu_id: found.posyandu_id,
                      label: formatTerritoryLabel(found as unknown as Record<string, unknown>),
                    },
                  });
                }
              }}
              options={(assignments ?? []).map((a) => ({
                value: String(a.posyandu_id ?? a.kode_desa ?? ''),
                label: a.nama_posyandu ? a.nama_posyandu : a.nama_desa ?? 'Wilayah',
              }))}
            />
          ) : (
            <Text style={styles.muted}>Akun petugas belum memiliki penugasan wilayah aktif.</Text>
          )
        ) : (
          <TerritorySelector
            token={token}
            onChange={(sel) =>
              setDraft((prev) =>
                prev
                  ? {
                      ...prev,
                      territory: {
                        kode_desa: sel.kode_desa ?? prev.territory?.kode_desa ?? null,
                        puskesmas_id: sel.puskesmas_id ?? null,
                        posyandu_id: sel.posyandu_id ?? null,
                        label: prev.territory?.label,
                      },
                    }
                  : prev,
              )
            }
          />
        )}
      </View>
    )}
    <FormActions>
      <Button label={busy ? 'Menyimpan…' : 'Simpan data'} icon="checkmark-outline" disabled={busy} onPress={() => void run(() => save(draft))} />
      <Button label="Batal" secondary disabled={busy} onPress={() => setDraft(null)} />
    </FormActions>
  </Card>;

  if (detail) return <Card>
    <PanelTitle icon={resourceIcons[name]} title={String(detail[spec.primary])} />
    {isTerritorial && (
      <View style={calendarStyles.detailRow}>
        <Text style={styles.label}>Wilayah & Posyandu</Text>
        <Text style={styles.muted}>{formatTerritoryLabel(detail) || 'Belum diplot wilayah'}</Text>
      </View>
    )}
    {spec.fields.filter(({ key }) => key !== spec.primary && detail[key] != null && detail[key] !== '').map((field: FieldSpec) => (
      <View key={field.key} style={calendarStyles.detailRow}>
        <Text style={styles.label}>{field.label.replace(/ \(.*\)$/, '')}</Text>
        <Text style={styles.muted}>{field.options?.find(({ value }) => value === detail[field.key])?.label ?? String(detail[field.key])}</Text>
      </View>
    ))}
    <Button label="Kembali ke daftar data" icon="arrow-back-outline" secondary onPress={() => setDetail(null)} />
  </Card>;

  const displayed = rows?.filter((row) => (!selectedDate || row.tanggal === selectedDate)
    && [row[spec.primary], ...(name === 'pengguna' ? [row.username] : [])]
      .some((value) => String(value ?? '').toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())));
  const childListMode = name === 'balita';
  const vaccineListMode = name === 'jenis-imunisasi';
  const accountListMode = name === 'pengguna';
  const scheduleListMode = name === 'jadwal';
  const searchLabel = accountListMode ? 'Cari nama atau nama pengguna'
    : scheduleListMode || vaccineListMode ? `Cari ${resourceNames[name]}` : `Cari nama ${resourceNames[name]}`;
  return <View style={childList.layout}>
    {scheduleListMode && <Calendar rows={rows ?? []} value={selectedDate} onChange={(date) => {
      setSelectedDate(date);
      setExpandedId(null);
    }} />}
    {!!feedback && <Text accessibilityLiveRegion="polite" style={styles.link}>{feedback}</Text>}
    <View style={childList.toolbar}>
      <View style={childList.search}>
        <Icon name="search-outline" size={19} color={palette.muted} />
        <TextInput accessibilityLabel={searchLabel} placeholder={searchLabel} placeholderTextColor={palette.muted}
          value={filter} onChangeText={(value) => { setFilter(value); setExpandedId(null); }} autoCorrect={false} style={childList.input} />
        {!!filter && <Pressable accessibilityRole="button" accessibilityLabel="Bersihkan pencarian" style={childList.clear}
          onPress={() => setFilter('')}><Icon name="close-circle-outline" size={18} /></Pressable>}
      </View>
      {editable && <Pressable accessibilityRole="button" accessibilityLabel={`Tambah ${resourceNames[name]}`} disabled={busy}
        onPress={() => { setExpandedId(null); start(); }}
        style={({ pressed }) => [childList.add, (pressed || busy) && styles.dimmed]}>
        <Icon name="add" size={24} color={palette.white} />
      </Pressable>}
    </View>
    <View style={childList.listMeta}>
      <Text accessibilityLiveRegion="polite" style={childList.count}>{displayed
        ? filter.trim() ? `${displayed.length} dari ${rows?.length ?? 0} ${resourceNames[name]}` : `${displayed.length} ${resourceNames[name]}`
        : busy ? `Memuat daftar ${resourceNames[name]}` : `Daftar ${resourceNames[name]} belum dimuat`}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Muat ulang data ${resourceNames[name]}`} disabled={busy}
        onPress={() => void run(load)} style={({ pressed }) => [childList.more, pressed && childList.pressed]}>
        <Icon name="refresh-outline" size={19} />
      </Pressable>
    </View>
    {displayed?.length === 0 && <EmptyState icon={resourceIcons[name]}
      title={filter.trim() ? 'Pencarian tidak menemukan hasil.'
        : selectedDate ? 'Tidak ada kegiatan pada tanggal ini.' : `Belum ada data ${resourceNames[name]}.`} />}
    {!!displayed?.length && <View style={childList.list}>
      {displayed.map((row, index) => {
        const title = String(row[spec.primary]);
        const child = { id: row.id, nama: title, tanggal_lahir: String(row.tanggal_lahir ?? '') };
        const date = new Date(`${child.tanggal_lahir}T00:00:00Z`);
        const born = Number.isNaN(date.getTime()) ? child.tanggal_lahir : date.toLocaleDateString('id-ID', {
          day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
        });
        const expanded = expandedId === row.id;
        const initials = child.nama.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0] ?? '').join('').toUpperCase();
        return <View key={row.id} style={index > 0 ? childList.divider : undefined}>
          <Pressable accessibilityRole="button" accessibilityLabel={child.nama} accessibilityState={{ expanded }} disabled={busy}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setExpandedId((current) => current === child.id ? null : child.id);
            }}
            style={({ pressed }) => [childList.main, (expanded || pressed) && childList.pressed]}>
            <View style={childList.avatar}>{scheduleListMode ? <Icon name="calendar-outline" size={18} />
              : <Text maxFontSizeMultiplier={1.35} style={childList.initials}>{initials}</Text>}</View>
              <Text style={[childList.identity, childList.name]}>{title}</Text>
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={palette.muted} />
          </Pressable>
          {expanded && <View style={childList.panel}>
            {isTerritorial && (
              <Tag
                text={formatTerritoryLabel(row) || 'Belum diplot wilayah'}
                tone={formatTerritoryLabel(row) ? 'green' : 'gold'}
              />
            )}
            {childListMode && <Text style={childList.birth}>Lahir {born}</Text>}
            {vaccineListMode && <>
              {row.usia_bulan != null && <Tag text={`Usia pemberian · ${row.usia_bulan} bulan`} />}
              {!!row.keterangan && <Text style={childList.birth}>{String(row.keterangan)}</Text>}
            </>}
            {accountListMode && <View style={childList.accountSummary}>
              <Text style={childList.birth}>Nama pengguna · {String(row.username ?? '—')}</Text>
              <Tag text={accountRoles[String(row.role)] ?? String(row.role ?? '—')} />
            </View>}
            {scheduleListMode && <View style={childList.scheduleSummary}>
              <View style={styles.row}>
                <Tag text={`Tanggal · ${String(row.tanggal)}`} />
                <Tag text={`Jam · ${String(row.jam).slice(0, 5)}`} tone="neutral" />
              </View>
              {row.lokasi != null && row.lokasi !== '' && <View style={childList.scheduleLine}>
                <Icon name="location-outline" size={17} /><Text style={[childList.identity, childList.birth]}>{String(row.lokasi)}</Text>
              </View>}
              {row.keterangan != null && row.keterangan !== '' && <View style={childList.scheduleLine}>
                <Icon name="document-text-outline" size={17} /><Text style={[childList.identity, childList.birth]}>{String(row.keterangan)}</Text>
              </View>}
            </View>}
            {name === 'ibu-hamil' && <>
              <View style={styles.row}>
                {row.usia_kehamilan != null && <Tag text={`${row.usia_kehamilan} minggu`} />}
                {!!row.tekanan_darah && <Tag text={`Tekanan darah ${row.tekanan_darah}`} tone="neutral" />}
                {row.berat_badan != null && <Tag text={`Berat ${row.berat_badan} kg`} tone="neutral" />}
              </View>
              {!!row.catatan && <Text style={childList.birth}>{String(row.catatan)}</Text>}
            </>}
            <View style={childList.actions}>
              {childListMode && <ChildAction label="Riwayat" icon="clipboard-outline" disabled={busy} onPress={() => onChild(child)} />}
              {(childListMode || name === 'ibu-hamil') && role !== 'user' && <ChildAction label="Detail" icon="information-circle-outline" disabled={busy}
                onPress={() => openDetail(row)} />}
              {editable && <>
                <ChildAction label="Ubah" icon="create-outline" disabled={busy} onPress={() => start(row)} />
                <ChildAction label="Hapus" icon="trash-outline" danger disabled={busy} onPress={() => remove(row)} />
              </>}
            </View>
          </View>}
        </View>;
      })}
    </View>}
    <SuccessModal
      visible={!!successMessage}
      message={successMessage}
      onClose={() => setSuccessMessage('')}
    />
    <ConfirmModal
      visible={!!deleteTarget}
      busy={busy}
      message={
        deleteTarget
          ? `Apakah Anda yakin ingin menghapus data ${name === 'pengguna' ? 'pengguna' : resourceNames[name]} "${String(deleteTarget[spec.primary] ?? '')}"?${
              name === 'balita'
                ? '\nRiwayat pemeriksaan, imunisasi, dan relasi wali pada balita ini juga akan terhapus.'
                : name === 'jenis-imunisasi'
                  ? '\nRiwayat yang memakai jenis imunisasi ini juga akan terhapus.'
                  : ''
            }`
          : ''
      }
      onCancel={() => setDeleteTarget(null)}
      onConfirm={confirmRemove}
    />
  </View>;
}

function ChildAction({ label, icon, danger, disabled, onPress }: {
  label: string; icon: IconName; danger?: boolean; disabled: boolean; onPress: () => void;
}) {
  const color = danger ? palette.danger : palette.green;
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={childList.action}>
    <Icon name={icon} size={17} color={color} /><Text style={[childList.actionText, { color }]}>{label}</Text>
  </Pressable>;
}

const childList = StyleSheet.create({
  layout: { gap: 8 },
  toolbar: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  search: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 8,
    paddingLeft: 12, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 13 },
  input: { flex: 1, minWidth: 0, color: palette.ink, fontSize: 14, paddingVertical: 8, paddingHorizontal: 0 },
  clear: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  add: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: palette.green },
  listMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 2, justifyContent: 'space-between' },
  count: { color: palette.muted, fontSize: 13, fontWeight: '600', flex: 1 },
  list: { backgroundColor: palette.white, borderColor: palette.border, borderWidth: 1, borderRadius: 15, overflow: 'hidden' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  main: { minWidth: 0, minHeight: 56, paddingVertical: 9, paddingHorizontal: 10,
    flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { backgroundColor: palette.mint },
  avatar: { width: 36, height: 36, borderRadius: 12, backgroundColor: palette.mint, alignItems: 'center', justifyContent: 'center' },
  initials: { color: palette.green, fontWeight: '800', fontSize: 12 },
  identity: { flex: 1, minWidth: 0 },
  name: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  birth: { color: palette.muted, fontSize: 12 },
  more: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  panel: { gap: 5, backgroundColor: '#f5faf8', paddingTop: 9, paddingHorizontal: 12 },
  accountSummary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  scheduleSummary: { gap: 8, paddingBottom: 10 },
  scheduleLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  action: { minHeight: 44, paddingHorizontal: 8, alignItems: 'center', flexDirection: 'row', gap: 5 },
  actionText: { fontSize: 13, fontWeight: '700' },
});

function Calendar({ rows, value, onChange }: { rows: Row[]; value: string; onChange: (date: string) => void }) {
  const [month, setMonth] = useState(() => new Date(`${today().slice(0, 7)}-01T00:00:00Z`));
  const { width, fontScale } = useWindowDimensions();
  const year = month.getUTCFullYear();
  const index = month.getUTCMonth();
  const start = (month.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const prefix = month.toISOString().slice(0, 7);
  const dateWithEvent = new Set(rows.map((row) => row.tanggal));
  const move = (offset: number) => {
    setMonth(new Date(Date.UTC(year, index + offset, 1)));
    onChange('');
  };
  return <Card>
    <PanelTitle icon="calendar-outline" title="Kalender kegiatan" />
    <View style={calendarStyles.header}>
      <Button label="‹" accessibilityLabel="Bulan sebelumnya" secondary onPress={() => move(-1)} />
      <Text style={[styles.subheading, calendarStyles.monthTitle]}>{new Intl.DateTimeFormat('id-ID', {
        month: width < 360 || fontScale > 1.25 ? 'short' : 'long', year: 'numeric', timeZone: 'UTC',
      }).format(month)}</Text>
      <Button label="›" accessibilityLabel="Bulan berikutnya" secondary onPress={() => move(1)} />
    </View>
    <View style={calendarStyles.week}>{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
      <Text key={day} style={calendarStyles.day}>{day}</Text>
    ))}</View>
    {Array.from({ length: Math.ceil((start + count) / 7) }, (_, week) => <View key={week} style={calendarStyles.week}>
      {Array.from({ length: 7 }, (_, column) => {
        const day = week * 7 + column - start + 1;
        if (day < 1 || day > count) return <View key={column} style={calendarStyles.cell} />;
        const date = `${prefix}-${String(day).padStart(2, '0')}`;
        return <Pressable key={column} accessibilityRole="button" accessibilityLabel={`${date}${dateWithEvent.has(date) ? ', ada kegiatan' : ''}`}
          accessibilityState={{ selected: value === date }} onPress={() => onChange(value === date ? '' : date)}
          style={[calendarStyles.cell, value === date && calendarStyles.active]}>
          {dateWithEvent.has(date)
            ? <View style={calendarStyles.eventCircle}><Text style={calendarStyles.eventDay}>{day}</Text></View>
            : <Text style={styles.muted}>{day}</Text>}
        </Pressable>;
      })}
    </View>)}
    {!!value && <Button label="Tampilkan semua jadwal" secondary onPress={() => onChange('')} />}
  </Card>;
}

const calendarStyles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  week: { flexDirection: 'row' },
  day: { flex: 1, color: palette.muted, textAlign: 'center', fontSize: 11 },
  cell: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, gap: 2 },
  active: { backgroundColor: '#b9dfca' },
  eventCircle: { width: '92%', maxWidth: 32, aspectRatio: 1, borderRadius: 20, borderWidth: 1.5,
    borderColor: '#c43838', backgroundColor: '#fff0ef', alignItems: 'center', justifyContent: 'center' },
  eventDay: { color: '#a72e2e', fontSize: 14, fontWeight: '700', includeFontPadding: false },
  monthTitle: { flex: 1, textAlign: 'center' },
  detailRow: { borderTopWidth: 1, borderTopColor: palette.border, paddingVertical: 8, gap: 3 },
});
