import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import {
  BadgeIndianRupee, BellRing, MessagesSquare, Search, BookOpenCheck, CalendarDays, ChevronRight, CircleUserRound, ClipboardCheck, LibraryBig, LifeBuoy, Megaphone, Settings2,
  type LucideIcon,
} from 'lucide-react-native'
import { CHILD_LINKS, SCHOOL_LINKS, linkOn } from '@/components/quick-links'
import { useNotices } from '@/components/notices'

import { useHas, useSession } from '@/stores/session'
import { Screen, Section, Avatar, CountBadge, IconTile, PressableScale, Text, useColors, type Tone } from '@/components/ui'
import { useT } from '@/lib/i18n'

// Each feature keeps one picture and one soft colour, the same ones Home's shortcuts use,
// so a parent finds it by colour and picture before reading.
const LOOK: Record<string, { icon: LucideIcon; tone: Tone }> = {
  'pay-online': { icon: BadgeIndianRupee, tone: 'green' },
  'daily-report': { icon: ClipboardCheck, tone: 'violet' },
  'teacher-chat': { icon: MessagesSquare, tone: 'blue' },
  search: { icon: Search, tone: 'teal' },
  calendar: { icon: CalendarDays, tone: 'blue' },
  syllabus: { icon: BookOpenCheck, tone: 'violet' },
  library: { icon: LibraryBig, tone: 'amber' },
  notices: { icon: Megaphone, tone: 'amber' },
  profile: { icon: CircleUserRound, tone: 'teal' },
  notifications: { icon: BellRing, tone: 'blue' },
  help: { icon: LifeBuoy, tone: 'green' },
  settings: { icon: Settings2, tone: 'muted' },
}

type GridItem = { id: string; label: string; route: Href; feature?: string; also?: string; badge?: number }

// One feature: the app icon, its name, and a short line saying what's inside.
function FeatureTile({ item, hint }: { item: GridItem; hint?: string }) {
  const t = useT()
  const look = LOOK[item.id] ?? LOOK.settings
  const label = [item.label, hint, item.badge ? t.notices.isNew : null].filter(Boolean).join(', ')
  return (
    <PressableScale containerClassName="w-1/3 p-1.5" onPress={() => router.push(item.route)} testID={`more-${item.id}-link`}
      accessibilityRole="button" accessibilityLabel={item.badge ? `${label} (${item.badge})` : label}
      className="min-h-[136px] items-center gap-2.5 rounded-2xl border border-border bg-card px-1.5 pb-3 pt-4 active:bg-muted">
      <View>
        <IconTile icon={look.icon} tone={look.tone} size="lg" />
        {/* Unread count, as on the web's Announcements tab. */}
        {item.badge ? <CountBadge count={item.badge} className="absolute -right-2 -top-2 border-2 border-card" /> : null}
      </View>
      <View className="items-center gap-0.5">
        <Text numberOfLines={1} adjustsFontSizeToFit className="text-center text-[13px] font-bold text-foreground">{item.label}</Text>
        {hint ? <Text numberOfLines={2} className="text-center text-[11px] leading-[14px] text-muted-foreground">{hint}</Text> : null}
      </View>
    </PressableScale>
  )
}

// Three tiles to a row; features the school has switched off are left out.
function FeatureGrid({ items }: { items: GridItem[] }) {
  const has = useHas()
  const t = useT()
  const visible = items.filter(it => linkOn(it, has))
  if (visible.length === 0) return null
  return (
    <View className="-mx-1.5 flex-row flex-wrap">
      {visible.map(it => <FeatureTile key={it.id} item={it} hint={t.more.desc[it.id]} />)}
    </View>
  )
}

export default function MoreScreen() {
  const student = useSession(s => s.student)
  const me = useSession(s => s.me)
  const t = useT()
  const c = useColors()
  // Same request as Home, so it comes from the cache; drives the unread badge on School notices.
  const hasFeature = useHas()
  const notices = useNotices(student && hasFeature('announcements') ? `/api/announcements?school_id=${student.school_id}&as=parent` : null)
  const unread = notices.items?.filter(n => !n.seen).length ?? 0

  const childItems: GridItem[] = CHILD_LINKS.map(l => ({ ...l, label: l.label(t) }))
  const schoolItems: GridItem[] = [
    ...SCHOOL_LINKS.map(l => ({ ...l, label: l.label(t) })),
    { id: 'notices', label: t.screenTitles.notices, route: '/notices', feature: 'announcements', badge: unread },
  ]
  const accountItems: GridItem[] = [
    { id: 'profile', label: t.screenTitles.profile, route: '/profile' },
    { id: 'notifications', label: t.screenTitles.notifications, route: '/notifications' },
    { id: 'settings', label: t.more.settings, route: '/settings' },
    { id: 'help', label: t.screenTitles.help, route: '/help' },
  ]

  return (
    <Screen testID="more-screen">
      {/* Who is signed in; opens Settings, where account, theme, language and sign-out live. */}
      {me && (
        <PressableScale onPress={() => router.push('/settings')} testID="more-profile-card" accessibilityRole="button"
          accessibilityLabel={`${me.name ?? ''}, ${t.more.settings}`}
          className="flex-row items-center gap-4 rounded-2xl border border-border bg-card p-4 active:bg-muted">
          <Avatar name={me.name ?? '?'} className="size-14 bg-brand" textClassName="text-lg text-white" />
          <View className="flex-1 gap-0.5">
            <Text className="font-display text-lg text-foreground" numberOfLines={1}>{me.name}</Text>
            <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>{me.school_name ?? me.email ?? me.phone}</Text>
            <Text className="text-xs font-semibold text-primary" numberOfLines={1}>{t.more.settingsHint}</Text>
          </View>
          <ChevronRight size={20} color={c.subtle} />
        </PressableScale>
      )}

      {student && (
        <Section title={student.name.split(' ')[0]}>
          <FeatureGrid items={childItems} />
        </Section>
      )}

      <Section title={t.more.school}>
        <FeatureGrid items={schoolItems} />
      </Section>

      <Section title={t.more.account}>
        <FeatureGrid items={accountItems} />
      </Section>
    </Screen>
  )
}
