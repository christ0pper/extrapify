import { describe, expect, it } from 'vitest';
import {
  ExtractionValidationError,
  parseExtractionRequestBody,
} from '@/lib/extract-schema';

const valid = {
  url: 'https://example.com/product',
  schema: { title: 'string', price: 'number', tags: 'string[]' },
};

function errorOf(input: unknown) {
  try {
    parseExtractionRequestBody(input);
  } catch (error) {
    return error as ExtractionValidationError;
  }
  return null;
}

describe('parseExtractionRequestBody', () => {
  it('accepts a valid body and defaults mode to auto', () => {
    const result = parseExtractionRequestBody(valid);
    expect(result.mode).toBe('auto');
    expect(result.url).toBe(valid.url);
  });

  it('accepts nested objects and array types', () => {
    expect(() =>
      parseExtractionRequestBody({
        ...valid,
        schema: { seller: { name: 'string', url: 'url' }, prices: 'float[]' },
      })
    ).not.toThrow();
  });

  it('rejects unknown top-level fields', () => {
    expect(errorOf({ ...valid, extra: true })?.status).toBe(400);
  });

  it('rejects a missing url or schema', () => {
    expect(errorOf({ schema: valid.schema })?.status).toBe(400);
    expect(errorOf({ url: valid.url })?.status).toBe(400);
  });

  it('rejects an invalid mode', () => {
    expect(errorOf({ ...valid, mode: 'everything' })?.status).toBe(400);
  });

  it('rejects unsupported leaf types with a 422', () => {
    const error = errorOf({ ...valid, schema: { title: 'banana' } });
    expect(error).toBeInstanceOf(ExtractionValidationError);
    expect(error?.status).toBe(422);
    expect(error?.message).toContain('unsupported type');
  });

  it('rejects nested array types', () => {
    expect(errorOf({ ...valid, schema: { grid: 'string[][]' } })?.status).toBe(422);
  });

  it('rejects invalid field names', () => {
    expect(errorOf({ ...valid, schema: { 'bad name': 'string' } })?.status).toBe(422);
  });

  it('rejects an empty schema and empty nested objects', () => {
    expect(errorOf({ ...valid, schema: {} })?.status).toBe(422);
    expect(errorOf({ ...valid, schema: { seller: {} } })?.status).toBe(422);
  });

  it('rejects schemas nested deeper than the limit', () => {
    const deep = { a: { b: { c: { d: { e: { f: 'string' } } } } } };
    expect(errorOf({ ...valid, schema: deep })?.status).toBe(422);
  });
});
