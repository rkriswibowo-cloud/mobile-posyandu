import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

export function escapeHtml(value: unknown) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '—').replace(/[&<>"']/g, (character) => entities[character]);
}

export async function sharePdf(html: string, dialogTitle: string) {
  if (!await isAvailableAsync()) throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  const report = await printToFileAsync({ html });
  await shareAsync(report.uri, { mimeType: 'application/pdf', dialogTitle });
}
