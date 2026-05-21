import { HTMLElement, parse } from 'node-html-parser';
import { getBrowserlessEnv } from '@/lib/env';
import {
  MAX_RESPONSE_BYTES,
  RemoteFetchError,
  REQUEST_TIMEOUT_MS,
  assertSupportedHtmlContentType,
  readResponseTextWithinLimit,
  validatePublicUrl,
} from '@/lib/http-safety';
import { logError, logInfo, logWarn } from '@/lib/observability';

const BROWSERLESS_CONTENT_ENDPOINT = 'https://chrome.browserless.io/content';
const DEFAULT_BROWSERLESS_TIMEOUT_MS = 10_000;
const CLIENT_RENDERED_HTML_BYTES_THRESHOLD = 1_500;
const CLIENT_RENDERED_TEXT_THRESHOLD = 160;
const CLIENT_RENDERED_DOM_NODE_THRESHOLD = 12;
const SHELL_ROOT_IDS = new Set(['__next', '__nuxt', 'root', 'app', 'app-root']);
const SHELL_ROOT_CLASSES = [
  'next-root',
  'nuxt-root',
  'app-shell',
  'hydration-shell',
  'loading-shell',
  'spinner',
];

function isHtmlElement(node: { nodeType: number } | null | undefined): node is HTMLElement {
  return Boolean(node && node.nodeType === 1);
}

export class BrowserlessRenderError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'BrowserlessRenderError';
    this.status = status;
    this.code = code;
  }
}

function getHostname(value: string | URL) {
  try {
    return (value instanceof URL ? value : new URL(value)).hostname;
  } catch {
    return 'unknown';
  }
}

function getHtmlSignals(html: string) {
  const htmlBytes = Buffer.byteLength(html, 'utf8');
  const root = parse(html);
  const body = root.querySelector('body') ?? root;
  const bodyChildren = body.childNodes.filter((node) => {
    if (node.nodeType === 3) {
      return node.rawText.trim().length > 0;
    }

    return node.nodeType === 1;
  });
  const elementChildren = bodyChildren.filter(isHtmlElement);
  const visibleText = body.textContent.replace(/\s+/g, ' ').trim();
  const scripts = root.querySelectorAll('script');
  const hasHydrationData = scripts.some((script) => {
    const text = script.textContent;
    return (
      text.includes('__NEXT_DATA__') ||
      text.includes('self.__next_f') ||
      text.includes('__NUXT__') ||
      text.includes('__APOLLO_STATE__') ||
      text.includes('__INITIAL_STATE__')
    );
  });
  const shellRoots = elementChildren.filter((node) => {
    const id = node.getAttribute('id')?.toLowerCase() ?? '';
    const className = node.getAttribute('class')?.toLowerCase() ?? '';

    return (
      SHELL_ROOT_IDS.has(id) ||
      SHELL_ROOT_CLASSES.some((candidate) => className.includes(candidate))
    );
  });
  const hasNoscript = root.querySelector('noscript') !== null;

  return {
    bodyChildCount: bodyChildren.length,
    hasHydrationData,
    hasNoscript,
    htmlBytes,
    shellRootCount: shellRoots.length,
    visibleTextLength: visibleText.length,
  };
}

function getClientRenderReasons(html: string) {
  const signals = getHtmlSignals(html);
  const reasons: string[] = [];

  if (signals.htmlBytes <= CLIENT_RENDERED_HTML_BYTES_THRESHOLD) {
    reasons.push('html_too_small');
  }

  if (
    signals.shellRootCount > 0 &&
    signals.bodyChildCount <= 3 &&
    signals.visibleTextLength <= CLIENT_RENDERED_TEXT_THRESHOLD
  ) {
    reasons.push('shell_root_only');
  }

  if (
    signals.hasHydrationData &&
    signals.visibleTextLength <= CLIENT_RENDERED_TEXT_THRESHOLD * 2
  ) {
    reasons.push('hydration_data_low_text');
  }

  if (
    signals.bodyChildCount <= CLIENT_RENDERED_DOM_NODE_THRESHOLD &&
    signals.visibleTextLength <= CLIENT_RENDERED_TEXT_THRESHOLD &&
    signals.hasNoscript
  ) {
    reasons.push('minimal_body_with_noscript');
  }

  return reasons;
}

export function isLikelyClientRendered(html: string) {
  return getClientRenderReasons(html).length > 0;
}

