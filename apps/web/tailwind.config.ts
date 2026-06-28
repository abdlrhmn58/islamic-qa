import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        base:    "#0A0E0C",
        surface: {
          DEFAULT: "#0E1611",
          raised:  "#11201A",
        },
        frame:   "#1C2820",
        green: {
          DEFAULT: "#2BB673",
          bright:  "#34D399",
          deep:    "#103A2A",
          muted:   "#1C4D35",
        },
        gold: {
          DEFAULT: "#D4AF37",
          soft:    "#C9A45C",
        },
        ink: {
          DEFAULT: "#EAF2EC",
          muted:   "#8A998F",
          faint:   "#3D4F44",
        },
      },
      fontFamily: {
        sans:   ["Inter", "Tajawal", "system-ui", "sans-serif"],
        arabic: ["Tajawal", "Inter", "system-ui", "sans-serif"],
        quran:  ["Amiri", "Noto Naskh Arabic", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
