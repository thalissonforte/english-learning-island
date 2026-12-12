# 🌱 English Learning Island

**Sítio dos Phrasal Verbs**

🎮 **Jogue agora:** https://thalissonforte.github.io/english-learning-island/

Um jogo web para treinar todo dia os phrasal verbs mais usados do inglês. Cada verbo vira uma planta num sítio em 3D, numa ilha flutuante: quando você lembra do verbo, a planta cresce, e quando esquece, ela murcha. A ideia é que voltar todo dia para cuidar do sítio seja a mesma coisa que revisar o vocabulário.

![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-r169-000000?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Web Speech API](https://img.shields.io/badge/Web%20Speech%20API-áudio-1D9E75)
![localStorage](https://img.shields.io/badge/localStorage-progresso-F0A030)

<!-- Coloque um print ou GIF do jogo aqui, por exemplo: ![Sítio dos Phrasal Verbs](docs/screenshot.png) -->

## Por que eu fiz

Decorar uma lista de phrasal verbs não funciona: eles só ficam na cabeça quando você precisa lembrar deles várias vezes, com intervalos cada vez maiores. Quis juntar dois princípios de estudo, a **lembrança ativa** (active recall) e a **repetição espaçada**, num jogo curto, que dá para fazer em poucos minutos e que dá vontade de abrir de novo no dia seguinte.

## Funcionalidades

- **Sítio em 3D low-poly:** uma ilha flutuante com casa, celeiro, moinho, poço, lago e canteiros, que você pode girar e aproximar. A câmera é livre, com mouse, toque e pinça.
- **Uma planta por verbo:** cada planta passa por 5 estágios, de semente a flor, e o estágio mostra o quanto você já domina aquele verbo.
- **Repetição espaçada:** a próxima revisão fica para daqui a 0, 1, 2, 4 ou 7 dias, conforme o estágio. Uma planta em flor volta em 14 dias.
- **Plantas murcham:** uma revisão atrasada 3 dias ou mais faz a planta murchar. Ela entra primeiro na fila, e acertar a pergunta faz ela reviver.
- **4 tipos de pergunta:**
  - múltipla escolha: o que o verbo significa na frase;
  - montar a frase com peças;
  - ouvir e escolher, com voz sintetizada normal e devagar;
  - escrever o phrasal verb a partir da tradução.
- **Revisão diária:** até 10 cartas por dia. Uma carta errada volta uma vez no fim.
- **Moedas, combo e sequência de dias:** você ganha moedas por acerto e bônus quando acerta várias seguidas. A sequência conta quantos dias seguidos você estudou.
- **Animações ligadas às respostas:** quando você fecha a revisão, a câmera vai até os canteiros e as plantas crescem ou murcham, uma de cada vez.
- **Atalhos de teclado:** as teclas 1 a 4 escolhem a resposta, e Enter continua.
- **Medidor de desempenho e seletor de qualidade:** um painel de desenvolvedor mostra FPS, tempo de quadro, draw calls e resolução. Nele você escolhe a qualidade: adaptativa, baixa, média ou alta.

## Tecnologias

| Tecnologia | Para que usei |
|---|---|
| **TypeScript** | O projeto inteiro, em modo `strict` |
| **React 18** | Interface: HUD, painéis dos locais e as telas de pergunta |
| **Three.js** | A ilha 3D: modelagem low-poly feita em código, luz, sombras, animações e raycasting para os cliques |
| **Vite** | Servidor de desenvolvimento e build |
| **Web Speech API** | Áudio das frases nas perguntas de ouvir |
| **localStorage** | Salvar o progresso no navegador |
| **Tabler Icons** | Ícones da interface |

## Decisões técnicas

- **A cena 3D fica separada do React.** `FarmScene` é uma classe imperativa, dona do renderer, da câmera e do loop de animação. O React só monta a cena uma vez e conversa com ela por alguns métodos (`setPlants`, `focus`, `setBadges`, `setPaused`). Assim a cena não renderiza de novo a cada mudança de estado, e o React cuida só da interface.
- **A lógica do jogo são funções puras.** Repetição espaçada, murchar e o cálculo das moedas ficam em `game/logic.ts`, sem depender de React nem de Three.js. O hook `useGame` guarda o estado e salva a cada mudança.
- **Tudo em 3D é feito em código.** Não há nenhum modelo importado: a ilha, as construções e as plantas são montadas com geometrias simples do Three.js e cores chapadas, que é o que dá o visual low-poly.
- **As placas dos locais são HTML.** Cada placa é um elemento HTML posicionado pela projeção 3D. Quando duas placas se sobrepõem, uma sobe para não cobrir a outra. Para não forçar um recálculo de layout por placa, o código lê todos os tamanhos antes de escrever qualquer posição.
- **A qualidade se adapta ao aparelho.** Com a câmera perto da ilha, quase todo pixel da tela passa por iluminação e sombra suave, e isso pesa na placa de vídeo. No modo adaptativo, o jogo mede o FPS e, quando ele cai, desce um degrau: primeiro reduz a resolução, depois simplifica a sombra e por último desliga a sombra. Quando o FPS volta a ficar estável, ele sobe de novo.

## Como rodar

Você precisa do [Node.js](https://nodejs.org/) 18 ou mais recente.

```bash
npm install
npm run dev
```

Depois abra http://localhost:5173.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Checa os tipos e gera a versão de produção em `dist/` |
| `npm run preview` | Serve o build localmente |
| `npm run typecheck` | Só checa os tipos |

## Estrutura

```
src/
├── App.tsx               junta a cena, o HUD, os painéis e a revisão
├── main.tsx              entrada do React
├── styles.css            estilos
├── components/
│   ├── Quiz.tsx          telas de pergunta e resumo da revisão
│   └── Panel.tsx         painel de cada local da ilha
├── scene/
│   ├── FarmScene.ts      ilha 3D, câmera, animações e placas
│   ├── PerfMonitor.ts    painel de FPS e seletor de qualidade
│   └── quality.ts        níveis de qualidade
└── game/
    ├── cards.ts          banco de verbos e perguntas
    ├── logic.ts          repetição espaçada, murchar e moedas
    ├── useGame.ts        estado do jogo e salvamento
    ├── storage.ts        leitura e gravação no localStorage
    ├── dates.ts          datas locais
    ├── locations.ts      locais clicáveis da ilha
    └── types.ts          tipos
```

## Como jogar

1. Clique em **Treinar agora** ou na placa dos canteiros para começar a revisão do dia.
2. Responda às perguntas. Cada acerto faz a planta daquele verbo crescer, e cada erro faz ela murchar um pouco.
3. Volte no dia seguinte: as plantas que precisam de revisão aparecem com um número na placa.

Também dá para:

- arrastar para girar a ilha;
- usar a roda do mouse ou a pinça para aproximar;
- clicar num local para ver os detalhes dele.

O painel dos canteiros tem um botão **Passar 5 dias (teste)** para ver as plantas murcharem sem esperar. O painel da casa tem **Apagar progresso**. A tecla **F** mostra ou esconde o painel de desempenho.

## Próximos passos

- [ ] Loja para gastar as moedas: decorações e sementes de novos verbos
- [ ] Lago com um minijogo de desafio e correio com metas semanais
- [ ] Mais verbos e mais frases por verbo
- [ ] PWA para instalar no celular e usar offline
- [ ] Conta e sincronização entre aparelhos
- [ ] Testes automatizados da lógica de repetição espaçada
