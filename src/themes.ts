export const themeNames = ["terminal", "cyberpunk", "amber", "ocean"] as const;

export type ThemeName = (typeof themeNames)[number];

export interface GamePalette {
  background: string;
  grid: string;
  accent: string;
  bright: string;
  bug: string;
  ink: string;
  overlay: string;
  muted: string;
  overlayText: string;
}

interface Theme {
  label: string;
  pageColor: string;
  palette: GamePalette;
}

export const themes: Record<ThemeName, Theme> = {
  terminal: {
    label: "Terminal Green",
    pageColor: "#11130e",
    palette: {
      background: "#10170f",
      grid: "#a9d5740b",
      accent: "#96c75b",
      bright: "#d7f7a2",
      bug: "#ff735e",
      ink: "#11130e",
      overlay: "#080c08c9",
      muted: "#a9d574",
      overlayText: "#c3d6aa",
    },
  },
  cyberpunk: {
    label: "Cyberpunk",
    pageColor: "#100a18",
    palette: {
      background: "#130d1b",
      grid: "#ff62d014",
      accent: "#ff62d0",
      bright: "#ffe5fb",
      bug: "#79f4ff",
      ink: "#100a18",
      overlay: "#08040dc9",
      muted: "#ff8ce2",
      overlayText: "#f2c9ed",
    },
  },
  amber: {
    label: "Amber CRT",
    pageColor: "#171006",
    palette: {
      background: "#191205",
      grid: "#ffd16c12",
      accent: "#eab54d",
      bright: "#fff0c1",
      bug: "#ff765e",
      ink: "#171006",
      overlay: "#0b0703ce",
      muted: "#ffd16c",
      overlayText: "#f4dfa8",
    },
  },
  ocean: {
    label: "Ocean Blue",
    pageColor: "#08141c",
    palette: {
      background: "#0a1a22",
      grid: "#53d9e812",
      accent: "#53d9e8",
      bright: "#d9fcff",
      bug: "#ff9475",
      ink: "#08141c",
      overlay: "#030b10d1",
      muted: "#7ceaf2",
      overlayText: "#bcf8ff",
    },
  },
};

export function isThemeName(value: string): value is ThemeName {
  return themeNames.includes(value as ThemeName);
}
