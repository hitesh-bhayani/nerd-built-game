import type { GamePalette } from "../themes";

export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export type GameControl = "left" | "right" | "fire";

interface GameEngineCallbacks {
  onStatsChange: (stats: GameStats) => void;
  onRunningChange: (running: boolean) => void;
}

interface Bullet {
  x: number;
  y: number;
  speed: number;
}

interface Bug {
  x: number;
  y: number;
  size: number;
  speed: number;
  wobble: number;
}

type SoundEffect = "start" | "shoot" | "hit" | "life" | "gameover";
type SoundNote = [number, number, number, OscillatorType, number];

const INITIAL_STATS: GameStats = { score: 0, lives: 3, level: 1 };

const SOUNDS: Record<SoundEffect, SoundNote[]> = {
  start: [[440, 0, 0.09, "triangle", 0.025], [660, 0.08, 0.12, "triangle", 0.025]],
  shoot: [[560, 0, 0.055, "square", 0.012]],
  hit: [[820, 0, 0.07, "triangle", 0.035], [1120, 0.045, 0.07, "sine", 0.025]],
  life: [[260, 0, 0.16, "sawtooth", 0.035], [170, 0.12, 0.2, "triangle", 0.03]],
  gameover: [[220, 0, 0.2, "triangle", 0.04], [150, 0.18, 0.3, "sawtooth", 0.025]],
};

