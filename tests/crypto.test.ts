import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  process.env.PURCHASE_STATE_SECRET = 'test-secret-that-is-long-enough-for-validation-0123456789';
});

describe('crypto helpers', () => {
  it('hashValue is a stable sha256 hex digest', async () => {
    const { hashValue } = await import('@/lib/crypto');
    expect(hashValue('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('safeCompare matches equal strings and rejects different or different-length ones', async () => {
    const { safeCompare } = await import('@/lib/crypto');
    expect(safeCompare('same', 'same')).toBe(true);
    expect(safeCompare('same', 'diff')).toBe(false);
    expect(safeCompare('short', 'longer-value')).toBe(false);
  });

  it('encrypts and decrypts round-trip with a fresh IV each time', async () => {
    const { encryptText, decryptText } = await import('@/lib/crypto');
    const first = encryptText('checkout-state');
    const second = encryptText('checkout-state');
    expect(first).not.toBe(second);
    expect(decryptText(first)).toBe('checkout-state');
  });

  it('rejects tampered ciphertext', async () => {
    const { encryptText, decryptText } = await import('@/lib/crypto');
    const [iv, tag, data] = encryptText('secret').split('.');
    const flipped = data.slice(0, -1) + (data.endsWith('A') ? 'B' : 'A');
    expect(() => decryptText([iv, tag, flipped].join('.'))).toThrow();
    expect(() => decryptText('not-valid')).toThrow('Invalid encrypted value');
  });
});
