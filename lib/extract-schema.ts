import { z } from 'zod';

const SUPPORTED_TYPES = [
  'string',
  'number',
  'integer',
  'float',
  'boolean',
  'date',
  'datetime',
  'url',
] as const;

const SUPPORTED_TYPE_SET = new Set<string>(SUPPORTED_TYPES);
const MAX_SCHEMA_DEPTH = 5;
const MAX_SCHEMA_FIELDS = 50;
const MAX_URL_LENGTH = 2048;

type SupportedLeafType = (typeof SUPPORTED_TYPES)[number];
export type ExtractionMode = 'auto' | 'single' | 'list';
export type ExtractionSchemaNode = string | { [key: string]: ExtractionSchemaNode };
export type ExtractionSchemaObject = { [key: string]: ExtractionSchemaNode };

export class ExtractionValidationError extends Error {
  status: number;

  constructor(message: string, status = 422) {
    super(message);
    this.name = 'ExtractionValidationError';
    this.status = status;
  }
}

export const extractRequestBodySchema = z
  .object({
    url: z.string().trim().min(1).max(MAX_URL_LENGTH),
    schema: z.record(z.string(), z.unknown()),
    mode: z.enum(['auto', 'single', 'list']).default('auto'),
  })
  .strict();

function normalizeLeafType(value: string) {
  return value.trim().toLowerCase();
}

function isArrayLeaf(value: string) {
  return normalizeLeafType(value).endsWith('[]');
}

function getLeafBaseType(value: string): SupportedLeafType | null {
  const normalized = normalizeLeafType(value);
  const baseType = normalized.endsWith('[]')
    ? normalized.slice(0, -2)
    : normalized;

  return SUPPORTED_TYPE_SET.has(baseType)
    ? (baseType as SupportedLeafType)
    : null;
}

function validateSchemaNode(
  node: unknown,
  path: string[],
  issues: string[],
  depth: number
): number {
  if (depth > MAX_SCHEMA_DEPTH) {
    issues.push(`${path.join('.') || '(root)'} exceeds the maximum nesting depth of ${MAX_SCHEMA_DEPTH}.`);
    return 0;
  }

  if (typeof node === 'string') {
    const normalized = normalizeLeafType(node);
    const baseType = getLeafBaseType(normalized);

    if (!baseType) {
      issues.push(
        `${path.join('.') || '(root)'} uses unsupported type "${node}".`
      );
      return 1;
    }

    const bracketCount = (normalized.match(/\[\]/g) ?? []).length;
    if (bracketCount > 1) {
      issues.push(
        `${path.join('.') || '(root)'} cannot use nested array types like "${node}".`
      );
    }

    return 1;
  }

  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    issues.push(`${path.join('.') || '(root)'} must be a string type or nested object.`);
    return 0;
  }

  const entries = Object.entries(node as Record<string, unknown>);
  if (entries.length === 0) {
    issues.push(`${path.join('.') || '(root)'} must contain at least one field.`);
    return 0;
  }

  let fieldCount = 0;

  for (const [key, value] of entries) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      issues.push(`${[...path, key].join('.')} is not a valid field name.`);
    }

    fieldCount += validateSchemaNode(value, [...path, key], issues, depth + 1);
  }

  return fieldCount;
}

export function parseExtractionRequestBody(input: unknown) {
  const parsed = extractRequestBodySchema.safeParse(input);

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ExtractionValidationError(issue?.message || 'Invalid request body', 400);
  }

  const issues: string[] = [];
  const fieldCount = validateSchemaNode(parsed.data.schema, [], issues, 1);

  if (fieldCount === 0) {
    issues.push('Schema must declare at least one field.');
  }

  if (fieldCount > MAX_SCHEMA_FIELDS) {
    issues.push(`Schema exceeds the maximum of ${MAX_SCHEMA_FIELDS} fields.`);
  }

  if (issues.length > 0) {
    throw new ExtractionValidationError(issues.join(' '), 422);
  }

  return {
    url: parsed.data.url,
    schema: parsed.data.schema as ExtractionSchemaObject,
    mode: parsed.data.mode,
  };
}

