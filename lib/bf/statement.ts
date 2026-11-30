import { normalize } from './parse';
import { BfError, type Pair, type Parsed, type RawRow } from './types';

export type GroupKey = 'rec' | 'tfr' | 'rex' | 'sant' | 'desp' | 'tfc' | 'pex' | 'sseg';
export type SideKey = 'in' | 'out';
export type Item = { label: string; cur: number; prev: number; children: Item[] };
export type Group = { key: GroupKey; label: string; numeral: string; total: Pair; subs: Item[] };
export type Side = { key: SideKey; head: string; groups: Group[]; total: Pair };
export type Line = {
  kind: 'head' | 'group' | 'sub' | 'total' | 'spacer';
  label: string;
  cur: number;
  prev: number;
  side?: SideKey;
  numeral?: string;
  /** Linha que recebe o número da NE (receitas = 17, despesas = 18 no modelo). */
  neKey?: 'rec' | 'desp';
};
export type Statement = { lines: Line[]; in: Side; out: Side; groups: Record<GroupKey, Group> };

const SPEC: Record<SideKey, { head: string; groups: { key: GroupKey; match: string; numeral: string; name: string }[] }> = {
  in: {
    head: 'INGRESSOS',
    groups: [
      { key: 'rec', match: 'receitas orcamentarias', numeral: 'I', name: 'Receitas Orçamentárias' },
      { key: 'tfr', match: 'transferencias financeiras recebidas', numeral: 'II', name: 'Transferências Financeiras Recebidas' },
      { key: 'rex', match: 'recebimentos extraorcamentarios', numeral: 'III', name: 'Recebimentos Extraorçamentários' },
      { key: 'sant', match: 'saldo do exercicio anterior', numeral: 'IV', name: 'Saldo do Exercício Anterior' },
    ],
  },
  out: {
    head: 'DISPÊNDIOS',
    groups: [
      { key: 'desp', match: 'despesas orcamentarias', numeral: 'VI', name: 'Despesas Orçamentárias' },
      { key: 'tfc', match: 'transferencias financeiras concedidas', numeral: 'VII', name: 'Transferências Financeiras Concedidas' },
      { key: 'pex', match: 'pagamentos extraorcamentarios', numeral: 'VIII', name: 'Pagamentos Extraorçamentários' },
      { key: 'sseg', match: 'saldo para o exercicio seguinte', numeral: 'IX', name: 'Saldo para o Exercício Seguinte' },
    ],
  },
};

function buildSide(key: SideKey, rows: RawRow[]): Side {
  const spec = SPEC[key];
  const groups: Group[] = [];
  let total: Pair | null = null;
  let g: Group | null = null;
  let sub: Item | null = null;
  for (const r of rows) {
    if (r.level === 0) {
      g = null; sub = null;
      const n = normalize(r.label);
      if (n === 'total') { total = { cur: r.cur, prev: r.prev }; continue; }
      const s = spec.groups.find((x) => n === x.match);
      if (s) {
        g = { key: s.key, label: r.label, numeral: s.numeral, total: { cur: r.cur, prev: r.prev }, subs: [] };
        groups.push(g);
      }
    } else if (r.level === 1 && g) {
      sub = { label: r.label, cur: r.cur, prev: r.prev, children: [] };
      g.subs.push(sub);
    } else if (r.level === 2 && sub) {
      sub.children.push({ label: r.label, cur: r.cur, prev: r.prev, children: [] });
    }
  }
  for (const s of spec.groups) {
    if (!groups.some((x) => x.key === s.key)) throw new BfError(`Linha não encontrada no arquivo (${spec.head}): ${s.name}.`);
  }
  if (!total) throw new BfError(`Linha TOTAL não encontrada no arquivo (${spec.head}).`);
  return { key, head: spec.head, groups: spec.groups.map((s) => groups.find((x) => x.key === s.key)!), total };
}

const isZero = (i: { cur: number; prev: number }) => Math.abs(i.cur) < 0.005 && Math.abs(i.prev) < 0.005;

/** Diagrama a demonstração: níveis 0 e 1; linhas de nível 1 zeradas nos dois anos (ex.: Aporte ao RPPS) não aparecem, como no modelo. */
export function buildStatement(p: Parsed): Statement {
  const sides = { in: buildSide('in', p.ingressos), out: buildSide('out', p.dispendios) };
  const lines: Line[] = [];
  for (const k of ['in', 'out'] as const) {
    const s = sides[k];
    if (k === 'out') lines.push({ kind: 'spacer', label: '', cur: 0, prev: 0 });
    lines.push({ kind: 'head', label: s.head, cur: 0, prev: 0, side: k });
    for (const g of s.groups) {
      lines.push({ kind: 'group', label: g.label, cur: g.total.cur, prev: g.total.prev, numeral: g.numeral, neKey: g.key === 'rec' ? 'rec' : g.key === 'desp' ? 'desp' : undefined });
      for (const i of g.subs) if (!isZero(i)) lines.push({ kind: 'sub', label: i.label, cur: i.cur, prev: i.prev });
    }
    lines.push({ kind: 'total', label: 'TOTAL', cur: s.total.cur, prev: s.total.prev, side: k });
  }
  const groups = Object.fromEntries([...sides.in.groups, ...sides.out.groups].map((g) => [g.key, g])) as Record<GroupKey, Group>;
  return { lines, in: sides.in, out: sides.out, groups };
}

/** Soma das linhas de nível 1 exibidas na demonstração. */
export const sumShown = (g: Group, k: 'cur' | 'prev') => g.subs.filter((i) => !isZero(i)).reduce((a, i) => a + i[k], 0);
