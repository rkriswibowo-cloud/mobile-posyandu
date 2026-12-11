import { useEffect, useState } from 'react';
import { Alert, LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { request, type Child, type Examination } from './api';
import { Button, Card, Choices, EmptyState, Field, FormActions, Icon, palette, PanelTitle, styles, Tag, today, type ScreenActions } from './ui';

type Immunization = { id: number; jenis_imunisasi_id: number; nama_imunisasi: string; tanggal_imunisasi: string; status: string; catatan: string | null };
type ImmunizationData = { imunisasi: Immunization[]; pilihan_jenis_imunisasi?: { id: number; nama: string }[] };
type ImmunizationDraft = { id?: number; jenis_imunisasi_id: string; tanggal_imunisasi: string; status: string; catatan: string };

export function Immunizations({ child, token, run, busy, editable, onEdit }: ScreenActions & {
  child: Child; editable: boolean; onEdit: () => void;
}) {
  const path = `balita/${child.id}/imunisasi`;
  const [result, setResult] = useState<ImmunizationData | null>(null);
  const [draft, setDraft] = useState<ImmunizationDraft | null>(null);
  const [feedback, setFeedback] = useState('');

  async function load() {
    setResult(await request<ImmunizationData>(path, token));
  }
  useEffect(() => { void run(load); }, []);

  function start(item?: Immunization) {
    setFeedback('');
    setDraft(item ? { ...item, jenis_imunisasi_id: String(item.jenis_imunisasi_id), catatan: item.catatan ?? '' }
      : { jenis_imunisasi_id: '', tanggal_imunisasi: today(), status: 'sudah', catatan: '' });
    onEdit();
  }

  async function save(item: ImmunizationDraft) {
    const { id, ...values } = item;
    await request(id ? `${path}/${id}` : path, token, values, id ? 'PUT' : 'POST');
    setDraft(null);
    setFeedback('Riwayat imunisasi tersimpan.');
    await load();
  }

  function remove(item: Immunization) {
    Alert.alert('Hapus riwayat imunisasi?', item.nama_imunisasi, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => void run(async () => {
        await request(`${path}/${item.id}`, token, undefined, 'DELETE');
        setResult((data) => data && { ...data, imunisasi: data.imunisasi.filter(({ id }) => id !== item.id) });
        setFeedback('Riwayat imunisasi dihapus.');
        await load();
      }) },
    ]);
  }

  if (draft) return <Card>
    <PanelTitle icon="shield-checkmark-outline" title={draft.id ? 'Ubah imunisasi' : 'Catat imunisasi'} />
    <Choices label="Jenis imunisasi" options={(result?.pilihan_jenis_imunisasi ?? []).map((item) => ({ value: String(item.id), label: item.nama }))}
      value={draft.jenis_imunisasi_id} onChange={(value) => setDraft({ ...draft, jenis_imunisasi_id: value })} disabled={busy} />
    <Field label="Tanggal imunisasi (YYYY-MM-DD)" value={draft.tanggal_imunisasi}
      onChangeText={(value) => setDraft({ ...draft, tanggal_imunisasi: value })} editable={!busy} />
    <Choices label="Status" options={[{ value: 'sudah', label: 'Sudah' }, { value: 'belum', label: 'Belum' }, { value: 'terlambat', label: 'Terlambat' }]}
      value={draft.status} onChange={(value) => setDraft({ ...draft, status: value })} disabled={busy} />
    <Field label="Catatan (opsional)" multiline value={draft.catatan} onChangeText={(value) => setDraft({ ...draft, catatan: value })} editable={!busy} />
    <FormActions>
      <Button label="Simpan imunisasi" icon="checkmark-outline" disabled={busy || !draft.jenis_imunisasi_id} onPress={() => void run(() => save(draft))} />
      <Button label="Batal" secondary disabled={busy} onPress={() => setDraft(null)} />
    </FormActions>
  </Card>;

  return <>
    <Card>
      <PanelTitle icon="shield-checkmark-outline" title="Riwayat imunisasi"
        description={result ? `${result.imunisasi.length} catatan imunisasi` : undefined} />
      <View style={styles.row}>
        {editable && !!result?.pilihan_jenis_imunisasi?.length && <Button label="Catat imunisasi" icon="add-outline" disabled={busy} onPress={() => start()} />}
        <Button label="Muat ulang" icon="refresh-outline" secondary disabled={busy} onPress={() => void run(load)} />
      </View>
    </Card>
    {!!feedback && <Text accessibilityLiveRegion="polite" style={styles.link}>{feedback}</Text>}
    {editable && result && !result.pilihan_jenis_imunisasi?.length && <Text style={styles.muted}>Jenis imunisasi belum tersedia.</Text>}
    {result?.imunisasi.length === 0 && <EmptyState icon="shield-outline" title="Belum ada riwayat imunisasi." />}
    {result?.imunisasi.map((item) => <Card key={item.id}>
      <PanelTitle icon="bandage-outline" title={item.nama_imunisasi} description={item.tanggal_imunisasi} />
      <Tag text={item.status === 'sudah' ? 'Sudah diberikan' : item.status === 'terlambat' ? 'Terlambat' : 'Belum diberikan'}
        tone={item.status === 'sudah' ? 'green' : item.status === 'terlambat' ? 'gold' : 'neutral'} />
      {!!item.catatan && <Text style={styles.muted}>{item.catatan}</Text>}
      {editable && <View style={styles.row}>
        <Button label="Ubah" icon="create-outline" secondary disabled={busy} onPress={() => start(item)} />
        <Button label="Hapus" icon="trash-outline" danger disabled={busy} onPress={() => remove(item)} />
      </View>}
    </Card>)}
  </>;
}

