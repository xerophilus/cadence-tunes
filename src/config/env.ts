/**
 * Centralized runtime config. All values come from `EXPO_PUBLIC_*` env vars
 * (see `.env.example`) so nothing secret is committed. Spotify uses PKCE, so
 * there is intentionally NO client secret here.
 */
const required = (key: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(
      `Missing required env var ${key}. Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
};

export const env = {
  spotify: {
    clientId: required(
      'EXPO_PUBLIC_SPOTIFY_CLIENT_ID',
      process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID,
    ),
    /**
     * Must exactly match a Redirect URI registered in the Spotify dashboard.
     * For an Expo dev build use a scheme-based URI, e.g. `cadencetunes://spotify-auth-callback`.
     */
    redirectScheme: required(
      'EXPO_PUBLIC_SPOTIFY_REDIRECT_SCHEME',
      process.env.EXPO_PUBLIC_SPOTIFY_REDIRECT_SCHEME,
    ),
    scopes: ['user-read-recently-played'] as const,
  },
  supabase: {
    url: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
    anonKey: required(
      'EXPO_PUBLIC_SUPABASE_ANON_KEY',
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    ),
  },
} as const;
