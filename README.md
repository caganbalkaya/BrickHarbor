# Brick Harbor

**A pixel arcade brick-breaker.**

A classic brick-breaker with an low-resolution pixel graphics, three handcrafted stages, responsive Canvas rendering and optional synthesized sound. Built with **TypeScript and browser APIs**, with no runtime framework or game engine.

**[Play in your browser](https://caganbalkaya.github.io/BrickHarbor/)** · [Download v1.1.0](https://github.com/caganbalkaya/BrickHarbor/releases/tag/v1.1.0)

![Brick Harbor running in the browser](docs/screenshots/desktop.jpg)

![Retro pixel gameplay](docs/screenshots/gameplay.jpg)

## Play

Clear every brick, catch the ball with the paddle and reach all three shores. You have three lives. Use the paddle's edges to change the return angle; marked bricks need two hits.

| Action | Controls |
| --- | --- |
| Move | Left/right arrows, A/D, mouse, or drag on the playfield |
| Launch | Space, PUSH START / SERVE BALL, or tap the ready playfield |
| Pause / resume | P, Space, or Pause / Resume |
| New game | RESET GAME |
| Instructions | CONTROLS |

Switching tabs or leaving the browser window pauses a running game automatically. Sound starts disabled; enable it with the sound button. Scores are earned in play; there is no online leaderboard.

## What is included

- Three distinct layouts, including two-hit bricks and a final victory screen.
- A pure, deterministic physics/state engine separated from DOM input, audio and rendering.
- Bounded physics substeps, paddle-angle control, life loss and clear pause/restart states.
- Keyboard, mouse and pointer/touch handlers; a layout that adapts to small screens without stretching the game geometry.
- Local best score with graceful fallback when browser storage is unavailable.
- Decorative particles reduced when the OS requests reduced motion.
- All artwork is drawn with Canvas/CSS/SVG; all sounds use Web Audio oscillators. The locally bundled Press Start 2P font is SIL OFL 1.1 licensed; no image or audio packs.

## Run locally

Use **Node.js 22+**:

```sh
npm ci --ignore-scripts
npm test
npm run dev
```

Open the printed Local URL. The server binds to `127.0.0.1` only and defaults to port 5178, falling back to an available port if it is busy. Stop it with Ctrl+C. This is a static development server, not a public production server.

The release's **web ZIP** includes prebuilt `dist/`, the server and `start.bat`: extract it and double-click `start.bat` on Windows, or run `node scripts/serve.mjs --open`. This package needs Node.js, but no npm installation. The hosted version needs only a modern browser. Opening `index.html` directly with `file://` is not supported because the game uses ES modules.

## Build and test

```sh
npm run build
node --test tests/*.test.mjs
```

The build emits static files into `dist/`; all asset/module paths are relative so repository-subpath hosting works. GitHub Actions runs the build and tests before deploying `main` to GitHub Pages. Pull requests run checks without deployment.

The tests exercise actual gameplay behavior: layout bounds, repeat-safe launch, pause invariance, paddle limits/angles, wall reflection, life/game-over handling, scoring, armored hits, level progression, victory, bounded frame deltas and deterministic replay. See [validation notes](docs/VALIDATION.md).

## Privacy and accessibility

No account, analytics, ads, score uploads or gameplay API calls. Hosted static files are served by GitHub Pages; the game itself keeps only a best-score number in this origin's `localStorage` when available. Clear the browser's site data to reset that record. A local release can be played without internet after Node.js is installed.

The UI has labeled controls, visible keyboard focus, a modal help dialog, text HUD/status and reduced decorative motion. The moving-ball game is visual and **not fully playable with a screen reader**. Physical touchscreen devices and every browser/assistive-technology combination have not been tested. This is a focused single-player game, with no multiplayer, cloud saves or installable PWA claims.

## License

MIT © 2026 Çağan Balkaya. Original application source, artwork and synthesized sounds. The build-time TypeScript compiler is Apache-2.0 licensed and is not bundled in the playable files. See [third-party notices](THIRD_PARTY_NOTICES.md).
