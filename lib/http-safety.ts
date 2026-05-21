import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_REDIRECTS = 3;
export const MAX_RESPONSE_BYTES = 1_000_000;
export const REQUEST_TIMEOUT_MS = 8_000;
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const ALLOWED_PORTS = new Set(['', '80', '443']);

export const HTML_CONTENT_TYPES = [
  'text/html',
  'application/xhtml+xml',
  'text/plain',
];

export class RemoteFetchError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'RemoteFetchError';
    this.status = status;
    this.code = code;
  }
}

function ipv4ToNumber(ip: string) {
  return ip
    .split('.')
    .map((part) => Number.parseInt(part, 10))
    .reduce((value, octet) => (value << 8) + octet, 0) >>> 0;
}

function isPrivateIpv4(ip: string) {
  const value = ipv4ToNumber(ip);

  const ranges = [
    ['0.0.0.0', '0.255.255.255'],
    ['10.0.0.0', '10.255.255.255'],
    ['100.64.0.0', '100.127.255.255'],
    ['127.0.0.0', '127.255.255.255'],
    ['169.254.0.0', '169.254.255.255'],
    ['172.16.0.0', '172.31.255.255'],
    ['192.0.0.0', '192.0.0.255'],
    ['192.168.0.0', '192.168.255.255'],
    ['198.18.0.0', '198.19.255.255'],
    ['224.0.0.0', '255.255.255.255'],
  ] as const;

  return ranges.some(([start, end]) => {
    const startValue = ipv4ToNumber(start);
    const endValue = ipv4ToNumber(end);
    return value >= startValue && value <= endValue;
  });
}

function isPrivateIpv6(ip: string) {
  const normalized = ip.toLowerCase();

  return (
    normalized === '::1' ||
    normalized === '::' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80:') ||
    normalized.startsWith('fec0:')
  );
}

function isBlockedIpAddress(ip: string) {
  const family = net.isIP(ip);

  if (family === 4) {
    return isPrivateIpv4(ip);
  }

  if (family === 6) {
    return isPrivateIpv6(ip);
  }

  return true;
}

async function assertPublicHostname(hostname: string) {
  const family = net.isIP(hostname);

  if (family > 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new RemoteFetchError('Target host is not publicly reachable', 400, 'private_host');
    }

    return;
  }

  const addresses = await lookup(hostname, { all: true, verbatim: true });

  if (addresses.length === 0) {
    throw new RemoteFetchError('Target host could not be resolved', 400, 'unresolved_host');
  }

  for (const address of addresses) {
    if (isBlockedIpAddress(address.address)) {
      throw new RemoteFetchError('Target host resolves to a private address', 400, 'private_host');
    }
  }
}

export async function validatePublicUrl(input: string | URL) {
  let url: URL;

  try {
    url = input instanceof URL ? input : new URL(input);
  } catch {
    throw new RemoteFetchError('Invalid URL', 400, 'invalid_url');
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new RemoteFetchError('Only http and https URLs are allowed', 400, 'invalid_protocol');
  }

  if (!ALLOWED_PORTS.has(url.port)) {
    throw new RemoteFetchError('Only standard web ports are allowed', 400, 'invalid_port');
  }

  if (url.username || url.password) {
    throw new RemoteFetchError('URLs with embedded credentials are not allowed', 400, 'embedded_credentials');
  }

  await assertPublicHostname(url.hostname);

  return url;
}

export async function readResponseTextWithinLimit(response: Response) {
  const reader = response.body?.getReader();

  if (!reader) {
    return '';
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { value, done } = await reader.read();

    if (done) {
      break;
    }

    if (!value) {
      continue;
    }

    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      throw new RemoteFetchError('Remote page is too large to process', 413, 'response_too_large');
    }

    chunks.push(value);
  }

  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString('utf8');
}

export function assertSupportedHtmlContentType(response: Response) {
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';

  if (!contentType) {
    return;
  }

  if (HTML_CONTENT_TYPES.some((allowed) => contentType.includes(allowed))) {
    return;
  }

  throw new RemoteFetchError('Remote URL did not return HTML content', 415, 'unsupported_content_type');
}

export async function fetchHtmlWithGuards(input: string | URL) {
  let currentUrl = await validatePublicUrl(input);

  for (let attempt = 0; attempt <= MAX_REDIRECTS; attempt += 1) {
    let response: Response;

    try {
      response = await fetch(currentUrl, {
        headers: {
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
          'User-Agent': 'ExtrapifyBot/1.0 (+https://extrapify.com)',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new RemoteFetchError('Timed out while fetching the remote URL', 504, 'remote_timeout');
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');

      if (!location) {
        throw new RemoteFetchError('Remote redirect was missing a location header', 502, 'invalid_redirect');
      }

      if (attempt === MAX_REDIRECTS) {
        throw new RemoteFetchError('Remote URL redirected too many times', 422, 'too_many_redirects');
      }

      currentUrl = await validatePublicUrl(new URL(location, currentUrl));
      continue;
    }

    if (!response.ok) {
      throw new RemoteFetchError(
        `Remote URL responded with status ${response.status}`,
        422,
        'remote_fetch_failed'
      );
    }

    const contentLength = Number.parseInt(response.headers.get('content-length') ?? '', 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
      throw new RemoteFetchError('Remote page is too large to process', 413, 'response_too_large');
    }

    assertSupportedHtmlContentType(response);

    return {
      finalUrl: currentUrl.toString(),
      html: await readResponseTextWithinLimit(response),
    };
  }

  throw new RemoteFetchError('Remote URL could not be fetched', 502, 'remote_fetch_failed');
}
