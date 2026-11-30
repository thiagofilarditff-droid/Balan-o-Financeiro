import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, test } from 'vitest';
import { parseBf } from '../lib/bf/parse';
import { buildStatement } from '../lib/bf/statement';
import { buildNote, defaultNoteSettings } from '../lib/bf/note';
import { buildChecks } from '../lib/bf/check';
import { buildDocxBytes, type DocxInput } from '../lib/bf/docx';
import { ahPct, fmtMil } from '../lib/bf/format';
import { BfError } from '../lib/bf/types';

const file = () => new Uint8Array(readFileSync('tests/fixtures/BGU-BF-Mes09.xls'));
const p = parseBf(file());
const st = buildStatement(p);
const note = buildNote(p, st, defaultNoteSettings);

describe('parse', () => {
  test('cabeçalho', () => expect([p.meta.year, p.meta.month]).toEqual([2026, 9]));
  test('lê os dois blocos', () => {
    expect(p.ingressos.find((r) => r.label === 'Receitas Orçamentárias')!.cur).toBeCloseTo(4739920.51, 2);
    expect(p.dispendios.find((r) => r.label === 'Despesas Orçamentárias')!.prev).toBeCloseTo(25470371.66, 2);
    expect(p.dispendios.find((r) => r.label === 'Pagamentos Extraorçamentários')!.cur).toBeCloseTo(9535171.79, 2);
  });
  test('arquivo inválido', () => expect(() => parseBf(new Uint8Array([1, 2, 3]))).toThrow(BfError));
});

