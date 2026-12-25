// WLYL Help: how-to guides, a help chat that answers from them, and support tickets to the WLYL team.
// Same screens and APIs as the website's WLYL Help tab (/api/help/*, /api/support/tickets). The student, parent and
// teacher apps share this file; only src/app/help.tsx (the page frame) and src/lib/help-copy.ts (the words) differ.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { Pressable, TextInput, View, type TextInputProps } from 'react-native'
import { router, useFocusEffect, type Href } from 'expo-router'
import { BookOpen, ChevronRight, CircleCheck, Flag, MessageCircleQuestion, Search, Send, Ticket as TicketIcon } from 'lucide-react-native'
import { create } from 'zustand'
import { Button, FONTS, Text, useColors, useFriendlyError } from '@/components/ui'
import { api } from '@/lib/api'
import { plainText } from '@/lib/network'
import { useApi } from '@/lib/use-api'
import { categories, matchGuides, type Category, type HelpCopy, type HelpRole, type Status } from '@/lib/help-copy'

export type HelpParams = { view?: string; id?: string }
type Shell = ComponentType<{ title: string; testID: string; children: ReactNode; refreshing?: boolean; onRefresh?: () => void }>
type Props = { role: HelpRole; params: HelpParams; copy: HelpCopy; Shell: Shell }
type View1 = Omit<Props, 'params'>

type Guide = { slug: string; title: string; summary: string; keywords: string }
type Turn = {
  id: number; q: string; loading: boolean; failed: boolean; answer: string | null
  steps: { slug: string; title: string; text: string } | null; support: string | null; guides: { slug: string; title: string }[]
}
type Summary = { id: number; no: string; subject: string; category: Category; status: Status; created_at: string; updated_at: string }
type Detail = Summary & { description: string; messages: { id: number; from: 'user' | 'support'; name: string; body: string; created_at: string }[] }

const post = <T,>(path: string, body: object) => api<T>(path, { method: 'POST', body: JSON.stringify(body) })
const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? plainText(e.message) : fallback)
const when = (iso: string) => {
  const d = new Date(iso)
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}
const go = (params: HelpParams, replace = false) => {
  const href = { pathname: '/help', params } as unknown as Href
  if (replace) router.replace(href)
  else router.push(href)
}

// Kept while Help is open, so a look at a guide does not lose the chat, and the ticket can carry it.
const useChat = create<{ turns: Turn[]; add: (t: Turn) => void; set: (id: number, t: Partial<Turn>) => void; clear: () => void }>(set => ({
  turns: [],
  add: t => set(s => ({ turns: [...s.turns, t] })),
  set: (id, t) => set(s => ({ turns: s.turns.map(x => (x.id === id ? { ...x, ...t } : x)) })),
  clear: () => set({ turns: [] }),
}))

async function ask(role: HelpRole, q: string) {
  const { turns, add, set } = useChat.getState()
  const id = Date.now()
  add({ id, q, loading: true, failed: false, answer: null, steps: null, support: null, guides: [] })
  try {
    set(id, { loading: false, ...(await post<Partial<Turn>>('/api/help/ask', { q, role, previous: turns.at(-1)?.q })) })
  } catch {
    set(id, { loading: false, failed: true })
  }
}

export function WlylHelp({ params, ...p }: Props) {
  if (params.view === 'chat') return <Chat {...p} />
  if (params.view === 'guide' && params.id) return <GuidePage {...p} slug={params.id} />
  if (params.view === 'tickets') return <Tickets {...p} />
  if (params.view === 'new') return <NewTicket {...p} />
  if (params.view === 'ticket' && params.id) return <TicketPage {...p} id={params.id} />
  return <Home {...p} />
}

