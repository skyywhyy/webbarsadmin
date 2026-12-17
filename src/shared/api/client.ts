const tokenKey = 'webbarsadmin:access-token'

export function getToken() {
  return sessionStorage.getItem(tokenKey)
}

export function setToken(token: string) {
  sessionStorage.setItem(tokenKey, token)
}

export function clearToken() {
  sessionStorage.removeItem(tokenKey)
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function describeLoadError(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Не удалось обработать ответ сервера.'
}

async function responseDetail(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('json')) {
      const body: unknown = await response.json()
      if (body && typeof body === 'object') {
        const detail = (body as Record<string, unknown>).detail ?? (body as Record<string, unknown>).message
        if (typeof detail === 'string') return detail.slice(0, 300)
        if (Array.isArray(detail)) return detail.map((item: unknown) => {
          if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).msg === 'string') return (item as Record<string, string>).msg
          return ''
        }).filter(Boolean).join('; ').slice(0, 300)
      }
    } else if (contentType.includes('text/plain')) {
      return (await response.text()).trim().slice(0, 300)
    }
  } catch { /* Response body is optional or malformed. */ }
  return ''
}

export async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = getToken()
  if (authenticated && token) headers.set('Authorization', 'Bearer ' + token)

  const endpoint = '/api' + path.split('?')[0]
  let response: Response
  try {
    response = await fetch('/api' + path, { ...options, headers })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError(0, `Нет соединения с сервером (${endpoint}). Проверьте сеть и доступность API.`)
  }
  if (!response.ok) {
    if (response.status === 401 && authenticated) {
      clearToken()
      window.location.assign('/login')
    }
    const detail = await responseDetail(response)
    throw new ApiError(response.status, `HTTP ${response.status} · ${endpoint}${detail ? ' · ' + detail : ''}`)
  }
  if (response.status === 204) return undefined as T
  try {
    return await response.json() as T
  } catch {
    throw new ApiError(response.status, `Некорректный JSON в ответе (${endpoint}, HTTP ${response.status}).`)
  }
}
