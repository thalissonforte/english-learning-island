import type { Card } from './types';

/**
 * Baralho inicial. A ordem define a posição da planta nos canteiros
 * (3 canteiros × 3 plantas; a cena mostra as 9 primeiras).
 */
export const CARDS: Record<string, Card> = {
  'give up': {
    t: 'mc',
    p: 'O que <b>gave up</b> quer dizer aqui?',
    s: 'She <u>gave up</u> after three tries.',
    o: ['desistiu', 'acordou', 'montou', 'mencionou'],
    a: 0,
    full: 'She <b>gave up</b> after three tries.',
    tr: 'Ela desistiu depois de três tentativas.',
  },
  'put up with': {
    t: 'tiles',
    p: 'Complete a frase',
    pt: 'Não aguento mais esse barulho.',
    s: "I can't {0} {1} this noise anymore.",
    bank: ['put', 'give', 'look', 'up with', 'out', 'off'],
    ans: ['put', 'up with'],
    full: "I can't <b>put up with</b> this noise anymore.",
    tr: 'put up with = aguentar, tolerar',
  },
  'come up with': {
    t: 'listen',
    p: 'Qual phrasal verb você ouviu?',
    say: 'We need to come up with a better plan.',
    o: ['come up with', 'come across', 'come out', 'end up'],
    a: 0,
    full: 'We need to <b>come up with</b> a better plan.',
    tr: 'Precisamos bolar um plano melhor.',
  },
  'end up': {
    t: 'write',
    p: 'Traduza usando um phrasal verb',
    pt: 'Nós acabamos jantando em casa.',
    s: 'We ______ having dinner at home.',
    acc: ['ended up'],
    base: 'end up',
    full: 'We <b>ended up</b> having dinner at home.',
    tr: 'end up = acabar (fazendo algo)',
  },
  'bring up': {
    t: 'mc',
    p: 'Qual phrasal verb significa <b>tocar no assunto</b>?',
    s: "Don't ______ politics at dinner.",
    o: ['bring up', 'pick up', 'set up', 'look up'],
    a: 0,
    full: "Don't <b>bring up</b> politics at dinner.",
    tr: 'Não toque no assunto política no jantar.',
  },
  'wake up': {
    t: 'tiles',
    p: 'Complete a frase',
    pt: 'Eu costumo acordar às 7.',
    s: 'I usually {0} {1} at 7 a.m.',
    bank: ['wake', 'take', 'give', 'up', 'out', 'off'],
    ans: ['wake', 'up'],
    full: 'I usually <b>wake up</b> at 7 a.m.',
    tr: 'wake up = acordar',
  },
  'run out of': {
    t: 'listen',
    p: 'Qual phrasal verb você ouviu?',
    say: 'I ran out of coffee this morning.',
    o: ['run into', 'run out of', 'take up', 'give up'],
    a: 1,
    full: 'I <b>ran out of</b> coffee this morning.',
    tr: 'Fiquei sem café hoje de manhã.',
  },
  'take up': {
    t: 'write',
    p: 'Traduza usando um phrasal verb',
    pt: 'Ela começou a fazer yoga no ano passado.',
    s: 'She ______ yoga last year.',
    acc: ['took up'],
    base: 'take up',
    full: 'She <b>took up</b> yoga last year.',
    tr: 'take up = começar (um hobby)',
  },
  'look up': {
    t: 'mc',
    p: 'Qual phrasal verb completa a frase?',
    s: "I'll ______ the word in the dictionary.",
    o: ['look up', 'look after', 'give up', 'set up'],
    a: 0,
    full: "I'll <b>look up</b> the word in the dictionary.",
    tr: 'Vou procurar a palavra no dicionário.',
  },
};

export const VERBS = Object.keys(CARDS);