// ── Small parts ─────────────────────────────────────────────────────────────
function Panel({ children, className = '', testID }: { children: ReactNode; className?: string; testID?: string }) {
  return <View testID={testID} className={`rounded-2xl border border-border bg-card p-4 ${className}`}>{children}</View>
}
function Line({ title, sub, icon, onPress, testID, right }: { title: string; sub?: string; icon?: ReactNode; onPress: () => void; testID: string; right?: ReactNode }) {
  const c = useColors()
  return (
    <Pressable onPress={onPress} testID={testID} accessibilityRole="button" className="min-h-[56px] flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 active:bg-muted">
      {icon}
      <View className="flex-1 gap-0.5"><Text className="text-[15.5px] font-bold text-foreground">{title}</Text>{sub ? <Text className="text-[13.5px] leading-5 text-muted-foreground">{sub}</Text> : null}</View>
      {right ?? <ChevronRight size={18} color={c.subtle} />}
    </Pressable>
  )
}
function Input({ label, hint, tall = false, ...rest }: TextInputProps & { label: string; hint?: string; tall?: boolean; testID: string }) {
  const c = useColors()
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-bold text-foreground">{label}</Text>
      <TextInput accessibilityLabel={label} multiline={tall} textAlignVertical={tall ? 'top' : 'center'} placeholderTextColor={c.subtle} maxFontSizeMultiplier={1.5} {...rest}
        style={{ minHeight: tall ? 120 : 50, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, color: c.foreground, paddingHorizontal: 14, paddingVertical: 12, fontFamily: FONTS.medium, fontSize: 16 }} />
      {hint ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{hint}</Text> : null}
    </View>
  )
}
const Problem = ({ text, testID }: { text: string; testID?: string }) => <View accessibilityRole="alert" testID={testID}><Panel><Text className="text-[15px] leading-[22px] text-foreground">{useFriendlyError()(text)}</Text></Panel></View>
const Busy = ({ text }: { text: string }) => <View className="items-center py-10"><Text className="text-[15px] text-muted-foreground">{text}</Text></View>
const Badge = ({ text, testID }: { text: string; testID?: string }) => <View className="self-start rounded-full bg-primary-soft px-2.5 py-1"><Text testID={testID} className="text-[12.5px] font-bold text-primary">{text}</Text></View>

// ── Home: search the guides, ask, or see tickets ────────────────────────────
function Home({ role, copy, Shell }: View1) {
  const c = useColors()
  const [q, setQ] = useState('')
  const { data, error, loading, refreshing, refresh } = useApi<{ guides: Guide[] }>(`/api/help/guides?role=${role}`)
  const clear = useChat(s => s.clear)
  useEffect(() => clear, [clear]) // Leaving Help forgets the chat.
  const guides = useMemo(() => matchGuides(data?.guides ?? [], q), [data, q])
  const send = () => { const text = q.trim(); if (text.length >= 3) void ask(role, text); go({ view: 'chat' }) }
  return (
    <Shell title={copy.title} testID="help-screen" refreshing={refreshing} onRefresh={refresh}>
      <View className="gap-3">
        <Input label={copy.searchLabel} value={q} onChangeText={setQ} maxLength={200} placeholder={copy.searchHint} returnKeyType="search" onSubmitEditing={send} testID="help-search" />
        <Button label={copy.ask} icon={MessageCircleQuestion} onPress={send} testID="help-ask" />
      </View>
      <View className="gap-2.5">
        <Line title={copy.myTickets} sub={copy.myTicketsHint} icon={<TicketIcon size={22} color={c.primary} />} onPress={() => go({ view: 'tickets' })} testID="help-tickets-link" />
      </View>
      <View className="gap-2.5">
        <Text accessibilityRole="header" className="text-lg font-extrabold text-foreground">{copy.guides}</Text>
        {copy.guidesNote ? <Text className="text-[13.5px] text-muted-foreground">{copy.guidesNote}</Text> : null}
        {loading ? <Busy text={copy.loading} /> : error && !data ? <><Problem text={error} testID="help-error" /><Button label={copy.retry} variant="outline" onPress={refresh} testID="help-retry" /></>
          : guides.length ? guides.map(g => <Line key={g.slug} title={g.title} sub={g.summary} icon={<BookOpen size={20} color={c.primary} />} onPress={() => go({ view: 'guide', id: g.slug })} testID={`help-guide-${g.slug}`} />)
          : <Panel><View className="flex-row items-center gap-2"><Search size={18} color={c.subtle} /><Text className="flex-1 text-[15px] text-muted-foreground">{copy.noGuides}</Text></View></Panel>}
      </View>
    </Shell>
  )
}

function GuidePage({ slug, copy, Shell }: View1 & { slug: string }) {
  const { data, error, loading, refresh } = useApi<{ guide: Guide & { steps: { text: string }[] } }>(`/api/help/guides/${encodeURIComponent(slug)}`)
  const g = data?.guide
  return (
    <Shell title={copy.guide} testID="help-guide">
      {loading ? <Busy text={copy.loading} /> : !g ? <><Problem text={error ?? copy.failed} /><Button label={copy.retry} variant="outline" onPress={refresh} testID="help-guide-retry" /></> : (
        <>
          <View className="gap-1.5"><Text accessibilityRole="header" className="text-xl font-extrabold leading-7 text-foreground">{g.title}</Text><Text className="text-[15.5px] leading-6 text-muted-foreground">{g.summary}</Text></View>
          <View className="gap-2.5" testID="help-steps">
            {g.steps.map((s, i) => (
              <Panel key={i} className="flex-row gap-3">
                <View className="size-7 items-center justify-center rounded-full bg-primary-soft"><Text className="text-sm font-extrabold text-primary">{i + 1}</Text></View>
                <Text className="flex-1 text-[15.5px] leading-6 text-foreground">{s.text}</Text>
              </Panel>
            ))}
          </View>
          <Button label={copy.stillStuck} variant="outline" icon={TicketIcon} onPress={() => go({ view: 'new' })} testID="help-guide-ticket" />
        </>
      )}
    </Shell>
  )
}

