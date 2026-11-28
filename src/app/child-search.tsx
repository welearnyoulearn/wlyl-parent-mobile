import { Fragment, useState } from 'react'
import { Pressable, Switch, View } from 'react-native'
import { Stack } from 'expo-router'
import { Check, Search as SearchIcon, Sparkles } from 'lucide-react-native'
import { useSession } from '@/stores/session'
import { useApi } from '@/lib/use-api'
import { api } from '@/lib/api'
import { chatWhen, type SearchState } from '@/lib/chat'
import { Alert, Button, Chip, ConfirmDialog, Divider, Empty, ErrorState, Panel, Screen, ScreenSkeleton, Section, Text, haptic, useColors } from '@/components/ui'
import { useT } from '@/lib/i18n'

// Student Search (platform #538), parent side: the parent's consent for one child, the separate
// consent for the "Google AI answer" button, and that child's saved searches. Turning search off or
// deleting the history always works; turning it on needs the school's switch and a confirmation tick.

function Points({ items }: { items: string[] }) {
  return (
    <View className="gap-2">
      {items.map((p, i) => (
        <View key={i} className="flex-row gap-2.5">
          <Text className="text-[14px] leading-5 text-muted-foreground">•</Text>
          <Text className="flex-1 text-[14px] leading-5 text-foreground">{p}</Text>
        </View>
      ))}
    </View>
  )
}

// A tick box the parent must check before agreeing.
function Confirm({ checked, onChange, label, testID }: { checked: boolean; onChange: (v: boolean) => void; label: string; testID: string }) {
  const c = useColors()
  return (
    <Pressable onPress={() => { haptic.select(); onChange(!checked) }} testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked }}
      className="flex-row items-start gap-3 rounded-xl py-1 active:opacity-70">
      <View className={`mt-0.5 size-6 items-center justify-center rounded-md ${checked ? 'bg-primary' : 'border-2 border-input'}`}>
        {checked && <Check size={16} color={c.primaryForeground} strokeWidth={3} />}
      </View>
      <Text className="flex-1 text-[14px] leading-5 text-foreground">{label}</Text>
    </Pressable>
  )
}

