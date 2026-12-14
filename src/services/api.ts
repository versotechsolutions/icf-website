/** Requests to the ICF API (see docs/phase2-backend.md). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** One message per form field the API did not accept. */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.error?.message ?? 'The request could not be completed. Please try again.', body?.error?.fields);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

type Params = Record<string, string | number | undefined>;

/** GET /api/<path>. Empty parameters are left out of the address. */
export function apiGet<T>(path: string, params: Params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') query.set(key, String(value));
  return request<T>(`${path}${query.size ? `?${query}` : ''}`);
}

const send = <T>(method: string, path: string, body: unknown) =>
  request<T>(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const apiPost = <T>(path: string, body: unknown) => send<T>('POST', path, body);
export const apiPut = <T>(path: string, body: unknown) => send<T>('PUT', path, body);
export const apiDelete = <T>(path: string) => request<T>(path, { method: 'DELETE' });
export const apiPatch = <T>(path: string, body: unknown) => send<T>('PATCH', path, body);
