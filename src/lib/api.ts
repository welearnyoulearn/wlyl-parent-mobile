// Typed client for the WLYL platform's parent APIs. Types and helpers are copied
// from the web parent app (wlyl-parent-app/lib/api.ts); shapes mirror the
// platform's route code.
//
// Auth: the platform sets an httpOnly `wlyl-parent` cookie on login. React
// Native's fetch keeps cookies in the OS cookie jar (NSHTTPCookieStorage /
// OkHttp CookieJar), so sending credentials is enough; no token handling.
// ponytail: cookie auth, move to a bearer token on the platform if the native
// cookie jar ever proves unreliable (see welearnyoulearn/wlyl-parent-app#7).
import { clearRequestCache } from './request-cache'

export const API_ORIGIN = process.env.EXPO_PUBLIC_API_ORIGIN ?? 'https://wlyl-dev.vercel.app'
// Google Play requires the privacy policy to be reachable inside the app (source: site/).
export const PRIVACY_URL = 'https://wlyl.varchas.store/privacy/'
// Google Play also asks for a way to request account deletion from inside the app.
export const DELETE_ACCOUNT_URL = 'https://wlyl.varchas.store/delete-account/'
export const TERMS_URL = 'https://www.welearnyoulearn.com/terms'

export type Child = { id: number; name: string; grade: string; section: string; roll_number: string; school_id: number; has_photo?: boolean }
export type Me = {
  id: number; name: string | null; email: string | null; phone: string | null
  school_id: number; school_name: string | null; password_changed: boolean; date_of_birth?: string | null; children: Child[]
}
export type Exam = { id: number; exam_name: string; exam_type: string; exam_date: string; subjects: string[]; total_subjects: number }
export type Result = {
  id: number; exam_name: string; exam_type: string; exam_date: string
  passing_pct: number; total_obtained: number | null; total_max: number | null; parent_acknowledged: boolean
}
export type Summary = { upcoming_exams: Exam[]; released_results: Result[]; unacknowledged_count: number; attendance_pct: number | null }

export type SubjectMark = {
  subject_name: string; max_marks: number; marks_obtained: number | null; is_absent: boolean
  percentage: number | null; grade: string | null; pass: boolean | null
}
export type MarkSheet = {
  exam_id: number; exam_name: string; exam_type: string; exam_date: string; passing_pct: number; released_at: string | null
  subjects: SubjectMark[]; total_obtained: number | null; total_max: number; percentage: number | null
  grade: string | null; pass: boolean | null
  parent_acknowledged: boolean; parent_ack_name: string | null; parent_ack_at: string | null
  remarks?: Remarks | null
}
export type Remarks = { class_teacher_remark: string | null; conduct: string | null; attendance_remark: string | null; next_term_advice: string | null }

export type AttendanceDay = { date: string; morning: string | null; afternoon: string | null; status: string; title?: string }
export type AttendanceSummary = { present: number; absent: number; late: number; marked: number; attended: number; pct: number | null }
export type Attendance = {
  today: string
  month: { month: string; days: AttendanceDay[]; summary: AttendanceSummary; daysMarked: number; absentDays: number; halfDays: number }
  yearToDate: { from: string; summary: AttendanceSummary }
  trend: { month: string; summary: AttendanceSummary }[]
  upcomingHolidays: { title: string; event_date: string; end_date: string | null }[]
}
// "Full days in a row" (guide §6.2): over the month's marked days, count back from the latest
// while the day is exactly present; a late, half or absent day ends the streak.
export function attendanceStreak(days: AttendanceDay[]): number {
  const marked = days.filter(d => ['present', 'late', 'absent', 'half'].includes(d.status))
  let n = 0
  for (let i = marked.length - 1; i >= 0 && marked[i].status === 'present'; i--) n++
  return n
}