export class GameEngine {
  private readonly context: CanvasRenderingContext2D;
  private readonly keys = new Set<string>();
  private readonly player = {
    x: 360,
    y: 378,
    speed: 300,
    cooldown: 0,
  };
  private readonly bullets: Bullet[] = [];
  private readonly bugs: Bug[] = [];
  private palette: GamePalette;
  private audioContext: AudioContext | null = null;
  private soundEnabled = true;
  private score = INITIAL_STATS.score;
  private lives = INITIAL_STATS.lives;
  private level = INITIAL_STATS.level;
  private running = false;
  private lastTime = 0;
  private spawnTimer = 0;
  private animationFrame = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    palette: GamePalette,
    private readonly callbacks: GameEngineCallbacks,
  ) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("BUG.EXE needs a browser with HTML canvas support.");

    this.context = context;
    this.palette = palette;
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.clearKeys);
    this.draw();
    this.animationFrame = requestAnimationFrame(this.frame);
  }

  start(): void {
    this.unlockAudio();
    this.reset();
    this.running = true;
    this.callbacks.onRunningChange(true);
    this.canvas.focus();
    this.playSound("start");
    this.draw();
  }

  setPalette(palette: GamePalette): void {
    this.palette = palette;
    this.draw();
  }

  setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (enabled) {
      this.unlockAudio();
      this.playSound("start");
    }
  }

  pressControl(control: GameControl): void {
    this.keys.add(control);
  }

  releaseControl(control: GameControl): void {
    this.keys.delete(control);
  }

  dispose(): void {
    cancelAnimationFrame(this.animationFrame);
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.clearKeys);
    if (this.audioContext) {
      void this.audioContext.close().catch((error: unknown) => {
        console.warn("Could not close game audio.", error);
      });
    }
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLElement && event.target.closest("button, select")) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", " "].includes(key)) event.preventDefault();
    this.keys.add(key);
    if (key === "Enter" && !this.running) this.start();
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    this.keys.delete(key);
  };

  private readonly clearKeys = (): void => {
    this.keys.clear();
  };

  private reset(): void {
    this.score = INITIAL_STATS.score;
    this.lives = INITIAL_STATS.lives;
    this.level = INITIAL_STATS.level;
    this.spawnTimer = 0;
    this.player.x = this.canvas.width / 2;
    this.player.cooldown = 0;
    this.bullets.length = 0;
    this.bugs.length = 0;
    this.callbacks.onStatsChange({ ...INITIAL_STATS });
  }

  private update(dt: number): void {
    if (!this.running) return;

    const right = this.keys.has("ArrowRight") || this.keys.has("d") || this.keys.has("right");
    const left = this.keys.has("ArrowLeft") || this.keys.has("a") || this.keys.has("left");
    const direction = Number(right) - Number(left);
    this.player.x = Math.max(20, Math.min(this.canvas.width - 20, this.player.x + direction * this.player.speed * dt));
    this.player.cooldown -= dt;
    if (this.keys.has(" ") || this.keys.has("fire")) this.shoot();

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnBug();
      this.spawnTimer = Math.max(0.28, 0.95 - this.level * 0.055);
    }

    for (const bullet of this.bullets) bullet.y -= bullet.speed * dt;
    for (const bug of this.bugs) {
      bug.y += bug.speed * dt;
      bug.x += Math.sin(performance.now() / 230 + bug.wobble) * 24 * dt;
    }

    for (let index = this.bugs.length - 1; index >= 0; index--) {
      const bug = this.bugs[index];
      if (!bug) continue;

      const bulletIndex = this.bullets.findIndex((bullet) => this.hitTest(bullet, bug));
      if (bulletIndex !== -1) {
        this.bullets.splice(bulletIndex, 1);
        this.bugs.splice(index, 1);
        this.playSound("hit");
        this.score += 10;
        this.level = 1 + Math.floor(this.score / 100);
        this.publishStats();
      } else if (bug.y > this.canvas.height - 14) {
        this.bugs.splice(index, 1);
        this.lives -= 1;
        this.playSound(this.lives <= 0 ? "gameover" : "life");
        this.publishStats();
        if (this.lives <= 0) {
          this.running = false;
          this.callbacks.onRunningChange(false);
        }
      }
    }

    for (let index = this.bullets.length - 1; index >= 0; index--) {
      if (this.bullets[index]?.y < 0) this.bullets.splice(index, 1);
    }
  }

  private publishStats(): void {
    this.callbacks.onStatsChange({ score: this.score, lives: this.lives, level: this.level });
  }

  private shoot(): void {
    if (this.player.cooldown > 0) return;
    this.bullets.push({ x: this.player.x, y: this.player.y - 17, speed: 420 });
    this.player.cooldown = 0.22;
    this.playSound("shoot");
  }

  private spawnBug(): void {
    const size = 14 + Math.random() * 8;
    this.bugs.push({
      x: size + Math.random() * (this.canvas.width - size * 2),
      y: -size,
      size,
      speed: 55 + Math.random() * 35 + this.level * 9,
      wobble: Math.random() * Math.PI * 2,
    });
  }

  private hitTest(bullet: Bullet, bug: Bug): boolean {
    return bullet.x > bug.x - bug.size && bullet.x < bug.x + bug.size &&
      bullet.y > bug.y - bug.size && bullet.y < bug.y + bug.size;
  }

  private drawBug(bug: Bug): void {
    const size = bug.size;
    const x = Math.round(bug.x);
    const y = Math.round(bug.y);
    this.context.fillStyle = this.palette.bug;
    this.context.fillRect(x - size * 0.55, y - size * 0.45, size * 1.1, size * 0.9);
    this.context.fillRect(x - size * 0.9, y - size * 0.18, size * 0.35, size * 0.36);
    this.context.fillRect(x + size * 0.55, y - size * 0.18, size * 0.35, size * 0.36);
    this.context.fillRect(x - size * 0.5, y + size * 0.35, size * 0.24, size * 0.36);
    this.context.fillRect(x + size * 0.26, y + size * 0.35, size * 0.24, size * 0.36);
    this.context.fillStyle = this.palette.ink;
    this.context.fillRect(x - size * 0.25, y - size * 0.18, 3, 3);
    this.context.fillRect(x + size * 0.1, y - size * 0.18, 3, 3);
  }

  private draw(): void {
    const context = this.context;
    context.fillStyle = this.palette.background;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    context.strokeStyle = this.palette.grid;
    context.lineWidth = 1;
    for (let x = 20; x < this.canvas.width; x += 40) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, this.canvas.height);
      context.stroke();
    }
    for (let y = 20; y < this.canvas.height; y += 40) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(this.canvas.width, y);
      context.stroke();
    }

    context.fillStyle = this.palette.bright;
    for (const bullet of this.bullets) {
      context.fillRect(Math.round(bullet.x - 2), Math.round(bullet.y - 7), 4, 12);
    }
    for (const bug of this.bugs) this.drawBug(bug);

    const playerX = Math.round(this.player.x);
    const playerY = Math.round(this.player.y);
    context.fillStyle = this.palette.accent;
    context.fillRect(playerX - 15, playerY - 5, 30, 17);
    context.fillRect(playerX - 9, playerY - 11, 18, 7);
    context.fillStyle = this.palette.ink;
    context.fillRect(playerX - 7, playerY, 4, 4);
    context.fillRect(playerX + 3, playerY, 4, 4);
    context.fillStyle = this.palette.bright;
    context.fillRect(playerX - 4, playerY + 7, 8, 2);

    context.fillStyle = this.palette.muted;
    context.font = "12px Courier New";
    context.fillText("> awaiting bugs...", 14, this.canvas.height - 12);

    if (!this.running) {
      context.fillStyle = this.palette.overlay;
      context.fillRect(0, 0, this.canvas.width, this.canvas.height);
      context.textAlign = "center";
      context.fillStyle = this.palette.bright;
      context.font = "bold 30px Courier New";
      context.fillText(this.lives <= 0 ? "BUILD FAILED" : "INSERT COFFEE", this.canvas.width / 2, this.canvas.height / 2 - 12);
      context.fillStyle = this.palette.overlayText;
      context.font = "14px Courier New";
      context.fillText(
        this.lives <= 0 ? `score: ${this.score}  |  press reboot to try again` : "press BOOT GAME to begin",
        this.canvas.width / 2,
        this.canvas.height / 2 + 20,
      );
      context.textAlign = "left";
    }
  }

  private unlockAudio(): void {
    if (!this.soundEnabled) return;
    this.audioContext ??= new AudioContext();
    if (this.audioContext.state === "suspended") {
      void this.audioContext.resume().catch((error: unknown) => {
        console.warn("Could not resume game audio.", error);
      });
    }
  }

  private playSound(effect: SoundEffect): void {
    if (!this.soundEnabled || !this.audioContext) return;
    for (const [frequency, delay, duration, waveform, volume] of SOUNDS[effect]) {
      this.playTone(frequency, delay, duration, waveform, volume);
    }
  }

  private playTone(frequency: number, delay: number, duration: number, waveform: OscillatorType, volume: number): void {
    if (!this.audioContext) return;
    const start = this.audioContext.currentTime + delay;
    const oscillator = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  }

  private readonly frame = (time: number): void => {
    const dt = Math.min((time - this.lastTime) / 1000 || 0, 0.04);
    this.lastTime = time;
    this.update(dt);
    this.draw();
    this.animationFrame = requestAnimationFrame(this.frame);
  };
}
