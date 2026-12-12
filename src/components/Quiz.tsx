import { useEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../game/cards';
import type { Card, Outcome, PlantEvent, QuizMode } from '../game/types';

type QCard = Card & { verb: string; re?: boolean; key: number };

interface Feedback {
  ok: boolean;
  coins: number;
  combo: number;
  note?: string;
  text: string;
}

interface Props {
  mode: QuizMode;
  verbs: string[];
  coins: number;
  isWilted: (verb: string) => boolean;
  onAnswer: (verb: string, ok: boolean, first: boolean, coins: number) => { ev: PlantEvent; text: string };
  onFinish: () => { streak: number; streakUp: boolean };
  onClose: () => void;
}

const KIND: Record<Card['t'], [string, string]> = {
  mc: ['ti-list-check', 'Múltipla escolha'],
  tiles: ['ti-puzzle', 'Monte a frase'],
  listen: ['ti-headphones', 'Escuta'],
  write: ['ti-pencil', 'Tradução'],
};

const OUTCOME: Record<Outcome, [string, string, string]> = {
  ok: ['ti-plant-2', '#3B6D11', 'cresceu'],
  rev: ['ti-droplet', '#185FA5', 'revivida'],
  back: ['ti-droplet', '#185FA5', 'recuperada'],
  miss: ['ti-droplet-off', '#854F0B', 'murchou'],
  fail: ['ti-calendar', '#854F0B', 'murcha até a próxima'],
};

const shuffle = <T,>(a: T[]) =>
  a
    .map((x) => [Math.random(), x] as const)
    .sort((p, q) => p[0] - q[0])
    .map((x) => x[1]);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function say(text: string, slow = false) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = slow ? 0.6 : 0.95;
    speechSynthesis.speak(u);
  } catch {
    /* sem síntese de voz: o botão "Ver a frase" resolve */
  }
}

const Html = ({ html, as: Tag = 'span', className }: { html: string; as?: 'span' | 'div'; className?: string }) => (
  <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />
);

