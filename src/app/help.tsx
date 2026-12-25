// WLYL Help: guides, help chat and support tickets. See src/components/wlyl-help.tsx.
import { type ReactNode } from 'react'
import { KeyboardAvoidingView } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { Screen } from '@/components/ui'
import { WlylHelp, type HelpParams } from '@/components/wlyl-help'
import { HELP_EN, HELP_TE } from '@/lib/help-copy'
import { useSession } from '@/stores/session'

function Shell({ title, testID, children, refreshing, onRefresh }: { title: string; testID: string; children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-background">
      <Stack.Screen options={{ title }} />
      <Screen testID={testID} refreshing={refreshing} onRefresh={onRefresh}>{children}</Screen>
    </KeyboardAvoidingView>
  )
}

export default function HelpScreen() {
  const params = useLocalSearchParams<HelpParams>()
  const lang = useSession(s => s.lang)
  return <WlylHelp role="parent" params={params} copy={lang === 'te' ? HELP_TE : HELP_EN} Shell={Shell} />
}
