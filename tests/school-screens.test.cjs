const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const babel = require('@babel/core')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

// Exercise the actual screen render functions with the deployed API contracts.
// Native presentation primitives are replaced; screen hooks and data selection run.
const root = path.resolve(__dirname, '..')
const student = { id: 1, school_id: 1, class_id: 1, grade: '6', name: 'Test child' }
const month = new Date().toISOString().slice(0, 7)
const date = `${month}-01`
const summary = { present: 5, late: 1, absent: 2, marked: 8, attended: 6, pct: 75 }
const attendance = {
  today: new Date().toISOString().slice(0, 10),
  month: { month, daysMarked: 4, absentDays: 1, halfDays: 1, summary,
    days: [{ date, status: 'half', morning: 'present', afternoon: 'absent' }] },
  yearToDate: { from: `${month.slice(0, 4)}-04-01`, summary },
  trend: [{ month, summary }], upcomingHolidays: [],
}
const calendar = { weeklyOff: [0], today: date, canEdit: false, events: [
  { id: 1, title: 'School meeting', event_date: '2099-12-01', end_date: null, event_type: 'meeting', description: null },
] }
const responses = {
  '/api/parent/child-summary': { upcoming_exams: [], released_results: [], unacknowledged_count: 0, attendance_pct: 75 },
  '/api/parent/fees': { summary: { total_outstanding: 0, overdue_count: 0 } },
  '/api/parent/attendance': attendance,
  '/api/announcements': [], '/api/school-calendar': calendar, '/api/exams/calendar': [],
}
function Primitive({ children, title, hint, label }) {
  return React.createElement('div', null, title, hint, label, children)
}
// Hooks (useColors, ...) return an empty object; everything else renders as a plain element.
const primitives = new Proxy({}, { get: (_, name) => String(name).startsWith('use') ? () => ({}) : Primitive })
let network
function compile(relative, overrides = {}) {
  const filename = path.join(root, relative)
  const source = process.env.SCREEN_TEST_REF
    ? require('node:child_process').execFileSync('git', ['show', `${process.env.SCREEN_TEST_REF}:${relative}`], { cwd: root, encoding: 'utf8' })
    : fs.readFileSync(filename, 'utf8')
  const { code } = babel.transformSync(source, {
    filename, configFile: false, babelrc: false,
    presets: [['@babel/preset-typescript', { allExtensions: true, isTSX: relative.endsWith('.tsx') }]],
    plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }], '@babel/plugin-transform-modules-commonjs'],
  })
  const mod = new Module(filename, module)
  mod.filename = filename
  mod.paths = Module._nodeModulePaths(path.dirname(filename))
  mod.require = name => Object.hasOwn(overrides, name) ? overrides[name] : /^(\.|@\/lib)\/network$/.test(name) ? network ??= compile('src/lib/network.ts') : require(name)
  mod._compile(code, filename)
  return mod.exports
}
const api = compile('src/lib/api.ts', { './request-cache': compile('src/lib/request-cache.ts') })
const t = compile('src/lib/i18n.ts', { '@/stores/session': { useSession: () => ({}) } }).TRANSLATIONS.en
const notices = compile('src/lib/notices.ts', { '@/lib/api': api, '@/lib/request-cache': compile('src/lib/request-cache.ts') })
const chatLib = compile('src/lib/chat.ts')
function render(screen, data = responses, has = f => f !== 'timetable') {
  const monthCalendar = compile('src/components/month-calendar.tsx', { '@/lib/api': api, 'react-native': primitives, 'lucide-react-native': primitives, '@/components/ui': primitives, '@/lib/i18n': { useT: () => t } })
  const session = { useSession: () => ({ student, children: [student], selectChild() {}, year: null, has }) }
  const useApi = url => ({ data: url ? data[url.split('?')[0]] : null, error: null, status: null, loading: false, refreshing: false, refresh() {} })
  const noticeUi = compile('src/components/notices.tsx', {
    'react-native': primitives, 'lucide-react-native': primitives, '@/components/ui': primitives,
    '@/lib/api': api, '@/lib/notices': notices, '@/stores/session': session, '@/lib/i18n': { useT: () => t }, '@/lib/use-api': { useApi },
  })
  const Component = compile(screen, {
    '@/components/month-calendar': monthCalendar,
    'react-native': primitives, 'lucide-react-native': primitives,
    'expo-router': { Stack: { Screen: Primitive }, Link: Primitive, useRouter: () => ({ push() {} }), useFocusEffect() {}, useIsFocused: () => true, useLocalSearchParams: () => ({}) },
    '@/lib/notices': notices, '@/components/notices': noticeUi,
    '@/components/ui': primitives, '@/components/class-loading': { ClassLoading: Primitive }, '@/components/quick-links': { QuickLinks: Primitive },
    '@/stores/session': session,
    '@/components/pay-sheet': { PaySheet: Primitive }, '@/lib/receipt': { receiptHtml() {}, shareReceipt() {} },
    '@/lib/open-url': { openUrl() {} }, '@/lib/api': api, '@/lib/books': { isDownloaded: () => false }, '@/lib/i18n': { useT: () => t },
    '@/lib/use-api': { useApi }, '@/lib/chat': chatLib,
  }).default
  return renderToStaticMarkup(React.createElement(Component))
}
test('Home renders the calendar envelope returned by dev without calling filter on an object', () => {
  assert.match(render('src/app/(tabs)/index.tsx'), /School meeting/)
})
test('Calendar renders the same event envelope without calling map on an object', () => {
  assert.match(render('src/app/calendar.tsx'), /School meeting/)
})
test('Attendance renders the four summary cards, band message and half days from the new contract', () => {
  const html = render('src/app/(tabs)/attendance.tsx')
  assert.match(html, /6 of 8 attended/)
  assert.match(html, /since 1 Apr/)
  assert.match(html, /\+ 1 half day/)
  assert.match(html, /Full days in a row/)
  assert.match(html, /1 late this month/)
  assert.match(html, /Attendance is a little low/)
  assert.match(html, /Half day/)
  // One trend point is not a trend.
  assert.doesNotMatch(html, /sessions ·|Green line/)
})
test('Attendance shows the trend with guide lines from two months, and upcoming holidays', () => {
  const two = { ...attendance, trend: [{ month: '2026-09', summary }, { month, summary }],
    upcomingHolidays: [{ title: 'Diwali', event_date: '2099-11-08', end_date: '2099-11-10' }] }
  const html = render('src/app/(tabs)/attendance.tsx', { ...responses, '/api/parent/attendance': two })
  assert.match(html, /6\/8 sessions · 75%/)
  assert.match(html, /Green line is 90%, red is 75%/)
  assert.match(html, /Diwali/)
})
test('A month with no marked sessions renders an empty state and no false percentage', () => {
  const empty = { ...attendance, month: { ...attendance.month, days: [], summary: { ...summary, marked: 0, pct: null } } }
  const html = render('src/app/(tabs)/attendance.tsx', { ...responses, '/api/parent/attendance': empty })
  assert.match(html, /No attendance marked yet/)
  assert.doesNotMatch(html, /NaN|0%/)
})

