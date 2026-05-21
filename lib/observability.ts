import { randomUUID } from 'node:crypto';
import { type NextRequest, NextResponse } from 'next/server';

type LogLevel = 'info' | 'warn' | 'error';
type LogDetails = Record<string, unknown>;

export function getRequestId(request: NextRequest) {
  const incoming = request.headers.get('x-request-id')?.trim();
  return incoming ? incoming.slice(0, 128) : randomUUID();
}

function writeLog(level: LogLevel, event: string, details: LogDetails = {}) {
  const payload = JSON.stringify({
    event,
    level,
    timestamp: new Date().toISOString(),
    ...details,
  });

  if (level === 'error') {
    console.error(payload);
    return;
  }

  if (level === 'warn') {
    console.warn(payload);
    return;
  }

  console.info(payload);
}

export function logInfo(event: string, details?: LogDetails) {
  writeLog('info', event, details);
}

export function logWarn(event: string, details?: LogDetails) {
  writeLog('warn', event, details);
}

export function logError(event: string, details?: LogDetails) {
  writeLog('error', event, details);
}

export function jsonWithRequestId(
  body: unknown,
  requestId: string,
  init?: ResponseInit,
  extraHeaders?: HeadersInit
) {
  const headers = new Headers(init?.headers);
  headers.set('x-request-id', requestId);

  if (extraHeaders) {
    const extra = new Headers(extraHeaders);
    extra.forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return NextResponse.json(body, {
    ...init,
    headers,
  });
}
