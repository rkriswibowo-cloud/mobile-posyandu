import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { request } from './api';
import { Button, Card, Choices, EmptyState, Field, FormActions, Icon, palette, PanelTitle, styles, Tag, today, type ScreenActions } from './ui';

type MasterTab = 'wilayah' | 'puskesmas' | 'binaan' | 'posyandu' | 'penugasan' | 'audit';
type WilayahLevel = 'provinsi' | 'kabupaten_kota' | 'kecamatan' | 'desa_kelurahan';
type WilayahItem = { kode: string; kode_induk: string | null; tingkat: WilayahLevel; nama: string; versi_sumber?: string | null };
type PuskesmasItem = {
  id: number; kode_registrasi: string; nama: string; kode_kecamatan: string;
  nama_kecamatan?: string | null; kode_kabupaten_kota?: string | null; nama_kabupaten_kota?: string | null;
  alamat?: string | null; jenis_pelayanan: 'rawat_inap' | 'non_rawat_inap';
};
type BinaanItem = {
  id: number; puskesmas_id: number; nama_puskesmas: string; kode_registrasi: string;
  kode_desa: string; nama_desa: string; nama_kecamatan?: string | null; status_verifikasi: string;
};
type PosyanduItem = {
  id: number; kode_posyandu?: string | null; nama: string; kode_desa: string; nama_desa: string;
  nama_kecamatan?: string | null; puskesmas_id: number; nama_puskesmas: string;
  alamat?: string | null; rt?: string | null; rw?: string | null;
};
type PenugasanItem = {
  id: number; user_id: number; nama_petugas: string; username: string; role: string;
  jenis_petugas?: string | null; nama_puskesmas?: string | null; nama_desa?: string | null;
  nama_posyandu?: string | null; jenis_cakupan: 'desa' | 'posyandu';
  tanggal_mulai: string; tanggal_selesai?: string | null;
};
type UserLite = { id: number; nama: string; username: string; role: string; jenis_petugas?: string | null };
type AuditItem = { id: number; actor_nama?: string | null; aksi: string; entitas: string; entitas_id?: string | null; ringkasan: string; created_at: string };

const tabOptions: { key: MasterTab; label: string }[] = [
  { key: 'wilayah', label: 'Wilayah' },
  { key: 'puskesmas', label: 'Puskesmas' },
  { key: 'binaan', label: 'Desa Binaan' },
  { key: 'posyandu', label: 'Posyandu' },
  { key: 'penugasan', label: 'Penugasan' },
  { key: 'audit', label: 'Audit Log' },
];

