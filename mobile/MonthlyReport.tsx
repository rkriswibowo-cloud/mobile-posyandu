import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { request, type Branding, type User } from './api';
import { escapeHtml, sharePdf } from './reportPdf';
import { Button, Card, PanelTitle, styles, Tag, today, type ScreenActions } from './ui';

const metrics = [
  ['pemeriksaan', 'Pemeriksaan balita'],
  ['balita_diperiksa', 'Balita yang diperiksa'],
  ['pemeriksaan_mobile', 'Pemeriksaan tercatat lewat aplikasi'],
  ['imunisasi_diberikan', 'Imunisasi berstatus sudah diberikan'],
  ['jadwal', 'Kegiatan terjadwal'],
] as const;

type MonthlySummary = {
  periode: string;
  dibuat_pada: string;
  ringkasan: Record<(typeof metrics)[number][0], number>;
};

const periodFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const timestampFormat = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta',
});
const scopeNote = 'Rekap mengikuti tanggal layanan. Kegiatan terjadwal dihitung dari kalender dan dapat mencakup agenda mendatang.';

function periodLabel(period: string) {
  return periodFormat.format(new Date(period + '-01T00:00:00Z'));
}

function moveMonth(period: string, direction: -1 | 1) {
  const date = new Date(period + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + direction);
  return date.toISOString().slice(0, 7);
}

async function exportMonthlyReport(summary: MonthlySummary, branding: Branding, user: User) {
  const rows = metrics.map(([key, label]) => `<tr><th scope="row">${label}</th><td>${summary.ringkasan[key]}</td></tr>`).join('');
  await sharePdf(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
    <style>@page{margin:32px}body{font:14px sans-serif;color:#142d29}h1{margin-bottom:8px}table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #d9e7e1;padding:10px;text-align:left}th{background:#e1f3ea}td{width:20%;text-align:right}</style>
    </head><body><h1>Rekap Bulanan Posyandu</h1><p><strong>${escapeHtml(branding.app_name)}</strong>${branding.used_by ? ` · ${escapeHtml(branding.used_by)}` : ''}</p>
    <p>Periode <strong>${escapeHtml(periodLabel(summary.periode))}</strong></p>
    <p>Petugas yang membuat rekap: ${escapeHtml(user.nama)}<br>
    Data diambil: ${escapeHtml(timestampFormat.format(new Date(summary.dibuat_pada)))} WIB</p>
    <table><thead><tr><th scope="col">Indikator</th><th scope="col">Jumlah</th></tr></thead><tbody>${rows}</tbody></table>
    <p>${scopeNote}</p></body></html>`, 'Bagikan rekap bulanan Posyandu');
}

export function MonthlyReport({ token, busy, run, branding, user }: ScreenActions & { branding: Branding; user: User }) {
  const currentMonth = today().slice(0, 7);
  const [period, setPeriod] = useState(currentMonth);
  const [result, setResult] = useState<MonthlySummary | null>(null);
  const summary = result?.periode === period ? result : null;

  async function load(month: string) {
    setPeriod(month);
    setResult(null);
    setResult(await request<MonthlySummary>(`laporan/bulanan?periode=${encodeURIComponent(month)}`, token));
  }

  useEffect(() => { void run(() => load(currentMonth)); }, [token]);

  return <Card>
    <PanelTitle icon="document-text-outline" title="Rekap bulanan" description={periodLabel(period)} />
    <View style={styles.row}>
      <Button label="Sebelumnya" icon="chevron-back" secondary disabled={busy || period === '1000-01'}
        onPress={() => void run(() => load(moveMonth(period, -1)))} />
      <Button label="Berikutnya" icon="chevron-forward" secondary disabled={busy || period >= currentMonth}
        onPress={() => void run(() => load(moveMonth(period, 1)))} />
    </View>
    {summary && <>
      <View style={styles.row}>
        {metrics.map(([key, label]) => <Tag key={key} text={`${summary.ringkasan[key]} · ${label}`} />)}
      </View>
      <Text style={styles.muted}>{scopeNote}</Text>
    </>}
    <View style={styles.row}>
      <Button label="Muat ulang" icon="refresh-outline" secondary disabled={busy} onPress={() => void run(() => load(period))} />
      {summary && <Button label="Ekspor PDF" icon="download-outline" disabled={busy}
        onPress={() => void run(() => exportMonthlyReport(summary, branding, user))} />}
    </View>
  </Card>;
}
