import { addDays, daysBetween } from './dates';
import type { GameState, PlantEvent, PlantState } from './types';

export const STAGES = ['semente', 'broto', 'muda', 'planta', 'flor'];
/** Dias até a próxima revisão ao chegar em cada estágio. */
const INTERVAL = [0, 1, 2, 4, 7];
/** Intervalo depois que a planta já está florida. */
const BLOOM_INTERVAL = 14;
/** Dias de atraso a partir dos quais a planta murcha. */
const WILT_AFTER = 3;
/** Máximo de cartas por revisão do dia. */
export const SESSION_MAX = 10;

export const isDue = (p: PlantState, t: string) => p.wilted || p.next <= t;

/** Plantas para revisar: murchas primeiro, depois as menos crescidas. */
export function dueList(s: GameState, t: string): PlantState[] {
  return s.plants
    .filter((p) => isDue(p, t))
    .sort((a, b) => Number(b.wilted) - Number(a.wilted) || a.stage - b.stage)
    .slice(0, SESSION_MAX);
}

/** Murcha o que ficou muito tempo sem revisão e zera a sequência perdida. */
export function decay(s: GameState, t: string): { state: GameState; wilted: string[] } {
  const wilted: string[] = [];
  const plants = s.plants.map((p) => {
    if (!p.wilted && p.stage > 0 && daysBetween(p.next, t) >= WILT_AFTER) {
      wilted.push(p.verb);
      return { ...p, wilted: true };
    }
    return p;
  });
  const streak = s.lastDone && daysBetween(s.lastDone, t) > 1 ? 0 : s.streak;
  return { state: { ...s, plants, streak }, wilted };
}

export function applyAnswer(
  s: GameState,
  verb: string,
  ok: boolean,
  first: boolean,
  coins: number,
  t: string,
): { state: GameState; ev: PlantEvent; text: string } {
  const plants = s.plants.map((p) => ({ ...p }));
  const p = plants.find((x) => x.verb === verb);
  if (!p) throw new Error(`Planta não encontrada: ${verb}`);
  let ev: PlantEvent;
  let text: string;
  p.last = t;

  if (ok && first && p.wilted) {
    p.wilted = false;
    p.next = addDays(t, 1);
    ev = 'rev';
    text = 'foi revivida';
  } else if (ok && first) {
    if (p.stage >= 4) {
      p.next = addDays(t, BLOOM_INTERVAL);
      ev = 'keep';
      text = 'continua florida';
    } else {
      const from = p.stage;
      p.stage += 1;
      p.next = addDays(t, INTERVAL[p.stage]);
      ev = 'grow';
      text = `cresceu: ${STAGES[from]} → ${STAGES[p.stage]}`;
    }
  } else if (ok) {
    p.wilted = false;
    p.next = addDays(t, 1);
    ev = 'rev';
    text = 'se recuperou';
  } else {
    p.wilted = true;
    p.next = t;
    ev = 'wilt';
    text = first ? 'murchou · volta no fim da revisão' : 'fica murcha até a próxima revisão';
  }

  return { state: { ...s, coins: s.coins + coins, plants }, ev, text };
}

/** Marca a revisão do dia como feita e atualiza a sequência. */
export function finishDaily(s: GameState, t: string): { state: GameState; streakUp: boolean } {
  if (s.lastDone === t) return { state: s, streakUp: false };
  const streak = s.lastDone === addDays(t, -1) ? s.streak + 1 : 1;
  return { state: { ...s, streak, lastDone: t }, streakUp: true };
}
