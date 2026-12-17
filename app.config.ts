import type { ConfigContext, ExpoConfig } from 'expo/config'

// Two versions of one app, like the website's dev and prod (docs/RELEASE.md → Environments):
// - prod: the Play Store app. Same name, package and icon as app.json, so store updates keep working.
// - dev: a test app with its own package, name and icon, so it installs beside the store app.
// APP_VARIANT comes from the build profile in eas.json. `expo start` with nothing set is dev.
// The backend is chosen separately, by EXPO_PUBLIC_API_ORIGIN in the same profile.
const variant = process.env.APP_VARIANT === 'prod' ? 'prod' : 'dev'

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig
  if (variant === 'prod') return base

  return {
    ...base,
    name: `${base.name} Dev`,
    scheme: `${base.scheme}-dev`,
    icon: './assets/images/icon-dev.png',
    ios: {
      ...base.ios,
      icon: './assets/images/icon-dev.png',
      bundleIdentifier: `${base.ios?.bundleIdentifier}.dev`,
    },
    android: {
      ...base.android,
      package: `${base.android?.package}.dev`,
      adaptiveIcon: {
        ...base.android?.adaptiveIcon,
        foregroundImage: './assets/images/android-icon-foreground-dev.png',
        backgroundImage: './assets/images/android-icon-background-dev.png',
      },
      // Firebase (push) matches the app by package. Until the dev package is added to the
      // Firebase project, a google-services.json without it would fail the build, so the dev
      // app takes its own file from the GOOGLE_SERVICES_JSON_DEV file variable on EAS when set,
      // and otherwise builds without push (the app skips push registration, see src/lib/push.ts).
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON_DEV,
    },
  }
}
