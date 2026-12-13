import axios from 'axios'
import { apiClient } from '../../api/apiClient'

export async function mediaUrl(kind: 'Poster' | 'Trailer', id: string, signal: AbortSignal) {
  const params = kind === 'Poster' ? { id } : { trailerId: id }
  try {
    const { data } = await apiClient.get('/api/' + kind + '/GetUrl', { params, signal })
    const raw = typeof data === 'string' ? data : data?.url ?? data?.posterUrl ?? data?.trailerUrl ?? data?.sasUrl
    if (typeof raw === 'string' && URL.canParse(raw)) {
      const url = new URL(raw)
      if (url.protocol === 'https:') return url.href
    }
  } catch (error) {
    if (!axios.isAxiosError(error) || ![404, 405].includes(error.response?.status ?? 0)) throw error
  }
  return null
}