// Exam dates are India's: the screen counts days from India's today, whatever the machine's time zone.
const iso = n => new Date(Date.now() + 330 * 60_000 + n * 86_400_000).toISOString().slice(0, 10)
const exam = (id, exam_date, extra = {}) => ({ id, exam_name: `Exam ${id}`, exam_type: 'mid_term', exam_date, status: 'scheduled',
  subjects: ['Maths', 'Science', 'English'], total_subjects: 3, start_time: null, end_time: null, duration_minutes: null, room: null, ...extra })
test('Exams shows today\'s exam countdown, the next 60 days and completed exams from the calendar', () => {
  const html = render('src/app/(tabs)/exams.tsx', { ...responses, '/api/students/1/exams': [], '/api/exams/calendar': [
    exam(1, iso(0), { start_time: '00:00:00', end_time: '23:59:59' }),
    exam(2, iso(10), { start_time: '09:00:00', end_time: '11:00:00', room: '12' }),
    exam(3, iso(-5)),
  ] })
  assert.match(html, /Today&#x27;s exams/)
  assert.match(html, /Exam 1 · In progress/)
  assert.match(html, /Upcoming exams: next 60 days/)
  assert.match(html, /10d/)
  assert.match(html, /9:00 am–11:00 am · 2 hours · Room 12/)
  assert.match(html, /Maths, Science \+1/)
  assert.match(html, /Completed exams/)
  assert.match(html, /Exam 3/)
})

test('Library empty state identifies the child grade instead of implying the entire library is empty', () => {
  const html = render('src/app/library.tsx', { '/api/school/library': [] })
  assert.match(html, /No textbooks for Grade 6/)
  assert.match(html, /school has not assigned textbooks for this grade/)
})
test('Library renders assigned textbooks', () => {
  const html = render('src/app/library.tsx', { '/api/school/library': [{ material_id: 1, grade: '6', subject_name: 'Mathematics', material_type: 'textbook', title: 'Grade 6 Mathematics', created_at: '2026-01-01' }] })
  assert.match(html, /Grade 6 Mathematics/)
  assert.doesNotMatch(html, /No textbooks/)
})

const notice = (id, extra = {}) => ({ id, title: `Notice ${id}`, content: 'Body', announcement_type: 'general', priority: 'normal', created_by_name: 'Principal',
  created_at: '2026-10-01T00:00:00Z', expires_at: null, pinned: false, requires_ack: false, template_key: null, card_data: null, translations: null, seen: true, acked: false, ...extra })
test('Home shows the contact card with call buttons, and hides it without contact data', () => {
  const subjects = { subjects: [], class_teacher: { name: 'Ms. Devi', phone: '98 480-22' }, school: { name: 'ABC School', phone: null, email: null, address: 'Main Road, Guntur' } }
  const html = render('src/app/(tabs)/index.tsx', { ...responses, '/api/parent/subjects': subjects })
  assert.match(html, /Contact &amp; Support/)
  assert.match(html, /Ms\. Devi.*Class teacher/)
  assert.match(html, /ABC School.*School administration.*Main Road, Guntur/)
  assert.doesNotMatch(render('src/app/(tabs)/index.tsx'), /Contact &amp; Support/)
})
test('Home lists the latest 4 notices with badges and pops up a new one (last 14 days)', () => {
  const recent = new Date(Date.now() - 86_400_000).toISOString()
  const list = [notice(1, { seen: false, priority: 'urgent', created_at: recent, published_at: recent }), notice(2, { requires_ack: true }), notice(3), notice(4), notice(5)]
  const html = render('src/app/(tabs)/index.tsx', { ...responses, '/api/announcements': list })
  assert.match(html, /School notices/)
  assert.match(html, /Notice 4/)
  assert.doesNotMatch(html, /Notice 5/)
  assert.match(html, /NEW/)
  assert.match(html, /Action needed/)
  assert.match(html, /Posted by Principal · /)
})

const bill = { id: 7, category_name: 'Tuition', frequency: 'monthly', period_label: 'Oct', amount_due: '5000', amount_paid: '2000', waiver_amount: '0', balance: '3000', due_date: '2026-10-10', status: 'pending', source_academic_year: '2024-25' }
const fees = {
  ledger: [bill], payments: [], waivers: [],
  prior_dues: { total: 1200, items: [{ id: 1, academic_year: '2023-24', category_name: 'Bus', period_label: 'Mar', balance: '1200' }] },
  summary: { total_due: 5000, total_paid: 2000, total_outstanding: 3000, carried_outstanding: 3000, total_waived: 0, overdue_count: 0 },
}
test('Fees shows earlier-year dues, carried bills and per-bill Pay when online payments are on', () => {
  const html = render('src/app/(tabs)/fees.tsx', { '/api/parent/fees': fees, '/api/academic-years': [] })
  assert.match(html, /₹1,200 from earlier years is still unpaid/)
  assert.match(html, /2023-24: ₹1,200/)
  assert.match(html, /carried from 2024-25/)
  assert.match(html, /incl\. ₹3,000 carried from an earlier year/)
  assert.match(html, />Pay</)
  assert.doesNotMatch(html, /Online payment isn't available/)
})
test('Fees hides every Pay control and shows the office note when online payments are off', () => {
  const html = render('src/app/(tabs)/fees.tsx', { '/api/parent/fees': fees, '/api/academic-years': [] }, f => f !== 'online-payments')
  assert.match(html, /Online payment isn&#x27;t available for this school yet/)
  assert.doesNotMatch(html, />Pay<|by UPI/)
})

const receipt = compile('src/lib/receipt.ts', { 'expo-print': {}, 'expo-sharing': {}, './api': api })
const pay = (id, ledger, amount, status = 'completed') => ({ id, receipt_number: 'RCP-001-2026-000012', amount, payment_mode: 'online', payment_status: status, paid_date: '2026-10-12', transaction_ref: '4278<b>', rejection_reason: null, category_name: ledger, period_label: 'Oct' })
test('Receipt combines every confirmed allocation under one receipt number and escapes stored text', () => {
  const payments = [pay(1, 'Tuition', '600'), pay(2, 'Bus', '400'), pay(3, 'Lab', '50', 'rejected')]
  const html = receipt.receiptHtml(payments[0], payments, { school: 'Sunrise School', student: 'Test child', className: '6-A' }, t)
  assert.match(html, /Sunrise School/)
  assert.match(html, /RCP-001-2026-000012/)
  assert.match(html, /Covers 2 bills paid together/)
  assert.match(html, /Total Paid:<\/td><td>₹1,000/)
  assert.doesNotMatch(html, /Lab/)
  assert.match(html, /4278&lt;b&gt;/)
  assert.match(html, /6-A/)
})

// Teacher Chat (platform #558/#575): read-only for a parent.
const contact = { key: '1-maths', studentId: 1, subject: 'Maths', name: 'Mrs Rao', className: null, online: false, muted: false, unread: 0,
  waitingSince: null, lastMessageAt: '2026-11-28T09:00:00Z', sessions: 2, canStart: false }
const thread = { id: 9, subject: 'Maths', title: 'Fractions homework', status: 'answered', student: 'Test child', studentId: 1, className: '6-A',
  waitingSince: null, teacher: 'Mrs Rao', lastMessageAt: '2026-11-28T09:00:00Z', unread: 0, needsReview: false }
test('Teacher chats lists the child’s teachers with subject and number of doubts', () => {
  const html = render('src/app/teacher-chat.tsx', { '/api/parent/chat': { contacts: [contact], threads: [thread] } })
  assert.match(html, /Test(&#x27;|')s teachers/)
  assert.match(html, /Mrs Rao/)
  assert.match(html, /Maths/)
  assert.match(html, /2 doubts/)
})
test('A chat shows both sides read only, a removed message, a hidden one, and the report button', () => {
  const view = { thread, canSend: false, closedReason: null,
    cursors: { student: { deliveredId: 3, readId: 3 }, teacher: { deliveredId: 2, readId: 1 } },
    messages: [
      { id: 1, sender: 'student', senderName: 'Test child', body: 'How do I add fractions?', at: '2026-11-28T08:00:00Z', hidden: false, flag: null, clientMessageId: 'a' },
      { id: 2, sender: 'teacher', senderName: 'Mrs Rao', body: 'Make the bottoms the same first.', at: '2026-11-28T08:30:00Z', hidden: true, flag: null, clientMessageId: 'b' },
      { id: 3, sender: 'teacher', senderName: 'Mrs Rao', body: null, at: '2026-11-28T08:40:00Z', hidden: true, flag: null, clientMessageId: 'c' },
    ] }
  const html = render('src/app/chat/[id].tsx', { '/api/parent/chat/undefined': view })
  assert.match(html, /Fractions homework/)
  assert.match(html, /Test child with Mrs Rao/)
  assert.match(html, /You can read this chat/)
  assert.match(html, /How do I add fractions\?/)
  assert.match(html, /Hidden from your child and the teacher/)
  assert.match(html, /Removed by the school/)
  assert.match(html, /Report to school/)
})

// Student Search (platform #538): consent first, then history.
const search = (over = {}) => ({ enabled: true, aiEnabled: true, keepDays: 30, consent: null, searches: [], ...over })
test('Search asks for the parent’s consent with a confirmation before turning on', () => {
  const html = render('src/app/child-search.tsx', { '/api/parent/search': search() })
  assert.match(html, /saved for 30 days/)
  assert.match(html, /Turned off/)
  assert.match(html, /I am 18 or older/)
  assert.match(html, /I agree, turn search on/)
  assert.doesNotMatch(html, /Google AI answer button/)
})
test('With consent, Search shows the AI button choice and the history with its flags', () => {
  const html = render('src/app/child-search.tsx', { '/api/parent/search': search({
    consent: { granted: true, ai: false, decidedAt: '2026-11-20T10:00:00Z' },
    searches: [
      { id: 1, query: 'photosynthesis', flag: null, at: '2026-11-27T10:00:00Z', aiOpenedAt: '2026-11-27T10:01:00Z' },
      { id: 2, query: 'something unsafe', flag: 'danger', at: '2026-11-27T11:00:00Z', aiOpenedAt: null },
    ] }) })
  assert.match(html, /Turned on/)
  assert.match(html, /Turn search off/)
  assert.match(html, /Google AI answer button/)
  assert.match(html, /photosynthesis/)
  assert.match(html, /Opened Google AI answer/)
  assert.match(html, /Stopped: unsafe topic/)
  assert.match(html, /Delete history/)
})
test('Search says so when the school has it switched off', () => {
  assert.match(render('src/app/child-search.tsx', { '/api/parent/search': search({ enabled: false }) }), /Your school has not turned this feature on/)
})