function createNullableLeafSchema(baseType: SupportedLeafType) {
  switch (baseType) {
    case 'string':
      return z.union([z.string(), z.number(), z.boolean()]).transform(String).nullable();
    case 'number':
    case 'float':
      return z
        .union([
          z.number(),
          z.string().trim().regex(/^-?\d+(\.\d+)?$/).transform(Number),
        ])
        .refine(Number.isFinite, 'Expected a valid number')
        .nullable();
    case 'integer':
      return z
        .union([
          z.number().int(),
          z.string().trim().regex(/^-?\d+$/).transform(Number),
        ])
        .refine(Number.isInteger, 'Expected an integer')
        .nullable();
    case 'boolean':
      return z
        .union([
          z.boolean(),
          z
            .string()
            .trim()
            .toLowerCase()
            .refine((value) => value === 'true' || value === 'false')
            .transform((value) => value === 'true'),
        ])
        .nullable();
    case 'date':
      return z
        .string()
        .trim()
        .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), 'Expected an ISO date')
        .nullable();
    case 'datetime':
      return z
        .string()
        .trim()
        .datetime({ offset: true })
        .nullable();
    case 'url':
      return z
        .string()
        .trim()
        .url()
        .nullable();
  }
}

function createOutputSchema(node: ExtractionSchemaNode): z.ZodType<unknown> {
  if (typeof node === 'string') {
    const baseType = getLeafBaseType(node);

    if (!baseType) {
      throw new Error(`Unsupported schema type "${node}"`);
    }

    if (isArrayLeaf(node)) {
      return z.array(createNullableLeafSchema(baseType)).nullable();
    }

    return createNullableLeafSchema(baseType);
  }

  const shape: Record<string, z.ZodType<unknown>> = {};

  for (const [key, value] of Object.entries(node)) {
    shape[key] = createOutputSchema(value);
  }

  return z.object(shape).strict().nullable();
}

export function validateAndNormalizeModelOutput(
  parsed: unknown,
  schema: ExtractionSchemaObject,
  mode: ExtractionMode
) {
  const objectSchema = z.object(
    Object.fromEntries(
      Object.entries(schema).map(([key, value]) => [key, createOutputSchema(value)])
    )
  ).strict();

  const validateItem = (value: unknown) => objectSchema.parse(value);

  if (Array.isArray(parsed)) {
    const items = z.array(objectSchema).parse(parsed);
    return {
      extracted: items,
      type: 'list' as const,
      count: items.length,
    };
  }

  const single = validateItem(parsed);

  if (mode === 'list') {
    return {
      extracted: [single],
      type: 'list' as const,
      count: 1,
    };
  }

  return {
    extracted: single,
    type: 'single' as const,
    count: 1,
  };
}

function countFilledValues(value: unknown): number {
  if (value === null || value === '') {
    return 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0 ? 1 : 0;
  }

  if (value && typeof value === 'object') {
    return Object.values(value).reduce((sum, item) => sum + countFilledValues(item), 0);
  }

  return 1;
}

function countSchemaLeaves(node: ExtractionSchemaNode): number {
  if (typeof node === 'string') {
    return 1;
  }

  return Object.values(node).reduce((sum, item) => sum + countSchemaLeaves(item), 0);
}

export function computeConfidenceScore(
  extracted: Record<string, unknown> | Array<Record<string, unknown>>,
  schema: ExtractionSchemaObject
) {
  const items = Array.isArray(extracted) ? extracted : [extracted];
  const totalFields = countSchemaLeaves(schema);

  if (items.length === 0 || totalFields === 0) {
    return 0;
  }

  return (
    items.reduce((sum, item) => sum + countFilledValues(item) / totalFields, 0) /
    items.length
  );
}
