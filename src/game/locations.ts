export type LocKey = 'canteiros' | 'poco' | 'lago' | 'correio' | 'celeiro' | 'casa' | 'moinho';

export interface LocDef {
  /** Altura da placa acima do objeto. */
  h: number;
  t: string;
  d: string;
  ic: string;
  c: string;
  main?: boolean;
  off?: boolean;
}

export const LOCS: Record<LocKey, LocDef> = {
  canteiros: { h: 2.6, t: 'Treinar', d: 'revisão do dia', ic: 'ti-plant-2', c: '#1D9E75', main: true },
  poco: { h: 3.9, t: 'Resgatar', d: 'o que você esqueceu', ic: 'ti-droplet', c: '#378ADD' },
  lago: { h: 1.6, t: 'Ouvir', d: 'treino de escuta', ic: 'ti-headphones', c: '#185FA5' },
  correio: { h: 2.6, t: 'Desafio', d: 'use numa conversa', ic: 'ti-message-circle', c: '#D85A30' },
  celeiro: { h: 5.4, t: 'Loja', d: 'gaste suas moedas', ic: 'ti-building-store', c: '#A32D2D' },
  casa: { h: 5.6, t: 'Progresso', d: 'estatísticas e sequência', ic: 'ti-chart-bar', c: '#534AB7' },
  moinho: { h: 7.8, t: 'Em breve', d: 'novos baralhos', ic: 'ti-lock', c: '#888780', off: true },
};
