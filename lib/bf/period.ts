import type { Meta } from './types';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const pad = (n: number) => String(n).padStart(2, '0');

export function periodLabels(meta: Meta) {
  const { year, month } = meta;
  const day = (y: number) => `${pad(new Date(y, month, 0).getDate())}/${pad(month)}/${y}`;
  const periodText = month % 3 === 0 ? `${month / 3}º Trimestre de ${year}` : `${MESES[month - 1]} de ${year}`;
  return { dateCur: day(year), datePrev: day(year - 1), periodText, yearCur: year, yearPrev: year - 1 };
}
