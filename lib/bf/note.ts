import { ahPct, fmtExtenso, fmtPct } from './format';
import { periodLabels } from './period';
import { normalize } from './parse';
import type { Statement } from './statement';
import type { Parsed } from './types';

export type NoteSettings = {
  noteNo: string;
  tableNo: string;
  neReceita: string;
  neDespesa: string;
  totalInFormula: string;
  totalOutFormula: string;
  headerLine: string;
};
export type TableRow = { label: string; cur: number; prev: number; ahPct: number | null; kind: 'item' | 'subtotal' | 'result' };
export type NoteSection = { key: 'intro' | 'comp' | 'extra'; text: string };
export type NoteDraft = {
  heading: string;
  caption: string;
  dateCur: string;
  datePrev: string;
  table: TableRow[];
  sections: NoteSection[];
  header: string;
};

// A fórmula do total dos dispêndios segue literalmente o modelo anexado ("V = VI + VII + VIII + IX").
export const defaultNoteSettings: NoteSettings = {
  noteNo: '19',
  tableNo: '33',
  neReceita: '17',
  neDespesa: '18',
  totalInFormula: 'V = I + II + III + IV',
  totalOutFormula: 'V = VI + VII + VIII + IX',
  headerLine: '',
};

const ext = (v: number) => fmtExtenso(v);
const pcs = (p: number | null) => (p === null ? 'n/d' : `${fmtPct(Math.abs(p))}%`);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Linhas da Tabela de apuração, com sinal: despesas e transferências concedidas negativas. */
export function resultTable(s: Statement) {
  const g = s.groups;
  const at = (k: 'cur' | 'prev') => {
    const a = g.rec.total[k] - g.desp.total[k];
    const b = g.tfr.total[k] - g.tfc.total[k];
    const c = g.rex.total[k] - g.pex.total[k];
    return { rec: g.rec.total[k], desp: -g.desp.total[k], a, tfr: g.tfr.total[k], tfc: -g.tfc.total[k], b, rex: g.rex.total[k], pex: -g.pex.total[k], c, result: a + b + c };
  };
  return { cur: at('cur'), prev: at('prev') };
}

/** Pagamentos extraorçamentários: Restos a Pagar quitados e Depósitos Restituíveis. */
function extraParts(s: Statement) {
  const subs = s.groups.pex.subs;
  const rp = sum(subs.filter((i) => normalize(i.label).includes('restos a pagar')).map((i) => i.cur));
  const dep = sum(subs.filter((i) => normalize(i.label).startsWith('depositos restituiveis')).map((i) => i.cur));
  return { total: s.groups.pex.total.cur, rp, dep };
}

function compText(res: number, prevRes: number, yc: number, yp: number): string {
  const ah = res - prevRes;
  const pct = ahPct(res, prevRes);
  const kind = (v: number) => (v >= 0 ? 'superávit' : 'déficit');
  let t = `Em comparação com o mesmo período do exercício anterior, o resultado financeiro apresentou ${ah >= 0 ? 'aumento' : 'redução'} de ${pcs(pct)}, passando de um ${kind(prevRes)} de ${ext(prevRes)}, em ${yp}, para um ${kind(res)} de ${ext(res)}, em ${yc}`;
  t += `, que representa uma variação ${ah >= 0 ? 'positiva' : 'negativa'} de ${ext(ah)}.`;
  return t;
}

function extraText(s: Statement): string {
  const { total, rp, dep } = extraParts(s);
  if (total <= 0) return 'Não houve pagamentos extraorçamentários no período.';
  const p = (v: number) => `${fmtPct((v / total) * 100)}%`;
  return `Os pagamentos extraorçamentários, que totalizaram ${ext(total)}, concentraram-se, principalmente, na quitação de Restos a Pagar de exercícios anteriores, no montante de ${ext(rp)} (${p(rp)}), e nas movimentações de Depósitos Restituíveis e Valores Vinculados, que alcançaram ${ext(dep)} (${p(dep)}). Juntas, essas operações representaram ${p(rp + dep)} dos pagamentos extraorçamentários do período.`;
}

export function buildNote(p: Parsed, s: Statement, set: NoteSettings): NoteDraft {
  const per = periodLabels(p.meta);
  const { cur, prev } = resultTable(s);
  const row = (label: string, k: keyof typeof cur, kind: TableRow['kind'] = 'item'): TableRow => ({ label, cur: cur[k], prev: prev[k], ahPct: ahPct(cur[k], prev[k]), kind });
  const table: TableRow[] = [
    row('Receita Orçamentária', 'rec'),
    row('Despesa Orçamentária', 'desp'),
    row('Subtotal', 'a', 'subtotal'),
    row('Transferências financeiras recebidas', 'tfr'),
    row('Transferências financeiras concedidas', 'tfc'),
    row('Subtotal', 'b', 'subtotal'),
    row('Recebimentos extraorçamentários', 'rex'),
    row('Pagamentos extraorçamentários', 'pex'),
    row('Subtotal', 'c', 'subtotal'),
    row('Resultado Financeiro do Exercício', 'result', 'result'),
  ];
  return {
    heading: `${set.noteNo}. Resultado Financeiro do Exercício`,
    caption: `Tabela ${set.tableNo} — Resultado Financeiro do Período — Apuração`,
    dateCur: per.dateCur,
    datePrev: per.datePrev,
    table,
    sections: [
      { key: 'intro', text: `O resultado financeiro apurado no período em análise foi ${cur.result >= 0 ? 'positivo' : 'negativo'} em ${ext(cur.result)}, consoante tabela abaixo:` },
      { key: 'comp', text: compText(cur.result, prev.result, per.yearCur, per.yearPrev) },
      { key: 'extra', text: extraText(s) },
    ],
    header: set.headerLine,
  };
}