export default function ChildSearchScreen() {
  const { student } = useSession()
  const t = useT()
  const c = useColors()
  const path = student ? `/api/parent/search?student_id=${student.id}` : null
  const { data, error, refreshing, refresh } = useApi<SearchState>(path)
  const [confirmed, setConfirmed] = useState(false)
  const [aiConfirmed, setAiConfirmed] = useState(false)
  const [flaggedOnly, setFlaggedOnly] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [asking, setAsking] = useState<'off' | 'delete' | null>(null)

  const name = student?.name.split(' ')[0] ?? ''
  const head = <Stack.Screen options={{ title: t.screenTitles.search }} />
  if (error && !data) return <>{head}<Screen refreshing={refreshing} onRefresh={refresh}><ErrorState message={error} onRetry={refresh} busy={refreshing} /></Screen></>
  if (!data || !student) return <>{head}<Screen><ScreenSkeleton rows={3} /></Screen></>

  const change = async (init: RequestInit, url = '/api/parent/search') => {
    setBusy(true); setProblem('')
    try {
      await api(url, init)
      haptic.success()
      refresh()
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t.search.failed)
    } finally { setBusy(false); setAsking(null) }
  }
  const post = (body: object) => change({ method: 'POST', body: JSON.stringify({ student_id: student.id, ...body }) })

  const on = data.consent?.granted === true
  const flagged = data.searches.filter(s => s.flag)
  const shown = flaggedOnly ? flagged : data.searches

  return (
    <>
      {head}
      <Screen refreshing={refreshing} onRefresh={refresh} testID="parent-search">
        <View className="gap-1 px-1">
          <Text className="text-xl font-extrabold tracking-tight text-foreground">{t.search.title(name)}</Text>
          <Text className="text-[14px] leading-5 text-muted-foreground">{t.search.intro(name)}</Text>
        </View>
        {problem ? <Alert>{problem}</Alert> : null}

        <Panel className="gap-4 p-4">
          <Points items={t.search.points(data.keepDays)} />
          <View className="flex-row items-center gap-2" testID="parent-search-state">
            <Chip tone={on ? 'green' : 'muted'}>{on ? t.search.on(chatWhen(data.consent!.decidedAt)) : t.search.off}</Chip>
          </View>
          {on ? (
            <Button label={t.search.turnOff} onPress={() => setAsking('off')} variant="danger" disabled={busy} testID="parent-search-withdraw" />
          ) : data.enabled ? (
            <>
              <Confirm checked={confirmed} onChange={setConfirmed} label={t.search.confirm(name)} testID="parent-search-confirm" />
              <Button label={t.search.agree} onPress={() => void post({ agree: true, confirmed: true })} disabled={!confirmed} loading={busy} testID="parent-search-agree" />
            </>
          ) : <Text className="text-[14px] text-muted-foreground">{t.search.schoolOff}</Text>}
        </Panel>

        {on && (data.aiEnabled || data.consent?.ai) && (
          <Section title={t.search.aiTitle}>
            <Panel className="gap-4 p-4" testID="parent-search-ai">
              <Points items={t.search.aiPoints(name)} />
              {data.consent?.ai ? (
                <Button label={t.search.aiOff} onPress={() => void post({ ai: false })} variant="danger" loading={busy} testID="parent-search-ai-withdraw" />
              ) : (
                <>
                  <Confirm checked={aiConfirmed} onChange={setAiConfirmed} label={t.search.aiConfirm(name)} testID="parent-search-ai-confirm" />
                  <Button label={t.search.aiAgree} onPress={() => void post({ ai: true, confirmed: true })} disabled={!aiConfirmed} loading={busy} testID="parent-search-ai-agree" />
                </>
              )}
            </Panel>
          </Section>
        )}

        {(data.searches.length > 0 || on) && (
          <Section title={t.search.history}>
            <Panel className="flex-row items-center gap-3 px-4 py-3">
              <Text className="flex-1 text-[14px] text-foreground">{t.search.flaggedOnly(flagged.length)}</Text>
              <Switch value={flaggedOnly} onValueChange={setFlaggedOnly} testID="parent-search-flagged" accessibilityLabel={t.search.flaggedOnly(flagged.length)}
                trackColor={{ true: c.primary, false: c.border }} thumbColor={c.card} />
            </Panel>
            {shown.length === 0 ? <Empty icon={SearchIcon} title={flaggedOnly ? t.search.noneFlagged : t.search.none} /> : (
              <Panel className="overflow-hidden" testID="parent-search-list">
                {shown.map((s, i) => (
                  <Fragment key={s.id}>
                    {i > 0 && <Divider />}
                    <View className="gap-1.5 px-4 py-3">
                      <Text selectable className="text-[15px] leading-5 text-foreground">{s.query}</Text>
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-xs text-muted-foreground">{chatWhen(s.at)}</Text>
                        {s.flag && <Chip tone={s.flag === 'support' ? 'red' : 'amber'}>{t.search.flags[s.flag]}</Chip>}
                        {s.aiOpenedAt && (
                          <View className="flex-row items-center gap-1" testID="parent-search-ai-opened">
                            <Sparkles size={12} color={c.info} />
                            <Text className="text-xs font-semibold text-info">{t.search.aiOpened(chatWhen(s.aiOpenedAt))}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </Fragment>
                ))}
              </Panel>
            )}
            <Button label={t.search.deleteHistory} onPress={() => setAsking('delete')} variant="outline" disabled={busy || data.searches.length === 0} testID="parent-search-delete" />
          </Section>
        )}

        <ConfirmDialog visible={asking === 'off'} title={t.search.turnOffTitle(name)} message={t.search.turnOffMessage} confirmLabel={t.search.turnOff}
          onConfirm={() => void post({ agree: false })} onCancel={() => setAsking(null)} busy={busy} testID="parent-search-off-confirm" />
        <ConfirmDialog visible={asking === 'delete'} title={t.search.deleteTitle} message={t.search.deleteMessage} confirmLabel={t.search.deleteHistory}
          onConfirm={() => void change({ method: 'DELETE' }, `/api/parent/search?student_id=${student.id}`)} onCancel={() => setAsking(null)} busy={busy} testID="parent-search-delete-confirm" />
      </Screen>
    </>
  )
}