// ── Help chat ───────────────────────────────────────────────────────────────
function Chat({ role, copy, Shell }: View1) {
  const c = useColors()
  const turns = useChat(s => s.turns)
  const [text, setText] = useState('')
  const [solved, setSolved] = useState<number | null>(null)
  const last = turns.at(-1)
  const send = () => { const q = text.trim(); if (q.length < 3 || last?.loading) return; setText(''); void ask(role, q) }
  return (
    <Shell title={copy.chatTitle} testID="help-chat">
      <View className="gap-3">
        <Panel><Text className="text-[15.5px] leading-6 text-foreground">{copy.hello}</Text></Panel>
        {turns.map(t => (
          <View key={t.id} className="gap-3">
            <View className="max-w-[88%] self-end rounded-2xl bg-primary px-4 py-3"><Text className="text-[15.5px] leading-6 text-primary-foreground">{t.q}</Text></View>
            <Panel testID="help-answer">
              {t.steps && !t.answer && !t.support && !t.loading ? <Text className="mb-1 text-[15.5px] font-extrabold text-foreground">{t.steps.title}</Text> : null}
              <Text accessibilityLiveRegion="polite" className="text-[15.5px] leading-6 text-foreground">
                {t.loading ? copy.thinking : t.support ?? t.answer ?? t.steps?.text ?? (t.failed ? copy.failed : copy.noAnswer)}
              </Text>
              {t.guides.map(g => (
                <Pressable key={g.slug} onPress={() => go({ view: 'guide', id: g.slug })} testID={`help-answer-${g.slug}`} accessibilityRole="link" className="min-h-[44px] flex-row items-center gap-1.5 active:opacity-60">
                  <BookOpen size={16} color={c.primary} /><Text className="flex-1 text-[14.5px] font-bold text-primary">{g.title}</Text>
                </Pressable>
              ))}
              {t.answer ? <ReportAnswer role={role} turn={t} copy={copy} /> : null}
            </Panel>
          </View>
        ))}
        {last && !last.loading && !last.support ? (
          solved === last.id ? <Text testID="help-solved" className="text-[15px] font-bold text-primary">{copy.glad}</Text> : (
            <View className="gap-2">
              <Text className="text-[15px] text-muted-foreground">{copy.didSolve}</Text>
              <Button label={copy.yes} variant="outline" icon={CircleCheck} onPress={() => setSolved(last.id)} testID="help-yes" />
              <Button label={copy.noTicket} variant="outline" icon={TicketIcon} onPress={() => go({ view: 'new' })} testID="help-no" />
            </View>
          )
        ) : null}
        <Input label={copy.yourQuestion} value={text} onChangeText={setText} maxLength={200} returnKeyType="send" onSubmitEditing={send} testID="help-chat-input" hint={copy.chatNote} />
        <Button label={copy.send} icon={Send} disabled={text.trim().length < 3 || !!last?.loading} onPress={send} testID="help-chat-send" />
      </View>
    </Shell>
  )
}

/** Google Play's AI-generated content policy: a wrong or harmful answer can be reported without leaving the app. */
function ReportAnswer({ role, turn, copy }: { role: HelpRole; turn: Turn; copy: HelpCopy }) {
  const c = useColors()
  const [state, setState] = useState<'idle' | 'choose' | 'sent' | 'failed'>('idle')
  const send = (reason: string) => void post('/api/help/report', { role, question: turn.q, answer: turn.answer, reason }).then(() => setState('sent'), () => setState('failed'))
  if (state === 'sent') return <Text className="mt-2 text-[13.5px] text-muted-foreground">{copy.reportThanks}</Text>
  if (state === 'idle') return (
    <Pressable onPress={() => setState('choose')} testID="help-report" accessibilityRole="button" className="mt-1 min-h-[44px] flex-row items-center gap-1.5 self-start active:opacity-60">
      <Flag size={14} color={c.mutedForeground} /><Text className="text-[13.5px] font-bold text-muted-foreground">{copy.report}</Text>
    </Pressable>
  )
  return (
    <View className="mt-2 gap-2">
      <Text className="text-[14px] text-foreground">{state === 'failed' ? copy.failed : copy.reportWhy}</Text>
      {(['wrong', 'inappropriate', 'harmful', 'other'] as const).map(r => <Button key={r} size="sm" variant="outline" label={copy.reasons[r]} onPress={() => send(r)} testID={`help-report-${r}`} />)}
    </View>
  )
}

