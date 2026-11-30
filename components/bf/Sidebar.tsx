'use client';
import { useRef } from 'react';
import { Info, RotateCcw, Upload } from 'lucide-react';
import type { NoteSettings } from '../../lib/bf/note';

type Props = {
  onFile: (f: File) => void;
  fileName: string;
  busy: boolean;
  settings: NoteSettings;
  onSettings: (s: NoteSettings) => void;
  onClear: () => void;
};

export default function Sidebar({ onFile, fileName, busy, settings, onSettings, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const set = (k: keyof NoteSettings) => (e: React.ChangeEvent<HTMLInputElement>) => onSettings({ ...settings, [k]: e.target.value });
  return (
    <aside>
      <section>
        <h2>Arquivo de origem</h2>
        <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}>
          <Upload size={28} />
          <strong>{busy ? 'Lendo arquivo…' : fileName || 'Carregue o Excel do Balanço Financeiro'}</strong>
          <small>Excel .xls ou .xlsx · relatório do Tesouro</small>
          <button onClick={() => input.current?.click()} disabled={busy}>Selecionar arquivo</button>
          <input ref={input} type="file" accept=".xls,.xlsx" hidden onChange={(e) => { if (e.target.files?.[0]) onFile(e.target.files[0]); if (input.current) input.current.value = ''; }} />
        </div>
        <p className="helper">O arquivo é processado no seu navegador. O original não é alterado.</p>
        {fileName && <button className="textbutton" onClick={onClear}><RotateCcw size={14} /> Limpar arquivo</button>}
      </section>
      <section>
        <h2>Numeração</h2>
        <label>NE das receitas orçamentárias<input value={settings.neReceita} onChange={set('neReceita')} /></label>
        <label>NE das despesas orçamentárias<input value={settings.neDespesa} onChange={set('neDespesa')} /></label>
        <label>Número da nota<input value={settings.noteNo} onChange={set('noteNo')} /></label>
        <label>Número da tabela<input value={settings.tableNo} onChange={set('tableNo')} /></label>
      </section>
      <section>
        <h2>Totais e cabeçalho</h2>
        <label>Fórmula do total dos ingressos<input value={settings.totalInFormula} onChange={set('totalInFormula')} /></label>
        <label>Fórmula do total dos dispêndios<input value={settings.totalOutFormula} onChange={set('totalOutFormula')} /></label>
        <label>Cabeçalho da nota (opcional)<input value={settings.headerLine} placeholder="Sem cabeçalho (como no modelo)" onChange={set('headerLine')} /></label>
      </section>
      <div className="note"><Info size={18} /><p>A aba Conferência compara os totais do Excel com a demonstração diagramada e com a tabela da nota.</p></div>
    </aside>
  );
}
