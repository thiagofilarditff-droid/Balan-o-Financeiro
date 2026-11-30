import { AlignmentType, BorderStyle, Document, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, UnderlineType, WidthType } from 'docx';
import { fmtMil, fmtPct } from './format';
import type { NoteDraft, NoteSettings } from './note';
import { periodLabels } from './period';
import type { Statement } from './statement';
import type { Meta } from './types';

export type DocxInput = {
  parts: 'all' | 'bf' | 'note';
  meta: Meta;
  statement: Statement;
  settings: NoteSettings;
  note: NoteDraft;
  texts: Record<string, string>;
};

const BLUE = '305496';
const FONT = 'Times New Roman';
const LINK = '0563C1';
const A4 = { width: 11906, height: 16838 };
const MARGIN = 1134; // 2 cm
const TABLE_W = A4.width - 2 * MARGIN;
const SZ = 19; // 9,5 pt (meio-ponto)

type Align = (typeof AlignmentType)[keyof typeof AlignmentType];
type CellOpts = { bold?: boolean; color?: string; fill?: string; align?: Align; indent?: number; width: number; link?: boolean; line?: boolean };

const THIN = { style: BorderStyle.SINGLE, size: 4, color: '000000' };

function cell(text: string, o: CellOpts): TableCell {
  return new TableCell({
    width: { size: o.width, type: WidthType.DXA },
    shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
    borders: o.line ? { top: THIN, bottom: THIN } : undefined,
    margins: { top: 15, bottom: 15, left: 80, right: 80 },
    children: [new Paragraph({ alignment: o.align ?? AlignmentType.LEFT, indent: o.indent ? { left: o.indent } : undefined, spacing: { before: 0, after: 0 }, children: [new TextRun({ text, bold: o.bold, color: o.link ? LINK : o.color, underline: o.link ? { type: UnderlineType.SINGLE } : undefined, size: SZ })] })],
  });
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'auto' };
const noBorders = { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER, insideHorizontal: NO_BORDER, insideVertical: NO_BORDER };

function para(text: string, o: { bold?: boolean; size?: number; align?: Align; before?: number; after?: number } = {}): Paragraph {
  return new Paragraph({ alignment: o.align, spacing: { before: o.before ?? 0, after: o.after ?? 0 }, children: [new TextRun({ text, bold: o.bold, size: o.size })] });
}

const textParas = (text: string, size = 22) => text.split(/\r?\n/).filter((t) => t.trim() !== '').map((t) => para(t, { size, align: AlignmentType.JUSTIFIED, after: 120 }));

function bfChildren(i: DocxInput): (Paragraph | Table)[] {
  const per = periodLabels(i.meta);
  const w = [5600, 600, 1719, 1719];
  const R = AlignmentType.RIGHT;
  const ne = { rec: i.settings.neReceita, desp: i.settings.neDespesa };
  const rows = i.statement.lines.map((l) => {
    if (l.kind === 'spacer') return new TableRow({ cantSplit: true, height: { value: 240, rule: 'exact' }, children: w.map((x) => cell('', { width: x })) });
    if (l.kind === 'head') {
      const o = { fill: BLUE, color: 'FFFFFF', bold: true };
      return new TableRow({ cantSplit: true, tableHeader: false, children: [cell(l.label, { ...o, width: w[0], align: AlignmentType.CENTER }), cell('NE', { ...o, width: w[1], align: AlignmentType.CENTER }), cell(String(per.yearCur), { ...o, width: w[2], align: R }), cell(String(per.yearPrev), { ...o, width: w[3], align: R })] });
    }
    if (l.kind === 'total') {
      const f = l.side === 'in' ? i.settings.totalInFormula : i.settings.totalOutFormula;
      const o = { fill: BLUE, color: 'FFFFFF', bold: true };
      return new TableRow({ cantSplit: true, children: [cell(f.trim() ? `TOTAL (${f.trim()})` : 'TOTAL', { ...o, width: w[0] }), cell('', { ...o, width: w[1] }), cell(fmtMil(l.cur), { ...o, width: w[2], align: R }), cell(fmtMil(l.prev), { ...o, width: w[3], align: R })] });
    }
    const group = l.kind === 'group';
    const neText = l.neKey ? ne[l.neKey] : '';
    return new TableRow({ cantSplit: true, children: [cell(group ? `${l.label} (${l.numeral})` : l.label, { bold: group, width: w[0], indent: group ? 0 : 170 }), cell(neText, { width: w[1], align: AlignmentType.CENTER, link: neText !== '' }), cell(fmtMil(l.cur), { bold: group, width: w[2], align: R }), cell(fmtMil(l.prev), { bold: group, width: w[3], align: R })] });
  });
  return [
    para('Balanço Financeiro', { bold: true, size: 24, align: AlignmentType.CENTER, after: 60 }),
    para('R$ milhares', { size: 20, align: R }),
    new Table({ width: { size: TABLE_W, type: WidthType.DXA }, columnWidths: w, borders: noBorders, rows }),
    para('Fonte: SIAFI', { size: 18, before: 60 }),
  ];
}

function noteChildren(i: DocxInput): (Paragraph | Table)[] {
  const n = i.note;
  const R = AlignmentType.RIGHT;
  const w = [4838, 1600, 1600, 1600];
  const head = new TableRow({ tableHeader: true, children: [cell('', { width: w[0], line: true }), ...[n.dateCur, n.datePrev, 'AH (%)'].map((t, k) => cell(t, { width: w[k + 1], bold: true, align: R, line: true }))] });
  const rows = n.table.map((r) => {
    const o = { bold: r.kind !== 'item', fill: r.kind === 'result' ? BLUE : undefined, color: r.kind === 'result' ? 'FFFFFF' : undefined };
    return new TableRow({ cantSplit: true, children: [cell(r.label, { ...o, width: w[0] }), cell(fmtMil(r.cur), { ...o, width: w[1], align: R }), cell(fmtMil(r.prev), { ...o, width: w[2], align: R }), cell(fmtPct(r.ahPct), { ...o, width: w[3], align: R })] });
  });
  const text = (k: string) => i.texts[k] ?? n.sections.find((s) => s.key === k)?.text ?? '';
  const out: (Paragraph | Table)[] = [];
  if (n.header.trim()) out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '808080', space: 4 } }, children: [new TextRun({ text: n.header, size: 18 })] }));
  out.push(
    para(n.heading, { bold: true, size: 24, after: 120 }),
    ...textParas(text('intro')),
    para(n.caption, { size: 20, before: 120 }),
    para('R$ milhares', { size: 18, align: R }),
    new Table({ width: { size: TABLE_W, type: WidthType.DXA }, columnWidths: w, borders: noBorders, rows: [head, ...rows] }),
    para('Fonte: SIAFI.', { size: 18, before: 60, after: 160 }),
    ...textParas(text('comp')),
    ...textParas(text('extra')),
  );
  return out;
}

function makeDoc(i: DocxInput): Document {
  const page = { size: { width: A4.width, height: A4.height }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } };
  const sections = [];
  if (i.parts !== 'note') sections.push({ properties: { page }, children: bfChildren(i) });
  if (i.parts !== 'bf') sections.push({ properties: { page }, children: noteChildren(i) });
  return new Document({ styles: { default: { document: { run: { font: FONT, size: 22 } } } }, sections });
}

export async function buildDocxBytes(i: DocxInput): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toArrayBuffer(makeDoc(i)));
}

export async function buildDocxBlob(i: DocxInput): Promise<Blob> {
  const buf = await Packer.toArrayBuffer(makeDoc(i));
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
