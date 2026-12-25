import { Component, type ReactNode } from 'react'
import { View } from 'react-native'
import { Button, Text } from '@/components/ui'
import { useT } from '@/lib/i18n'

function Crash({ onRetry }: { onRetry: () => void }) {
  const t = useT()
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-8" testID="error-boundary">
      <Text accessibilityRole="header" className="text-center font-display text-xl text-foreground">{t.ui.errorTitle}</Text>
      <Text className="text-center text-sm leading-5 text-muted-foreground">{t.ui.crashHint}</Text>
      <View className="w-full max-w-60"><Button label={t.tryAgain} onPress={onRetry} testID="error-boundary-retry" /></View>
    </View>
  )
}

// Last line of defence: a render error shows a calm screen with a way back instead of a closed app.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { console.error('[render]', error) }
  render() {
    return this.state.failed ? <Crash onRetry={() => this.setState({ failed: false })} /> : this.props.children
  }
}
