import { isAxiosError } from 'axios'
import { apiClient } from '../../api/apiClient'
import { candidates, published } from '../../api/publishedRoutes'
import { readSession } from '../auth/auth.session'

const roots = ['Ticket','Support','SupportTickets','SupportTicket','Tickets']
export type TicketStatus = 'open' | 'answered' | 'closed' | 'unknown'
export interface SupportTicket { id: string; subject: string; status: TicketStatus; createdAt: string | null; lastReply: string | null; messages: TicketMessage[]; assigned: boolean }
export const STATUS_LABELS: Record<TicketStatus, string> = { open: 'Відкрито', answered: 'Є відповідь', closed: 'Закрито', unknown: 'Статус не вказано' }
const str = (v: unknown) => typeof v === 'string' ? v.trim() : ''
function readStatus(v: unknown): TicketStatus {
  const t = str(v).toLowerCase()
  if (['closed','resolved','закрито','закрите'].includes(t)) return 'closed'
  if (['answered','replied','відповіли','є відповідь'].includes(t)) return 'answered'
  if (['open','opened','new','pending','inprogress','відкрито','нове'].includes(t)) return 'open'
  return 'unknown'
}
function fromSupport(m: Record<string, unknown>, operatorId: unknown) {
  return m?.isOperator === true || ['operator', 'support', 'agent'].includes(str(m?.senderRole).toLowerCase())
    || (operatorId != null && m?.senderId != null && String(m.senderId) === String(operatorId))
}

function ticket(raw: unknown, open = false): SupportTicket {
  if (!raw || typeof raw !== 'object') throw new Error('Не вдалося прочитати звернення.')
  const r = raw as Record<string, unknown>, id = r.id ?? r.ticketId
  if ((typeof id !== 'string' && typeof id !== 'number') || !String(id).trim()) throw new Error('У зверненні відсутній ID.')
  const date = str(r.createdAt ?? r.createdDate)
  const operatorId = r.operatorId ?? r.assignedTo
  const rows = Array.isArray(r.messages) ? r.messages : []
  const messages = rows.map(m => message(m, operatorId))
  const latest = rows.filter(m => fromSupport(m, operatorId)).at(-1)
  const state = readStatus(r.status)
  const closed = r.closedAt || r.isClosed === true || state === 'closed'
  const answered = latest || r.lastReply || r.answer || r.response
  return { id: String(id), subject: str(r.subject ?? r.topic ?? r.title) || 'Без теми', messages, assigned: Boolean(operatorId || r.acceptedAt || latest),
    status: closed ? 'closed' : answered ? 'answered' : open && state === 'unknown' ? 'open' : state,
    createdAt: date && Number.isFinite(Date.parse(date)) ? date : null,
    lastReply: str(r.lastReply ?? r.answer ?? r.response) || str(latest?.text ?? latest?.message ?? latest?.content) || null }
}
function unchanged(t: string | undefined) { if (!t || readSession()?.accessToken !== t) throw new Error('Сесію змінено. Відкрий підтримку ще раз.') }
export async function createTicket(subject: string, message: string) {
  const token = readSession()?.accessToken
  const r = await published('post', candidates(roots, ['Create','CreateTicket','']), 'Створення звернень')
  const keys = Object.keys(r.props)
  const titleKey = keys.find(k => ['subject','topic','title'].includes(k.toLowerCase()))
  const textKey = keys.find(k => ['firstmessage','message','description','text','body','content'].includes(k.toLowerCase()))
  if (!titleKey || !textKey || r.required.some(k => k !== titleKey && k !== textKey && k !== 'conversationType') || r.params.some(p=>p.required)) throw new Error('Форма звернення на сервері має інші обов’язкові поля.')
  unchanged(token)
  const body: Record<string, string | number> = { [titleKey]: subject, [textKey]: message }
  if ('conversationType' in r.props) body.conversationType = 0
  const { data, status } = await apiClient.post(r.path, body)
  const object = data && typeof data === 'object' ? data : null
  if (object?.error || object?.errors || object?.success === false || data === false) throw new Error('Сервер відхилив звернення.')
  if ((data == null || data === '') && [200,201,202,204].includes(status)) return
  if (object && (object.id != null || object.ticketId != null || object.success === true)) return
  if (data === true || (typeof data === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(data))) return
  throw new Error('Не вдалося підтвердити створення звернення. Онови список перед повторним надсиланням.')
}
export async function getMyTickets(): Promise<SupportTicket[]> {
  const token = readSession()?.accessToken
  const r = await published('get', candidates(roots, ['GetTicketByUserId','GetMy','GetMyTickets','GetMine','MyTickets','My','Mine','me']), 'Отримання власних звернень')
  if (r.params.some(p => p.required)) throw new Error('Формат списку звернень відрізняється.')
  unchanged(token)
  const { data, status } = await apiClient.get(r.path).catch((error: unknown) => {
    if (r.path !== '/api/Ticket/GetTicketByUserId' || !isAxiosError(error) || error.response?.status !== 404) throw error
    const body = error.response.data
    const reason = typeof body === 'string' ? body : body?.message ?? body?.title
    if (body == null || body === '' || str(reason).toLowerCase() === 'not found') return error.response
    throw error
  })
  unchanged(token)
  if (status === 404) return []
  if (status === 204 || data == null || data === '') return []
  const list = Array.isArray(data) ? data : data.items ?? data.tickets
  if (Array.isArray(list)) return list.map(item => ticket(item))
  const current = data.ticket === undefined ? data : data.ticket
  return current === null ? [] : [ticket(current, true)]
}

export interface TicketMessage { text: string; author: string; date: string | null }
function message(m: Record<string, unknown>, operatorId: unknown): TicketMessage {
  const text = str(m?.message ?? m?.text ?? m?.content)
  if (!text) throw new Error('Не вдалося прочитати повідомлення.')
  const author = fromSupport(m, operatorId) ? 'Підтримка' : str(m.senderName ?? m.authorName) || 'Повідомлення'
  const date = str(m.createdAt ?? m.sentAt)
  return { text, author, date: date && Number.isFinite(Date.parse(date)) ? date : null }
}

export async function getQueue() {
  const { data } = await apiClient.get('/api/Ticket/GetOpenedTickets')
  const list = Array.isArray(data) ? data : data?.items ?? data?.tickets
  if (!Array.isArray(list)) throw new Error('Не вдалося прочитати чергу звернень.')
  return list.map(item => ticket(item, true))
}
export async function answerTicket(item: SupportTicket, content: string, close = false) {
  const action = close ? 'CloseTicket' : item.assigned ? 'Responce' : 'AcceptTicket'
  const { data } = await apiClient.post('/api/Ticket/' + action + '/' + encodeURIComponent(item.id), close ? null : { content })
  if (data === false || data?.success === false) throw new Error('Зміну не підтверджено.')
}
