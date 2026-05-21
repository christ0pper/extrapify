import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { createOpaqueToken, encryptText, decryptText, hashValue } from '@/lib/crypto';
import { supabase } from '@/lib/supabase';

const DASHBOARD_SESSION_COOKIE = 'dashboard-session';
const DASHBOARD_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

type DashboardSessionCookieState = {
  sessionId: string;
  sessionToken: string;
};

export type DashboardSessionRecord = {
  api_key_id: string;
  created_at: string;
  expires_at: string;
  id: string;
  key_suffix: string;
  last_seen_at: string;
  revoked_at: string | null;
  session_token_hash: string;
  updated_at: string;
  user_id: string | null;
};

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DASHBOARD_SESSION_MAX_AGE,
  };
}

function serializeCookieValue(state: DashboardSessionCookieState) {
  return encryptText(JSON.stringify(state));
}

function parseCookieValue(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(decryptText(value)) as DashboardSessionCookieState;
  } catch {
    return null;
  }
}

export async function setDashboardSessionCookie(state: DashboardSessionCookieState) {
  const cookieStore = await cookies();
  cookieStore.set(
    DASHBOARD_SESSION_COOKIE,
    serializeCookieValue(state),
    getCookieOptions()
  );
}

export async function clearDashboardSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(DASHBOARD_SESSION_COOKIE, '', {
    ...getCookieOptions(),
    maxAge: 0,
  });
}

async function readDashboardSessionCookie() {
  const cookieStore = await cookies();
  const value = cookieStore.get(DASHBOARD_SESSION_COOKIE)?.value;
  return parseCookieValue(value);
}

export async function createDashboardSession({
  apiKeyId,
  keySuffix,
  userId,
}: {
  apiKeyId: string;
  keySuffix: string;
  userId?: string | null;
}) {
  const sessionId = randomUUID();
  const sessionToken = createOpaqueToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + DASHBOARD_SESSION_MAX_AGE * 1000).toISOString();

  const { error } = await supabase.from('dashboard_sessions').insert({
    api_key_id: apiKeyId,
    expires_at: expiresAt,
    id: sessionId,
    key_suffix: keySuffix,
    session_token_hash: hashValue(sessionToken),
    updated_at: now.toISOString(),
    user_id: userId ?? null,
  });

  if (error) {
    throw new Error(`Failed to create dashboard session: ${error.message}`);
  }

  await setDashboardSessionCookie({
    sessionId,
    sessionToken,
  });
}

export async function revokeDashboardSession(sessionId: string) {
  const timestamp = new Date().toISOString();
  const { error } = await supabase
    .from('dashboard_sessions')
    .update({
      revoked_at: timestamp,
      updated_at: timestamp,
    })
    .eq('id', sessionId)
    .is('revoked_at', null);

  if (error) {
    throw new Error(`Failed to revoke dashboard session: ${error.message}`);
  }
}

export async function destroyDashboardSession() {
  const cookieState = await readDashboardSessionCookie();

  if (cookieState?.sessionId) {
    await revokeDashboardSession(cookieState.sessionId);
  }

  await clearDashboardSessionCookie();
}

export async function getAuthenticatedDashboardSession() {
  const cookieState = await readDashboardSessionCookie();

  if (!cookieState) {
    return null;
  }

  const { data, error } = await supabase
    .from('dashboard_sessions')
    .select(
      [
        'api_key_id',
        'created_at',
        'expires_at',
        'id',
        'key_suffix',
        'last_seen_at',
        'revoked_at',
        'session_token_hash',
        'updated_at',
        'user_id',
      ].join(', ')
    )
    .eq('id', cookieState.sessionId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load dashboard session: ${error.message}`);
  }

  const session = (data as DashboardSessionRecord | null) ?? null;

  if (!session || session.revoked_at) {
    await clearDashboardSessionCookie();
    return null;
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await revokeDashboardSession(session.id);
    await clearDashboardSessionCookie();
    return null;
  }

  if (hashValue(cookieState.sessionToken) !== session.session_token_hash) {
    await revokeDashboardSession(session.id);
    await clearDashboardSessionCookie();
    return null;
  }

  const nextExpiresAt = new Date(Date.now() + DASHBOARD_SESSION_MAX_AGE * 1000).toISOString();
  await supabase
    .from('dashboard_sessions')
    .update({
      expires_at: nextExpiresAt,
      last_seen_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', session.id);

  await setDashboardSessionCookie(cookieState);

  return {
    ...session,
    expires_at: nextExpiresAt,
  };
}
