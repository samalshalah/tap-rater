import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // One palette for the whole site (the purple and navy storefront colors). Teal and violet are mapped to the
        // same purple scale so leftover teal-*/violet-* classes match.
        ink: "#090e36",
        muted: "#4b536f",
        line: "#e6e7f0",
        brand: "#6035ff",
        "brand-dark": "#4c20e2",
        soft: "#f6f8ff",
        panel: "#f6f8ff",
        accent: "#6035ff",
        teal: {50:"#f4f1ff",100:"#ebe5ff",200:"#d8cff2",300:"#bba7ff",400:"#8f6fff",500:"#734dff",600:"#6035ff",700:"#4c20e2",800:"#3d18b8",900:"#2e1390",950:"#1d0b61"},
        violet: {50:"#f4f1ff",100:"#ebe5ff",200:"#d8cff2",300:"#bba7ff",400:"#8f6fff",500:"#734dff",600:"#6035ff",700:"#4c20e2",800:"#3d18b8",900:"#2e1390",950:"#1d0b61"}
      },
      borderRadius: {
        card: "8px",
        control: "8px",
        panel: "12px"
      }
    }
  },
  plugins: []
};

export default config;
