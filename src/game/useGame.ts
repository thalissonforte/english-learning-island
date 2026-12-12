import { useCallback, useRef, useState } from 'react';
import { today } from './dates';
import { applyAnswer, decay, dueList, finishDaily } from './logic';
import { clearState, initialState, loadState, saveState } from './storage';
import type { GameState } from './types';

/** Estado do jogo, salvo no localStorage a cada mudança. */
export function useGame() {
  const [state, setState] = useState<GameState>(() => {
    const t0 = today();
    const loaded = loadState(t0);
    const s = decay(loaded, today(loaded.dayOffset)).state;
    saveState(s);
    return s;
  });
  // ref com o valor mais recente, para ações chamadas em sequência no mesmo render
  const ref = useRef(state);

  const commit = useCallback((s: GameState) => {
    ref.current = s;
    setState(s);
    saveState(s);
  }, []);

  const now = useCallback(() => today(ref.current.dayOffset), []);

  const answer = useCallback(
    (verb: string, ok: boolean, first: boolean, coins: number) => {
      const r = applyAnswer(ref.current, verb, ok, first, coins, now());
      commit(r.state);
      return { ev: r.ev, text: r.text };
    },
    [commit, now],
  );

  const completeDaily = useCallback(() => {
    const r = finishDaily(ref.current, now());
    commit(r.state);
    return { streak: r.state.streak, streakUp: r.streakUp };
  }, [commit, now]);

  /** Só para testes: avança o relógio do jogo. */
  const passDays = useCallback(
    (n: number) => {
      const s = { ...ref.current, dayOffset: ref.current.dayOffset + n };
      const r = decay(s, today(s.dayOffset));
      commit(r.state);
      return r.wilted;
    },
    [commit],
  );

  const reset = useCallback(() => {
    clearState();
    commit(initialState(today()));
  }, [commit]);

  const t = today(state.dayOffset);
  return {
    state,
    ref,
    today: t,
    due: dueList(state, t),
    doneToday: state.lastDone === t,
    answer,
    completeDaily,
    passDays,
    reset,
  };
}
