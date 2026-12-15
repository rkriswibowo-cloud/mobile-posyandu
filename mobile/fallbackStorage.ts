import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { ApiError, ApiUnavailable, baseUrl, request } from './api';

export type ExaminationPayload = {
  request_id: string;
  tanggal_periksa: string;
  berat_badan: string;
  tinggi_badan: string;
  lingkar_kepala: string | null;
  catatan: string;
};

type PendingExam = { childId: number; payload: ExaminationPayload };
type Credential = { credential: string; expires: number };
const FALLBACK_URL_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const FALLBACK_URL_KEY = 'posyandu.fallback.url';
const envUrl = process.env.EXPO_PUBLIC_FALLBACK_URL?.trim();
let customUrl: string | undefined;

function activeCloudUrl(): string | undefined {
  const candidate = customUrl !== undefined ? customUrl : envUrl;
  return candidate && FALLBACK_URL_PATTERN.test(candidate) ? candidate : undefined;
}

export function isFallbackCloudEnabled(): boolean {
  return !!activeCloudUrl();
}

export function getFallbackUrl(): string {
  return activeCloudUrl() ?? '';
}

export async function initFallbackConfig(): Promise<void> {
  try {
    const saved = await SecureStore.getItemAsync(FALLBACK_URL_KEY);
    if (saved !== null) customUrl = saved.trim();
  } catch {
    // Keep env default if SecureStore cannot be read.
  }
}

export async function saveFallbackUrl(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (trimmed !== '' && !FALLBACK_URL_PATTERN.test(trimmed)) {
    throw new Error('URL Apps Script harus diawali https://script.google.com/macros/s/... dan diakhiri /exec.');
  }
  customUrl = trimmed;
  if (trimmed === '') {
    await SecureStore.deleteItemAsync(FALLBACK_URL_KEY);
  } else {
    await SecureStore.setItemAsync(FALLBACK_URL_KEY, trimmed);
  }
  return trimmed;
}

const credentials = new Map<string, Credential>();
const identities = new Map<number, ReturnType<typeof loadIdentity>>();
const apiNamespace = Array.from(new TextEncoder().encode(baseUrl), (byte) => byte.toString(16).padStart(2, '0')).join('');

function queue(userId: number) {
  return new Directory(Paths.document, 'pending-exams', ...(apiNamespace.match(/.{1,100}/g) ?? []), String(userId));
}

function identity(userId: number) {
  let pending = identities.get(userId);
  if (!pending) {
    pending = loadIdentity(userId).finally(() => identities.delete(userId));
    identities.set(userId, pending);
  }
  return pending;
}

async function loadIdentity(userId: number) {
  const keyName = `posyandu.fallback.${apiNamespace}.${userId}`;
  const stored = await SecureStore.getItemAsync(keyName);
  if (stored) {
    const { device, key } = JSON.parse(stored) as { device: string; key: string };
    return { device, key: await AESEncryptionKey.import(key, 'hex') };
  }
  const device = randomUUID().replace(/-/g, '');
  const key = await AESEncryptionKey.generate();
  await SecureStore.setItemAsync(keyName, JSON.stringify({ device, key: await key.encoded('hex') }));
  return { device, key };
}

async function cloudRequest(credential: Credential, body: object): Promise<{ ok: boolean; entries?: { id: string; ciphertext: string }[] } | null> {
  const cloudUrl = activeCloudUrl();
  if (!cloudUrl || credential.expires * 1000 <= Date.now()) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(cloudUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: credential.credential, ...body }), signal: controller.signal,
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function queueFiles(userId: number, suffix: 'dat' | 'sent' = 'dat') {
  const directory = queue(userId);
  return directory.exists ? directory.list().filter((item): item is File =>
    item instanceof File && item.name.endsWith('.' + suffix) && /^[a-z0-9-]{20,70}$/.test(item.name.split('.')[0])) : [];
}

export function pendingExaminationCount(userId: number) {
  return queueFiles(userId).length;
}

export async function prepareFallback(userId: number, token: string) {
  if (!activeCloudUrl()) return;
  const { device } = await identity(userId);
  const credential = await request<Credential>('fallback/credential', token, { device });
  credentials.clear();
  credentials.set(token, credential);
  return credential;
}

