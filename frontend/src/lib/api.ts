export type Role = 'admin' | 'agent' | 'user';
export interface User { id: number; name: string; email: string; role: Role; phone?: string | null; is_active?: number; created_at?: string; listings?: number }
export interface Property {
  id: number; slug: string; title: string; description: string;
  listing_type: 'buy' | 'rent'; property_type: string; status: string;
  price: number; city: string; area: string; address: string;
  bedrooms: number; bathrooms: number; area_sqft: number; featured: boolean;
  owner_id: number; owner_name?: string; agent_name?: string; agent_email?: string; agent_phone?: string;
  images: { url: string; alt: string }[]; features: string[];
  is_favorite?: boolean; similar?: Property[]; created_at: string;
}
export interface Inquiry {
  id: number; property_id: number | null; property_title?: string; property_slug?: string;
  name: string; email: string; phone?: string; message: string; status: string; created_at: string;
}
export interface Paged<T> { data: T[]; page: number; limit: number; total: number; pages: number }

const BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';
export const getToken = () => localStorage.getItem('keyhaven_token');
export const setToken = (t: string | null) => (t ? localStorage.setItem('keyhaven_token', t) : localStorage.removeItem('keyhaven_token'));

export class ApiError extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status; } }

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running on port 8787?', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as any).error || `Request failed (${res.status})`, res.status);
  return data as T;
}

export const qs = (params: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : '';
};
