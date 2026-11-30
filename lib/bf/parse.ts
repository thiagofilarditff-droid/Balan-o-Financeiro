import * as XLSX from 'xlsx';
import { BfError, type Meta, type Parsed, type RawRow } from './types';

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SHEET = 'RelatorioBalancoFinanceiro';
const NOT_BF = 'Não consegui ler este arquivo como planilha do Tesouro (.xls/.xlsx).';

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

function toNumber(v: unknown, where: string): number {
  if (typeof v === 'number') return v;
  const s = str(v).trim();
  if (s === '' || s === '-') return 0;
  throw new BfError(`Valor inesperado "${s}" em "${where}". O arquivo não está no formato do relatório do Tesouro.`);
}

type Block = { labelCol: number; curCol: number; prevCol: number };

export function parseBf(data: Uint8Array): Parsed {
  let grid: unknown[][];
  try {
    const wb = XLSX.read(data, { type: 'array' });
    const name = wb.SheetNames.find((n) => n.startsWith(SHEET)) ?? wb.SheetNames[0];
    if (!name) throw new Error('sem planilhas');
    grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: true, defval: '' });
  } catch {
    throw new BfError(NOT_BF);
  }

  let metaLabelCol = -1;
  for (const row of grid) {
    const c = row.findIndex((v) => normalize(str(v)) === 'titulo');
    if (c >= 0) { metaLabelCol = c; break; }
  }
  if (metaLabelCol < 0) throw new BfError(NOT_BF);

  // Cabeçalho: cada bloco começa numa célula "ESPECIFICAÇÃO" seguida de duas colunas de ano.
  const meta: Record<string, string> = {};
  let headerRow = -1;
  const blocks: Block[] = [];
  for (let r = 0; r < grid.length && headerRow < 0; r++) {
    const row = grid[r];
    const label = normalize(str(row[metaLabelCol]));
    const first = row.slice(metaLabelCol + 1).map(str).find((s) => s.trim() !== '');
    if (['titulo', 'subtitulo', 'orgao superior', 'exercicio', 'periodo', 'emissao'].includes(label) && first !== undefined) meta[label] = first.trim();
    const starts = row.map((v, i) => (normalize(str(v)) === 'especificacao' ? i : -1)).filter((i) => i >= 0);
    if (starts.length < 2) continue;
    starts.forEach((c, k) => {
      const end = starts[k + 1] ?? row.length;
      const years = row.map((v, i) => (i > c && i < end && /^\d{4}$/.test(str(v).trim()) ? i : -1)).filter((i) => i >= 0);
      if (years.length >= 2) blocks.push({ labelCol: c, curCol: years[0], prevCol: years[1] });
    });
    if (blocks.length >= 2) headerRow = r;
  }
  if (headerRow < 0) throw new BfError('Não encontrei as colunas de Ingressos e Dispêndios (ESPECIFICAÇÃO | 2026 | 2025) no arquivo.');
  if (!meta['periodo']) throw new BfError('Não encontrei o PERÍODO no cabeçalho do arquivo.');
  if (!meta['exercicio']) throw new BfError('Não encontrei o EXERCÍCIO no cabeçalho do arquivo.');

  const month = MESES.indexOf(normalize(meta['periodo']).slice(0, 3)) + 1;
  if (month < 1) throw new BfError(`Não reconheci o mês em PERÍODO ("${meta['periodo']}").`);
  const year = Number(meta['exercicio']);
  if (!Number.isInteger(year)) throw new BfError(`EXERCÍCIO inválido ("${meta['exercicio']}").`);

  const read = (b: Block): RawRow[] => {
    const rows: RawRow[] = [];
    for (let r = headerRow + 1; r < grid.length; r++) {
      const raw = str(grid[r][b.labelCol]);
      if (raw.trim() === '') continue;
      const spaces = raw.length - raw.trimStart().length;
      const label = raw.trim();
      rows.push({ label, level: Math.floor(spaces / 4), cur: toNumber(grid[r][b.curCol], label), prev: toNumber(grid[r][b.prevCol], label) });
    }
    return rows;
  };
  const ingressos = read(blocks[0]);
  const dispendios = read(blocks[1]);
  if (ingressos.length === 0 || dispendios.length === 0) throw new BfError('O arquivo não tem linhas de dados abaixo do cabeçalho.');

  const m: Meta = {
    title: meta['titulo'] ?? '',
    subtitle: meta['subtitulo'] ?? '',
    orgSuperior: meta['orgao superior'] ?? '',
    year,
    month,
    periodRaw: meta['periodo'],
    issued: meta['emissao'] ?? '',
  };
  return { meta: m, ingressos, dispendios };
}
