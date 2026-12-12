import type { ReactNode } from 'react';
import { LOCS, type LocKey } from '../game/locations';

export interface PanelButton {
  label: string;
  primary?: boolean;
  onClick?: () => void;
}

export interface PanelData {
  subtitle: string;
  rows: [ReactNode, ReactNode][];
  buttons: PanelButton[];
}

interface Props {
  loc: LocKey;
  data: PanelData;
  msg: string;
  onClose: () => void;
  onSoon: () => void;
}

export default function Panel({ loc, data, msg, onClose, onSoon }: Props) {
  const L = LOCS[loc];
  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <div className="panel-title">
            <i className={`ti ${L.ic}`} aria-hidden="true" style={{ color: L.c }} />
            {L.t}
          </div>
          <div className="panel-sub">{data.subtitle}</div>
        </div>
        <button className="btn" onClick={onClose} aria-label="Fechar" style={{ padding: '2px 8px' }}>
          <i className="ti ti-x" aria-hidden="true" />
        </button>
      </div>
      {data.rows.map((r, i) => (
        <div className="panel-row" key={i}>
          <span>{r[0]}</span>
          <span className="muted">{r[1]}</span>
        </div>
      ))}
      <div className="panel-actions">
        {data.buttons.map((b) => (
          <button
            key={b.label}
            className={'btn' + (b.primary ? ' go' : '')}
            style={{ flex: b.primary ? 2 : 1 }}
            onClick={b.onClick ?? onSoon}
          >
            {b.label}
          </button>
        ))}
      </div>
      {msg && <div className="panel-msg">{msg}</div>}
    </div>
  );
}
