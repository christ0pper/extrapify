import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error:
        'API key regeneration is temporarily disabled until authenticated dashboard access is implemented.',
    },
    { status: 403 }
  );
}
