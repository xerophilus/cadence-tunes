import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import { env } from '../config/env';

/**
 * Spotify OAuth 2.0 with PKCE (Authorization Code + PKCE, no client secret).
 *
 * Tokens are cached in SecureStore. `getValidAccessToken` transparently refreshes
 * using the stored refresh token, so callers never deal with expiry.
 */

const DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

const STORAGE_KEY = 'spotify_tokens_v1';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
}

const redirectUri = AuthSession.makeRedirectUri({
  scheme: env.spotify.redirectScheme,
  path: 'spotify-auth-callback',
});

async function persist(tokens: StoredTokens): Promise<void> {
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(tokens));
}

async function load(): Promise<StoredTokens | null> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as StoredTokens) : null;
}

export async function isAuthenticated(): Promise<boolean> {
  return (await load()) !== null;
}

export async function signOut(): Promise<void> {
  await SecureStore.deleteItemAsync(STORAGE_KEY);
}

/**
 * Run the interactive PKCE login. Must be called from a component (it opens a
 * browser). Returns true on success. Uses `AuthSession.AuthRequest`, which
 * generates and verifies the PKCE code challenge/verifier automatically.
 */
export async function authorize(): Promise<boolean> {
  const request = new AuthSession.AuthRequest({
    clientId: env.spotify.clientId,
    scopes: [...env.spotify.scopes],
    redirectUri,
    usePKCE: true,
    responseType: AuthSession.ResponseType.Code,
  });

  const result = await request.promptAsync(DISCOVERY);
  if (result.type !== 'success' || !result.params.code) return false;

  const tokenResult = await AuthSession.exchangeCodeAsync(
    {
      clientId: env.spotify.clientId,
      code: result.params.code,
      redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    DISCOVERY,
  );

  await persist(toStored(tokenResult));
  return true;
}

function toStored(t: AuthSession.TokenResponse): StoredTokens {
  return {
    accessToken: t.accessToken,
    // Spotify may omit a new refresh token on refresh; keep the old one upstream.
    refreshToken: t.refreshToken ?? '',
    expiresAt: Date.now() + (t.expiresIn ?? 3600) * 1000,
  };
}

/** Return a non-expired access token, refreshing if needed. Throws if logged out. */
export async function getValidAccessToken(): Promise<string> {
  const stored = await load();
  if (!stored) throw new Error('Not authenticated with Spotify.');

  const stillValid = stored.expiresAt - Date.now() > 60_000; // 1 min skew
  if (stillValid) return stored.accessToken;

  const refreshed = await AuthSession.refreshAsync(
    { clientId: env.spotify.clientId, refreshToken: stored.refreshToken },
    DISCOVERY,
  );

  const next: StoredTokens = {
    ...toStored(refreshed),
    refreshToken: refreshed.refreshToken ?? stored.refreshToken,
  };
  await persist(next);
  return next.accessToken;
}
