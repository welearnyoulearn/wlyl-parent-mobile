import { Alert, Linking } from 'react-native'
import { TRANSLATIONS } from '@/lib/i18n'
import { useSession } from '@/stores/session'

/** Opens a page, the dialler or the mail app. Where the phone has none, says so and shows the number or address. */
export async function openUrl(url: string): Promise<void> {
  try {
    await Linking.openURL(url)
  } catch {
    Alert.alert(TRANSLATIONS[useSession.getState().lang ?? 'en'].ui.cantOpen, url.replace(/^(tel|mailto):/, ''))
  }
}
