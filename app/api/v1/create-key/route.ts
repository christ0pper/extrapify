import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error:
        'Free API key creation has been removed. Purchase a credit pack to receive an API key.',
    },
    { status: 403 }
  );
}
