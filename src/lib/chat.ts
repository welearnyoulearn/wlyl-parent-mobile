// Teacher Chat (platform #558, #575), parent side: the child's chats with teachers, read only.
// Shapes mirror the platform's lib/teacherChat (service.ts, contacts.ts, rules.ts) on `dev`.
// Endpoints (all need ?student_id=, and the school's `teacher-chat` feature):
//   GET  /api/parent/chat                → ChatList
//   GET  /api/parent/chat/:id            → ChatView
//   POST /api/parent/chat/:id/report     { message_id: number | null, reason }  → { reported: true }
//   GET  /api/parent/chat/alerts         → { instant }
//   PUT  /api/parent/chat/alerts         { instant }

export type ChatStatus = 'open' | 'answered' | 'closed'
export type ChatSender = 'student' | 'teacher'
export type Tick = 'sent' | 'delivered' | 'read'

export type ChatThread = {
  id: number; subject: string; title: string; status: ChatStatus; student: string; studentId: number; className: string
  waitingSince: string | null; teacher: string | null; lastMessageAt: string; unread: number; needsReview: boolean
}
export type ChatContact = {
  key: string; studentId: number; subject: string
  /** For a parent: the teacher who answers this subject. */
  name: string | null
  className: string | null; online: boolean; muted: boolean; unread: number
  waitingSince: string | null; lastMessageAt: string | null; sessions: number; canStart: boolean
}
export type ChatList = { threads: ChatThread[]; contacts: ChatContact[] }
export type ChatMessage = {
  id: number; sender: ChatSender; senderName: string
  /** null = removed by the school. A parent still gets the words of a hidden message (`hidden` is true). */
  body: string | null
  at: string; hidden: boolean; flag: string | null; clientMessageId: string
}
export type ChatCursor = { deliveredId: number; readId: number }
export type ChatView = { thread: ChatThread; messages: ChatMessage[]; cursors: Record<ChatSender, ChatCursor>; canSend: boolean; closedReason: string | null }

/** Chip colour per status: waiting amber, answered green, closed grey. */
export const STATUS_TONE: Record<ChatStatus, 'amber' | 'green' | 'muted'> = { open: 'amber', answered: 'green', closed: 'muted' }

export const REPORT_MIN = 3
export const REPORT_MAX = 500

/** The tick under a message, from how far the other side has got (platform rules.ts tickFor). */
export function tickFor(messageId: number, other: ChatCursor): Tick {
  if (messageId <= other.readId) return 'read'
  return messageId <= other.deliveredId ? 'delivered' : 'sent'
}

/** A message's tick for a parent, who sees both sides: measured against whoever did not send it. */
export const parentTick = (m: Pick<ChatMessage, 'id' | 'sender'>, cursors: Record<ChatSender, ChatCursor>): Tick =>
  tickFor(m.id, cursors[m.sender === 'student' ? 'teacher' : 'student'])

/** The doubt sessions in one contact row (same student and subject, case-insensitive), newest first as sent. */
export const sessionsOf = (list: ChatList, contact: Pick<ChatContact, 'studentId' | 'subject'>) =>
  list.threads.filter(t => t.studentId === contact.studentId && t.subject.toLowerCase() === contact.subject.toLowerCase())

export const chatWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// Student Search (platform #538): the parent's consent and the child's searches.
//   GET    /api/parent/search?student_id=  → SearchState
//   POST   /api/parent/search  { student_id, agree: true, confirmed: true } | { student_id, agree: false }
//                              { student_id, ai: true, confirmed: true }    | { student_id, ai: false }
//   DELETE /api/parent/search?student_id=  erases the saved searches
export type SearchFlag = 'support' | 'adult' | 'danger' | 'gambling' | 'personal'
export type SearchState = {
  enabled: boolean
  aiEnabled: boolean
  keepDays: number
  consent: { granted: boolean; ai: boolean; decidedAt: string } | null
  searches: { id: number; query: string; flag: SearchFlag | null; at: string; aiOpenedAt: string | null }[]
}
