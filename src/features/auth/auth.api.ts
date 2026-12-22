import { apiClient } from '../../api/apiClient'
import type { AuthRequest, AuthResponse } from './auth.types'
import { readSession, replaceSession } from './auth.session'
import { normalizeSession } from './normalizeSession'

export async function registerUser(values: AuthRequest): Promise<void> {

  await apiClient.post('/api/Auth/register', values)
}

export async function loginUser(
  values: { emailOrUserName: string; rememberMe: boolean; password: string },
): Promise<AuthResponse> {
  const { data } = await apiClient.post<unknown>('/api/Auth/login', values)

  return normalizeSession(data)
}

export async function loginWithGoogle(
  idToken: string,
): Promise<AuthResponse> {
  const { data } = await apiClient.post<unknown>('/api/Auth/ProviderAuth', {
    providerType: 0,
    providerToken: idToken,
  })

  return normalizeSession(data)
}

const refreshing = new Map<string, Promise<AuthResponse>>()

export async function refreshPlanSession() {
  const session = readSession()
  if (!session) throw new Error('Потрібно увійти в акаунт.')
  const key = session.refreshToken
  const current = refreshing.get(key)
  if (current) return current
  const request = apiClient.post('/api/Auth/refresh', { refreshToken: key }, { timeout: 20000 })
    .then(({data}) => {
      const updated = normalizeSession(data)
      replaceSession(session, updated)
      return updated
    })
    .finally(() => refreshing.delete(key))
  refreshing.set(key, request)
  return request
}

export async function logoutUser(session: AuthResponse): Promise<void> {
  await apiClient.post(
    '/api/Auth/logout',
    { refreshToken: session.refreshToken },
    {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
      },
    },
  )
}

export async function confirmEmail(
  email: string,
  token: string,
): Promise<AuthResponse | null> {
  const { data } = await apiClient.post<unknown>(
    '/api/Auth/ConfirmEmail',
    null,
    { params: { email, token } },
  )

  if (data == null || data === '' || (typeof data === 'string' && /^(email (?:is )?confirmed|пошту підтверджено)[.!]?$/i.test(data.trim()))) return null
  return normalizeSession(data)
}
