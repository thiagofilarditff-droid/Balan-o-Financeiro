function roundHalfAway(v: number): number {
  return Math.sign(v) * Math.round(Math.abs(v));
}

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function dec2(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

/** Milhares inteiros, negativo entre parênteses, zero como traço. */
export function fmtMil(v: number): string {
  const r = roundHalfAway(v);
  if (r === 0) return '-';
  return r < 0 ? `(${group(-r)})` : group(r);
}

export function fmtPct(p: number | null): string {
  if (p === null || !Number.isFinite(p)) return 'n/d';
  const s = dec2(Math.abs(p));
  return p < 0 && s !== '0,00' ? `(${s})` : s;
}

/** v em milhares de reais (sempre pelo valor absoluto). */
export function fmtExtenso(v: number): string {
  const a = Math.abs(v);
  let n: number;
  let one: string;
  let many: string;
  if (a >= 1_000_000) [n, one, many] = [a / 1_000_000, 'bilhão', 'bilhões'];
  else if (a >= 1_000) [n, one, many] = [a / 1_000, 'milhão', 'milhões'];
  else [n, one, many] = [a, 'mil', 'mil'];
  const rounded = Math.round(n * 100) / 100;
  return `R$ ${dec2(rounded)} ${rounded < 2 ? one : many}`;
}

/**
 * Análise horizontal (%) do modelo: cur/prev − 1. Quando os sinais diferem
 * (ex.: superávit → déficit) usa (cur − prev)/|prev|, que mantém o sentido da variação.
 */
export function ahPct(cur: number, prev: number): number | null {
  if (prev === 0) return null;
  return (cur > 0) === (prev > 0) || cur === 0 ? (cur / prev - 1) * 100 : ((cur - prev) / Math.abs(prev)) * 100;
}