// NUMERIC columns arrive as strings from pg; use num() before doing maths.
export type FeeRow = {
  id: number; category_name: string; frequency: string; period_label: string
  amount_due: number | string; amount_paid: number | string; waiver_amount: number | string; balance: number | string
  due_date: string | null; status: 'pending' | 'paid' | 'partial' | 'overdue' | 'waived'
  source_academic_year: string | null // set when the bill was carried in from an earlier year
}
export type Payment = {
  id: number; receipt_number: string; amount: number | string; payment_mode: string
  payment_status: 'completed' | 'pending_verification' | 'rejected' | 'cancelled'; paid_date: string
  transaction_ref: string | null; rejection_reason: string | null; category_name: string; period_label: string
}
export type Waiver = { id: number; waiver_type: string; waiver_amount: number | string; reason: string; category_name: string; period_label: string }
// Unpaid bills from earlier years (or 'passout'): shown only, not in the totals, paid at the school office.
export type PriorDues = { total: number; items: { id: number; academic_year: string; category_name: string; period_label: string; balance: number | string }[] }
export type Fees = {
  ledger: FeeRow[]; payments: Payment[]; waivers: Waiver[]; prior_dues?: PriorDues
  summary: { total_due: number; total_paid: number; total_outstanding: number; carried_outstanding?: number; total_waived: number; overdue_count: number }
}
export type AcademicYear = { id: number; label: string; is_current: boolean }

// /api/announcements — notices addressed to this parent; seen/acked are this parent's own marks.
export type Announcement = {
  id: number; title: string; content: string; announcement_type: 'general' | 'circular' | 'event' | 'alert' | string
  priority: 'urgent' | 'high' | 'normal' | string; created_by_name: string | null; created_at: string
  published_at?: string; expires_at: string | null; pinned: boolean; requires_ack: boolean
  template_key: string | null; card_data: { headline?: string } | null
  translations: Partial<Record<'te' | 'hi', { title?: string; content?: string }>> | null
  seen?: boolean; acked?: boolean
}
export type CalendarEvent = { id: number; title: string; event_date: string; end_date: string | null; event_type: string; description: string | null }
export type SchoolCalendar = { events: CalendarEvent[]; weeklyOff: number[]; today: string; canEdit: boolean }
// /api/exams/calendar — class exams in from..to; exam_date can be null for an undated exam.
// Times are "HH:MM:SS". The platform strips syllabus/instructions for parents today, so they are optional.
export type CalendarExam = {
  id: number; exam_name: string; exam_type: string; exam_date: string | null; status: string; subjects: string[]; total_subjects: number
  start_time: string | null; end_time: string | null; duration_minutes: number | null; room: string | null
  syllabus?: string | null; instructions?: string | null
}

export type SyllabusTopic = {
  id: number; topic_name: string; topic_order: number; status: 'covered' | 'pending' | string
  covered_date: string | null; covered_by_name: string | null
}
// class_semester_label is the per-CLASS Semester 1/2/... grouping from the teacher's Setup
// screen (not school_chapters' own shared `semester` column) — it drives the Semester tabs.
export type SyllabusChapter = {
  school_chapter_id: number; chapter_name: string; chapter_order: number
  class_semester_label: string | null; total: number; covered: number; topics: SyllabusTopic[]
}
export type SyllabusSubject = {
  subject: string; board: string | null; total: number; covered: number; completion_pct: number; chapters: SyllabusChapter[]
  setup_completed_at: string | null; semester_mode: boolean; semester_count: number | null
}
// completion_pct is chapter-weighted on the platform (each chapter an equal share), not covered/total.
export type Syllabus = { subjects: SyllabusSubject[] }
// /api/parent/subjects?student_id= — one child's class subjects with each subject's teacher.
export type ClassSubject = { subject_name: string; teacher_name: string | null }
export type SchoolContacts = {
  subjects: ClassSubject[]
  class_teacher: { name: string; phone: string | null } | null
  school: { name: string; phone: string | null; email: string | null; address: string | null } | null
}

// /api/school/library — parents only ever get 'textbook' rows for the child's grade.
export type LibraryItem = {
  material_id: number; subject_id: number | null; subject_name: string; grade: string
  material_type: 'textbook' | 'handbook'; title: string; file_url: string; created_at: string
}
// `data` is a JSONB column (exam_id, class_id, student_id); parse it if it ever arrives as a string.
export type Notification = {
  id: number; type: string; title: string | null; message: string | null; is_read: boolean; created_at: string
  sender_name?: string | null; data?: string | Record<string, unknown> | null
}

// code: the platform's machine-readable reason — PLAN_EXPIRED, FEATURE_DISABLED or access_revoked.
// ── Daily Report, Daily Quiz, Rewards and Doubts (platform epic #430 / #450) ──
// Shapes mirror lib/parentDailyReport.ts, lib/dailyQuiz.ts, lib/quizRewards.ts and lib/studentDoubts.ts.

