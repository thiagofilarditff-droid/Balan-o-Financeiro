export class BfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BfError';
  }
}

export type Pair = { cur: number; prev: number };

export type Meta = {
  title: string;
  subtitle: string;
  orgSuperior: string;
  year: number;
  month: number;
  periodRaw: string;
  issued: string;
};

/** Linha do Excel; `level` = recuo / 4 espaços (0 = grupo, 1 = linha, 2 = detalhe). */
export type RawRow = { label: string; level: number; cur: number; prev: number };
/** O relatório tem dois blocos lado a lado: Ingressos (esquerda) e Dispêndios (direita). */
export type Parsed = { meta: Meta; ingressos: RawRow[]; dispendios: RawRow[] };