// ── Tickets ─────────────────────────────────────────────────────────────────
/** Reloads when the person comes back to the screen (the first load is useApi's own). */
function useReloadOnReturn(refresh: () => void) {
  const first = useRef(true)
  useFocusEffect(useCallback(() => { if (first.current) first.current = false; else refresh() }, [refresh]))
}

function Tickets({ role, copy, Shell }: View1) {
  const { data, error, loading, refreshing, refresh } = useApi<{ tickets: Summary[] }>(`/api/support/tickets?role=${role}`)
  useReloadOnReturn(refresh)
  return (
    <Shell title={copy.myTickets} testID="help-tickets" refreshing={refreshing} onRefresh={refresh}>
      <Button label={copy.raise} icon={TicketIcon} onPress={() => go({ view: 'new' })} testID="ticket-new" />
      <View className="gap-2.5">
        {loading ? <Busy text={copy.loading} /> : error && !data ? <><Problem text={error} /><Button label={copy.retry} variant="outline" onPress={refresh} testID="tickets-retry" /></>
          : !data?.tickets.length ? <View testID="tickets-empty"><Problem text={copy.noTickets} /></View>
          : data.tickets.map(t => <Line key={t.id} title={t.subject} sub={`${t.no} · ${when(t.updated_at)}`} onPress={() => go({ view: 'ticket', id: String(t.id) })} testID={`ticket-${t.id}`} right={<Badge text={copy.status[t.status]} />} />)}
      </View>
    </Shell>
  )
}

