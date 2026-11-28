import { useCallback, useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { Check, CheckCheck, Flag, MessageCircle } from 'lucide-react-native'
import { useSession } from '@/stores/session'
import { useApi } from '@/lib/use-api'
import { api } from '@/lib/api'
import { REPORT_MAX, REPORT_MIN, STATUS_TONE, chatWhen, parentTick, type ChatMessage, type ChatView, type Tick } from '@/lib/chat'
import { Alert, Button, Chip, Empty, ErrorState, Panel, Screen, ScreenSkeleton, Sheet, Text, FONTS, haptic, useColors } from '@/components/ui'
import { useT } from '@/lib/i18n'

// One teacher chat, read only (platform #558): the parent sees both sides, their ticks, and messages
// the school hid (marked as hidden). "Report" sends a message, or the whole chat, to the school.
// A notification only carries the chat's id, so if it is not the selected child's chat the other
// children are tried in turn, and the one it belongs to becomes the selected child.

const POLL_MS = 20_000

function TickMark({ tick, label }: { tick: Tick; label: string }) {
  const c = useColors()
  const Icon = tick === 'sent' ? Check : CheckCheck
  return <View accessible accessibilityLabel={label}><Icon size={14} color={tick === 'read' ? c.info : c.subtle} strokeWidth={2.4} /></View>
}

function Bubble({ m, view, onReport }: { m: ChatMessage; view: ChatView; onReport: () => void }) {
  const t = useT()
  // A parent reads from their child's side: the child on the right, the teacher on the left.
  const child = m.sender === 'student'
  const tick = parentTick(m, view.cursors)
  return (
    <View className={`w-full ${child ? 'items-end' : 'items-start'}`} testID={`chat-message-${m.id}`}>
      <View className={`max-w-[85%] gap-1 rounded-2xl px-3.5 py-2.5 ${child ? 'rounded-br-md bg-primary-soft' : 'rounded-bl-md border border-border bg-card'}`}>
        <Text className="text-xs font-bold text-muted-foreground">{m.senderName}</Text>
        {m.body === null
          ? <Text className="text-[15px] italic text-muted-foreground">{t.chat.removed}</Text>
          : <Text selectable className="text-[15px] leading-[21px] text-foreground">{m.body}</Text>}
        {m.hidden && m.body !== null && <Text className="text-xs font-semibold text-danger">{t.chat.hiddenNote}</Text>}
        <View className="flex-row items-center justify-end gap-2">
          <Text className="text-[11px] text-muted-foreground">{chatWhen(m.at)}</Text>
          <TickMark tick={tick} label={t.chat.tick[tick]} />
          <Pressable onPress={onReport} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${t.chat.report}: ${m.senderName}`} testID={`chat-report-message-${m.id}`}>
            <Text className="text-[11px] font-semibold text-muted-foreground underline">{t.chat.report}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

// What worries the parent, sent to the school (3 to 500 characters).
function ReportSheet({ target, path, onClose, onSent }: { target: number | 'chat'; path: string; onClose: () => void; onSent: () => void }) {
  const t = useT()
  const c = useColors()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async () => {
    if (reason.trim().length < REPORT_MIN) { setError(t.chat.reportTooShort); return }
    setBusy(true); setError('')
    try {
      await api(path, { method: 'POST', body: JSON.stringify({ message_id: target === 'chat' ? null : target, reason: reason.trim() }) })
      haptic.success()
      onSent()
    } catch (e) {
      setError(e instanceof Error ? e.message : t.search.failed)
    } finally { setBusy(false) }
  }
  return (
    <Sheet title={t.chat.reportChat} subtitle={target === 'chat' ? t.chat.reportAboutChat : t.chat.reportAboutMessage} onClose={onClose} testID="chat-report-sheet">
      <TextInput value={reason} onChangeText={setReason} multiline maxLength={REPORT_MAX} placeholder={t.chat.reportLabel} placeholderTextColor={c.subtle}
        accessibilityLabel={t.chat.reportLabel} testID="chat-report-reason" textAlignVertical="top"
        className="min-h-28 rounded-xl border-[1.5px] border-input bg-card px-4 py-3 text-base text-foreground" style={{ fontFamily: FONTS.regular }} />
      {error ? <Alert>{error}</Alert> : null}
      <Button label={t.chat.reportSend} onPress={() => void send()} loading={busy} variant="danger" icon={Flag} testID="chat-report-send" />
    </Sheet>
  )
}

export default function ChatThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { student, children, selectChild } = useSession()
  const t = useT()
  // The selected child first, then the others; a child whose request said "not yours" is skipped.
  // Worked out on every render, so it also works when the account is still loading on a cold start.
  const [tried, setTried] = useState<number[]>([])
  const order = student ? [student, ...children.filter(k => k.id !== student.id)] : []
  const candidate = order.find(k => !tried.includes(k.id)) ?? null
  const path = candidate ? `/api/parent/chat/${id}?student_id=${candidate.id}` : null
  const { data: view, error, status, refreshing, refresh } = useApi<ChatView>(path)
  const [pulled, setPulled] = useState(false)
  const [reporting, setReporting] = useState<number | 'chat' | null>(null)
  const [notice, setNotice] = useState('')

  // Not this child's chat: try the next child.
  const notMine = status === 403 || status === 404
  const wrongChild = notMine && candidate !== null && order.some(k => k.id !== candidate.id && !tried.includes(k.id))
  if (wrongChild) setTried([...tried, candidate.id])
  // Found under another child: switch the app to that child.
  useEffect(() => { if (view && candidate && candidate.id !== student?.id) selectChild(candidate) }, [view, candidate, student?.id, selectChild])

  // New messages arrive while the chat is open; check quietly every 20 s while it is on screen
  // (no pull-to-refresh spinner for these checks).
  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => { setPulled(false); refresh() }, POLL_MS)
    return () => clearInterval(timer)
  }, [refresh, setPulled]))

  const title = view ? view.thread.subject : t.screenTitles.teacherChat
  const head = <Stack.Screen options={{ title, headerLargeTitle: false }} />

  if (!view && !wrongChild && notMine) return <>{head}<Screen><Empty icon={MessageCircle} title={t.chat.notFound} /></Screen></>
  if (error && !view && !wrongChild) return <>{head}<Screen refreshing={refreshing} onRefresh={refresh}><ErrorState message={error} onRetry={refresh} busy={refreshing} /></Screen></>
  if (!view) return <>{head}<Screen><ScreenSkeleton rows={4} /></Screen></>

  const thread = view.thread
  return (
    <>
      {head}
      <Screen refreshing={pulled && refreshing} onRefresh={() => { setPulled(true); refresh() }} testID="chat-thread">
        <Panel className="gap-2 p-4">
          <Text className="text-[17px] font-bold text-foreground">{thread.title}</Text>
          <Text className="text-[14px] text-muted-foreground">{t.chat.withTeacher(thread.student, thread.teacher)}</Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <Chip tone={STATUS_TONE[thread.status]}>{t.chat.status[thread.status]}</Chip>
            <Text className="text-xs text-muted-foreground">{chatWhen(thread.lastMessageAt)}</Text>
          </View>
        </Panel>

        <View className="rounded-xl bg-warning-soft px-4 py-3" testID="chat-visibility-notice">
          <Text className="text-[13px] leading-5 text-warning">{t.chat.readOnly}</Text>
        </View>

        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <View className="gap-3" accessibilityRole="list">
          {view.messages.map(m => <Bubble key={m.id} m={m} view={view} onReport={() => { setNotice(''); setReporting(m.id) }} />)}
        </View>

        <Button label={t.chat.reportChat} onPress={() => { setNotice(''); setReporting('chat') }} variant="outline" icon={Flag} testID="chat-report" />
      </Screen>
      {reporting !== null && candidate && (
        <ReportSheet target={reporting} path={`/api/parent/chat/${id}/report?student_id=${candidate.id}`}
          onClose={() => setReporting(null)} onSent={() => { setReporting(null); setNotice(t.chat.reportSent) }} />
      )}
    </>
  )
}
