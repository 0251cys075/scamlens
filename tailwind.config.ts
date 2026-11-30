import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      "colors": {
        "outline": "#777587",
        "inverse-primary": "#c3c0ff",
        "on-tertiary-container": "#ffd0d2",
        "on-tertiary-fixed": "#40000c",
        "primary-fixed": "#e2dfff",
        "surface-dim": "#ccdbf3",
        "primary-fixed-dim": "#c3c0ff",
        "outline-variant": "#c7c4d8",
        "surface-container-highest": "#d5e3fc",
        "surface": "#f8f9ff",
        "on-primary-fixed-variant": "#3323cc",
        "surface-bright": "#f8f9ff",
        "inverse-on-surface": "#eaf1ff",
        "background": "#f8f9ff",
        "on-primary-fixed": "#0f0069",
        "inverse-surface": "#233144",
        "on-secondary-fixed-variant": "#3f465c",
        "on-primary": "#ffffff",
        "primary": "#3525cd",
        "on-secondary-fixed": "#131b2e",
        "on-tertiary": "#ffffff",
        "on-tertiary-fixed-variant": "#920028",
        "surface-container-low": "#eff4ff",
        "on-secondary-container": "#5c647a",
        "tertiary-container": "#c20038",
        "error": "#ba1a1a",
        "tertiary-fixed": "#ffdada",
        "on-secondary": "#ffffff",
        "on-error-container": "#93000a",
        "surface-tint": "#4d44e3",
        "surface-container-high": "#dce9ff",
        "tertiary-fixed-dim": "#ffb3b6",
        "error-container": "#ffdad6",
        "on-error": "#ffffff",
        "secondary-fixed-dim": "#bec6e0",
        "on-primary-container": "#dad7ff",
        "on-surface-variant": "#464555",
        "secondary-container": "#dae2fd",
        "tertiary": "#950029",
        "on-background": "#0d1c2e",
        "surface-container-lowest": "#ffffff",
        "surface-container": "#e6eeff",
        "secondary-fixed": "#dae2fd",
        "on-surface": "#0d1c2e",
        "primary-container": "#4f46e5",
        "secondary": "#565e74",
        "surface-variant": "#d5e3fc"
      },
      "borderRadius": {
        "DEFAULT": "0.25rem",
        "lg": "0.5rem",
        "xl": "0.75rem",
        "full": "9999px"
      },
      "spacing": {
        "space-sm": "0.75rem",
        "margin-sm": "1rem",
        "margin": "2rem",
        "space-lg": "1.5rem",
        "gutter-sm": "1rem",
        "gutter": "1.5rem",
        "space-xl": "2.5rem",
        "space-xs": "0.5rem",
        "space-md": "1rem"
      },
      "fontFamily": {
        "headline-xl": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "headline-lg": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "body-lg": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "label-md": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "label-sm": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "headline-sm": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "headline-xl-mobile": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "body-sm": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "headline-lg-mobile": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"],
        "body-md": ["Plus Jakarta Sans", "Noto Sans Devanagari", "sans-serif"]
      },
      "fontSize": {
        "headline-xl": ["56px", { "lineHeight": "64px", "letterSpacing": "-0.02em", "fontWeight": "700" }],
        "headline-lg": ["28px", { "lineHeight": "36px", "letterSpacing": "-0.01em", "fontWeight": "600" }],
        "body-lg": ["18px", { "lineHeight": "28px", "fontWeight": "400" }],
        "label-md": ["14px", { "lineHeight": "20px", "letterSpacing": "0.01em", "fontWeight": "600" }],
        "label-sm": ["13px", { "lineHeight": "18px", "letterSpacing": "0.01em", "fontWeight": "500" }],
        "headline-sm": ["20px", { "lineHeight": "28px", "letterSpacing": "-0.005em", "fontWeight": "600" }],
        "headline-xl-mobile": ["36px", { "lineHeight": "44px", "letterSpacing": "-0.015em", "fontWeight": "700" }],
        "body-sm": ["14px", { "lineHeight": "20px", "fontWeight": "400" }],
        "headline-lg-mobile": ["24px", { "lineHeight": "32px", "letterSpacing": "-0.01em", "fontWeight": "600" }],
        "body-md": ["16px", { "lineHeight": "24px", "fontWeight": "400" }]
      }
    }
  },
  plugins: [
    require("@tailwindcss/forms"),
    require("@tailwindcss/container-queries"),
  ],
};

export default config;
