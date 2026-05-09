import { createHash, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

const CAPITAL_COOKIE_NAME = 'capital-access';
const CAPITAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 14;

function getCapitalPassword() {
  const password = process.env.CAPITAL_ACCESS_PASSWORD?.trim();
  return password || null;
}

function hashValue(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function getCapitalSessionSignature(password: string) {
  return `v1:${hashValue(password)}`;
}

function safeCompare(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function isCapitalAccessConfigured() {
  return getCapitalPassword() !== null;
}

export function isCapitalPasswordValid(candidate: FormDataEntryValue | null | string) {
  if (typeof candidate !== 'string') {
    return false;
  }

  const password = getCapitalPassword();
  const normalizedCandidate = candidate.trim();

  if (!password || !normalizedCandidate) {
    return false;
  }

  return safeCompare(
    getCapitalSessionSignature(normalizedCandidate),
    getCapitalSessionSignature(password)
  );
}

export function getCapitalSessionValue() {
  const password = getCapitalPassword();

  if (!password) {
    throw new Error('CAPITAL_ACCESS_PASSWORD is not configured');
  }

  return getCapitalSessionSignature(password);
}

export function getCapitalCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/capital',
    maxAge: CAPITAL_COOKIE_MAX_AGE,
  };
}

export async function hasCapitalAccess() {
  const password = getCapitalPassword();

  if (!password) {
    return false;
  }

  const cookieStore = await cookies();
  const currentSession = cookieStore.get(CAPITAL_COOKIE_NAME)?.value;

  if (!currentSession) {
    return false;
  }

  return safeCompare(currentSession, getCapitalSessionSignature(password));
}

export const capitalCookieName = CAPITAL_COOKIE_NAME;
