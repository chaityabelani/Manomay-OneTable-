/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        limestone: "#F6F3EC",
        chalk: "#FCFBF7",
        ink: "#1C1917",
        terracotta: "#C84B31",
        sage: "#2D5A43",
        ochre: "#C98A1C",
        hairline: "#D6CFC2",
        perforated: "#9C9488",
        muted: "#6B645C",
      },
      fontFamily: {
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-plex-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        DEFAULT: "4px",
        sm: "4px",
        md: "4px",
      },
      boxShadow: {
        stamp: "2px 2px 0 #1C1917",
        "stamp-sm": "1px 1px 0 #1C1917",
      },
    },
  },
  plugins: [],
};

export default config;