function SearchPicker({
  label,
  placeholder,
  valueLabel,
  items,
  disabled,
  onSelect,
}: {
  label: string;
  placeholder: string;
  valueLabel?: string;
  items: { key: string; title: string; subtitle?: string }[];
  disabled?: boolean;
  onSelect: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const filtered = queryText.trim()
    ? items.filter((item) =>
        `${item.title} ${item.subtitle ?? ''} ${item.key}`.toLowerCase().includes(queryText.trim().toLowerCase()),
      )
    : items;

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => { setQueryText(''); setOpen(true); }}
        style={[local.pickerBtn, disabled && styles.dimmed]}
      >
        <Text style={valueLabel ? local.pickerValue : styles.muted} numberOfLines={1}>
          {valueLabel || placeholder}
        </Text>
        <Icon name="chevron-down" size={18} color={palette.muted} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={local.modalBackdrop}>
          <View style={local.modalCard}>
            <View style={local.modalHeader}>
              <Text style={styles.subheading}>{label}</Text>
              <Pressable accessibilityRole="button" onPress={() => setOpen(false)}>
                <Icon name="close" size={22} color={palette.ink} />
              </Pressable>
            </View>
            <TextInput
              placeholder="Cari nama atau kode..."
              placeholderTextColor={palette.muted}
              value={queryText}
              onChangeText={setQueryText}
              style={local.searchInput}
            />
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.key}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={styles.muted}>Tidak ada data yang cocok.</Text>}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { onSelect(item.key); setOpen(false); }}
                  style={local.optionRow}
                >
                  <Text style={local.optionTitle}>{item.title}</Text>
                  {!!item.subtitle && <Text style={styles.muted}>{item.subtitle}</Text>}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function MasterData({ token, busy, run }: ScreenActions) {
  const [tab, setTab] = useState<MasterTab>('wilayah');
  const [provList, setProvList] = useState<WilayahItem[]>([]);
  const [kabList, setKabList] = useState<WilayahItem[]>([]);
  const [kecList, setKecList] = useState<WilayahItem[]>([]);
  const [desaList, setDesaList] = useState<WilayahItem[]>([]);
  const [selectedProv, setSelectedProv] = useState<string>('35');
  const [selectedKab, setSelectedKab] = useState<string>('');
  const [selectedKec, setSelectedKec] = useState<string>('');
  const [selectedDesa, setSelectedDesa] = useState<string>('');

  const [puskesmasList, setPuskesmasList] = useState<PuskesmasItem[]>([]);
  const [puskesmasQuery, setPuskesmasQuery] = useState('');
  const [binaanList, setBinaanList] = useState<BinaanItem[]>([]);
  const [posyanduList, setPosyanduList] = useState<PosyanduItem[]>([]);
  const [penugasanList, setPenugasanList] = useState<PenugasanItem[]>([]);
  const [petugasList, setPetugasList] = useState<UserLite[]>([]);
  const [auditList, setAuditList] = useState<AuditItem[]>([]);

  // Form Wilayah
  const [wilayahLevel, setWilayahLevel] = useState<WilayahLevel>('kabupaten_kota');
  const [wilayahKode, setWilayahKode] = useState('');
  const [wilayahNama, setWilayahNama] = useState('');
  const [wilayahInduk, setWilayahInduk] = useState('35');

  // Form Puskesmas
  const [pkmKodeReg, setPkmKodeReg] = useState('');
  const [pkmNama, setPkmNama] = useState('');
  const [pkmJenis, setPkmJenis] = useState<'rawat_inap' | 'non_rawat_inap'>('non_rawat_inap');
  const [pkmAlamat, setPkmAlamat] = useState('');

  // Form Desa Binaan / Posyandu / Penugasan
  const [formPkmId, setFormPkmId] = useState('');
  const [formNamaPosyandu, setFormNamaPosyandu] = useState('');
  const [formKodePosyandu, setFormKodePosyandu] = useState('');
  const [formAlamat, setFormAlamat] = useState('');
  const [formRt, setFormRt] = useState('');
  const [formRw, setFormRw] = useState('');
  const [formPetugasId, setFormPetugasId] = useState('');
  const [formCakupan, setFormCakupan] = useState<'desa' | 'posyandu'>('posyandu');
  const [formPosyanduId, setFormPosyanduId] = useState('');
  const [formMulai, setFormMulai] = useState(today);
  const [feedback, setFeedback] = useState('');

  async function refreshWilayah(provKode = selectedProv, kabKode = selectedKab, kecKode = selectedKec) {
    const provRes = await request<{ data: WilayahItem[] }>('master/wilayah?tingkat=provinsi&limit=100', token);
    setProvList(provRes.data ?? []);
    if (provKode) {
      const kabRes = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=kabupaten_kota&kode_induk=${encodeURIComponent(provKode)}&limit=100`, token);
      setKabList(kabRes.data ?? []);
    }
    if (kabKode) {
      const kecRes = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=kecamatan&kode_induk=${encodeURIComponent(kabKode)}&limit=100`, token);
      setKecList(kecRes.data ?? []);
    }
    if (kecKode) {
      const desaRes = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=desa_kelurahan&kode_induk=${encodeURIComponent(kecKode)}&limit=200`, token);
      setDesaList(desaRes.data ?? []);
    }
  }

  useEffect(() => {
    void run(async () => {
      await refreshWilayah('35', '', '');
      const pkmRes = await request<{ data: PuskesmasItem[] }>('master/puskesmas?limit=100', token);
      setPuskesmasList(pkmRes.data ?? []);
    });
  }, []);

  async function selectProv(kodeProv: string) {
    setSelectedProv(kodeProv);
    setSelectedKab('');
    setSelectedKec('');
    setSelectedDesa('');
    setKecList([]);
    setDesaList([]);
    setWilayahInduk(kodeProv);
    await run(async () => {
      const kabRes = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=kabupaten_kota&kode_induk=${encodeURIComponent(kodeProv)}&limit=100`, token);
      setKabList(kabRes.data ?? []);
    });
  }

  async function selectKab(kodeKab: string) {
    setSelectedKab(kodeKab);
    setSelectedKec('');
    setSelectedDesa('');
    setDesaList([]);
    setFormPkmId('');
    if (wilayahLevel === 'kecamatan') setWilayahInduk(kodeKab);
    await run(async () => {
      const [kecRes, pkmRes] = await Promise.all([
        request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=kecamatan&kode_induk=${encodeURIComponent(kodeKab)}&limit=100`, token),
        request<{ data: PuskesmasItem[] }>(`master/puskesmas?kode_kabupaten_kota=${encodeURIComponent(kodeKab)}&limit=100`, token),
      ]);
      setKecList(kecRes.data ?? []);
      setPuskesmasList(pkmRes.data ?? []);
    });
  }

  async function selectKec(kodeKec: string) {
    setSelectedKec(kodeKec);
    setSelectedDesa('');
    if (wilayahLevel === 'desa_kelurahan') setWilayahInduk(kodeKec);
    await run(async () => {
      const [desaRes, pkmRes] = await Promise.all([
        request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=desa_kelurahan&kode_induk=${encodeURIComponent(kodeKec)}&limit=200`, token),
        request<{ data: PuskesmasItem[] }>(`master/puskesmas?kode_kecamatan=${encodeURIComponent(kodeKec)}&limit=100`, token),
      ]);
      setDesaList(desaRes.data ?? []);
      setPuskesmasList(pkmRes.data ?? []);
    });
  }

  async function loadTabData(next: MasterTab) {
    setTab(next);
    setFeedback('');
    if (next === 'binaan') {
      await run(async () => {
        const res = await request<{ data: BinaanItem[] }>('master/wilayah-binaan', token);
        setBinaanList(res.data ?? []);
      });
    } else if (next === 'posyandu') {
      await run(async () => {
        const res = await request<{ data: PosyanduItem[] }>('master/posyandu', token);
        setPosyanduList(res.data ?? []);
      });
    } else if (next === 'penugasan') {
      await run(async () => {
        const [pgRes, pyRes, uRes] = await Promise.all([
          request<{ data: PenugasanItem[] }>('master/penugasan', token),
          request<{ data: PosyanduItem[] }>('master/posyandu', token),
          request<{ data: UserLite[] }>('pengguna', token),
        ]);
        setPenugasanList(pgRes.data ?? []);
        setPosyanduList(pyRes.data ?? []);
        setPetugasList((uRes.data ?? []).filter((u) => u.role === 'kader' || u.role === 'bidan'));
      });
    } else if (next === 'audit') {
      await run(async () => {
        const res = await request<{ data: AuditItem[] }>('master/audit-log?limit=50', token);
        setAuditList(res.data ?? []);
      });
    }
  }

  async function addWilayah() {
    if (!wilayahKode.trim() || !wilayahNama.trim()) {
      setFeedback('Lengkapi kode dan nama wilayah.');
      return;
    }
    const parent =
      wilayahLevel === 'provinsi'
        ? null
        : wilayahInduk.trim() ||
          (wilayahLevel === 'kabupaten_kota' ? selectedProv : wilayahLevel === 'kecamatan' ? selectedKab : selectedKec);
    if (wilayahLevel !== 'provinsi' && !parent) {
      setFeedback('Pilih atau isi kode induk wilayah terlebih dahulu.');
      return;
    }
    await run(async () => {
      await request('master/wilayah', token, {
        kode: wilayahKode.trim(),
        nama: wilayahNama.trim(),
        tingkat: wilayahLevel,
        kode_induk: parent,
      });
      setWilayahKode('');
      setWilayahNama('');
      setFeedback('Wilayah baru berhasil ditambahkan.');
      await refreshWilayah();
    });
  }

  async function searchPuskesmas() {
    await run(async () => {
      const params = new URLSearchParams({ limit: '100' });
      if (selectedKab) params.set('kode_kabupaten_kota', selectedKab);
      if (selectedKec) params.set('kode_kecamatan', selectedKec);
      if (puskesmasQuery.trim()) params.set('q', puskesmasQuery.trim());
      const res = await request<{ data: PuskesmasItem[] }>(`master/puskesmas?${params.toString()}`, token);
      setPuskesmasList(res.data ?? []);
    });
  }

  async function addPuskesmas() {
    if (!pkmKodeReg.trim() || !pkmNama.trim() || !selectedKec) {
      setFeedback('Lengkapi kode registrasi, nama Puskesmas, dan pilih Kecamatan.');
      return;
    }
    await run(async () => {
      await request('master/puskesmas', token, {
        kode_registrasi: pkmKodeReg.trim(),
        nama: pkmNama.trim(),
        kode_kecamatan: selectedKec,
        jenis_pelayanan: pkmJenis,
        alamat: pkmAlamat.trim() || null,
      });
      setPkmKodeReg('');
      setPkmNama('');
      setPkmAlamat('');
      setFeedback('Master Puskesmas berhasil ditambahkan.');
      await searchPuskesmas();
    });
  }

  async function removePuskesmas(id: number) {
    await run(async () => {
      await request(`master/puskesmas/${id}`, token, undefined, 'DELETE');
      setFeedback('Puskesmas dinonaktifkan.');
      await searchPuskesmas();
    });
  }

  async function addBinaan() {
    if (!selectedDesa || !formPkmId) {
      setFeedback('Pilih desa dan Puskesmas terlebih dahulu.');
      return;
    }
    await run(async () => {
      await request('master/wilayah-binaan', token, {
        puskesmas_id: Number(formPkmId),
        kode_desa: selectedDesa,
        status_verifikasi: 'terverifikasi',
      });
      setFeedback('Pemetaan desa binaan berhasil disimpan.');
      const res = await request<{ data: BinaanItem[] }>('master/wilayah-binaan', token);
      setBinaanList(res.data ?? []);
    });
  }

  async function removeBinaan(id: number) {
    await run(async () => {
      await request(`master/wilayah-binaan/${id}`, token, undefined, 'DELETE');
      setFeedback('Pemetaan desa binaan dinonaktifkan.');
      const res = await request<{ data: BinaanItem[] }>('master/wilayah-binaan', token);
      setBinaanList(res.data ?? []);
    });
  }

  async function addPosyandu() {
    if (!formNamaPosyandu.trim() || !selectedDesa || !formPkmId) {
      setFeedback('Lengkapi nama Posyandu, desa, dan Puskesmas.');
      return;
    }
    await run(async () => {
      await request('master/posyandu', token, {
        nama: formNamaPosyandu.trim(),
        kode_posyandu: formKodePosyandu.trim() || null,
        kode_desa: selectedDesa,
        puskesmas_id: Number(formPkmId),
        alamat: formAlamat.trim() || null,
        rt: formRt.trim() || null,
        rw: formRw.trim() || null,
      });
      setFormNamaPosyandu('');
      setFormKodePosyandu('');
      setFormAlamat('');
      setFormRt('');
      setFormRw('');
      setFeedback('Master Posyandu berhasil ditambahkan.');
      const res = await request<{ data: PosyanduItem[] }>('master/posyandu', token);
      setPosyanduList(res.data ?? []);
    });
  }

  async function removePosyandu(id: number) {
    await run(async () => {
      await request(`master/posyandu/${id}`, token, undefined, 'DELETE');
      setFeedback('Posyandu dinonaktifkan.');
      const res = await request<{ data: PosyanduItem[] }>('master/posyandu', token);
      setPosyanduList(res.data ?? []);
    });
  }

  async function addPenugasan() {
    if (!formPetugasId) {
      setFeedback('Pilih petugas terlebih dahulu.');
      return;
    }
    if (formCakupan === 'posyandu' && !formPosyanduId) {
      setFeedback('Pilih Posyandu untuk cakupan Posyandu.');
      return;
    }
    if (formCakupan === 'desa' && !selectedDesa) {
      setFeedback('Pilih Desa untuk cakupan Desa.');
      return;
    }
    await run(async () => {
      await request('master/penugasan', token, {
        user_id: Number(formPetugasId),
        jenis_cakupan: formCakupan,
        posyandu_id: formCakupan === 'posyandu' ? Number(formPosyanduId) : null,
        kode_desa: formCakupan === 'desa' ? selectedDesa : null,
        tanggal_mulai: formMulai.trim() || today(),
      });
      setFeedback('Penugasan petugas berhasil ditetapkan.');
      const res = await request<{ data: PenugasanItem[] }>('master/penugasan', token);
      setPenugasanList(res.data ?? []);
    });
  }

  async function removePenugasan(id: number) {
    await run(async () => {
      await request(`master/penugasan/${id}`, token, undefined, 'DELETE');
      setFeedback('Penugasan petugas dinonaktifkan.');
      const res = await request<{ data: PenugasanItem[] }>('master/penugasan', token);
      setPenugasanList(res.data ?? []);
    });
  }

  const provLabel = provList.find((x) => x.kode === selectedProv)?.nama;
  const kabLabel = kabList.find((x) => x.kode === selectedKab)?.nama;
  const kecLabel = kecList.find((x) => x.kode === selectedKec)?.nama;
  const desaLabel = desaList.find((x) => x.kode === selectedDesa)?.nama;
  const pkmLabel = puskesmasList.find((x) => String(x.id) === formPkmId)?.nama;

  return (
    <View style={{ gap: 12 }}>
      <View style={local.tabsWrap}>
        {tabOptions.map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              onPress={() => void loadTabData(item.key)}
              style={[local.tabChip, active && local.tabChipActive]}
            >
              <Text style={active ? local.tabTextActive : local.tabText}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {!!feedback && <Text style={local.feedback}>{feedback}</Text>}

      {tab === 'wilayah' && (
        <>
          <Card>
            <PanelTitle icon="map-outline" title="Telusuri Wilayah" description="Kepmendagri 300.2.2-2138/2025 (Provinsi → Kab/Kota → Kecamatan → Desa/Kelurahan)" />
            <SearchPicker
              label="Provinsi"
              placeholder="Pilih Provinsi"
              valueLabel={provLabel ? `${selectedProv} — ${provLabel}` : undefined}
              items={provList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))}
              onSelect={(k) => void selectProv(k)}
            />
            <SearchPicker
              label="Kabupaten / Kota"
              placeholder="Pilih Kabupaten / Kota"
              valueLabel={kabLabel ? `${selectedKab} — ${kabLabel}` : undefined}
              items={kabList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))}
              onSelect={(k) => void selectKab(k)}
            />
            <SearchPicker
              label="Kecamatan"
              placeholder={selectedKab ? 'Pilih Kecamatan' : 'Pilih Kab/Kota dulu'}
              valueLabel={kecLabel ? `${selectedKec} — ${kecLabel}` : undefined}
              disabled={!selectedKab}
              items={kecList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))}
              onSelect={(k) => void selectKec(k)}
            />
            <SearchPicker
              label="Desa / Kelurahan"
              placeholder={selectedKec ? 'Pilih Desa / Kelurahan' : 'Pilih Kecamatan dulu'}
              valueLabel={desaLabel ? `${selectedDesa} — ${desaLabel}` : undefined}
              disabled={!selectedKec}
              items={desaList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))}
              onSelect={(k) => setSelectedDesa(k)}
            />
          </Card>

          <Card>
            <PanelTitle icon="add-circle-outline" title="Tambah Wilayah Baru" description="Gunakan kode resmi Kemendagri (misal 35.80 untuk Kab/Kota)." />
            <Choices
              label="Tingkat Wilayah"
              value={wilayahLevel}
              onChange={(v) => {
                const lvl = v as WilayahLevel;
                setWilayahLevel(lvl);
                if (lvl === 'kabupaten_kota') setWilayahInduk(selectedProv || '35');
                if (lvl === 'kecamatan') setWilayahInduk(selectedKab);
                if (lvl === 'desa_kelurahan') setWilayahInduk(selectedKec);
                if (lvl === 'provinsi') setWilayahInduk('');
              }}
              options={[
                { value: 'provinsi', label: 'Prov.' },
                { value: 'kabupaten_kota', label: 'Kab/Kota' },
                { value: 'kecamatan', label: 'Kec.' },
                { value: 'desa_kelurahan', label: 'Desa' },
              ]}
            />
            {wilayahLevel !== 'provinsi' && (
              <Field label="Kode Induk" value={wilayahInduk} onChangeText={setWilayahInduk} placeholder="misal 35 atau 35.25" />
            )}
            <Field label="Kode Wilayah Baru" value={wilayahKode} onChangeText={setWilayahKode} placeholder="misal 35.80" />
            <Field label="Nama Wilayah" value={wilayahNama} onChangeText={setWilayahNama} placeholder="misal Kabupaten Contoh" />
            <FormActions>
              <Button label="Simpan Wilayah" icon="checkmark-circle-outline" disabled={busy} onPress={() => void addWilayah()} />
            </FormActions>
          </Card>
        </>
      )}

      {tab === 'puskesmas' && (
        <>
          <Card>
            <PanelTitle icon="add-circle-outline" title="Tambah Puskesmas" />
            <SearchPicker label="Kabupaten / Kota" placeholder="Pilih Kab/Kota" valueLabel={kabLabel} items={kabList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKab(k)} />
            <SearchPicker label="Kecamatan" placeholder="Pilih Kecamatan" valueLabel={kecLabel} disabled={!selectedKab} items={kecList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKec(k)} />
            <Field label="Kode Registrasi" value={pkmKodeReg} onChangeText={setPkmKodeReg} />
            <Field label="Nama Puskesmas" value={pkmNama} onChangeText={setPkmNama} />
            <Choices
              label="Jenis Pelayanan"
              value={pkmJenis}
              onChange={(v) => setPkmJenis(v as 'rawat_inap' | 'non_rawat_inap')}
              options={[{ value: 'rawat_inap', label: 'Rawat Inap' }, { value: 'non_rawat_inap', label: 'Nonrawat Inap' }]}
            />
            <Field label="Alamat" value={pkmAlamat} onChangeText={setPkmAlamat} />
            <FormActions>
              <Button label="Simpan Puskesmas" icon="checkmark-circle-outline" disabled={busy} onPress={() => void addPuskesmas()} />
            </FormActions>
          </Card>
          <Card>
            <PanelTitle icon="medkit-outline" title="Daftar Puskesmas" description="976 data resmi KMK HK.01.07/MENKES/1206/2026" />
            <Field label="Cari nama / kode Puskesmas" icon="search-outline" value={puskesmasQuery} onChangeText={setPuskesmasQuery} />
            <FormActions>
              <Button label="Cari Puskesmas" icon="search-outline" disabled={busy} onPress={() => void searchPuskesmas()} />
            </FormActions>
            {puskesmasList.length === 0 ? (
              <EmptyState title="Tidak ada Puskesmas yang cocok." icon="medkit-outline" />
            ) : (
              puskesmasList.slice(0, 30).map((p) => (
                <View key={p.id} style={local.itemCard}>
                  <Text style={local.itemTitle}>{p.nama}</Text>
                  <Text style={styles.muted}>{p.kode_registrasi} · Kec. {p.nama_kecamatan ?? p.kode_kecamatan}</Text>
                  <FormActions>
                    <Tag text={p.jenis_pelayanan === 'rawat_inap' ? 'Rawat Inap' : 'Nonrawat Inap'} tone={p.jenis_pelayanan === 'rawat_inap' ? 'green' : 'neutral'} />
                    <Button label="Nonaktifkan" danger secondary disabled={busy} onPress={() => void removePuskesmas(p.id)} />
                  </FormActions>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      {tab === 'binaan' && (
        <>
          <Card>
            <PanelTitle icon="git-network-outline" title="Petakan Desa Binaan" description="Pilih wilayah dan Puskesmas secara eksplisit (tidak otomatis berdasarkan kecamatan)." />
            <SearchPicker label="Kabupaten / Kota" placeholder="Pilih Kab/Kota" valueLabel={kabLabel} items={kabList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKab(k)} />
            <SearchPicker label="Kecamatan" placeholder="Pilih Kecamatan" valueLabel={kecLabel} disabled={!selectedKab} items={kecList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKec(k)} />
            <SearchPicker label="Desa / Kelurahan" placeholder="Pilih Desa" valueLabel={desaLabel} disabled={!selectedKec} items={desaList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => setSelectedDesa(k)} />
            <SearchPicker label="Puskesmas" placeholder="Pilih Puskesmas" valueLabel={pkmLabel} disabled={!selectedKab} items={puskesmasList.map((p) => ({ key: String(p.id), title: p.nama, subtitle: `${p.kode_registrasi} · Kec. ${p.nama_kecamatan ?? ''}` }))} onSelect={(k) => setFormPkmId(k)} />
            <FormActions>
              <Button label="Simpan Pemetaan" icon="checkmark-circle-outline" disabled={busy} onPress={() => void addBinaan()} />
            </FormActions>
          </Card>
          <Card>
            <PanelTitle icon="list-outline" title="Daftar Desa Binaan Aktif" />
            {!binaanList.length ? (
              <EmptyState title="Belum ada desa binaan terverifikasi." icon="git-network-outline" />
            ) : (
              binaanList.map((b) => (
                <View key={b.id} style={local.itemCard}>
                  <Text style={local.itemTitle}>{b.nama_desa}</Text>
                  <Text style={styles.muted}>Puskesmas {b.nama_puskesmas} · Kec. {b.nama_kecamatan ?? '-'}</Text>
                  <FormActions>
                    <Tag text={b.status_verifikasi} tone="green" />
                    <Button label="Nonaktifkan" danger secondary disabled={busy} onPress={() => void removeBinaan(b.id)} />
                  </FormActions>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      {tab === 'posyandu' && (
        <>
          <Card>
            <PanelTitle icon="home-outline" title="Tambah Master Posyandu" />
            <Field label="Nama Posyandu" value={formNamaPosyandu} onChangeText={setFormNamaPosyandu} />
            <Field label="Kode Posyandu (opsional)" value={formKodePosyandu} onChangeText={setFormKodePosyandu} />
            <SearchPicker label="Kabupaten / Kota" placeholder="Pilih Kab/Kota" valueLabel={kabLabel} items={kabList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKab(k)} />
            <SearchPicker label="Kecamatan" placeholder="Pilih Kecamatan" valueLabel={kecLabel} disabled={!selectedKab} items={kecList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKec(k)} />
            <SearchPicker label="Desa / Kelurahan" placeholder="Pilih Desa" valueLabel={desaLabel} disabled={!selectedKec} items={desaList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => setSelectedDesa(k)} />
            <SearchPicker label="Puskesmas Pembina" placeholder="Pilih Puskesmas" valueLabel={pkmLabel} disabled={!selectedKab} items={puskesmasList.map((p) => ({ key: String(p.id), title: p.nama, subtitle: p.kode_registrasi }))} onSelect={(k) => setFormPkmId(k)} />
            <Field label="Alamat" value={formAlamat} onChangeText={setFormAlamat} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><Field label="RT" value={formRt} onChangeText={setFormRt} /></View>
              <View style={{ flex: 1 }}><Field label="RW" value={formRw} onChangeText={setFormRw} /></View>
            </View>
            <FormActions>
              <Button label="Simpan Posyandu" icon="add-circle-outline" disabled={busy} onPress={() => void addPosyandu()} />
            </FormActions>
          </Card>
          <Card>
            <PanelTitle icon="list-outline" title="Daftar Posyandu Aktif" />
            {!posyanduList.length ? (
              <EmptyState title="Belum ada master Posyandu." icon="home-outline" />
            ) : (
              posyanduList.map((py) => (
                <View key={py.id} style={local.itemCard}>
                  <Text style={local.itemTitle}>{py.nama}</Text>
                  <Text style={styles.muted}>Desa {py.nama_desa} · Puskesmas {py.nama_puskesmas}</Text>
                  <FormActions>
                    <Button label="Nonaktifkan" danger secondary disabled={busy} onPress={() => void removePosyandu(py.id)} />
                  </FormActions>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      {tab === 'penugasan' && (
        <>
          <Card>
            <PanelTitle icon="people-outline" title="Tetapkan Penugasan Petugas" />
            <SearchPicker
              label="Petugas (Kader / Bidan / Nakes Desa)"
              placeholder="Pilih petugas"
              valueLabel={petugasList.find((u) => String(u.id) === formPetugasId)?.nama}
              items={petugasList.map((u) => ({ key: String(u.id), title: u.nama, subtitle: `${u.username} · ${u.jenis_petugas ?? u.role}` }))}
              onSelect={(k) => setFormPetugasId(k)}
            />
            <Choices
              label="Cakupan Penugasan"
              value={formCakupan}
              onChange={(v) => setFormCakupan(v as 'desa' | 'posyandu')}
              options={[{ value: 'posyandu', label: 'Posyandu' }, { value: 'desa', label: 'Desa' }]}
            />
            {formCakupan === 'posyandu' ? (
              <SearchPicker
                label="Posyandu"
                placeholder="Pilih Posyandu"
                valueLabel={posyanduList.find((p) => String(p.id) === formPosyanduId)?.nama}
                items={posyanduList.map((p) => ({ key: String(p.id), title: p.nama, subtitle: `Desa ${p.nama_desa}` }))}
                onSelect={(k) => setFormPosyanduId(k)}
              />
            ) : (
              <>
                <SearchPicker label="Kabupaten / Kota" placeholder="Pilih Kab/Kota" valueLabel={kabLabel} items={kabList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKab(k)} />
                <SearchPicker label="Kecamatan" placeholder="Pilih Kecamatan" valueLabel={kecLabel} disabled={!selectedKab} items={kecList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => void selectKec(k)} />
                <SearchPicker label="Desa / Kelurahan" placeholder="Pilih Desa" valueLabel={desaLabel} disabled={!selectedKec} items={desaList.map((w) => ({ key: w.kode, title: w.nama, subtitle: w.kode }))} onSelect={(k) => setSelectedDesa(k)} />
              </>
            )}
            <Field label="Tanggal Mulai (YYYY-MM-DD)" value={formMulai} onChangeText={setFormMulai} />
            <FormActions>
              <Button label="Simpan Penugasan" icon="checkmark-circle-outline" disabled={busy} onPress={() => void addPenugasan()} />
            </FormActions>
          </Card>
          <Card>
            <PanelTitle icon="list-outline" title="Daftar Penugasan Aktif" />
            {!penugasanList.length ? (
              <EmptyState title="Belum ada penugasan aktif." icon="people-outline" />
            ) : (
              penugasanList.map((pg) => (
                <View key={pg.id} style={local.itemCard}>
                  <Text style={local.itemTitle}>{pg.nama_petugas}</Text>
                  <Text style={styles.muted}>
                    {pg.jenis_cakupan === 'posyandu'
                      ? `Posyandu ${pg.nama_posyandu ?? '-'} · Desa ${pg.nama_desa ?? '-'}`
                      : `Desa ${pg.nama_desa ?? '-'}`}
                  </Text>
                  <FormActions>
                    <Tag text={`Mulai ${pg.tanggal_mulai}`} tone="neutral" />
                    <Button label="Nonaktifkan" danger secondary disabled={busy} onPress={() => void removePenugasan(pg.id)} />
                  </FormActions>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      {tab === 'audit' && (
        <Card>
          <PanelTitle icon="shield-checkmark-outline" title="Audit Log Aktivitas" description="50 catatan aktivitas terbaru Superadmin." />
          {!auditList.length ? (
            <EmptyState title="Belum ada catatan audit log." icon="document-text-outline" />
          ) : (
            auditList.map((a) => (
              <View key={a.id} style={local.itemCard}>
                <Text style={local.itemTitle}>{a.ringkasan}</Text>
                <Text style={styles.muted}>
                  {a.actor_nama ?? 'Sistem'} · {a.aksi} · {a.entitas} ({a.entitas_id ?? '-'})
                </Text>
                <Text style={styles.muted}>{a.created_at}</Text>
              </View>
            ))
          )}
        </Card>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  tabsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tabChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border },
  tabChipActive: { backgroundColor: palette.green, borderColor: palette.green },
  tabText: { color: palette.green, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: palette.white, fontSize: 12, fontWeight: '700' },
  pickerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 12, paddingHorizontal: 12, minHeight: 46 },
  pickerValue: { color: palette.ink, fontSize: 14, flex: 1, paddingRight: 8 },
  itemCard: { borderWidth: 1, borderColor: palette.border, borderRadius: 12, padding: 12, gap: 4, backgroundColor: '#fafcfb' },
  itemTitle: { color: palette.ink, fontSize: 15, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(16,63,55,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: palette.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '78%', padding: 16, gap: 10 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  searchInput: { borderWidth: 1, borderColor: palette.border, borderRadius: 10, paddingHorizontal: 12, height: 44, color: palette.ink, backgroundColor: palette.canvas },
  optionRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.border },
  optionTitle: { color: palette.ink, fontSize: 14, fontWeight: '600' },
  feedback: { backgroundColor: palette.mint, color: palette.green, padding: 10, borderRadius: 10, fontSize: 13, fontWeight: '600' },
});
