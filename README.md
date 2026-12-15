# 🌱 English Learning Island

**Phrasal Verbs Farm**

🎮 **Play now:** https://thalissonforte.github.io/english-learning-island/

A web game to practice the most common English phrasal verbs every day. Each verb becomes a plant on a 3D farm, on a floating island: when you remember the verb, the plant grows, and when you forget it, it wilts. The idea is that coming back every day to tend the farm is the same as reviewing the vocabulary.

![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-r169-000000?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Web Speech API](https://img.shields.io/badge/Web%20Speech%20API-audio-1D9E75)
![localStorage](https://img.shields.io/badge/localStorage-progress-F0A030)

<!-- Put a screenshot or GIF of the game here, for example: ![Phrasal Verbs Farm](docs/screenshot.png) -->

## Why I made it

Memorizing a list of phrasal verbs doesn't work: they only stick when you have to recall them several times, at increasingly longer intervals. I wanted to combine two study principles, **active recall** and **spaced repetition**, in a short game that takes just a few minutes and makes you want to open it again the next day.

## Features

- **Low-poly 3D farm:** a floating island with a house, barn, windmill, well, pond and garden beds, which you can rotate and zoom. The camera is free, with mouse, touch and pinch.
- **One plant per verb:** each plant goes through 5 stages, from seed to flower, and the stage shows how well you already know that verb.
- **Spaced repetition:** the next review is scheduled 0, 1, 2, 4 or 7 days later, depending on the stage. A flowering plant comes back in 14 days.
- **Plants wilt:** a review that is 3 or more days late makes the plant wilt. It goes to the front of the queue, and answering the question correctly brings it back to life.
- **4 question types:**
  - multiple choice: what the verb means in the sentence;
  - build the sentence from pieces;
  - listen and choose, with synthesized voice at normal and slow speed;
  - write the phrasal verb from the translation.
- **Daily review:** up to 10 cards per day. A card you get wrong comes back once at the end.
- **Coins, combo and day streak:** you earn coins for each correct answer and a bonus when you get several in a row. The streak counts how many days in a row you studied.
- **Animations tied to your answers:** when you finish the review, the camera moves to the garden beds and the plants grow or wilt, one at a time.
- **Keyboard shortcuts:** keys 1 to 4 pick the answer, and Enter continues.
- **Performance meter and quality selector:** a developer panel shows FPS, frame time, draw calls and resolution. In it you choose the quality: adaptive, low, medium or high.

## Technologies

| Technology | What I used it for |
|---|---|
| **TypeScript** | The whole project, in `strict` mode |
| **React 18** | Interface: HUD, location panels and the question screens |
| **Three.js** | The 3D island: low-poly modeling done in code, lighting, shadows, animations and raycasting for clicks |
| **Vite** | Development server and build |
| **Web Speech API** | Audio for the sentences in the listening questions |
| **localStorage** | Saving progress in the browser |
| **Tabler Icons** | Interface icons |

## Technical decisions

- **The 3D scene is kept separate from React.** `FarmScene` is an imperative class that owns the renderer, the camera and the animation loop. React mounts the scene only once and talks to it through a few methods (`setPlants`, `focus`, `setBadges`, `setPaused`). This way the scene doesn't re-render on every state change, and React only handles the interface.
- **The game logic is pure functions.** Spaced repetition, wilting and the coin calculation live in `game/logic.ts`, with no dependency on React or Three.js. The `useGame` hook holds the state and saves it on every change.
- **Everything in 3D is built in code.** There are no imported models: the island, the buildings and the plants are assembled from simple Three.js geometries and flat colors, which is what gives the low-poly look.
- **The location signs are HTML.** Each sign is an HTML element positioned by the 3D projection. When two signs overlap, one moves up so it doesn't cover the other. To avoid forcing a layout recalculation per sign, the code reads all the sizes before writing any position.
- **Quality adapts to the device.** With the camera close to the island, almost every pixel on the screen goes through lighting and soft shadows, and that weighs on the graphics card. In adaptive mode, the game measures the FPS and, when it drops, steps down one level: first it lowers the resolution, then it simplifies the shadows and finally it turns the shadows off. When the FPS becomes stable again, it steps back up.

## How to run

You need [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Checks the types and generates the production build in `dist/` |
| `npm run preview` | Serves the build locally |
| `npm run typecheck` | Only checks the types |

## Structure

```
src/
├── App.tsx               brings together the scene, the HUD, the panels and the review
├── main.tsx              React entry point
├── styles.css            styles
├── components/
│   ├── Quiz.tsx          question screens and review summary
│   └── Panel.tsx         panel for each location on the island
├── scene/
│   ├── FarmScene.ts      3D island, camera, animations and signs
│   ├── PerfMonitor.ts    FPS panel and quality selector
│   └── quality.ts        quality levels
└── game/
    ├── cards.ts          bank of verbs and questions
    ├── logic.ts          spaced repetition, wilting and coins
    ├── useGame.ts        game state and saving
    ├── storage.ts        reading and writing to localStorage
    ├── dates.ts          local dates
    ├── locations.ts      clickable locations on the island
    └── types.ts          types
```

## How to play

1. Click **Train now** or the garden beds sign to start the day's review.
2. Answer the questions. Each correct answer makes that verb's plant grow, and each mistake makes it wilt a little.
3. Come back the next day: the plants that need review show up with a number on the sign.

You can also:

- drag to rotate the island;
- use the mouse wheel or pinch to zoom;
- click a location to see its details.

The garden beds panel has a **Skip 5 days (test)** button to see the plants wilt without waiting. The house panel has **Reset progress**. The **F** key shows or hides the performance panel.

## Next steps

- [ ] Shop to spend coins: decorations and seeds for new verbs
- [ ] Pond with a challenge minigame and a mailbox with weekly goals
- [ ] More verbs and more sentences per verb
- [ ] PWA to install on your phone and use offline
- [ ] Account and sync across devices
- [ ] Automated tests for the spaced repetition logic