export function getClientRenderDetectionReasons(html: string) {
  return getClientRenderReasons(html);
}

type FetchRenderedHtmlOptions = {
  requestId?: string;
  timeoutMs?: number;
};

export async function fetchRenderedHtml(input: string | URL, options: FetchRenderedHtmlOptions = {}) {
  const requestId = options.requestId;
  const timeoutMs = options.timeoutMs ?? DEFAULT_BROWSERLESS_TIMEOUT_MS;
  const validatedUrl = await validatePublicUrl(input);
  const browserlessApiKey = getBrowserlessEnv().BROWSERLESS_API_KEY?.trim();
  const targetHost = validatedUrl.hostname;

  if (!browserlessApiKey) {
    throw new BrowserlessRenderError(
      'Browser rendering fallback is not configured',
      503,
      'browserless_not_configured'
    );
  }

  const endpoint = new URL(BROWSERLESS_CONTENT_ENDPOINT);
  endpoint.searchParams.set('token', browserlessApiKey);
  endpoint.searchParams.set('timeout', String(timeoutMs));

  logInfo('extract.browserless_render_started', {
    requestId,
    targetHost,
    timeoutMs,
  });

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Cache-Control': 'no-cache',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        bestAttempt: true,
        gotoOptions: {
          timeout: timeoutMs,
          waitUntil: 'networkidle2',
        },
        rejectResourceTypes: ['image', 'media', 'font'],
        url: validatedUrl.toString(),
      }),
      signal: AbortSignal.timeout(Math.max(timeoutMs, REQUEST_TIMEOUT_MS)),
    });
  } catch (error) {
    logError('extract.browserless_render_failed', {
      code: 'browserless_request_failed',
      message: error instanceof Error ? error.message : 'Unknown error',
      requestId,
      targetHost,
      timeoutMs,
    });

    throw new BrowserlessRenderError(
      'Rendered page fetch failed',
      502,
      'browserless_request_failed'
    );
  }

  const renderedStatus = Number.parseInt(response.headers.get('x-response-code') ?? '', 10);
  if (Number.isFinite(renderedStatus) && renderedStatus >= 400) {
    logWarn('extract.browserless_render_failed', {
      code: 'browserless_target_failed',
      requestId,
      siteStatus: renderedStatus,
      targetHost,
      timeoutMs,
    });

    throw new BrowserlessRenderError(
      `Rendered page responded with status ${renderedStatus}`,
      422,
      'browserless_target_failed'
    );
  }

  if (!response.ok) {
    const errorText = (await response.text()).slice(0, 200);

    logWarn('extract.browserless_render_failed', {
      code: 'browserless_http_error',
      requestId,
      responseStatus: response.status,
      targetHost,
      timeoutMs,
      upstreamMessage: errorText || null,
    });

    throw new BrowserlessRenderError(
      'Browser rendering service returned an error',
      502,
      'browserless_http_error'
    );
  }

  const contentLength = Number.parseInt(response.headers.get('content-length') ?? '', 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
    logWarn('extract.browserless_render_failed', {
      code: 'browserless_response_too_large',
      requestId,
      responseBytes: contentLength,
      targetHost,
      timeoutMs,
    });

    throw new BrowserlessRenderError(
      'Rendered page is too large to process',
      413,
      'browserless_response_too_large'
    );
  }

  try {
    assertSupportedHtmlContentType(response);
    const html = await readResponseTextWithinLimit(response);
    const finalUrl = response.headers.get('x-response-url') || validatedUrl.toString();

    await validatePublicUrl(finalUrl);

    logInfo('extract.browserless_render_succeeded', {
      finalHost: getHostname(finalUrl),
      htmlBytes: Buffer.byteLength(html, 'utf8'),
      requestId,
      targetHost,
      timeoutMs,
    });

    return {
      finalUrl,
      html,
    };
  } catch (error) {
    if (error instanceof RemoteFetchError) {
      logWarn('extract.browserless_render_failed', {
        code: error.code,
        requestId,
        targetHost,
        timeoutMs,
      });

      throw new BrowserlessRenderError(error.message, error.status, error.code);
    }

    logError('extract.browserless_render_failed', {
      code: 'browserless_response_invalid',
      message: error instanceof Error ? error.message : 'Unknown error',
      requestId,
      targetHost,
      timeoutMs,
    });

    throw new BrowserlessRenderError(
      'Rendered page response was invalid',
      502,
      'browserless_response_invalid'
    );
  }
}
