import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/supabase', () => ({ supabase: {} }));

import { hashApiKey } from '@/lib/hash';
import { createApiKeyMaterial } from '@/lib/api-key-factory';

describe('hashApiKey', () => {
  it('is deterministic and returns a 64-char hex digest', () => {
    const hash = hashApiKey('sk_live_example');
    expect(hash).toBe(hashApiKey('sk_live_example'));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('gives different hashes for different keys', () => {
    expect(hashApiKey('key-a')).not.toBe(hashApiKey('key-b'));
  });
});

describe('createApiKeyMaterial', () => {
  it('creates a prefixed random key and returns only its hash for storage', () => {
    const { rawKey, keyHash } = createApiKeyMaterial();
    expect(rawKey).toMatch(/^sk_live_[0-9a-f]{48}$/);
    expect(keyHash).toBe(hashApiKey(rawKey));
    expect(keyHash).not.toContain(rawKey);
  });

  it('never repeats a key', () => {
    expect(createApiKeyMaterial().rawKey).not.toBe(createApiKeyMaterial().rawKey);
  });
});