type GrowthRow = Examination & { usia_bulan: number; median_berat_badan: number; median_tinggi_badan: number };

export function Growth({ child, token, run, busy, canExport }: ScreenActions & { child: Child; canExport: boolean }) {
  const [rows, setRows] = useState<GrowthRow[] | null>(null);
  const [expanded, setExpanded] = useState<Chart['actual'] | null>('berat_badan');
  async function load() {
    const result = await request<{ pertumbuhan: GrowthRow[] }>(`balita/${child.id}/pertumbuhan`, token);
    setRows(result.pertumbuhan);
  }
  useEffect(() => { void run(load); }, []);
  const latest = rows?.[rows.length - 1];
  return <>
    <Card>
      <PanelTitle icon="bar-chart-outline" title="Grafik pertumbuhan"
        description="Perbandingan pengukuran dengan estimasi median untuk skrining awal." />
      <View style={styles.row}>
        <Button label="Muat ulang" icon="refresh-outline" secondary disabled={busy} onPress={() => void run(load)} />
        {canExport && !!rows?.length && <Button label="Ekspor PDF" icon="download-outline" disabled={busy} onPress={() => void run(() => exportReport(child, rows))} />}
      </View>
    </Card>
    {rows?.length === 0 && <EmptyState icon="bar-chart-outline" title="Belum ada pengukuran untuk ditampilkan." />}
    {!!rows?.length && latest && <>
      <View style={styles.row}>
        <Tag text={`${rows.length} pengukuran`} />
        <Tag text={`Terakhir · ${latest.tanggal_periksa}`} tone="neutral" />
      </View>
      {charts.map(({ title, unit, actual, median }) => {
        const open = expanded === actual;
        return <View key={actual} style={chartStyles.accordion}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
            style={[chartStyles.summary, open && chartStyles.active]} onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setExpanded((current) => current === actual ? null : actual);
            }}>
            <View style={chartStyles.summaryIcon}><Icon name="trending-up-outline" size={19} /></View>
            <View style={chartStyles.summaryText}>
              <Text style={styles.subheading}>{title}</Text>
              <Text style={styles.muted}>{latest[actual]} {unit} · Estimasi median {latest[median]} {unit}</Text>
            </View>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
          </Pressable>
          {open && <Trend title={`${title} (${unit})`} rows={rows} actual={actual} median={median} />}
        </View>;
      })}
    </>}
  </>;
}

type Chart = {
  title: string; unit: string; actual: 'berat_badan' | 'tinggi_badan'; median: 'median_berat_badan' | 'median_tinggi_badan';
};
const charts: Chart[] = [
  { title: 'Berat badan', unit: 'kg', actual: 'berat_badan', median: 'median_berat_badan' },
  { title: 'Tinggi badan', unit: 'cm', actual: 'tinggi_badan', median: 'median_tinggi_badan' },
];