export type QuizDayStatus = 'no_quiz' | 'not_open_yet' | 'not_started' | 'in_progress' | 'completed' | 'completed_late' | 'missed'
// 'holiday' covers holidays and weekly offs (newer platforms); older ones never send it.
export type AttendanceDayWord = 'present' | 'absent' | 'late' | 'not_marked' | 'holiday'
// /api/parent/daily-report?student_id=&date= — a section is null when the school has that feature off.
export type DailyReport = {
  date: string; today: string
  child: { name: string; grade: string; section: string }
  attendance: AttendanceDayWord | null
  // canTakeLate: the child can still take this quiz late (inside its 7 days, not taken yet). Older platforms leave it out.
  quiz: { status: QuizDayStatus; subjects: string[]; closesAt: string | null; canTakeLate?: boolean } | null
  quizWeek: { date: string; status: QuizDayStatus }[] | null
  doubts: { waiting: number; answered: number; items: { id: number; subject: string; question: string; status: 'open' | 'explained'; askedAt: string }[] } | null
  taught: { subject: string; topic: string }[] | null
}
/** How far back the Daily Report goes (REPORT_MAX_DAYS_BACK on the platform). */
export const REPORT_MAX_DAYS_BACK = 30

export type QuizAttemptSummary = { id: number; status: 'in_progress' | 'submitted'; isLate: boolean; answered: number; total: number; correct: number | null; answersVisible: boolean }
export type QuizCard = { quizId: number; date: string; opensAt: string; closesAt: string; phase: 'upcoming' | 'open' | 'closed'; subjects: string[]; attempt: QuizAttemptSummary | null; canStartLate: boolean }
// /api/parent/quiz/today?student_id=
export type QuizToday = {
  studentName: string; today: string
  status: 'no_class' | 'grade_off' | 'out_of_season' | 'holiday' | 'quiz_day' | 'no_questions' | 'upcoming' | 'ready'
  opensAt: string | null; closesAt: string | null; seasonStart?: string; seasonEnd?: string; holiday?: string
  quiz: QuizCard | null
  /** Missed quizzes of the last 7 days that can still be taken late. */
  late: QuizCard[]
  /** Finished quizzes of the last 7 days (today excluded), newest first. */
  recent: QuizCard[]
}
export type QuizQuestion = {
  itemId: number; position: number; subject: string; topic: string | null; stem: string; options: string[]; language: string
  chosenIndex: number | null
  // Only once answers are visible:
  correctIndex?: number; explanation?: string | null; isCorrect?: boolean | null; questionId?: number
}
// /api/parent/quiz/attempts[/id] — the server never sends correct answers before the attempt is finished.
export type QuizAttempt = {
  attemptId: number; quizId: number; date: string; status: 'in_progress' | 'submitted'; isLate: boolean
  closesAt: string; answersVisible: boolean; correct: number | null; total: number; questions: QuizQuestion[]
}
// /api/parent/quiz/progress?student_id= — a parent sees their child's place, the class average and the top 3 only.
export type QuizProgress = {
  studentName: string; totalPoints: number; weekPoints: number; streak: number
  badges: { type: string; label: string; emoji: string; desc: string }[]
  week: { weekStart: string; quizzes: number; finished: number; accuracy: number | null; strongest: { subject: string; pct: number } | null; weakest: { subject: string; pct: number } | null } | null
  leaderboard: { me: { rank: number; points: number } | null; classSize: number; classAverage?: number; top: { rank: number; name: string; points: number; isMe: boolean }[] } | null
  improved: { name: string; gain: number; isMe: boolean }[] | null
  classGoal: { pct: number | null; goal: number; met: boolean; quizzes: number } | null
}
// /api/parent/doubts?student_id= — read-only for parents.
export type Doubt = {
  id: number; status: 'open' | 'explained' | 'clarified'; subject: string; topic: string | null; stem: string; options: string[]
  correctIndex: number; chosenIndex: number | null; explanation: string | null; note: string | null
  reply: string | null; repliedBy: string | null; explainedInClass: boolean; createdAt: string; explainedAt: string | null
  clarifiedAt: string | null; waitingWorkingDays: number | null
}

