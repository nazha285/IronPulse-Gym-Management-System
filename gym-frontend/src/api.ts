const BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'
export const TOKEN_KEY = 'gym_token'
export const USER_KEY = 'gym_user'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  },
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Cannot reach the server. Is the back end running?')
  }

  if (res.status === 401 && token) {
    // expired or invalid login: go back to the login page
    tokenStore.clear()
    window.location.assign('/login')
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const d = data?.detail
    if (typeof d === 'string') throw new Error(d)
    if (Array.isArray(d)) throw new Error(d.map((x: { msg: string }) => x.msg).join(', '))
    throw new Error('Request failed')
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
}
