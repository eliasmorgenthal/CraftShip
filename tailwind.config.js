/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["JetBrains Mono", "Cascadia Code", "Consolas", "monospace"],
        minecraft: ["Minecraftia", "Cascadia Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
