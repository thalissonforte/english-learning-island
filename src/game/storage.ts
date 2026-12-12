import { VERBS } from './cards';
import type { GameState, PlantState } from './types';

const KEY = 'phrasal-farm:v1';

export function newPlant(verb: string, t: string): PlantState {
  return { verb, stage: 0, wilted: false, next: t };
}

export function initialState(t: string): GameState {
  return { version: 1, coins: 50, streak: 0, dayOffset: 0, plants: VERBS.map((v) => newPlant(v, t)) };
}

/** Lê o progresso salvo; verbos novos no baralho viram sementes. */
export function loadState(t: string): GameState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as GameState;
      if (s && s.version === 1 && Array.isArray(s.plants)) {
        const saved = new Map(s.plants.map((p) => [p.verb, p]));
        return {
          ...s,
          dayOffset: s.dayOffset ?? 0,
          plants: VERBS.map((v) => saved.get(v) ?? newPlant(v, t)),
        };
      }
    }
  } catch {
    // progresso corrompido: começa de novo
  }
  return initialState(t);
}

export function saveState(s: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // sem espaço ou modo privado: segue sem salvar
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
}
