import { useCallback, useEffect, useRef, useState } from 'react';
import Panel, { type PanelData } from './components/Panel';
import Quiz from './components/Quiz';
import type { LocKey } from './game/locations';
import { STAGES } from './game/logic';
import type { PlantEvent, QuizMode } from './game/types';
import { useGame } from './game/useGame';
import { FarmScene } from './scene/FarmScene';

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

export default function App() {
  const game = useGame();
  const { state, due, doneToday } = game;
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<FarmScene | null>(null);
  const pending = useRef(new Map<string, PlantEvent>());
  const [sel, setSel] = useState<LocKey | null>(null);
  const [msg, setMsg] = useState('');
  const [quiz, setQuiz] = useState<{ mode: QuizMode; verbs: string[]; id: number } | null>(null);

  // cria a cena uma vez
  useEffect(() => {
    const s = new FarmScene(
      hostRef.current!,
      (k) => {
        setMsg('');
        setSel(k);
      },
      game.ref.current.plants.map((p) => p.verb),
    );
    s.setPlants(game.ref.current.plants);
    sceneRef.current = s;
    return () => s.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.focus(sel);
  }, [sel]);

  const wiltedCount = state.plants.filter((p) => p.wilted).length;
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    s.setBadges({ canteiros: due.length, poco: wiltedCount, correio: 3 });
    s.setMainTag(doneToday ? 'FEITO HOJE' : 'COMECE AQUI');
  }, [due.length, wiltedCount, doneToday]);

  const openQuiz = useCallback((mode: QuizMode, verbs: string[]) => {
    if (!verbs.length) return;
    pending.current = new Map();
    setSel(null);
    setMsg('');
    sceneRef.current?.setPaused(true);
    setQuiz({ mode, verbs, id: Date.now() });
  }, []);

  const daily = () => {
    const verbs = due.map((p) => p.verb);
    if (verbs.length) openQuiz('daily', verbs);
    else openQuiz('extra', shuffle(state.plants.map((p) => p.verb)).slice(0, 5));
  };
  const rescue = () =>
    openQuiz(
      'rescue',
      state.plants.filter((p) => p.wilted).map((p) => p.verb),
    );

  const closeQuiz = () => {
    const mode = quiz?.mode;
    setQuiz(null);
    const s = sceneRef.current;
    if (!s) return;
    s.setPaused(false);
    const events = [...pending.current.entries()];
    pending.current = new Map();
    const count = (ev: PlantEvent) => events.filter((e) => e[1] === ev).length;
    const g = count('grow'),
      r = count('rev'),
      w = count('wilt');
    setMsg(
      [g && `${g} cresceram`, r && `${r} revividas`, w && `${w} murcharam`].filter(Boolean).join(' · ') ||
        (mode ? 'Nenhuma carta respondida.' : ''),
    );
    setSel('canteiros');
    s.setPlants(game.ref.current.plants, events);
  };

  const passDays = () => {
    const wilted = game.passDays(5);
    sceneRef.current?.setPlants(
      game.ref.current.plants,
      wilted.map((v) => [v, 'wilt'] as [string, PlantEvent]),
    );
    setMsg(
      wilted.length
        ? `${wilted.map((v) => `"${v}"`).join(', ')} ${wilted.length > 1 ? 'murcharam' : 'murchou'}. Novo dia, nova revisão.`
        : '5 dias depois: nada murchou, mas há cartas vencendo.',
    );
  };

  const reset = () => {
    if (!window.confirm('Apagar todo o progresso salvo neste navegador?')) return;
    game.reset();
    sceneRef.current?.setPlants(game.ref.current.plants);
    setMsg('Progresso apagado. Tudo voltou a ser semente.');
  };

  function panelData(k: LocKey): PanelData {
    const count = (f: (p: (typeof state.plants)[number]) => boolean) => state.plants.filter(f).length;
    switch (k) {
      case 'canteiros':
        return {
          subtitle: doneToday
            ? 'Revisão de hoje feita. Treinos extras ainda dão moedas.'
            : 'Revisão do dia: cada acerto faz uma planta crescer',
          rows: [
            ['Murchas', count((p) => p.wilted)],
            ['Crescendo', count((p) => !p.wilted && p.stage > 0 && p.stage < 4)],
            ['Floridas', count((p) => !p.wilted && p.stage === 4)],
            ['Sementes', count((p) => !p.wilted && p.stage === 0)],
          ],
          buttons: [
            { label: due.length ? `Começar revisão · ${due.length} cartas` : 'Treino extra', primary: true, onClick: daily },
            { label: 'Passar 5 dias (teste)', onClick: passDays },
          ],
        };
      case 'poco': {
        const w = state.plants.filter((p) => p.wilted);
        return {
          subtitle: 'Plantas murchas são phrasal verbs que você está esquecendo',
          rows: w.length ? w.map((p) => [p.verb, 'murchando']) : [['Nenhuma planta murcha', 'tudo em dia']],
          buttons: w.length
            ? [{ label: `Resgatar ${w.length} ${w.length > 1 ? 'murchas' : 'murcha'}`, primary: true, onClick: rescue }]
            : [{ label: 'Tudo regado', onClick: () => setMsg('Nada para resgatar agora.') }],
        };
      }
      case 'casa':
        return {
          subtitle: 'Sua sequência e o que você já domina',
          rows: [
            ['Sequência', `${state.streak} ${state.streak === 1 ? 'dia' : 'dias'}`],
            ['Dominados', `${count((p) => p.stage === 4 && !p.wilted)} de ${state.plants.length}`],
            ['Moedas', state.coins],
            ...state.plants
              .filter((p) => p.stage > 0 || p.wilted)
              .slice(0, 4)
              .map((p) => [p.verb, p.wilted ? 'murcha' : STAGES[p.stage]] as [string, string]),
          ],
          buttons: [{ label: 'Apagar progresso', onClick: reset }],
        };
      case 'celeiro':
        return {
          subtitle: 'Gaste suas moedas em melhorias',
          rows: [
            ['Protetor de sequência', '150'],
            ['3 dicas', '40'],
            ['Regador dourado (moedas em dobro)', '80'],
            ['Fonte decorativa', '200'],
          ],
          buttons: [{ label: 'Abrir loja' }],
        };
      case 'lago':
        return {
          subtitle: 'Escuta: frases faladas em inglês',
          rows: [
            ['5 áudios curtos', 'identifique o phrasal verb'],
            ['Velocidade', 'normal (lenta na loja)'],
          ],
          buttons: [{ label: 'Ouvir' }],
        };
      case 'correio':
        return {
          subtitle: 'Desafio do dia: use numa conversa',
          rows: [
            ['give up', '+10'],
            ['figure out', '+10'],
            ['end up', '+10'],
          ],
          buttons: [{ label: 'Marcar como usado' }],
        };
      case 'moinho':
        return {
          subtitle: 'Novos baralhos para desbloquear',
          rows: [
            ['Idioms', 'abre com 50 dominados'],
            ['Connected speech', 'gonna, wanna, lemme'],
            ['Gírias', 'abre com 100 dominados'],
          ],
          buttons: [{ label: 'Ver requisitos' }],
        };
    }
  }

  return (
    <div className="game">
      <div className="scene" ref={hostRef} />

      <div className="hud-left">
        <span className="chip">
          <i className="ti ti-flame" aria-hidden="true" style={{ color: '#D85A30' }} />
          {state.streak} {state.streak === 1 ? 'dia' : 'dias'}
        </span>
        <span className="chip">
          <i className="ti ti-coin" aria-hidden="true" style={{ color: '#BA7517' }} />
          {state.coins}
        </span>
      </div>
      <div className="hud-right">
        <span className="chip hint">Clique numa placa · arraste para girar</span>
      </div>

      {sel && !quiz && (
        <Panel
          loc={sel}
          data={panelData(sel)}
          msg={msg}
          onClose={() => {
            setSel(null);
            setMsg('');
          }}
          onSoon={() => setMsg('Essa parte ainda não está pronta nesta versão.')}
        />
      )}

      {!sel && !quiz && (
        <button className="cta" onClick={daily}>
          {due.length ? (
            <>
              <i className="ti ti-player-play-filled" aria-hidden="true" />
              Treinar agora · {due.length} cartas
            </>
          ) : (
            <>
              <i className="ti ti-circle-check" aria-hidden="true" />
              Horta em dia · treino extra
            </>
          )}
        </button>
      )}

      {quiz && (
        <Quiz
          key={quiz.id}
          mode={quiz.mode}
          verbs={quiz.verbs}
          coins={state.coins}
          isWilted={(v) => !!game.ref.current.plants.find((p) => p.verb === v)?.wilted}
          onAnswer={(v, ok, first, c) => {
            const r = game.answer(v, ok, first, c);
            pending.current.set(v, r.ev);
            return r;
          }}
          onFinish={() =>
            quiz.mode === 'daily'
              ? game.completeDaily()
              : { streak: game.ref.current.streak, streakUp: false }
          }
          onClose={closeQuiz}
        />
      )}
    </div>
  );
}
