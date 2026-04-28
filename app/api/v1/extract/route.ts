import { NextRequest, NextResponse } from 'next/server';
import { extractReadableContent } from '../../../../lib/extract';
import Anthropic from '@anthropic-ai/sdk';
import pRetry from 'p-retry';
import { supabase } from '../../../../lib/supabase';
import { hashApiKey } from '../../../../lib/hash';

// Pinned to claude-sonnet-4-6 ($3/M input, $15/M output).
// Check https://docs.anthropic.com/en/docs/about-claude/models/overview for newer versions.
const MODEL = 'claude-sonnet-4-6';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function POST(req: NextRequest) {
  let keyData: any = null;
  let url = '';
  let schema: any = null;

  try {
    const body = await req.json();
    url = body.url;
    schema = body.schema;
    const mode = body.mode || 'auto';

    // ✅ URL validation
    try {
      new URL(url);
    } catch {
      return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
    }

    // ✅ Basic validation
    if (!url || !schema) {
      return NextResponse.json(
        { error: 'Missing url or schema' },
        { status: 400 }
      );
    }

    // ✅ Schema validation (422)
    if (typeof schema !== 'object' || Array.isArray(schema)) {
      return NextResponse.json(
        { error: 'Invalid schema format' },
        { status: 422 }
      );
    }

    for (const key in schema) {
      if (typeof schema[key] !== 'string') {
        return NextResponse.json(
          { error: 'Schema values must be strings' },
          { status: 422 }
        );
      }
    }

    // 🔐 API key
    const apiKey = req.headers.get('x-api-key')?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Missing API key' },
        { status: 401 }
      );
    }

    const hashedKey = hashApiKey(apiKey);

    const { data, error } = await supabase
      .from('api_keys')
      .select('*')
      .eq('key_hash', hashedKey)
      .maybeSingle();

    if (!data || error) {
      return NextResponse.json(
        { error: 'Invalid API key' },
        { status: 401 }
      );
    }

    keyData = data;

    // 🚦 Rate limiting — 1 req/sec per key
    // TODO: replace with Redis (Upstash) for distributed safety before scaling
    const now = Date.now();
    const last = new Date(keyData.last_request_at || 0).getTime();

    if (now - last < 1000) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429 }
      );
    }

    // 💳 Credit check
    if (keyData.requests_used >= keyData.requests_limit) {
      return NextResponse.json(
        { error: 'Credits exhausted' },
        { status: 402 }
      );
    }

    // ✅ Update last_request_at EARLY (reduces race window)
    await supabase
      .from('api_keys')
      .update({ last_request_at: new Date().toISOString() })
      .eq('id', keyData.id);

    // 🌐 Fetch page (primary)
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let html = '';

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0',
        },
      });

      clearTimeout(timeout);

      if (!res.ok) throw new Error();

      html = await res.text();
    } catch {
      clearTimeout(timeout);
    }

    let content = html ? extractReadableContent(html, url) : '';

    // 🧠 Puppeteer fallback — disabled until Vercel-compatible setup is added.
    // To re-enable: install `puppeteer-core` + `@sparticuz/chromium` and
    // replace the puppeteer.launch() call below with the @sparticuz/chromium launcher.
    //
    // if (!content || content.trim().length < 100) {
    //   let browser: any;
    //   try {
    //     const puppeteer = await import('puppeteer');
    //     browser = await puppeteer.launch({
    //       headless: true,
    //       args: ['--no-sandbox'],
    //     });
    //     const page = await browser.newPage();
    //     await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });
    //     html = await page.content();
    //     content = extractReadableContent(html, url);
    //   } finally {
    //     if (browser) await browser.close();
    //   }
    // }

    if (!content || content.length < 50) {
      throw new Error('Content extraction failed');
    }

    const trimmedContent = content.slice(0, 8000);

    // 🤖 Prompt
    const userPrompt = `
Mode: ${mode}

Extract JSON strictly matching schema:
${JSON.stringify(schema)}

Rules:
- Only JSON
- No explanation
- Use null if missing

Content:
${trimmedContent}
`;

    // ⏱️ Claude with timeout + real usage tracking
    const result = await Promise.race([
      pRetry(
        async () => {
          const message = await anthropic.messages.create({
            model: MODEL,
            max_tokens: 1000,
            system:
              'You are a strict JSON extraction engine. Return only raw JSON — no markdown, no explanation, no extra fields.',
            messages: [{ role: 'user', content: userPrompt }],
          });

          const textBlock = message.content.find((b) => b.type === 'text');

          if (!textBlock || textBlock.type !== 'text') {
            throw new Error('No text response from Claude');
          }

          const text = textBlock.text.trim();
          if (!text) throw new Error('Empty response');

          return {
            raw: text,
            usage: message.usage,
          };
        },
        { retries: 2 }
      ),

      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('LLM timeout')), 15000)
      ),
    ]);

    const raw = result.raw;
    const usage = result.usage;

    const cleaned = raw.replace(/```json|```/g, '').trim();

    // 📦 Parse JSON with fallback regex
    let parsed: any;

    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
      if (!match) throw new Error('Invalid JSON from model');
      parsed = JSON.parse(match[0]);
    }

    const isArray = Array.isArray(parsed);
    const dataOut = isArray ? parsed : [parsed];

    // 📊 Confidence — % of schema fields filled per item
    const totalFields = Object.keys(schema).length;

    const confidence =
      dataOut.reduce((acc: number, item: any) => {
        const filled = Object.values(item).filter(
          (v) => v !== null && v !== ''
        ).length;
        return acc + (totalFields ? filled / totalFields : 0);
      }, 0) / dataOut.length;

    // 💰 Real token counts from Claude response
    const inputTokens = usage.input_tokens;
    const outputTokens = usage.output_tokens;
    const tokens_used = inputTokens + outputTokens;

    // Claude Sonnet: $3/M input, $15/M output
    const cost_usd =
      (inputTokens / 1_000_000) * 3 +
      (outputTokens / 1_000_000) * 15;

    // ⚡ Safe increment via SQL RPC (avoids read-modify-write race)
    await supabase.rpc('increment_requests', {
      key_id: keyData.id,
    });

    // 🧾 Log success
    await supabase.from('extractions').insert({
      api_key_id: keyData.id,
      url,
      schema,
      result: parsed,
      tokens_used,
      cost_usd,
      status: 'success',
    });

    return NextResponse.json({
      extracted: isArray ? dataOut : dataOut[0],
      type: isArray ? 'list' : 'single',
      count: dataOut.length,
      confidence,
      tokens_used,
    });

  } catch (err: any) {
    console.error('ERROR:', err?.message);

    // 🧾 Log failure
    if (keyData && url && schema) {
      await supabase.from('extractions').insert({
        api_key_id: keyData.id,
        url,
        schema,
        result: null,
        tokens_used: 0,
        cost_usd: 0,
        status: 'failed',
      });
    }

    return NextResponse.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
