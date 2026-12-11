import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ChangeEvent } from "react";
import { GameEngine, type GameControl, type GameStats } from "./game/GameEngine";
import { isThemeName, themes, themeNames, type ThemeName } from "./themes";

const INITIAL_STATS: GameStats = { score: 0, lives: 3, level: 1 };

function readSavedTheme(): ThemeName {
  try {
    const savedTheme = window.localStorage.getItem("bug-exe-theme");
    return savedTheme && isThemeName(savedTheme) ? savedTheme : "terminal";
  } catch (error) {
    console.warn("Could not load the saved theme; using Terminal Green.", error);
    return "terminal";
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [theme, setTheme] = useState<ThemeName>(readSavedTheme);
  const [stats, setStats] = useState<GameStats>(INITIAL_STATS);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, themes[theme].palette, {
      onStatsChange: setStats,
      onRunningChange: setRunning,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themes[theme].pageColor);
    engineRef.current?.setPalette(themes[theme].palette);

    try {
      window.localStorage.setItem("bug-exe-theme", theme);
    } catch (error) {
      console.warn("Could not save the selected theme; it will reset on reload.", error);
    }
  }, [theme]);

  function handleThemeChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextTheme = event.currentTarget.value;
    if (isThemeName(nextTheme)) setTheme(nextTheme);
  }

  function handleSoundToggle() {
    const nextEnabled = !soundEnabled;
    setSoundEnabled(nextEnabled);
    engineRef.current?.setSoundEnabled(nextEnabled);
  }

  function bindControl(control: GameControl) {
    return {
      onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        engineRef.current?.pressControl(control);
      },
      onPointerUp() {
        engineRef.current?.releaseControl(control);
      },
      onPointerCancel() {
        engineRef.current?.releaseControl(control);
      },
      onLostPointerCapture() {
        engineRef.current?.releaseControl(control);
      },
    };
  }

  return (
    <main>
      <section className="window" aria-label="BUG.EXE arcade game">
        <div className="titlebar">
          <span>~/games/bug.exe</span>
          <span>[ compiled: probably ]</span>
        </div>
        <header className="intro">
          <div>
            <h1>BUG.EXE</h1>
            <p className="subtitle">one dev. zero code reviews. infinite bugs.</p>
          </div>
          <div className="intro-tools">
            <label className="theme-picker" htmlFor="theme">
              COLOR MODE
              <select id="theme" name="theme" value={theme} onChange={handleThemeChange}>
                {themeNames.map((name) => (
                  <option key={name} value={name}>{themes[name].label}</option>
                ))}
              </select>
            </label>
            <span className="badge">v1.0.0-ish</span>
          </div>
        </header>
        <div className="stats">
          <span>SCORE <strong>{String(stats.score).padStart(4, "0")}</strong></span>
          <span>LIVES <strong>{stats.lives > 0 ? Array(stats.lives).fill("♥").join(" ") : "0"}</strong></span>
          <span>LEVEL <strong>{String(stats.level).padStart(2, "0")}</strong></span>
        </div>
        <div className="game-wrap">
          <canvas
            ref={canvasRef}
            id="game"
            width={720}
            height={420}
            tabIndex={0}
            aria-label="Game field. Move with A and D or arrow keys, shoot with space."
          >
            Your browser does not support the HTML canvas game.
          </canvas>
        </div>
        <div className="touch-controls" aria-label="Touch controls">
          <button className="button" type="button" aria-label="Move left" {...bindControl("left")}>◀</button>
          <button className="button" type="button" aria-label="Move right" {...bindControl("right")}>▶</button>
          <button className="button fire" type="button" {...bindControl("fire")}>[ COMMIT ]</button>
        </div>
        <div className="controls">
          <span className="desktop-hint"><kbd>A</kbd> <kbd>D</kbd> move &nbsp; <kbd>SPACE</kbd> ship it</span>
          <span>shoot bugs. save the build.</span>
          <button
            className="button"
            id="sound"
            type="button"
            aria-pressed={soundEnabled}
            onClick={handleSoundToggle}
          >
            ♪ SOUND {soundEnabled ? "ON" : "OFF"}
          </button>
          <button className="button" id="start" type="button" onClick={() => engineRef.current?.start()}>
            {running ? "↻ REBOOT" : "▶ BOOT GAME"}
          </button>
        </div>
        <div className="footer">React is holding this together · homemade pixels · 100% virtual bugs</div>
      </section>
    </main>
  );
}
