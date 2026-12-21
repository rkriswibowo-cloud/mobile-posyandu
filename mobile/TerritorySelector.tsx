import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { request } from './api';
import { Icon, palette, styles, Tag } from './ui';

type WilayahItem = { kode: string; nama: string };
type BinaanItem = { puskesmas_id: number; nama_puskesmas: string; kode_registrasi: string; status_verifikasi: string };
type PosyanduItem = { id: number; nama: string; alamat?: string | null };

export type TerritorySelection = {
  kode_provinsi?: string;
  kode_kabupaten_kota?: string;
  kode_kecamatan?: string;
  kode_desa?: string;
  puskesmas_id?: number;
  posyandu_id?: number;
  status_binaan?: 'ok' | 'menunggu_verifikasi';
};

function Dropdown({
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
  const [q, setQ] = useState('');
  const filtered = q.trim()
    ? items.filter((item) => `${item.title} ${item.subtitle ?? ''} ${item.key}`.toLowerCase().includes(q.trim().toLowerCase()))
    : items;

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => { setQ(''); setOpen(true); }}
        style={[local.btn, disabled && styles.dimmed]}
      >
        <Text style={valueLabel ? local.btnVal : styles.muted} numberOfLines={1}>{valueLabel || placeholder}</Text>
        <Icon name="chevron-down" size={18} color={palette.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={local.backdrop}>
          <View style={local.sheet}>
            <View style={local.sheetHead}>
              <Text style={styles.subheading}>{label}</Text>
              <Pressable accessibilityRole="button" onPress={() => setOpen(false)}>
                <Icon name="close" size={22} color={palette.ink} />
              </Pressable>
            </View>
            <TextInput
              placeholder="Cari..."
              placeholderTextColor={palette.muted}
              value={q}
              onChangeText={setQ}
              style={local.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={(i) => i.key}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={styles.muted}>Tidak ada data.</Text>}
              renderItem={({ item }) => (
                <Pressable accessibilityRole="button" onPress={() => { onSelect(item.key); setOpen(false); }} style={local.row}>
                  <Text style={local.rowTitle}>{item.title}</Text>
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

/**
 * Pemilihan wilayah bertingkat untuk masyarakat:
 * Provinsi -> Kabupaten/Kota -> Kecamatan -> Desa/Kelurahan -> Puskesmas Binaan -> Posyandu.
 * Jika pemetaan desa binaan belum tersedia, tidak memilih Puskesmas otomatis berdasarkan kecamatan.
 */
export function TerritorySelector({
  token,
  onChange,
}: {
  token: string;
  onChange?: (selection: TerritorySelection) => void;
}) {
  const [provList, setProvList] = useState<WilayahItem[]>([]);
  const [kabList, setKabList] = useState<WilayahItem[]>([]);
  const [kecList, setKecList] = useState<WilayahItem[]>([]);
  const [desaList, setDesaList] = useState<WilayahItem[]>([]);
  const [binaanList, setBinaanList] = useState<BinaanItem[]>([]);
  const [posyanduList, setPosyanduList] = useState<PosyanduItem[]>([]);
  const [binaanStatus, setBinaanStatus] = useState<'ok' | 'menunggu_verifikasi' | null>(null);

  const [prov, setProv] = useState('');
  const [kab, setKab] = useState('');
  const [kec, setKec] = useState('');
  const [desa, setDesa] = useState('');
  const [pkmId, setPkmId] = useState('');
  const [pyId, setPyId] = useState('');

  useEffect(() => {
    void request<{ data: WilayahItem[] }>('master/wilayah?tingkat=provinsi&limit=100', token)
      .then((res) => setProvList(res.data ?? []))
      .catch(() => {});
  }, [token]);

  async function pickProv(kode: string) {
    setProv(kode); setKab(''); setKec(''); setDesa(''); setPkmId(''); setPyId('');
    setKabList([]); setKecList([]); setDesaList([]); setBinaanList([]); setPosyanduList([]); setBinaanStatus(null);
    onChange?.({ kode_provinsi: kode });
    const res = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=kabupaten_kota&kode_induk=${encodeURIComponent(kode)}&limit=100`, token).catch(() => ({ data: [] }));
    setKabList(res.data ?? []);
  }

  async function pickKab(kode: string) {
    setKab(kode); setKec(''); setDesa(''); setPkmId(''); setPyId('');
    setKecList([]); setDesaList([]); setBinaanList([]); setPosyanduList([]); setBinaanStatus(null);
    onChange?.({ kode_provinsi: prov, kode_kabupaten_kota: kode });
    const res = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=kecamatan&kode_induk=${encodeURIComponent(kode)}&limit=100`, token).catch(() => ({ data: [] }));
    setKecList(res.data ?? []);
  }

  async function pickKec(kode: string) {
    setKec(kode); setDesa(''); setPkmId(''); setPyId('');
    setDesaList([]); setBinaanList([]); setPosyanduList([]); setBinaanStatus(null);
    onChange?.({ kode_provinsi: prov, kode_kabupaten_kota: kab, kode_kecamatan: kode });
    const res = await request<{ data: WilayahItem[] }>(`master/wilayah?tingkat=desa_kelurahan&kode_induk=${encodeURIComponent(kode)}&limit=200`, token).catch(() => ({ data: [] }));
    setDesaList(res.data ?? []);
  }

  async function pickDesa(kode: string) {
    setDesa(kode); setPkmId(''); setPyId('');
    setBinaanList([]); setPosyanduList([]);
    const res = await request<{ data: BinaanItem[]; status: 'ok' | 'menunggu_verifikasi' }>(
      `master/wilayah-binaan?kode_desa=${encodeURIComponent(kode)}`,
      token,
    ).catch((): { data: BinaanItem[]; status: 'ok' | 'menunggu_verifikasi' } => ({ data: [], status: 'menunggu_verifikasi' }));
    setBinaanList(res.data ?? []);
    setBinaanStatus(res.status ?? ((res.data ?? []).length ? 'ok' : 'menunggu_verifikasi'));
    onChange?.({
      kode_provinsi: prov,
      kode_kabupaten_kota: kab,
      kode_kecamatan: kec,
      kode_desa: kode,
      status_binaan: res.status ?? 'menunggu_verifikasi',
    });
  }

  async function pickPkm(idStr: string) {
    setPkmId(idStr); setPyId(''); setPosyanduList([]);
    const res = await request<{ data: PosyanduItem[] }>(
      `master/posyandu?kode_desa=${encodeURIComponent(desa)}&puskesmas_id=${encodeURIComponent(idStr)}`,
      token,
    ).catch(() => ({ data: [] }));
    setPosyanduList(res.data ?? []);
    onChange?.({
      kode_provinsi: prov,
      kode_kabupaten_kota: kab,
      kode_kecamatan: kec,
      kode_desa: desa,
      puskesmas_id: Number(idStr),
      status_binaan: 'ok',
    });
  }

  function pickPosyandu(idStr: string) {
    setPyId(idStr);
    onChange?.({
      kode_provinsi: prov,
      kode_kabupaten_kota: kab,
      kode_kecamatan: kec,
      kode_desa: desa,
      puskesmas_id: Number(pkmId),
      posyandu_id: Number(idStr),
      status_binaan: 'ok',
    });
  }

  return (
    <View style={{ gap: 6 }}>
      <Dropdown label="Provinsi" placeholder="Pilih Provinsi" valueLabel={provList.find((x) => x.kode === prov)?.nama} items={provList.map((x) => ({ key: x.kode, title: x.nama, subtitle: x.kode }))} onSelect={(k) => void pickProv(k)} />
      <Dropdown label="Kabupaten / Kota" placeholder="Pilih Kabupaten / Kota" valueLabel={kabList.find((x) => x.kode === kab)?.nama} disabled={!prov} items={kabList.map((x) => ({ key: x.kode, title: x.nama, subtitle: x.kode }))} onSelect={(k) => void pickKab(k)} />
      <Dropdown label="Kecamatan" placeholder="Pilih Kecamatan" valueLabel={kecList.find((x) => x.kode === kec)?.nama} disabled={!kab} items={kecList.map((x) => ({ key: x.kode, title: x.nama, subtitle: x.kode }))} onSelect={(k) => void pickKec(k)} />
      <Dropdown label="Desa / Kelurahan" placeholder="Pilih Desa / Kelurahan" valueLabel={desaList.find((x) => x.kode === desa)?.nama} disabled={!kec} items={desaList.map((x) => ({ key: x.kode, title: x.nama, subtitle: x.kode }))} onSelect={(k) => void pickDesa(k)} />

      {binaanStatus === 'menunggu_verifikasi' && (
        <View style={local.warnBox}>
          <Tag text="Menunggu verifikasi" tone="gold" />
          <Text style={styles.muted}>Pemetaan desa binaan Puskesmas untuk desa ini belum diverifikasi oleh Superadmin.</Text>
        </View>
      )}

      {binaanList.length > 0 && (
        <Dropdown
          label="Puskesmas Binaan"
          placeholder="Pilih Puskesmas Binaan"
          valueLabel={binaanList.find((x) => String(x.puskesmas_id) === pkmId)?.nama_puskesmas}
          items={binaanList.map((x) => ({ key: String(x.puskesmas_id), title: x.nama_puskesmas, subtitle: x.kode_registrasi }))}
          onSelect={(k) => void pickPkm(k)}
        />
      )}

      {pkmId !== '' && (
        <Dropdown
          label="Posyandu"
          placeholder="Pilih Posyandu"
          valueLabel={posyanduList.find((x) => String(x.id) === pyId)?.nama}
          items={posyanduList.map((x) => ({ key: String(x.id), title: x.nama, subtitle: x.alamat ?? undefined }))}
          onSelect={pickPosyandu}
        />
      )}
    </View>
  );
}

const local = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 12, paddingHorizontal: 12, minHeight: 46 },
  btnVal: { color: palette.ink, fontSize: 14, flex: 1, paddingRight: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,63,55,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: palette.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '78%', padding: 16, gap: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  search: { borderWidth: 1, borderColor: palette.border, borderRadius: 10, paddingHorizontal: 12, height: 44, color: palette.ink, backgroundColor: palette.canvas },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.border },
  rowTitle: { color: palette.ink, fontSize: 14, fontWeight: '600' },
  warnBox: { borderWidth: 1, borderColor: '#ead39c', backgroundColor: '#fff8e7', borderRadius: 10, padding: 10, gap: 6 },
});
