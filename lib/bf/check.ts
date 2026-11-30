import { fmtMil } from './format';
import { resultTable } from './note';
import { sumShown, type Group, type GroupKey, type Statement } from './statement';

export const CHECK_TOLERANCE = 0.02;
/** Resultado = Saldo seguinte − Saldo anterior acumula o arredondamento de seis totais. */
export const RESULT_TOLERANCE = 0.05;

export type CheckSection = 'required' | 'note' | 'totals' | 'detail';
export type CheckRow = {
  section: CheckSection;
  label: string;
  excelCur: number;
  diagCur: number;
  excelPrev: number;
  diagPrev: number;
  ok: boolean;
  displayDiff: boolean;
};

export const SECTION_TITLE: Record<CheckSection, string> = {
  required: 'Totais do Excel × demonstração diagramada',
  note: 'Excel × Tabela da nota explicativa',
  totals: 'Totais gerais e resultado',
  detail: 'Detalhamento (nível 2 do Excel)',
};

function row(section: CheckSection, label: string, excelCur: number, diagCur: number, excelPrev: number, diagPrev: number, tol = CHECK_TOLERANCE): CheckRow {
  const ok = Math.abs(excelCur - diagCur) <= tol && Math.abs(excelPrev - diagPrev) <= tol;
  const displayDiff = ok && (fmtMil(excelCur) !== fmtMil(diagCur) || fmtMil(excelPrev) !== fmtMil(diagPrev));
  return { section, label, excelCur, diagCur, excelPrev, diagPrev, ok, displayDiff };
}

const REQUIRED: GroupKey[] = ['rec', 'desp', 'sant', 'rex', 'pex', 'tfr', 'tfc'];

export function buildChecks(s: Statement): CheckRow[] {
  const out: CheckRow[] = [];
  const g = s.groups;

  // 1) Total de cada grupo no Excel × soma das linhas exibidas na demonstração diagramada.
  for (const k of REQUIRED) {
    const x = g[k];
    out.push(row('required', x.label, x.total.cur, sumShown(x, 'cur'), x.total.prev, sumShown(x, 'prev')));
  }

  // 2) Valores do Excel × valores usados na tabela da nota (despesas e saídas entram com sinal negativo).
  const { cur, prev } = resultTable(s);
  const noteRows: [string, GroupKey, 1 | -1, 'rec' | 'desp' | 'tfr' | 'tfc' | 'rex' | 'pex'][] = [
    ['Receita Orçamentária', 'rec', 1, 'rec'],
    ['Despesa Orçamentária', 'desp', -1, 'desp'],
    ['Transferências financeiras recebidas', 'tfr', 1, 'tfr'],
    ['Transferências financeiras concedidas', 'tfc', -1, 'tfc'],
    ['Recebimentos extraorçamentários', 'rex', 1, 'rex'],
    ['Pagamentos extraorçamentários', 'pex', -1, 'pex'],
  ];
  for (const [label, k, sign, f] of noteRows) out.push(row('note', `Tabela da nota – ${label}`, g[k].total.cur, sign * cur[f], g[k].total.prev, sign * prev[f]));

  // 3) Totais gerais.
  for (const side of [s.in, s.out]) {
    const name = side.key === 'in' ? 'Total dos Ingressos' : 'Total dos Dispêndios';
    out.push(row('totals', `${name} (soma dos grupos)`, side.total.cur, side.groups.reduce((a, x) => a + sumShown(x, 'cur'), 0), side.total.prev, side.groups.reduce((a, x) => a + sumShown(x, 'prev'), 0)));
  }
  out.push(row('totals', 'Total dos Ingressos × Total dos Dispêndios', s.in.total.cur, s.out.total.cur, s.in.total.prev, s.out.total.prev));
  const res = (k: 'cur' | 'prev') => g.rec.total[k] - g.desp.total[k] + g.tfr.total[k] - g.tfc.total[k] + g.rex.total[k] - g.pex.total[k];
  const dSaldo = (k: 'cur' | 'prev') => g.sseg.total[k] - g.sant.total[k];
  out.push(row('totals', 'Resultado financeiro × (Saldo seguinte − Saldo anterior), tolerância 0,05', dSaldo('cur'), res('cur'), dSaldo('prev'), res('prev'), RESULT_TOLERANCE));

  // 4) Detalhamento: cada linha de nível 1 com filhos deve fechar com a soma do nível 2.
  for (const x of [...s.in.groups, ...s.out.groups] as Group[]) {
    for (const sub of x.subs) {
      if (sub.children.length === 0) continue;
      out.push(row('detail', `${x.label} › ${sub.label} (detalhe)`, sub.cur, sub.children.reduce((a, c) => a + c.cur, 0), sub.prev, sub.children.reduce((a, c) => a + c.prev, 0)));
    }
  }
  return out;
}
