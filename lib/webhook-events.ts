import { supabase } from '@/lib/supabase';

export async function claimWebhookEvent({
  checkoutSessionId = null,
  eventKey,
  eventType,
  payload,
  provider,
}: {
  checkoutSessionId?: string | null;
  eventKey: string;
  eventType: string;
  payload: unknown;
  provider: string;
}) {
  const { error } = await supabase.from('webhook_events').insert({
    checkout_session_id: checkoutSessionId,
    event_key: eventKey,
    event_type: eventType,
    payload,
    processed_at: null,
    provider,
    status: 'received',
    updated_at: new Date().toISOString(),
  });

  if (error) {
    if (error.code === '23505') {
      return false;
    }

    throw new Error(`Failed to persist webhook event: ${error.message}`);
  }

  return true;
}

export async function markWebhookEventProcessed(
  provider: string,
  eventKey: string,
  status: 'processed' | 'ignored' | 'failed',
  errorMessage?: string | null
) {
  const { error } = await supabase
    .from('webhook_events')
    .update({
      error_message: errorMessage ?? null,
      processed_at: status === 'processed' || status === 'ignored'
        ? new Date().toISOString()
        : null,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('provider', provider)
    .eq('event_key', eventKey);

  if (error) {
    throw new Error(`Failed to update webhook event: ${error.message}`);
  }
}
