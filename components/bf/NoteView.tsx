import { RotateCcw } from 'lucide-react';
import { fmtMil, fmtPct } from '../../lib/bf/format';
import type { NoteDraft } from '../../lib/bf/note';

type Props = {
  draft: NoteDraft;
  texts: Record<string, string>;
  edited: Record<string, boolean>;
  onText: (key: string, v: string) => void;
  onRestore: (key: string) => void;
};

function Editable({ id, label, texts, edited, onText, onRestore }: { id: string; label: string } & Pick<Props, 'texts' | 'edited' | 'onText' | 'onRestore'>) {
  return (
    <div className="ed">
      <textarea aria-label={label} value={texts[id] ?? ''} onChange={(e) => onText(id, e.target.value)} />
      {edited[id] && <button className="textbutton" onClick={() => onRestore(id)}><RotateCcw size={12} /> Restaurar rascunho</button>}
    </div>
  );
}

export default function NoteView({ draft, texts, edited, onText, onRestore }: Props) {
  const ed = { texts, edited, onText, onRestore };
  return (
    <div className="nv">
      {draft.header.trim() && <div className="nhead">{draft.header}</div>}
      <h3>{draft.heading}</h3>
      <Editable id="intro" label="Parágrafo de abertura" {...ed} />
      <div className="cap">{draft.caption}</div>
      <div className="unit">R$ milhares</div>
      <table className="tres">
        <thead>
          <tr><th className="l">&nbsp;</th><th>{draft.dateCur}</th><th>{draft.datePrev}</th><th>AH (%)</th></tr>
        </thead>
        <tbody>
          {draft.table.map((r, i) => (
            <tr key={i} className={r.kind}>
              <td className="l">{r.label}</td><td>{fmtMil(r.cur)}</td><td>{fmtMil(r.prev)}</td><td>{fmtPct(r.ahPct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="src">Fonte: SIAFI.</div>
      <Editable id="comp" label="Comparação com o exercício anterior" {...ed} />
      <Editable id="extra" label="Pagamentos extraorçamentários" {...ed} />
      <p className="warn">O texto descreve apenas variações numéricas; acrescente as causas, se necessário.</p>
    </div>
  );
}
