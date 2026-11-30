import { fmtMil } from '../../lib/bf/format';
import type { NoteSettings } from '../../lib/bf/note';
import { periodLabels } from '../../lib/bf/period';
import type { Statement } from '../../lib/bf/statement';
import type { Meta } from '../../lib/bf/types';

export default function StatementView({ statement, meta, settings }: { statement: Statement; meta: Meta; settings: NoteSettings }) {
  const per = periodLabels(meta);
  const ne = { rec: settings.neReceita, desp: settings.neDespesa };
  return (
    <div className="sv">
      <h3>Balanço Financeiro</h3>
      <div className="unit">R$ milhares</div>
      <table className="bf">
        <tbody>
          {statement.lines.map((l, i) => {
            if (l.kind === 'spacer') return <tr key={i} className="k-spacer"><td colSpan={4} /></tr>;
            if (l.kind === 'head') return <tr key={i} className="k-head"><td className="l">{l.label}</td><td className="c">NE</td><td>{per.yearCur}</td><td>{per.yearPrev}</td></tr>;
            const f = l.side === 'in' ? settings.totalInFormula : settings.totalOutFormula;
            const label = l.kind === 'group' ? `${l.label} (${l.numeral})` : l.kind === 'total' ? (f.trim() ? `TOTAL (${f.trim()})` : 'TOTAL') : l.label;
            const neText = l.neKey ? ne[l.neKey] : '';
            return (
              <tr key={i} className={`k-${l.kind}`}>
                <td className="l">{label}</td>
                <td className={neText ? 'ne' : 'c'}>{neText}</td>
                <td>{fmtMil(l.cur)}</td>
                <td>{fmtMil(l.prev)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="src">Fonte: SIAFI</div>
    </div>
  );
}
