# giulianoconti.com

Personal portfolio of Giuliano Conti, Software Engineer. The whole page is a terminal: on desktop it runs on the screen of a 3D laptop (with a clickable 3D keyboard); on phones, in lite mode or with reduced motion it is a flat terminal. Commands: `help`, `whoami`, `about`, `experience`, `projects`, `skills`, `contact`, `cv`, `clear`.

## Stack

React 19 · TypeScript · Vite · Three.js with React Three Fiber and Drei · SCSS. Deployed on Vercel.

## Structure

```
src/
├── components/molecules/Navbar/   # Logo, contact links, theme / language / lite toggles
├── contexts/                      # Locale (en/es/pt + all copy), theme, lite mode
├── pages/Home/
│   ├── IsoGrid/                   # SVG background
│   └── Hero/
│       ├── Terminal/              # The terminal (commands, history, caret, autoplay)
│       └── Laptop/                # 3D laptop + keyboard (lazy loaded, desktop only)
├── icons/                         # SVG icon components
├── styles/                        # SCSS breakpoints, typography, blur panel
└── utils/                         # Constants (links, CV paths), analytics
scripts/generate-locales.mjs       # Builds index-es.html / index-pt.html with localized meta tags
middleware.js                      # Vercel edge: serves those files for /?lang=es|pt
```

Copy lives in `src/contexts/LocaleContext.tsx`. The CV PDFs are in `public/assets/Giuliano_Conti_CV-{en,es,pt}.pdf`. `public/llms.txt` repeats the profile as plain text for AI assistants: update it along with the experience copy.

## Scripts

| Command        | Description                                |
| -------------- | ------------------------------------------ |
| `pnpm dev`     | Vite dev server                            |
| `pnpm build`   | Production build plus localized HTML files |
| `pnpm preview` | Preview the production build               |
| `pnpm lint`    | ESLint                                     |
| `pnpm format`  | Prettier                                   |
