import { describe, expect, it } from 'vitest';
import { RemoteFetchError, validatePublicUrl } from '@/lib/http-safety';

async function codeOf(input: string) {
  try {
    await validatePublicUrl(input);
  } catch (error) {
    return error instanceof RemoteFetchError ? error.code : 'other_error';
  }
  return 'allowed';
}

describe('validatePublicUrl (SSRF guard)', () => {
  it('allows a public IP address over http and https', async () => {
    expect(await codeOf('https://93.184.216.34/page')).toBe('allowed');
    expect(await codeOf('http://93.184.216.34')).toBe('allowed');
  });

  it.each([
    'http://127.0.0.1',
    'http://10.0.0.5',
    'http://172.16.0.1',
    'http://192.168.1.1',
    'http://169.254.169.254/latest/meta-data',
    'http://100.64.0.1',
    'http://0.0.0.0',
  ])('blocks private or metadata address %s', async (url) => {
    expect(await codeOf(url)).toBe('private_host');
  });

  it('does not treat the edges of private ranges as public', async () => {
    expect(await codeOf('http://172.15.255.255')).toBe('allowed');
    expect(await codeOf('http://172.32.0.1')).toBe('allowed');
    expect(await codeOf('http://172.31.255.255')).toBe('private_host');
  });

  it('rejects non-http protocols', async () => {
    expect(await codeOf('file:///etc/passwd')).toBe('invalid_protocol');
    expect(await codeOf('ftp://93.184.216.34')).toBe('invalid_protocol');
  });

  it('rejects non-standard ports', async () => {
    expect(await codeOf('http://93.184.216.34:6379')).toBe('invalid_port');
  });

  it('rejects embedded credentials', async () => {
    expect(await codeOf('http://user:pass@93.184.216.34')).toBe('embedded_credentials');
  });

  it('rejects malformed URLs', async () => {
    expect(await codeOf('not a url')).toBe('invalid_url');
  });

  it('never allows an IPv6 loopback literal', async () => {
    expect(await codeOf('http://[::1]/')).not.toBe('allowed');
  });
});
