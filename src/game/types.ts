export type CardType = 'mc' | 'tiles' | 'listen' | 'write';

/** Uma carta de revisão. Campos usados dependem do tipo. */
export interface Card {
  t: CardType;
  /** Enunciado (pode conter <b>). */
  p: string;
  /** Frase de contexto. Em "tiles", use {0} e {1} para as lacunas. Pode conter <u>. */
  s?: string;
  /** Frase em português (tiles / write). */
  pt?: string;
  /** Opções (mc / listen). */
  o?: string[];
  /** Índice da opção certa em `o`. */
  a?: number;
  /** Peças disponíveis (tiles). */
  bank?: string[];
  /** Peças certas, na ordem das lacunas (tiles). */
  ans?: string[];
  /** Frase falada (listen). */
  say?: string;
  /** Respostas aceitas (write). */
  acc?: string[];
  /** Forma base, aceita com um aviso de tempo verbal (write). */
  base?: string;
  /** Frase completa com o phrasal verb em <b>. */
  full: string;
  /** Tradução ou explicação. */
  tr: string;
}

export interface PlantState {
  verb: string;
  /** 0 semente · 1 broto · 2 muda · 3 planta · 4 flor */
  stage: number;
  wilted: boolean;
  /** Data (AAAA-MM-DD) da próxima revisão. */
  next: string;
  last?: string;
}

export interface GameState {
  version: 1;
  coins: number;
  streak: number;
  lastDone?: string;
  plants: PlantState[];
  /** Dias somados à data real (só para testar o "Passar 5 dias"). */
  dayOffset: number;
}

export type PlantEvent = 'grow' | 'rev' | 'keep' | 'wilt';
export type QuizMode = 'daily' | 'extra' | 'rescue';
export type Outcome = 'ok' | 'rev' | 'back' | 'miss' | 'fail';
