/** Requests to the ICF API (see docs/phase2-backend.md). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Params = Record<string, string | number | undefined>;

/** GET /api/<path>. Empty parameters are left out of the address. */
export async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') query.set(key, String(value));
  const res = await fetch(`/api${path}${query.size ? `?${query}` : ''}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.error?.message ?? 'The request could not be completed.');
  }
  return res.json();
}