export async function savePendingExamination(userId: number, token: string, draft: PendingExam) {
  const { payload } = draft;
  const weight = Number(payload.berat_badan);
  const height = Number(payload.tinggi_badan);
  const head = payload.lingkar_kepala === null ? null : Number(payload.lingkar_kepala);
  if (!Number.isFinite(weight) || weight < 1 || weight > 50 || !Number.isFinite(height) || height < 30 || height > 130
    || (head !== null && (!Number.isFinite(head) || head < 20 || head > 70))
    || (height < 60 && weight > 15) || Array.from(payload.catatan).length > 1000) {
    throw new Error('Periksa kembali pengukuran dan panjang catatan sebelum menyimpan.');
  }
  const { key } = await identity(userId);
  const sealed = await aesEncryptAsync(new TextEncoder().encode(JSON.stringify(draft)), key);
  const directory = queue(userId);
  const file = await saveEnvelope(directory, payload.request_id, await sealed.combined());
  const credential = credentials.get(token);
  if (!credential) return false;
  const ciphertext = await file.base64().catch(() => '');
  return ciphertext !== '' && (await cloudRequest(credential, { action: 'store', id: payload.request_id, ciphertext }))?.ok === true;
}

async function saveEnvelope(directory: Directory, id: string, ciphertext: Uint8Array) {
  directory.create({ idempotent: true, intermediates: true });
  const file = new File(directory, `${id}.dat`);
  if (!file.exists) {
    const staged = new File(directory, `${randomUUID()}.tmp`);
    try {
      await staged.write(ciphertext);
      await staged.move(file);
    } catch (error) {
      if (staged.exists) staged.delete();
      throw error;
    }
  }
  return file;
}

async function removeCloudCopy(credential: Credential, file: File) {
  const id = file.name.split('.')[0];
  if ((await cloudRequest(credential, { action: 'remove', id }))?.ok) file.delete();
}

async function recoverCloudCopies(userId: number, key: AESEncryptionKey, credential: Credential) {
  const result = await cloudRequest(credential, { action: 'list' });
  if (!result?.ok || !Array.isArray(result.entries)) return false;
  const directory = queue(userId);
  for (const { id, ciphertext } of result.entries) {
    if (!/^[a-z0-9-]{20,70}$/.test(id) || new File(directory, `${id}.sent`).exists) continue;
    try {
      const sealed = AESSealedData.fromCombined(ciphertext);
      const bytes = await aesDecryptAsync(sealed, key);
      const draft = JSON.parse(new TextDecoder().decode(bytes)) as PendingExam;
      if (draft.payload.request_id === id) await saveEnvelope(directory, id, await sealed.combined());
    } catch {
      // Entri yang tidak dapat dibuka dengan kunci perangkat tidak disinkronkan.
    }
  }
  return true;
}

export async function syncPendingExaminations(userId: number, token: string) {
  let synced = 0;
  let firstError: Error | undefined;
  const cloudUrl = activeCloudUrl();
  if (!cloudUrl && !pendingExaminationCount(userId)) return { synced, remaining: 0, firstError };
  const { key } = await identity(userId);
  const credential = await prepareFallback(userId, token).catch(() => undefined);
  const directory = queue(userId);
  let cloudChecked = false;
  if (credential) {
    for (const file of queueFiles(userId, 'sent')) await removeCloudCopy(credential, file);
    cloudChecked = await recoverCloudCopies(userId, key, credential);
  }
  for (const file of queueFiles(userId)) {
    try {
      const bytes = await aesDecryptAsync(AESSealedData.fromCombined(await file.bytes()), key);
      const draft = JSON.parse(new TextDecoder().decode(bytes)) as PendingExam;
      await request(`balita/${draft.childId}/pemeriksaan`, token, draft.payload);
      if (cloudUrl) {
        const receipt = new File(directory, `${draft.payload.request_id}.sent`);
        await file.move(receipt);
        if (credential) await removeCloudCopy(credential, receipt);
      } else {
        file.delete();
      }
      synced += 1;
      if (credential) await cloudRequest(credential, { action: 'remove', id: draft.payload.request_id });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) throw error;
      firstError ??= error instanceof Error ? error : new Error('Pemeriksaan gagal disinkronkan.');
      if (error instanceof ApiUnavailable) break;
    }
  }
  if (cloudUrl && !cloudChecked && !firstError) firstError = new Error('Cadangan Google belum dapat diperiksa. Coba sinkronkan lagi.');
  return { synced, remaining: pendingExaminationCount(userId), firstError };
}
