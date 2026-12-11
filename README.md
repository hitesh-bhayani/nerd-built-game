# BUG.EXE

A tiny, nerdy arcade game about shooting bugs and saving the build. Built with React, TypeScript, and Vite.

## Play

Open the deployed game at <https://hitesh-bhayani.github.io/nerd-built-game/>.

- **A / D** or **← / →**: move
- **Space**: shoot
- **Enter**: start or restart
- **Touch controls**: available on phones and tablets

Shoot the bugs before they reach the bottom. Every bug is worth 10 points; every 100 points bumps the level and makes the bugs faster. You get three lives.

Use the **Color Mode** menu to switch between Terminal Green, Cyberpunk, Amber CRT, and Ocean Blue. Your choice is saved in this browser.

The game synthesizes its arcade sound effects with the Web Audio API—no audio files. Use **♪ SOUND ON/OFF** to mute or enable them.

## Develop

Requires Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Create a production build with `npm run build`, then preview it with `npm run preview`.
