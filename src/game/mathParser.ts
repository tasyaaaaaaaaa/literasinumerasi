import { SPACE_TARGET_POOL } from './questions';

type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

export type ParseResult =
  | { ok: true; value: number; operatorCount: number; normalized: string }
  | { ok: false; error: string };

export function normalizeDisplayExpression(raw: string): string {
  return raw
    .replace(/\s+/g, '')
    .replace(/[×xX]/g, '×')
    .replace(/\*/g, '×')
    .replace(/[÷:]/g, '÷')
    .replace(/\//g, '÷')
    .replace(/[−–]/g, '−');
}

function tokenize(raw: string): { ok: true; tokens: Token[]; operatorCount: number } | { ok: false; error: string } {
  const cleaned = raw
    .replace(/\s+/g, '')
    .replace(/[×xX]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/[−–]/g, '-');

  if (cleaned.length === 0) {
    return { ok: false, error: 'Masukkan operasi hitung terlebih dahulu.' };
  }

  const tokens: Token[] = [];
  let operatorCount = 0;
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (ch >= '0' && ch <= '9') {
      let numStr = '';
      while (i < cleaned.length && cleaned[i] >= '0' && cleaned[i] <= '9') {
        numStr += cleaned[i];
        i++;
      }
      if (numStr.length > 6) {
        return { ok: false, error: 'Angka terlalu besar.' };
      }
      tokens.push({ type: 'num', value: Number(numStr) });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      operatorCount++;
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    return { ok: false, error: `Karakter "${ch}" tidak diizinkan.` };
  }

  return { ok: true, tokens, operatorCount };
}

/**
 * Safe recursive-descent arithmetic evaluator supporting +, -, *, /, ^, and ().
 * Right-associative exponentiation, standard PEMDAS/BODMAS precedence.
 * Requires at least one arithmetic operator so players compose a calculation.
 */
export function evaluateMathExpression(raw: string): ParseResult {
  const lex = tokenize(raw);
  if (!lex.ok) return lex;
  if (lex.operatorCount < 1) {
    return { ok: false, error: 'Gunakan minimal 1 operasi (+ − × ÷ ^).' };
  }

  const { tokens } = lex;
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub(): number {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; value: '+' | '-' }).value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
      guardMagnitude(left);
    }
    return left;
  }

  function parseMulDiv(): number {
    let left = parseUnary();
    while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[*/]$/)) {
      const op = (consume() as { type: 'op'; value: '*' | '/' }).value;
      const right = parseUnary();
      if (op === '/') {
        if (Math.abs(right) < 1e-12) {
          throw new Error('Tidak dapat membagi dengan nol.');
        }
        left = left / right;
      } else {
        left = left * right;
      }
      guardMagnitude(left);
    }
    return left;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '-') {
      consume();
      return -parseUnary();
    }
    if (tok?.type === 'op' && tok.value === '+') {
      consume();
      return parseUnary();
    }
    return parsePower();
  }

  function parsePower(): number {
    const base = parsePrimary();
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '^') {
      consume();
      const exp = parseUnary();
      if (Math.abs(exp) > 12) {
        throw new Error('Pangkat maksimal 12.');
      }
      if (base < 0 && !Number.isInteger(exp)) {
        throw new Error('Hasil pangkat tidak terdefinisi.');
      }
      const val = Math.pow(base, exp);
      guardMagnitude(val);
      return val;
    }
    return base;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) {
      throw new Error('Operasi hitung belum lengkap.');
    }
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseAddSub();
      if (peek()?.type !== 'rparen') {
        throw new Error('Tanda kurung tutup ")" kurang.');
      }
      consume();
      return inner;
    }
    throw new Error('Susunan operasi tidak valid.');
  }

  function guardMagnitude(n: number) {
    if (!Number.isFinite(n) || Math.abs(n) > 1_000_000_000) {
      throw new Error('Hasil perhitungan terlalu besar.');
    }
  }

  try {
    const value = parseAddSub();
    if (pos < tokens.length) {
      return { ok: false, error: 'Susunan operasi tidak valid.' };
    }
    // Clean binary floating rounding such as 0.1 + 0.2
    const rounded = Math.abs(value - Math.round(value)) < 1e-9 ? Math.round(value) : Number(value.toFixed(2));
    return {
      ok: true,
      value: rounded,
      operatorCount: lex.operatorCount,
      normalized: normalizeDisplayExpression(raw),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Susunan operasi tidak valid.',
    };
  }
}

export function evaluateSpaceShot(
  expression: string,
  target: number
):
  | { status: 'invalid'; message: string }
  | { status: 'hit'; computed: number; normalized: string }
  | { status: 'miss'; computed: number; normalized: string } {
  const parsed = evaluateMathExpression(expression);
  if (!parsed.ok) {
    return { status: 'invalid', message: parsed.error };
  }
  if (Math.abs(parsed.value - target) < 1e-6) {
    return { status: 'hit', computed: parsed.value, normalized: parsed.normalized };
  }
  return { status: 'miss', computed: parsed.value, normalized: parsed.normalized };
}

export function pickNextTarget(
  activeValues: number[],
  recentValues: number[] = [],
  rng: () => number = Math.random
): number {
  const blocked = new Set([...activeValues, ...recentValues.slice(-4)]);
  const pool = SPACE_TARGET_POOL.filter((v) => !blocked.has(v));
  const source = pool.length > 0 ? pool : SPACE_TARGET_POOL.filter((v) => !activeValues.includes(v));
  const idx = Math.floor(rng() * source.length);
  return source[idx] ?? 24;
}
