import DodoPayments from 'dodopayments';
import { getPaymentsEnv } from '@/lib/env';

function getEnvironment() {
  return getPaymentsEnv().DODO_PAYMENTS_ENVIRONMENT;
}

export function getDodoClient() {
  const env = getPaymentsEnv();

  return new DodoPayments({
    bearerToken: env.DODO_PAYMENTS_API_KEY,
    environment: getEnvironment(),
    webhookKey: env.DODO_PAYMENTS_WEBHOOK_KEY,
  });
}