/** A time in India (where every school is), e.g. "8:30 am". */
export const istTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
/** A YYYY-MM-DD school date, e.g. "Mon, 3 Nov" (read as UTC so it never shifts a day). */
export const istDay = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
/** Today's date in India (YYYY-MM-DD), whatever time zone the phone is set to. India has no daylight saving. */
export const istToday = (now = new Date()) => new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10)
/** Minutes since midnight in India, for exam start times (which are school times). */
export const istMinutes = (now = new Date()) => {
  const ist = new Date(now.getTime() + 330 * 60_000)
  return ist.getUTCHours() * 60 + ist.getUTCMinutes()
}
/** Whole days from one YYYY-MM-DD date to another; negative when `to` is earlier. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86400000)
/** YYYY-MM-DD shifted by whole days. */
export const shiftDate = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message) }
}

// The session store reacts to account-wide failures (access revoked, plan expired, feature
// switched off) whichever screen's call hit them.
let errorListener: ((error: ApiError) => void) | null = null
export function onApiError(listener: (error: ApiError) => void) { errorListener = listener }

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  let timedOut = false
  const cancel = () => controller.abort()
  if (init?.signal?.aborted) cancel()
  init?.signal?.addEventListener('abort', cancel)
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, 25_000)
  try {
    const res = await fetch(`${API_ORIGIN}${path}`, {
      credentials: 'include',
      ...init,
      signal: controller.signal,
      // Tells the platform this is the app, so login gives a session that lasts until the parent logs out.
      headers: { ...(init?.body ? { 'Content-Type': 'application/json' } : {}), 'x-wlyl-client': 'mobile', ...init?.headers },
    })
    const data: unknown = await res.json().catch(error => {
      if (controller.signal.aborted) throw error
      return {}
    })
    if (!res.ok) {
      if (res.status === 401) clearRequestCache(false)
      // Keep the failing route in Android logs without query strings or login data.
      console.warn(`WLYL API: ${init?.method ?? 'GET'} ${path.split('?')[0]} failed (${res.status})`)
      const body = data as { error?: string; code?: string; message?: string }
      // access_revoked arrives as the error key, with the text to show in message.
      const code = body.code ?? (body.error === 'access_revoked' ? body.error : undefined)
      const msg = (code === 'access_revoked' ? body.message : body.error) ?? `Request failed (${res.status})`
      const error = new ApiError(res.status, msg, code)
      if (code) try { errorListener?.(error) } catch { /* the caller still gets the error */ }
      throw error
    }
    // Usage pings are not data writes; they must not wipe the screens' cache every minute.
    if (init?.method && init.method.toUpperCase() !== 'GET' && !path.startsWith('/api/usage/')) {
      clearRequestCache(path.startsWith('/api/parent/auth/'))
    }
    return data as T
  } catch (error) {
    if (timedOut) throw new Error('The server is taking too long. Please pull down to try again.')
    throw error
  } finally {
    clearTimeout(timer)
    init?.signal?.removeEventListener('abort', cancel)
  }
}

export const num = (v: number | string | null | undefined) => Number(v ?? 0)
export const inr = (v: number | string | null | undefined) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num(v))
// A plain YYYY-MM-DD is a school calendar day: shown as that day, never shifted by the phone's time zone.
// A full timestamp is shown as the day it was in India.
export const calendarDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d)
  ? { date: new Date(`${d}T00:00:00Z`), timeZone: 'UTC' }
  : { date: new Date(d), timeZone: 'Asia/Kolkata' }
export const day = (d: string) => {
  const { date, timeZone } = calendarDate(d)
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone })
}
export const longDay = (d: string) => {
  const { date, timeZone } = calendarDate(d)
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone })
}
// Birthday entry: digits only, dashes added as the parent types (YYYY-MM-DD), so the number pad works on Android.
export const dobInput = (v: string) =>
  v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{4})(\d)/, '$1-$2').replace(/^(\d{4}-\d{2})(\d)/, '$1-$2')
// A real calendar date in YYYY-MM-DD (rejects 2020-02-30); age rules are the server's.
export const isoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)
// "14 May", as the web profile shows a birthday.
export const birthday = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'long' })
export const hhmm = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
// tel: wants only digits and a leading + (stored numbers may have spaces or dashes).
export const telHref = (phone: string) => `tel:${phone.trim().replace(/(?!^\+)\D/g, '')}`
export const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('')
export const PAY_MODE: Record<string, string> = { cash: 'Cash', cheque: 'Cheque', dd: 'Demand draft', online: 'UPI (app)', upi: 'UPI' }
export const EXAM_TYPE: Record<string, string> ={ unit_test: 'Unit Test', mid_term: 'Mid Term', final_exam: 'Final Exam', practical: 'Practical' }
export const titleCase = (s: string) => s.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