describe('demonstração diagramada (modelo)', () => {
  const labels = st.lines.map((l) => l.label);
  test('estrutura e numerais', () => {
    expect(st.lines.filter((l) => l.kind === 'group').map((l) => l.numeral)).toEqual(['I', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX']);
    expect(labels).toContain('Recursos Não Vinculados');
    expect(labels).toContain('(-) Deduções da Receita Orçamentária');
  });
  test('não mostra nível 2 nem linhas zeradas', () => {
    expect(labels).not.toContain('Repasse Recebido');
    expect(labels).not.toContain('Aporte ao RPPS');
  });
  test('valores formatados como no modelo', () => {
    const f = (l: string) => { const x = st.lines.find((y) => y.label === l)!; return [fmtMil(x.cur), fmtMil(x.prev)]; };
    expect(f('Receitas Orçamentárias')).toEqual(['4.739.921', '4.689.478']);
    expect(f('(-) Deduções da Receita Orçamentária')).toEqual(['(6.850)', '(17.740)']);
    expect(f('Saldo para o Exercício Seguinte')).toEqual(['15.627.785', '16.918.400']);
    expect(st.in.total.cur).toBeCloseTo(87890161.14, 2);
    expect(fmtMil(st.out.total.prev)).toBe('77.170.294');
  });
});

describe('nota (modelo)', () => {
  test('tabela de apuração', () => {
    const t = note.table.map((r) => [r.label, fmtMil(r.cur), fmtMil(r.prev)]);
    expect(t[2]).toEqual(['Subtotal', '(21.891.069)', '(20.780.893)']);
    expect(t[5]).toEqual(['Subtotal', '16.903.535', '18.938.106']);
    expect(t[8]).toEqual(['Subtotal', '3.508.888', '4.045.432']);
    expect(t[9]).toEqual(['Resultado Financeiro do Exercício', '(1.478.646)', '2.202.645']);
  });
  test('AH (%) igual ao modelo', () => {
    const pct = note.table.map((r) => (r.ahPct === null ? null : Math.round(r.ahPct * 100) / 100));
    expect(pct).toEqual([1.08, 4.56, 5.34, 14.64, 32.25, -10.74, 13.1, 27.34, -13.26, -167.13]);
  });
  test('textos iguais ao modelo', () => {
    const t = Object.fromEntries(note.sections.map((s) => [s.key, s.text]));
    expect(t.intro).toBe('O resultado financeiro apurado no período em análise foi negativo em R$ 1,48 bilhão, consoante tabela abaixo:');
    expect(t.comp).toBe('Em comparação com o mesmo período do exercício anterior, o resultado financeiro apresentou redução de 167,13%, passando de um superávit de R$ 2,20 bilhões, em 2025, para um déficit de R$ 1,48 bilhão, em 2026, que representa uma variação negativa de R$ 3,68 bilhões.');
    expect(t.extra).toBe('Os pagamentos extraorçamentários, que totalizaram R$ 9,54 bilhões, concentraram-se, principalmente, na quitação de Restos a Pagar de exercícios anteriores, no montante de R$ 3,93 bilhões (41,19%), e nas movimentações de Depósitos Restituíveis e Valores Vinculados, que alcançaram R$ 5,30 bilhões (55,63%). Juntas, essas operações representaram 96,82% dos pagamentos extraorçamentários do período.');
  });
  test('título, tabela e datas', () => {
    expect(note.heading).toBe('19. Resultado Financeiro do Exercício');
    expect(note.caption).toBe('Tabela 33 — Resultado Financeiro do Período — Apuração');
    expect([note.dateCur, note.datePrev]).toEqual(['30/09/2026', '30/09/2025']);
  });
  test('ahPct com sinais diferentes mantém o sentido', () => {
    expect(ahPct(10, -20)).toBeGreaterThan(0);
    expect(ahPct(-30, -20)).toBeCloseTo(50);
    expect(ahPct(5, 0)).toBeNull();
  });
});

describe('conferência', () => {
  const rows = buildChecks(st);
  test('tudo confere com o arquivo de set/2026', () => expect(rows.filter((r) => !r.ok).map((r) => r.label)).toEqual([]));
  test('as sete conferências pedidas existem', () => {
    const req = rows.filter((r) => r.section === 'required').map((r) => r.label);
    expect(req).toEqual(['Receitas Orçamentárias', 'Despesas Orçamentárias', 'Saldo do Exercício Anterior', 'Recebimentos Extraorçamentários', 'Pagamentos Extraorçamentários', 'Transferências Financeiras Recebidas', 'Transferências Financeiras Concedidas']);
  });
  test('detecta linha alterada sem ajustar o total', () => {
    for (const [side, label, group] of [['ingressos', 'Recursos Vinculados', 'Receitas Orçamentárias'], ['dispendios', 'Recursos Não Vinculados', 'Despesas Orçamentárias'], ['ingressos', 'Caixa e Equivalentes de Caixa', 'Saldo do Exercício Anterior'], ['dispendios', 'Outros Pagamentos Extraorçamentários', 'Pagamentos Extraorçamentários']] as const) {
      const q = parseBf(file());
      q[side].find((r) => r.label === label)!.cur += 5000;
      const bad = buildChecks(buildStatement(q)).filter((r) => !r.ok && r.section === 'required').map((r) => r.label);
      expect(bad).toContain(group);
    }
  });
  test('detecta detalhe (nível 2) alterado', () => {
    const q = parseBf(file());
    q.ingressos.find((r) => r.label === 'Repasse Recebido')!.cur += 5000;
    expect(buildChecks(buildStatement(q)).some((r) => !r.ok && r.section === 'detail')).toBe(true);
  });
});

describe('Word', () => {
  const texts = Object.fromEntries(note.sections.map((s) => [s.key, s.text]));
  const input = (parts: DocxInput['parts'], t = texts): DocxInput => ({ parts, meta: p.meta, statement: st, settings: defaultNoteSettings, note, texts: t });
  const xml = async (parts: DocxInput['parts'], t = texts) => strFromU8(unzipSync(await buildDocxBytes(input(parts, t)))['word/document.xml']);
  test('demonstração', async () => {
    const x = await xml('bf');
    for (const s of ['Balanço Financeiro', 'INGRESSOS', 'DISPÊNDIOS', 'Receitas Orçamentárias (I)', 'Despesas Orçamentárias (VI)', '4.739.921', '(6.850)', '52.999.750', '87.890.161', 'TOTAL (V = I + II + III + IV)', 'TOTAL (V = VI + VII + VIII + IX)', 'Fonte: SIAFI', '>17<', '>18<']) expect(x).toContain(s);
    expect(x).not.toContain('Tabela 33');
  });
  test('nota com texto editado', async () => {
    const x = await xml('note', { ...texts, comp: 'COMPARAÇÃO EDITADA' });
    for (const s of ['19. Resultado Financeiro do Exercício', 'Tabela 33', '(1.478.646)', '(167,13)', '30/09/2026', 'COMPARAÇÃO EDITADA']) expect(x).toContain(s);
    expect(x).not.toContain('Em comparação com o mesmo período');
    expect(x).not.toContain('Receitas Orçamentárias (I)');
  });
  test('A4, duas seções e Times New Roman', async () => {
    const x = await xml('all');
    expect(x).toContain('w:w="11906"');
    expect((x.match(/<w:sectPr/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(strFromU8(unzipSync(await buildDocxBytes(input('all')))['word/styles.xml'])).toContain('Times New Roman');
  });
});
