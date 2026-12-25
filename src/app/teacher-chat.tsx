import { Fragment, useCallback, useEffect, useState } from 'react'
import { Switch, View } from 'react-native'
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { ChevronRight, MessageCircle, MessagesSquare } from 'lucide-react-native'
import { useSession } from '@/stores/session'
import { useApi } from '@/lib/use-api'
import { api } from '@/lib/api'
import { STATUS_TONE, chatWhen, sessionsOf, type ChatList } from '@/lib/chat'
import { Alert, Avatar, Chip, Divider, Empty, ErrorState, Panel, Row, Screen, ScreenSkeleton, Section, Text, haptic, useColors } from '@/components/ui'
import { useT } from '@/lib/i18n'

// Teacher Chats (platform #558, #575), parent side: the child's teachers, then the doubts asked of
// one teacher, then the chat itself (src/app/chat/[id].tsx). Read only, as on the web parent portal.
// `?contact=` opens one teacher's doubts, so the phone's back button returns to the list.

// "Tell me each time a teacher replies"; off means one evening summary on days with messages.
function ReplyAlerts({ studentId }: { studentId: number }) {
  const t = useT()
  const c = useColors()
  const url = `/api/parent/chat/alerts?student_id=${studentId}`
  const [instant, setInstant] = useState<boolean | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    api<{ instant: boolean }>(url).then(r => { if (live) setInstant(r.instant) }).catch(() => { if (live) setInstant(null) })
    return () => { live = false }
  }, [url])
  if (instant === null) return null
  const change = async (next: boolean) => {
    haptic.select()
    setInstant(next)
    setProblem(null)
    try { await api(url, { method: 'PUT', body: JSON.stringify({ instant: next }) }) } catch (e) { setInstant(!next); setProblem(e instanceof Error ? e.message : '') }
  }
  return (
    <View className="gap-2">
      <Panel className="flex-row items-center gap-3 p-4">
        <View className="flex-1 gap-0.5">
          <Text className="text-[15px] font-semibold text-foreground">{t.chat.alerts}</Text>
          <Text className="text-[13px] leading-5 text-muted-foreground">{t.chat.alertsHint}</Text>
        </View>
        <Switch value={instant} onValueChange={v => void change(v)} testID="chat-parent-instant" accessibilityLabel={t.chat.alerts}
          trackColor={{ true: c.primary, false: c.border }} thumbColor={c.card} />
      </Panel>
      {problem !== null && <Alert>{problem}</Alert>}
    </View>
  )
}

export default function TeacherChatScreen() {
  const { student } = useSession()
  const t = useT()
  const c = useColors()
  const { contact: contactKey } = useLocalSearchParams<{ contact?: string }>()
  const { data, error, status, refreshing, refresh } = useApi<ChatList>(student ? `/api/parent/chat?student_id=${student.id}` : null)
  // New messages may have arrived while the parent was elsewhere.
  useFocusEffect(useCallback(() => { refresh() }, [refresh]))

  const first = student?.name.split(' ')[0] ?? ''
  const contact = contactKey ? data?.contacts.find(x => x.key === contactKey) ?? null : null
  const title = contact ? (contact.name ?? t.chat.noTeacher) : t.screenTitles.teacherChat
  const head = <Stack.Screen options={{ title }} />

  if (status === 403 && !data) return <>{head}<Screen><Empty icon={MessagesSquare} title={t.chat.schoolOff} /></Screen></>
  if (error && !data) return <>{head}<Screen refreshing={refreshing} onRefresh={refresh}><ErrorState message={error} onRetry={refresh} busy={refreshing} /></Screen></>
  if (!data || !student) return <>{head}<Screen><ScreenSkeleton rows={3} /></Screen></>

  // One teacher: the doubts asked of them, each opening its chat.
  if (contactKey) {
    const sessions = contact ? sessionsOf(data, contact) : []
    return (
      <>
        {head}
        <Screen refreshing={refreshing} onRefresh={refresh} testID="chat-sessions">
          {contact && <Text className="px-1 text-[15px] text-muted-foreground" testID="chat-contact-subject">{contact.subject}</Text>}
          {sessions.length === 0 ? <Empty icon={MessageCircle} title={t.chat.sessionsEmpty} /> : (
            <Panel className="overflow-hidden">
              {sessions.map((s, i) => (
                <Fragment key={s.id}>
                  {i > 0 && <Divider inset />}
                  <Row onPress={() => router.push({ pathname: '/chat/[id]', params: { id: String(s.id) } })} testID={`chat-row-${s.id}`}
                    accessibilityLabel={`${s.title}, ${t.chat.status[s.status]}`}>
                    <View className="size-10 items-center justify-center rounded-xl bg-info-soft"><MessageCircle size={20} color={c.info} /></View>
                    <View className="flex-1 gap-1">
                      <Text className="text-[15px] font-semibold text-foreground" numberOfLines={2}>{s.title}</Text>
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Chip tone={STATUS_TONE[s.status]}>{t.chat.status[s.status]}</Chip>
                        <Text className="text-xs text-muted-foreground">{chatWhen(s.lastMessageAt)}</Text>
                      </View>
                    </View>
                    <ChevronRight size={18} color={c.subtle} />
                  </Row>
                </Fragment>
              ))}
            </Panel>
          )}
        </Screen>
      </>
    )
  }

  // The child's teachers, latest conversation first.
  return (
    <>
      {head}
      <Screen refreshing={refreshing} onRefresh={refresh} testID="teacher-chat">
        <View className="gap-1 px-1">
          <Text className="text-xl font-extrabold tracking-tight text-foreground">{t.chat.title(first)}</Text>
          <Text className="text-[14px] leading-5 text-muted-foreground">{t.chat.intro}</Text>
        </View>
        <ReplyAlerts studentId={student.id} />
        {data.contacts.length === 0 ? <Empty icon={MessagesSquare} title={t.chat.empty} /> : (
          <Section title={t.screenTitles.teacherChat}>
            <Panel className="overflow-hidden">
              {data.contacts.map((k, i) => (
                <Fragment key={k.key}>
                  {i > 0 && <Divider inset />}
                  <Row onPress={() => router.push({ pathname: '/teacher-chat', params: { contact: k.key } })} testID={`chat-contact-${k.key}`}
                    accessibilityLabel={`${k.name ?? t.chat.noTeacher}, ${k.subject}`}>
                    <Avatar name={k.name ?? k.subject} className="size-11 bg-info-soft" textClassName="text-sm text-info" />
                    <View className="flex-1 gap-0.5">
                      <Text className="text-[15px] font-semibold text-foreground" numberOfLines={1}>{k.name ?? t.chat.noTeacher}</Text>
                      <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
                        <Text className="text-[13px] font-semibold text-foreground">{k.subject}</Text>
                        {k.sessions > 0 ? `  ·  ${t.chat.doubts(k.sessions)}` : ''}
                        {k.lastMessageAt ? `  ·  ${chatWhen(k.lastMessageAt)}` : ''}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={c.subtle} />
                  </Row>
                </Fragment>
              ))}
            </Panel>
          </Section>
        )}
      </Screen>
    </>
  )
}
