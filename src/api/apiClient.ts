import axios from 'axios'
import { readSession } from '../features/auth/auth.session'

const azure = 'https://cinemaproject-bcg8hrafhhcjbwad.norwayeast-01.azurewebsites.net'
const server = (import.meta.env.VITE_API_BASE_URL?.trim() || azure).replace(/\/api\/?$/i, '').replace(/\/$/, '') || '/'
export const apiBaseUrl = import.meta.env.DEV && server === azure ? '/' : server

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 50000,
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const target = new URL(apiClient.getUri(config), window.location.origin)
  const apiOrigin = new URL(apiBaseUrl, window.location.origin).origin

  if (target.origin !== apiOrigin) {
    throw new Error('Адреса запиту не належить Backend API.')
  }

  const isPublicAuth =
    /^\/api\/auth\/(?:login|register|providerauth|confirmemail|forgotpassword|resetpassword|refresh)\/?$/i.test(
      target.pathname,
    )

  if (!isPublicAuth && !config.headers.has('Authorization')) {
    const session = readSession()

    if (session) {
      config.headers.set('Authorization', `Bearer ${session.accessToken}`)
    }
  }

  return config
})
