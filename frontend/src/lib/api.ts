export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5080').replace(/\/$/, '')

const TOKEN_KEY = 'admin_token'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

const CUSTOMER_KEY = 'customer_token'
export const getCustomerToken = () => localStorage.getItem(CUSTOMER_KEY)
export const setCustomerToken = (t: string | null) => (t ? localStorage.setItem(CUSTOMER_KEY, t) : localStorage.removeItem(CUSTOMER_KEY))

async function request<T>(method: string, path: string, body?: unknown, auth = false): Promise<T> {
  const headers: Record<string, string> = {}
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`
  const customer = !auth && getCustomerToken()
  if (customer) headers.Authorization = `Bearer ${customer}`
  let res: Response
  try {
    res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) })
  } catch {
    throw new Error('Cannot reach the server. Please check your connection.')
  }
  if (res.status === 401 && auth) { setToken(null); window.dispatchEvent(new Event('admin-logout')) }
  if (res.status === 401 && customer) setCustomerToken(null)
  if (!res.ok) {
    let msg = res.status === 401 ? 'Please sign in again.' : `Request failed (${res.status})`
    try { const j = await res.json(); if (j?.message) msg = j.message; else if (j?.errors) msg = Object.values(j.errors).flat().join(' ') } catch { /* ignore */ }
    throw new Error(msg)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

export const api = {
  get: <T,>(p: string) => request<T>('GET', p),
  post: <T,>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
}
export const adminApi = {
  get: <T,>(p: string) => request<T>('GET', p, undefined, true),
  post: <T,>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}, true),
  put: <T,>(p: string, b: unknown) => request<T>('PUT', p, b, true),
  patch: <T,>(p: string) => request<T>('PATCH', p, {}, true),
  del: (p: string) => request<void>('DELETE', p, undefined, true),
  upload: async (file: File) => {
    const fd = new FormData(); fd.append('file', file)
    return (await request<{ url: string }>('POST', '/admin/upload', fd, true)).url
  },
}

/** Resolve an image URL: absolute URLs are kept; "/uploads/x.jpg" is served by the API. */
export const img = (url?: string | null) => (!url ? null : /^https?:\/\//.test(url) ? url : `${API_BASE}${url}`)

export const qs = (o: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams()
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== null && v !== '' && p.set(k, String(v)))
  const s = p.toString()
  return s ? `?${s}` : ''
}
