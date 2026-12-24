// The bar at the very bottom of the app while the school server can't be reached, so a page showing earlier
// information, or a button that did nothing, always has a reason next to it. It checks again by itself and goes
// away as soon as anything is answered.
import { useEffect, useSyncExternalStore } from 'react'
import { AppState, View } from 'react-native'
import { WifiOff } from 'lucide-react-native'
import { SafeAreaView, Text } from '@/components/ui'
import { API_ORIGIN } from '@/lib/api'
import { useT } from '@/lib/i18n'
import { connectionTrouble, onConnectionChange, request } from '@/lib/network'
import { useSession } from '@/stores/session'

const RECHECK_MS = 10_000

export function ConnectionStrip() {
  const t = useT()
  const trouble = useSyncExternalStore(onConnectionChange, connectionTrouble, connectionTrouble)

  useEffect(() => {
    if (!trouble) return
    let live = true
    let checking = false
    // Any answer clears the bar, whatever its status; request() reports it.
    const check = () => {
      if (checking || AppState.currentState !== 'active') return
      checking = true
      void request(`${API_ORIGIN}/api/plan/status`, { credentials: 'include' }).catch(() => null).finally(() => { checking = false })
    }
    const timer = setInterval(() => { if (live) check() }, RECHECK_MS)
    const sub = AppState.addEventListener('change', state => { if (state === 'active') check() })
    return () => { live = false; clearInterval(timer); sub.remove() }
  }, [trouble])

  // The account, or the child’s class, that couldn’t load earlier loads now.
  useEffect(() => onConnectionChange(() => {
    const s = useSession.getState()
    if (!connectionTrouble() && ((!s.me && s.error) || s.classError)) void s.load(true)
  }), [])

  if (!trouble) return null
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} className="bg-ink" testID="connection-strip">
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" className="flex-row items-center justify-center gap-2 px-4 py-2">
        <WifiOff size={16} color="#ffffff" />
        <Text className="text-[13px] font-semibold text-white">{t.ui.connectionTitle[trouble]}</Text>
      </View>
    </SafeAreaView>
  )
}