function NewTicket({ role, copy, Shell }: View1) {
  const turns = useChat(s => s.turns)
  const asked = turns.filter(t => !t.loading && !t.support).slice(-10).map(t => ({ q: t.q, a: (t.answer ?? (t.steps ? `Guide: ${t.steps.title}` : '')).slice(0, 2000) }))
  const [category, setCategory] = useState<Category | null>(null)
  const [subject, setSubject] = useState((asked.at(-1)?.q ?? '').slice(0, 120))
  const [description, setDescription] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [made, setMade] = useState<Summary | null>(null)

  async function send() {
    if (!category) return setError(copy.pickCategory)
    if (subject.trim().length < 5) return setError(copy.shortTitle)
    if (description.trim().length < 10) return setError(copy.shortDescription)
    setBusy(true); setError('')
    try { setMade((await post<{ ticket: Summary }>('/api/support/tickets', { role, category, subject, description, phone, source: 'app', asked })).ticket) }
    catch (e) { setError(message(e, copy.failed)) } finally { setBusy(false) }
  }

  if (made) return (
    <Shell title={copy.raise} testID="ticket-created">
      <Panel className="items-center gap-2 py-8">
        <Text className="text-lg font-extrabold text-foreground">{copy.gotIt}</Text>
        <Text selectable testID="ticket-number" className="text-3xl font-extrabold text-primary">{made.no}</Text>
        <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">{copy.gotItHint}</Text>
      </Panel>
      <Button label={copy.seeTicket} onPress={() => go({ view: 'ticket', id: String(made.id) }, true)} testID="ticket-see" />
    </Shell>
  )
  return (
    <Shell title={copy.raise} testID="ticket-form">
      <View className="gap-2">
        <Text className="text-sm font-bold text-foreground">{copy.about}</Text>
        <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
          {categories.map(k => (
            <Pressable key={k} onPress={() => { setCategory(k); setError('') }} testID={`ticket-category-${k}`} accessibilityRole="radio" accessibilityState={{ checked: category === k }}
              className={`min-h-[44px] justify-center rounded-full border px-4 ${category === k ? 'border-primary bg-primary' : 'border-border bg-card'}`}>
              <Text className={`text-[14.5px] font-bold ${category === k ? 'text-primary-foreground' : 'text-foreground'}`}>{copy.category[k]}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Input label={copy.oneLine} value={subject} onChangeText={v => { setSubject(v); setError('') }} maxLength={120} testID="ticket-subject" />
      <Input label={copy.whatHappened} value={description} onChangeText={v => { setDescription(v); setError('') }} maxLength={3000} tall testID="ticket-description" hint={copy.whatHappenedHint} />
      {role !== 'student' ? <Input label={copy.phone} value={phone} onChangeText={setPhone} maxLength={20} keyboardType="phone-pad" testID="ticket-phone" hint={copy.phoneHint} /> : null}
      <Text className="text-[13.5px] leading-5 text-muted-foreground">{asked.length ? `${copy.chatGoes} ` : ''}{copy.noSecrets}</Text>
      {error ? <Problem text={error} testID="ticket-error" /> : null}
      <Button label={copy.sendTicket} loading={busy} onPress={() => void send()} testID="ticket-submit" />
    </Shell>
  )
}

function TicketPage({ role, id, copy, Shell }: View1 & { id: string }) {
  const path = `/api/support/tickets/${encodeURIComponent(id)}`
  const { data, error: loadError, loading, refreshing, refresh } = useApi<{ ticket: Detail }>(`${path}?role=${role}`)
  useReloadOnReturn(refresh)
  const [fresh, setFresh] = useState<{ was: Detail | undefined; now: Detail } | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // The answer to our own change is newer than the page's last load, until the next load.
  const t = fresh && fresh.was === data?.ticket ? fresh.now : data?.ticket
  async function act(body: { action: 'reply'; message: string } | { action: 'close' }) {
    setBusy(true); setError('')
    try { const now = (await post<{ ticket: Detail }>(path, { role, ...body })).ticket; setFresh({ was: data?.ticket, now }); setText('') }
    catch (e) { setError(message(e, copy.failed)) } finally { setBusy(false) }
  }
  return (
    <Shell title={t?.no ?? copy.ticket} testID="ticket-view" refreshing={refreshing} onRefresh={refresh}>
      {loading ? <Busy text={copy.loading} /> : !t ? <><Problem text={loadError ?? copy.failed} /><Button label={copy.retry} variant="outline" onPress={refresh} testID="ticket-retry" /></> : (
        <>
          <View className="gap-1.5"><Badge text={copy.status[t.status]} testID="ticket-status" /><Text accessibilityRole="header" className="text-xl font-extrabold leading-7 text-foreground">{t.subject}</Text><Text className="text-[13.5px] text-muted-foreground">{copy.category[t.category] ?? t.category} · {when(t.created_at)}</Text></View>
          <View className="gap-2.5">
            <Bubble mine name={copy.you} at={t.created_at} body={t.description} />
            {t.messages.map(m => <Bubble key={m.id} mine={m.from === 'user'} name={m.from === 'user' ? copy.you : m.name} at={m.created_at} body={m.body} />)}
          </View>
          {t.status === 'resolved' ? <Panel className="gap-3" testID="ticket-confirm"><Text className="text-base font-extrabold text-foreground">{copy.isSolved}</Text><Text className="text-[14.5px] leading-[21px] text-muted-foreground">{copy.isSolvedHint}</Text><Button label={copy.yesClose} loading={busy} onPress={() => void act({ action: 'close' })} testID="ticket-confirm-solved" /></Panel> : null}
          {error ? <Problem text={error} testID="ticket-error" /> : null}
          {t.status === 'closed' ? <Text testID="ticket-closed" className="text-[15px] leading-[22px] text-muted-foreground">{copy.closed}</Text> : (
            <View className="gap-2.5">
              <Input label={copy.addMessage} value={text} onChangeText={setText} maxLength={3000} tall editable={!busy} testID="ticket-reply" />
              <Button label={copy.send} icon={Send} disabled={!text.trim() || busy} onPress={() => void act({ action: 'reply', message: text })} testID="ticket-reply-send" />
              {t.status !== 'resolved' ? <Button label={copy.solvedClose} variant="outline" disabled={busy} onPress={() => void act({ action: 'close' })} testID="ticket-close" /> : null}
            </View>
          )}
        </>
      )}
    </Shell>
  )
}

function Bubble({ mine, name, at, body }: { mine?: boolean; name: string; at: string; body: string }) {
  return (
    <View className={`max-w-[92%] rounded-2xl px-4 py-3 ${mine ? 'self-end bg-primary-soft' : 'self-start border border-border bg-card'}`}>
      <Text className="text-[12.5px] font-bold text-muted-foreground">{name} · {when(at)}</Text>
      <Text className="mt-0.5 text-[15.5px] leading-6 text-foreground">{body}</Text>
    </View>
  )
}
