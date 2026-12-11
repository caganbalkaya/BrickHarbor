# Brick Harbor v1.0.0 validation

## Automated checks

TypeScript 7.0.2 strict compilation passed on Node.js 22.17.1. All 18 Node test-runner tests passed (14 gameplay and 4 HTTP/server tests), covering gameplay transitions, scoring, armor, collision response, paused state, bounds and deterministic replay. No runtime package is required by the built game.

## Browser checks

The actual local game was opened through HTTP and tested in Chromium:

- Start/launch changes the HUD and enters gameplay; a played ball scored 50 points and a missed return reduced lives from 3 to 2.
- Launch followed by P produced the paused overlay and Resume control.
- The help dialog opens and closes correctly; New run restores score 0 and three lives.
- The naturally earned personal best persisted after reloading the same origin.
- The 390×844 responsive preview had no horizontal overflow; mouse dragging moved the paddle and the game could be paused. This is viewport/mouse verification, not a physical touch-device certification.
- Browser error logs were empty during the checks. Desktop/mobile images are actual browser screenshots.

Decorative effects respect the reduced-motion media query in source; no claim is made of a physical accessibility-device audit or exhaustive cross-browser/audio testing. Native touchscreen hardware and audio output were not separately verified.

The sandboxed local preview initially timed out; restarting the same loopback-only server with appropriate execution permissions returned HTTP 200 and enabled the browser checks. No browser or OS security setting was changed.

## Naming and licensing

Quoted Brick Harbor game/GitHub searches did not identify a matching software repository in the inspected results; unrelated harbor/game-rule references were present. This is an initial public-name check, not trademark clearance or a claim of exclusive ownership.

The app's MIT license, original visual/audio assets, development-only compiler notices and exact npm lockfile are included. No third-party game assets are distributed.


## Retro UI 1.1.0

All 18 tests pass. The engine SHA-256 matches the original v1.0.0 engine. Browser checks: 480x300 pixel canvas at desktop size, locally loaded Arcade font, start and P-pause, 390x844 responsive layout with no horizontal overflow, and no browser console errors. Desktop and mobile screenshots show the real application.