export default function Quiz({ mode, verbs, coins, isWilted, onAnswer, onFinish, onClose }: Props) {
  const keySeq = useRef(verbs.length);
  const total = verbs.length;
  const [queue, setQueue] = useState<QCard[]>(() => verbs.map((v, i) => ({ ...CARDS[v], verb: v, key: i })));
  const [qi, setQi] = useState(0);
  const [resolved, setResolved] = useState(0);
  const [combo, setCombo] = useState(0);
  const [earned, setEarned] = useState(0);
  const [results, setResults] = useState<Record<string, Outcome>>({});
  const [fb, setFb] = useState<Feedback | null>(null);
  const [end, setEnd] = useState<{ streak: number; streakUp: boolean } | null>(null);

  // estado da carta atual
  const [chosen, setChosen] = useState<number | null>(null);
  const [fill, setFill] = useState<(number | null)[]>([null, null]);
  const [text, setText] = useState('');
  const [revealed, setRevealed] = useState(false);

  const card = queue[qi];
  const options = useMemo(
    () => (card.t === 'tiles' ? shuffle(card.bank ?? []) : shuffle(card.o ?? [])),
    // embaralha de novo só quando muda a carta
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card.key],
  );

  useEffect(() => {
    if (card.t === 'listen' && card.say && !end) say(card.say);
  }, [card.key, end]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function finish(ok: boolean, note?: string) {
    const first = !card.re;
    const newCombo = ok ? combo + 1 : 0;
    let c = 0;
    if (ok) {
      c = first ? 2 : 1;
      if (first && newCombo >= 3) c++;
    }
    const wasWilted = isWilted(card.verb);
    const r = onAnswer(card.verb, ok, first, c);
    setCombo(newCombo);
    setEarned((e) => e + c);
    if (ok || !first) setResolved((x) => x + 1);
    if (!ok && first) setQueue((q) => [...q, { ...card, re: true, key: keySeq.current++ }]);
    const outcome: Outcome = ok ? (first ? (wasWilted ? 'rev' : 'ok') : 'back') : first ? 'miss' : 'fail';
    setResults((rs) => ({ ...rs, [card.verb]: outcome }));
    setFb({ ok, coins: c, combo: newCombo, note, text: r.text });
  }

  function choose(k: number) {
    if (fb) return;
    setChosen(k);
    finish(options[k] === card.o![card.a!]);
  }

  function check() {
    if (fb) return;
    if (card.t === 'tiles') {
      finish(fill.map((f) => (f == null ? '' : options[f])).join('|') === (card.ans ?? []).join('|'));
      return;
    }
    const v = norm(text);
    if (card.acc?.includes(v)) finish(true);
    else if (v === card.base) finish(true, `Certo! Só um detalhe: aqui vai no passado, <b>${card.acc![0]}</b>.`);
    else finish(false);
  }

  function next() {
    if (qi + 1 >= queue.length) {
      setEnd(onFinish());
      return;
    }
    setQi(qi + 1);
    setFb(null);
    setChosen(null);
    setFill([null, null]);
    setText('');
    setRevealed(false);
  }

  // teclado: 1–4 escolhe, Enter continua
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e) => {
    const tag = (e.target as HTMLElement).tagName;
    if (end || tag === 'INPUT' || tag === 'BUTTON') return;
    if (fb && e.key === 'Enter') {
      e.preventDefault();
      next();
    } else if (!fb && (card.t === 'mc' || card.t === 'listen') && /^[1-4]$/.test(e.key)) {
      choose(Number(e.key) - 1);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyHandler.current(e);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);

  const progress = end ? 100 : (resolved / total) * 100;

  return (
    <div className="quiz">
      <div className="q-top">
        <button className="q-x" onClick={onClose} aria-label="Voltar ao sítio">
          <i className="ti ti-x" aria-hidden="true" />
        </button>
        <div className="q-bar">
          <i style={{ width: `${progress}%` }} />
        </div>
        {!end && combo >= 2 && (
          <span className="chip">
            <i className="ti ti-bolt" aria-hidden="true" style={{ color: '#BA7517' }} />
            {combo}
          </span>
        )}
        <span className="chip">
          <i className="ti ti-coin" aria-hidden="true" style={{ color: '#BA7517' }} />
          {coins}
        </span>
      </div>

      <div className="q-body">
        <div className="q-inner">{end ? renderEnd() : renderCard()}</div>
      </div>

      <div className={'q-foot' + (fb && !end ? (fb.ok ? ' ok' : ' bad') : '')}>
        <div className="q-inner">{renderFoot()}</div>
      </div>
    </div>
  );

  function renderCard() {
    const right = card.o && card.a != null ? card.o[card.a] : undefined;
    return (
      <>
        <div className="q-kind">
          <i className={`ti ${KIND[card.t][0]}`} aria-hidden="true" />
          {KIND[card.t][1]}
          {card.re ? (
            <span style={{ color: '#A32D2D' }}> · revendo um erro</span>
          ) : isWilted(card.verb) && !fb ? (
            <span style={{ color: '#854F0B' }}> · planta murcha</span>
          ) : null}
        </div>
        <Html as="div" className="q-prompt" html={card.p} />

        {card.t === 'mc' && card.s && (
          <div className="q-card">
            <Html html={card.s} />
          </div>
        )}

        {card.t === 'listen' && (
          <>
            <div className="q-aud">
              <button className="q-spk" onClick={() => say(card.say!)} aria-label="Ouvir">
                <i className="ti ti-volume" aria-hidden="true" />
              </button>
              <button className="q-spk sm" onClick={() => say(card.say!, true)} aria-label="Ouvir devagar">
                <i className="ti ti-turtle" aria-hidden="true" />
              </button>
            </div>
            {revealed ? (
              <div className="q-card">{card.say}</div>
            ) : (
              <button className="q-reveal" onClick={() => setRevealed(true)}>
                Sem áudio? Ver a frase
              </button>
            )}
          </>
        )}

        {(card.t === 'mc' || card.t === 'listen') && (
          <div className="q-opts">
            {options.map((o, k) => {
              const cls = fb ? (o === right ? ' ok' : k === chosen ? ' bad' : ' dim') : '';
              return (
                <button key={o} className={'q-opt' + cls} disabled={!!fb} onClick={() => choose(k)}>
                  <span className="k">{k + 1}</span>
                  {o}
                </button>
              );
            })}
          </div>
        )}

        {card.t === 'tiles' && (
          <>
            <div className="q-card">
              <span className="q-pt">{card.pt}</span>
              {card.s!.split(/(\{\d\})/).map((part, i) => {
                const m = part.match(/^\{(\d)\}$/);
                if (!m) return <span key={i}>{part}</span>;
                const n = Number(m[1]);
                const f = fill[n];
                return (
                  <span
                    key={i}
                    className="q-slot"
                    onClick={() => {
                      if (fb) return;
                      const nf = [...fill];
                      nf[n] = null;
                      setFill(nf);
                    }}
                  >
                    {f == null ? ' ' : options[f]}
                  </span>
                );
              })}
            </div>
            <div className="q-tiles">
              {options.map((w, k) => (
                <button
                  key={k}
                  className={'q-tile' + (fill.includes(k) ? ' used' : '')}
                  disabled={!!fb}
                  onClick={() => {
                    const n = fill.findIndex((f) => f == null);
                    if (n < 0) return;
                    const nf = [...fill];
                    nf[n] = k;
                    setFill(nf);
                  }}
                >
                  {w}
                </button>
              ))}
            </div>
          </>
        )}

        {card.t === 'write' && (
          <>
            <div className="q-card">
              <span className="q-pt">{card.pt}</span>
              {card.s}
            </div>
            <input
              key={card.key}
              className="q-ans"
              placeholder="Digite o phrasal verb"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              disabled={!!fb}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && text.trim()) {
                  e.stopPropagation();
                  check();
                }
              }}
            />
          </>
        )}
      </>
    );
  }

  function renderFoot() {
    if (end) {
      return (
        <button className="q-main" autoFocus onClick={onClose}>
          Voltar ao sítio
        </button>
      );
    }
    if (fb) {
      const ans =
        card.t === 'tiles' ? (card.ans ?? []).join(' ') : card.t === 'write' ? card.acc![0] : card.o![card.a!];
      return (
        <>
          <div className="q-ft">
            <i className={`ti ${fb.ok ? 'ti-circle-check-filled' : 'ti-circle-x-filled'}`} aria-hidden="true" />
            {fb.ok ? (fb.combo >= 3 ? `Boa! ${fb.combo} seguidas` : 'Boa!') : 'Não foi dessa vez'}
            {fb.coins > 0 && <span className="q-cp">+{fb.coins}</span>}
          </div>
          {fb.note && <Html as="div" className="q-ex" html={fb.note} />}
          {!fb.ok && (
            <div className="q-ex">
              Resposta: <b>{ans}</b>
            </div>
          )}
          <div className="q-ex">
            <Html html={card.full} />
            <span className="q-tr">{card.tr}</span>
          </div>
          <div className="q-pl">
            <i className={`ti ${fb.ok ? 'ti-plant-2' : 'ti-droplet-off'}`} aria-hidden="true" />
            <span>
              <b>{card.verb}</b> {fb.text}
            </span>
          </div>
          <button key={card.key} className={'q-main' + (fb.ok ? '' : ' red')} autoFocus onClick={next}>
            Continuar
          </button>
        </>
      );
    }
    if (card.t === 'mc' || card.t === 'listen') {
      return <div className="q-hint">Toque na resposta · ou use as teclas 1 a 4</div>;
    }
    const ready = card.t === 'tiles' ? fill.every((f) => f != null) : !!text.trim();
    return (
      <button className="q-main" disabled={!ready} onClick={check}>
        Verificar
      </button>
    );
  }

  function renderEnd() {
    const vs = Object.keys(results);
    const firstTry = vs.filter((v) => results[v] === 'ok' || results[v] === 'rev').length;
    const title =
      mode === 'rescue' ? 'Resgate concluído' : mode === 'extra' ? 'Treino extra concluído' : 'Revisão do dia concluída';
    return (
      <>
        <div style={{ textAlign: 'center', marginTop: 6 }}>
          <i className="ti ti-trophy" aria-hidden="true" style={{ fontSize: 44, color: '#BA7517' }} />
          <div className="q-prompt" style={{ margin: '2px 0 0' }}>
            {title}
          </div>
          <div style={{ fontSize: 13, color: '#5F5E5A' }}>Volte ao sítio para ver a horta mudar</div>
        </div>
        <div className="q-stats">
          <div className="q-st">
            <b>
              {firstTry}/{total}
            </b>
            <small>de primeira</small>
          </div>
          <div className="q-st">
            <b>+{earned}</b>
            <small>moedas</small>
          </div>
          <div className="q-st">
            <b>{end!.streak}</b>
            <small>{end!.streakUp ? 'dias (+1 hoje)' : 'dias seguidos'}</small>
          </div>
        </div>
        {vs.map((v) => {
          const o = OUTCOME[results[v]];
          return (
            <div className="q-row" key={v}>
              <span>{v}</span>
              <span style={{ color: o[1], display: 'flex', alignItems: 'center', gap: 4 }}>
                <i className={`ti ${o[0]}`} aria-hidden="true" />
                {o[2]}
              </span>
            </div>
          );
        })}
      </>
    );
  }
}
