import { apiClient } from '../../api/apiClient'
import { candidates, published } from '../../api/publishedRoutes'
import { readSession } from '../auth/auth.session'

const roots = ['Ticket','Support','SupportTickets','SupportTicket','Tickets']
export type TicketStatus = 'open' | 'answered' | 'closed' | 'unknown'
export interface SupportTicket { id: string; subject: string; status: TicketStatus; createdAt: string | null; lastReply: string | null; messages?: TicketMessage[]; assigned: boolean }
export const STATUS_LABELS: Record<TicketStatus, string> = { open: 'Відкрито', answered: 'Є відповідь', closed: 'Закрито', unknown: 'Статус не вказано' }
const str = (v: unknown) => typeof v === 'string' ? v.trim() : ''
function readStatus(v: unknown): TicketStatus {
  const t = str(v).toLowerCase()
  if (['closed','resolved','закрито','закрите'].includes(t)) return 'closed'
  if (['answered','replied','відповіли','є відповідь'].includes(t)) return 'answered'
  if (['open','opened','new','pending','inprogress','відкрито','нове'].includes(t)) return 'open'
  return 'unknown'
}
function ticket(raw: unknown): SupportTicket {
  if (!raw || typeof raw !== 'object') throw new Error('Не вдалося прочитати звернення.')
  const r = raw as Record<string, unknown>, id = r.id ?? r.ticketId
  if ((typeof id !== 'string' && typeof id !== 'number') || !String(id).trim()) throw new Error('У зверненні відсутній ID.')
  const date = str(r.createdAt ?? r.createdDate)
  const messages = Array.isArray(r.messages) && r.messages.length ? r.messages.map(message) : undefined
  const replies = Array.isArray(r.messages) ? r.messages.filter(m => m && (m.isOperator === true || ['operator','support','agent'].includes(str(m.senderRole).toLowerCase()))) : []
  const latest = replies.at(-1)
  return { id: String(id), subject: str(r.subject ?? r.topic ?? r.title) || 'Без теми', messages, assigned: Boolean(r.operatorId ?? r.assignedTo ?? r.acceptedAt ?? latest),
    status: r.closedAt || r.isClosed === true || readStatus(r.status) === 'closed' ? 'closed' : latest || r.lastReply ? 'answered' : readStatus(r.status),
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
  if ('conversationType' in r.props) {
    const type = import.meta.env.VITE_SUPPORT_TEXT_CONVERSATION_TYPE?.trim()
    if ((!type && r.required.includes('conversationType')) || (type && !/^[012]$/.test(type))) throw new Error('Надсилання текстових звернень ще не налаштовано.')
    if (type) body.conversationType = Number(type)
  }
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
  const { data } = await apiClient.get(r.path)
  const list = Array.isArray(data) ? data : data?.items ?? data?.tickets
  if (!Array.isArray(list)) throw new Error('Сервер не повернув список звернень.')
  return list.map(ticket)
}

export interface TicketMessage { text: string; author: string; date: string | null }
export async function getTicketMessages(id: string): Promise<TicketMessage[]> {
  const token = readSession()?.accessToken
  const r = await published('get', candidates(roots, ['GetMyTicket', 'GetMyMessages', 'GetTicketMessages', 'GetMessages', 'GetTicket', '{ticketId}/messages']), 'Отримання історії звернення')
  const key = r.params.find(p => ['id', 'ticketid', 'supportticketid'].includes(p.name.toLowerCase()) && ['query', 'path'].includes(p.in))
  if (!key || r.params.some(p => p.required && p !== key)) throw new Error('Сервер використовує інший формат історії звернення.')
  unchanged(token)
  const path = key.in === 'path' ? r.path.replace('{' + key.name + '}', encodeURIComponent(id)) : r.path
  const { data } = await apiClient.get(path, { params: key.in === 'query' ? { [key.name]: id } : undefined })
  const messages: unknown = Array.isArray(data) ? data : data?.messages
  if (!Array.isArray(messages)) throw new Error('Сервер не повернув історію повідомлень.')
  return messages.map(message)
}
function message(m: Record<string, unknown>): TicketMessage {
    const text = str(m?.message ?? m?.text ?? m?.content)
    if (!text) throw new Error('Не вдалося прочитати повідомлення.')
    const author = m?.isOperator === true || ['operator', 'support', 'agent'].includes(str(m.senderRole).toLowerCase())
      ? 'Підтримка' : str(m.senderName ?? m.authorName) || 'Повідомлення'
    const date = str(m.createdAt ?? m.sentAt)
    return { text, author, date: date && Number.isFinite(Date.parse(date)) ? date : null }
}


export async function getQueue() {
  const { data } = await apiClient.get('/api/Ticket/GetOpenedTickets')
  const list = Array.isArray(data) ? data : data?.items ?? data?.tickets
  if (!Array.isArray(list)) throw new Error('Не вдалося прочитати чергу звернень.')
  return list.map(ticket) as SupportTicket[]
}
export async function answerTicket(item: SupportTicket, content: string, close = false) {
  const action = close ? 'CloseTicket' : item.assigned ? 'Responce' : 'AcceptTicket'
  const { data } = await apiClient.post('/api/Ticket/' + action + '/' + encodeURIComponent(item.id), close ? null : { content })
  if (data === false || data?.success === false) throw new Error('Зміну не підтверджено.')
}