function Trend({ title, rows, actual, median }: Omit<Chart, 'unit'> & { rows: GrowthRow[] }) {
  const [width, setWidth] = useState(0);
  const measurements = rows.map((row) => Number(row[actual]));
  const reference = rows.map((row) => Number(row[median]));
  const min = Math.floor(Math.min(...measurements, ...reference));
  const max = Math.max(min + 1, Math.ceil(Math.max(...measurements, ...reference)));
  const dates = rows.map((row) => Date.parse(`${row.tanggal_periksa}T00:00:00Z`));
  const dateSpan = dates[dates.length - 1] - dates[0];
  const x = (index: number) => dateSpan ? 5 + (width - 10) * (dates[index] - dates[0]) / dateSpan : width / 2;
  const y = (value: number) => 116 - 110 * (value - min) / (max - min);
  return <View style={chartStyles.chartBody}>
    <View style={chartStyles.frame} accessible accessibilityLabel={`Grafik ${title}, ${rows.length} pengukuran`}>
      <View style={chartStyles.axis}><Text style={chartStyles.tick}>{max}</Text><Text style={chartStyles.tick}>{min}</Text></View>
      <View style={chartStyles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View style={[chartStyles.grid, { top: 6 }]} />
        <View style={[chartStyles.grid, { top: 116 }]} />
        {width > 10 && [{ values: reference, color: '#94601d' }, { values: measurements, color: '#0c654c' }].map(({ values, color }) => (
          <View key={color} style={StyleSheet.absoluteFill} pointerEvents="none">
            {values.slice(1).map((value, offset) => {
              const left = x(offset);
              const top = y(values[offset]);
              const dx = x(offset + 1) - left;
              const dy = y(value) - top;
              const length = Math.hypot(dx, dy);
              return <View key={rows[offset + 1].id} style={[chartStyles.line, {
                backgroundColor: color, width: length, left: left + dx / 2 - length / 2, top: top + dy / 2 - 1,
                transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
              }]} />;
            })}
            {values.map((value, index) => <View key={rows[index].id}
              style={[chartStyles.dot, { backgroundColor: color, left: x(index) - 3, top: y(value) - 3 }]} />)}
          </View>
        ))}
      </View>
    </View>
    <Text style={styles.muted}>{rows[0].tanggal_periksa}{dateSpan > 0 ? ` sampai ${rows[rows.length - 1].tanggal_periksa}` : ''}</Text>
    <Text style={styles.muted}><Text style={styles.link}>●</Text> Pengukuran   <Text style={{ color: '#94601d' }}>●</Text> Estimasi median</Text>
  </View>;
}

const chartStyles = StyleSheet.create({
  frame: { flexDirection: 'row', gap: 8 },
  axis: { justifyContent: 'space-between', paddingVertical: 1, alignItems: 'flex-end' },
  tick: { color: '#456358', fontSize: 10 },
  plot: { flex: 1, height: 122 },
  line: { position: 'absolute', height: 2 },
  grid: { position: 'absolute', width: '100%', height: 1, backgroundColor: '#d6e5dd' },
  dot: { position: 'absolute', height: 6, width: 6, borderRadius: 3 },
  accordion: { backgroundColor: palette.white, borderColor: palette.border, borderWidth: 1, borderRadius: 15, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 11, paddingVertical: 9 },
  active: { backgroundColor: palette.mint },
  summaryIcon: { backgroundColor: palette.mint, padding: 8, borderRadius: 11 },
  summaryText: { flex: 1, minWidth: 0, gap: 3 },
  chartBody: { gap: 7, padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
});

function html(value: unknown) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '—').replace(/[&<>"']/g, (character) => entities[character]);
}

async function exportReport(child: Child, rows: GrowthRow[]) {
  if (!await isAvailableAsync()) throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  const report = await printToFileAsync({ html: `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
    <style>@page{margin:24px}body{font:12px sans-serif;color:#122c23}table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #adc2b7;padding:6px;text-align:left;overflow-wrap:anywhere}th{background:#e1efe7}tr{break-inside:avoid}</style>
    </head><body><h1>Laporan pertumbuhan balita</h1><p><strong>${html(child.nama)}</strong> · Lahir ${html(child.tanggal_lahir)}</p>
    <p>Hasil pengukuran dan estimasi median untuk skrining awal.</p>
    <table><thead><tr><th>Tanggal</th><th>Usia (bln)</th><th>Berat (kg)</th><th>Median berat</th><th>Tinggi (cm)</th><th>Median tinggi</th>
    <th>Lingkar kepala (cm)</th><th>Skrining</th><th>Catatan</th></tr></thead><tbody>
    ${rows.map((row) => `<tr>${[row.tanggal_periksa, row.usia_bulan, row.berat_badan, row.median_berat_badan, row.tinggi_badan,
      row.median_tinggi_badan, row.lingkar_kepala, row.status_gizi, row.catatan].map((value) => `<td>${html(value)}</td>`).join('')}</tr>`).join('')}
    </tbody></table></body></html>` });
  await shareAsync(report.uri, { mimeType: 'application/pdf', dialogTitle: 'Ekspor laporan pertumbuhan' });
}
