import type { ExpoConfig } from 'expo/config';

/**
 * Expo app config.
 *
 * HealthKit is a native module, so this app REQUIRES a dev build (`expo run:ios`
 * or an EAS dev client) — it will not run in Expo Go. The HealthKit config
 * plugin injects the Info.plist usage strings and the entitlement.
 */
const SPOTIFY_REDIRECT_SCHEME = process.env.EXPO_PUBLIC_SPOTIFY_REDIRECT_SCHEME ?? 'cadencetunes';

const config: ExpoConfig = {
  name: 'CadenceTunes',
  slug: 'cadence-tunes',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: SPOTIFY_REDIRECT_SCHEME,
  userInterfaceStyle: 'dark',
  newArchEnabled: true,
  ios: {
    bundleIdentifier: 'com.cadencetunes.app',
    supportsTablet: false,
    infoPlist: {
      // Belt-and-suspenders: the plugin also sets these.
      NSHealthShareUsageDescription:
        'CadenceTunes reads your workout heart rate, pace, and distance to align them with the music you played.',
    },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      '@kingstinct/react-native-healthkit',
      {
        NSHealthShareUsageDescription:
          'CadenceTunes reads your workout heart rate, pace, and distance to align them with the music you played.',
        background: false,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
