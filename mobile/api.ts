export const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8080/posyandu_mobile/api/v1/index.php').replace(/\/$/, '');
export type Branding = { app_name: string; logo_version: string | null; developed_by: string | null; used_by: string | null };
export const defaultBranding: Branding = { app_name: 'Smart Posyandu', logo_version: null, developed_by: null, used_by: null };

export function logoUrl(version: string | null) {
  return version ? `${baseUrl}/branding/logo?v=${encodeURIComponent(version)}` : undefined;
}

export function profilePhotoUrl(version: string | null) {
  return version ? `${baseUrl}/profil/foto?v=${encodeURIComponent(version)}` : undefined;
}

export type Assignment = {
  id: number;
  jenis_cakupan: 'desa' | 'posyandu';
  kode_desa: string | null;
  nama_desa: string | null;
  posyandu_id: number | null;
  nama_posyandu: string | null;
  puskesmas_id: number | null;
  nama_puskesmas: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string | null;
};
export type User = {
  id: number;
  nama: string;
  role: 'admin' | 'kader' | 'bidan' | 'user';
  photo_version?: string | null;
  jenis_petugas?: 'kader' | 'bidan' | 'nakes_desa' | null;
  izin_tindakan_klinis?: number;
  canonical_role?: 'superadmin' | 'kader' | 'masyarakat';
  role_label?: string;
  penugasan?: Assignment[];
};
export type Child = {
  id: number;
  nama: string;
  tanggal_lahir: string;
  kode_desa?: string | null;
  puskesmas_id?: number | null;
  posyandu_id?: number | null;
  nama_desa?: string | null;
  nama_posyandu?: string | null;
  nama_puskesmas?: string | null;
};
export type Examination = {
  id: number;
  tanggal_periksa: string;
  berat_badan: string;
  tinggi_badan: string;
  lingkar_kepala: string | null;
  status_gizi: string | null;
  catatan: string | null;
};

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class ApiUnavailable extends Error {}
class RequestTimeout extends Error {}

export async function request<T>(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const stage = path === 'login' ? 'Masuk' : path === 'balita' ? 'Memuat data balita' : path === 'me' ? 'Memeriksa sesi' : 'Menghubungi server';
  const canRetry = method === 'GET' && body === undefined;
  const route = path.split(/[/?]/)[0];
  for (let attempt = 1; ; attempt++) {
    const started = Date.now();
    try {
      const result = await sendRequest<T>(path, token, body, method, canRetry && attempt === 1 ? 10000 : 30000);
      if (__DEV__) console.log('[PosAPI]', route, 'OK', Date.now() - started);
      return result;
    } catch (error) {
      const timedOut = error instanceof RequestTimeout || (error instanceof Error && error.name === 'AbortError');
      const networkFailure = error instanceof Error && /^(fetch failed|network request failed|failed to fetch)/i.test(error.message);
      if (__DEV__) console.log('[PosAPI]', route, attempt, timedOut ? 'timeout' : networkFailure ? 'network' : error instanceof ApiError ? error.status : 'error', Date.now() - started);
      if (error instanceof ApiError || error instanceof ApiUnavailable) throw error;
      if (canRetry && attempt === 1 && (timedOut || networkFailure)) {
        await new Promise(resolve => setTimeout(resolve, 800));
        continue;
      }
      if (timedOut) {
        throw new ApiUnavailable(stage + ': server belum merespons dalam 30 detik. Coba lagi.');
      }
      if (!networkFailure) throw error;
      throw new ApiUnavailable(stage + ': koneksi ke server gagal. Periksa internet lalu coba lagi.');
    }
  }
}

async function sendRequest<T>(path: string, token: string | undefined, body: object | undefined, method: string, timeoutMs: number): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    response = await fetch(`${baseUrl}/${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await response.json().catch(error => {
      if (error instanceof SyntaxError) return null;
      throw error;
    });
    if (response.status >= 500 || (response.ok && !data)) {
      throw new ApiUnavailable('Server Posyandu sedang tidak dapat memproses permintaan.');
    }
    if (!response.ok) throw new ApiError(response.status, data?.error ?? 'Respons server tidak dapat diproses.');
    return data as T;
  } catch (error) {
    if (controller.signal.aborted) throw new RequestTimeout();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
