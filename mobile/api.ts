export const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8080/posyandu_mobile/api/v1/index.php').replace(/\/$/, '');
export type Branding = { app_name: string; logo_version: string | null; developed_by: string | null; used_by: string | null };
export const defaultBranding: Branding = { app_name: 'Smart Posyandu', logo_version: null, developed_by: null, used_by: null };

export function logoUrl(version: string | null) {
  return version ? `${baseUrl}/branding/logo?v=${encodeURIComponent(version)}` : undefined;
}

export function profilePhotoUrl(version: string | null) {
  return version ? `${baseUrl}/profil/foto?v=${encodeURIComponent(version)}` : undefined;
}

export type User = { id: number; nama: string; role: 'admin' | 'kader' | 'bidan' | 'user'; photo_version?: string | null };
export type Child = { id: number; nama: string; tanggal_lahir: string };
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

export async function request<T>(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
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
    const data = await response.json().catch(() => null);
    if (response.status >= 500 || (response.ok && !data)) {
      throw new ApiUnavailable('Server Posyandu sedang tidak dapat memproses permintaan.');
    }
    if (!response.ok) throw new ApiError(response.status, data?.error ?? 'Respons server tidak dapat diproses.');
    return data as T;
  } catch (error) {
    if (error instanceof ApiError || error instanceof ApiUnavailable) throw error;
    throw new ApiUnavailable('Tidak dapat terhubung ke server Posyandu.');
  } finally {
    clearTimeout(timeout);
  }
}
