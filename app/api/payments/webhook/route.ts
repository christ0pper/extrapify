import { type NextRequest } from 'next/server';
import { getCheckoutSessionRecord, updateCheckoutSessionStatus } from '@/lib/checkout-session';
import { getDodoClient } from '@/lib/dodo';
import { getRequestId, jsonWithRequestId, logError, logInfo, logWarn } from '@/lib/observability';
import { fulfillApiPlanPurchase } from '@/lib/payment-fulfillment';
import { findPricingTierByName } from '@/lib/pricing';
import { updatePurchaseHistoryStatus } from '@/lib/purchase-history';
import { markWebhookEventProcessed, claimWebhookEvent } from '@/lib/webhook-events';

const FAILURE_STATUSES = {
  'payment.cancelled': 'cancelled',
  'payment.failed': 'failed',
} as const;

export async function POST(request: NextRequest) {
  const requestId = getRequestId(request);
  const rawBody = await request.text();
  const webhookId = request.headers.get('webhook-id') ?? '';

  try {
    const dodo = getDodoClient();
    const event = dodo.webhooks.unwrap(rawBody, {
      headers: {
        'webhook-id': webhookId,
        'webhook-signature': request.headers.get('webhook-signature') ?? '',
        'webhook-timestamp': request.headers.get('webhook-timestamp') ?? '',
      },
    });

    if (
      event.type !== 'payment.succeeded' &&
      event.type !== 'payment.failed' &&
      event.type !== 'payment.cancelled'
    ) {
      const eventKey = webhookId || `${event.type}:${event.timestamp}`;
      const claimed = await claimWebhookEvent({
        eventKey,
        eventType: event.type,
        payload: event,
        provider: 'dodo',
      });

      if (!claimed) {
        return jsonWithRequestId({ received: true }, requestId);
      }

      await markWebhookEventProcessed('dodo', eventKey, 'ignored');
      return jsonWithRequestId({ received: true }, requestId);
    }

    const payment = event.data as {
      checkout_session_id?: string | null;
      metadata?: Record<string, string | undefined> | null;
      payment_id?: string | null;
    };
    const metadata = payment.metadata ?? {};
    const checkoutSessionId = payment.checkout_session_id ?? null;
    const eventKey = webhookId || payment.payment_id || `${event.type}:${event.timestamp}`;

    const claimed = await claimWebhookEvent({
      checkoutSessionId,
      eventKey,
      eventType: event.type,
      payload: event,
      provider: 'dodo',
    });

    if (!claimed) {
      return jsonWithRequestId({ received: true }, requestId);
    }

    const checkoutSession = checkoutSessionId
      ? await getCheckoutSessionRecord(checkoutSessionId)
      : null;
    const purchaseKind = metadata.purchase_kind;

    if (purchaseKind !== 'api_plan') {
      await markWebhookEventProcessed('dodo', eventKey, 'ignored');
      return jsonWithRequestId({ received: true }, requestId);
    }

    const apiKeyId = metadata.api_key_id ?? checkoutSession?.api_key_id ?? null;
    const keyHash = metadata.key_hash ?? checkoutSession?.key_hash ?? null;
    const tierKey = metadata.tier_key ?? checkoutSession?.tier_key ?? null;
    const credits = Number.parseInt(metadata.credits ?? '0', 10);
    const baseRequestsLimit = Number.parseInt(
      metadata.base_requests_limit ?? String(checkoutSession?.base_requests_limit ?? 0),
      10
    );

    if (event.type in FAILURE_STATUSES) {
      const failureStatus = FAILURE_STATUSES[event.type as keyof typeof FAILURE_STATUSES];

      if (checkoutSessionId) {
        await updatePurchaseHistoryStatus(checkoutSessionId, failureStatus);
        await updateCheckoutSessionStatus(checkoutSessionId, failureStatus);
      }

      logWarn('payments.webhook_payment_failed', {
        checkoutSessionId,
        eventKey,
        requestId,
        status: failureStatus,
      });
      await markWebhookEventProcessed('dodo', eventKey, 'processed');
      return jsonWithRequestId({ received: true }, requestId);
    }

    if (!tierKey || !Number.isFinite(credits) || credits <= 0) {
      await markWebhookEventProcessed('dodo', eventKey, 'ignored');
      return jsonWithRequestId({ received: true }, requestId);
    }

    const tier = findPricingTierByName(tierKey);

    if (!tier || (!apiKeyId && !keyHash)) {
      await markWebhookEventProcessed('dodo', eventKey, 'ignored');
      return jsonWithRequestId({ received: true }, requestId);
    }

    const fulfillment = await fulfillApiPlanPurchase(
      apiKeyId,
      tier.key,
      credits,
      Number.isFinite(baseRequestsLimit) ? baseRequestsLimit : 0,
      checkoutSessionId ?? undefined,
      keyHash
    );

    if (!fulfillment.success) {
      await markWebhookEventProcessed(
        'dodo',
        eventKey,
        'failed',
        'Payment was confirmed but credits could not be fulfilled'
      );

      logError('payments.webhook_fulfillment_failed', {
        apiKeyId,
        checkoutSessionId,
        eventKey,
        requestId,
        tierKey,
      });
      return jsonWithRequestId({ received: true }, requestId, { status: 500 });
    }

    if (checkoutSessionId) {
      await updateCheckoutSessionStatus(checkoutSessionId, 'succeeded');
    }

    logInfo('payments.webhook_fulfillment_succeeded', {
      apiKeyId: fulfillment.apiKeyId,
      checkoutSessionId,
      eventKey,
      requestId,
      tierKey,
    });
    await markWebhookEventProcessed('dodo', eventKey, 'processed');
    return jsonWithRequestId({ received: true }, requestId);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Invalid webhook signature';

    if (webhookId) {
      try {
        await markWebhookEventProcessed('dodo', webhookId, 'failed', message);
      } catch (markError: unknown) {
        logError('payments.webhook_mark_failed', {
          error:
            markError instanceof Error ? markError.message : 'Failed to mark webhook error',
          requestId,
          webhookId,
        });
      }
    }

    logError('payments.webhook_invalid', {
      error: message,
      requestId,
      webhookId,
    });
    return jsonWithRequestId({ error: 'Invalid webhook request' }, requestId, { status: 401 });
  }
}
