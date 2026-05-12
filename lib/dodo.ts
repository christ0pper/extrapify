import DodoPayments from 'dodopayments';

function getEnvironment() {
  const environment = process.env.DODO_PAYMENTS_ENVIRONMENT;

  if (environment === 'test_mode' || environment === 'live_mode') {
    return environment;
  }

  return 'test_mode';
}

export function getDodoClient() {
  const bearerToken = process.env.DODO_PAYMENTS_API_KEY;

  if (!bearerToken) {
    throw new Error('DODO_PAYMENTS_API_KEY is missing');
  }

  return new DodoPayments({
    bearerToken,
    environment: getEnvironment(),
    webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY,
  });
}
