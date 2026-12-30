import { realpathSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import type { Connect, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { tilTsServeren } from './server/ruting.ts';

// Hver prøve fordeler forløpene på tre arbeidere. Kjør én fil om gangen etter de andre
// prøvene, så de ikke konkurrerer om de samme prosessorene (#3638).
const PARALLELLE_FORLOEP = {
  'node-v8': 'kjerne/tester/motmodellen-v8.test.ts',
  'node-journalformer': 'kjerne/tester/journalsettformene.test.ts',
  'node-forhold': 'kjerne/tester/motmodellen-forhold.test.ts',
};

const TS_PREFIKS = '/__ts-serveren';

/**
 * Stiene til TS-serveren får et prefiks før proxyen, som regelen for TS-serveren
 * fjerner igjen. Resten er SPA-en; ingenting går til Python (#1026).
 */
function tsServeren(): Plugin {
  const prefiks = (server: { middlewares: Connect.Server }): void => {
    server.middlewares.use((req, _res, next) => {
      if (req.url && tilTsServeren(req.url)) req.url = TS_PREFIKS + req.url;
      next();
    });
  };
  // `vite preview` bruker også proxyen i `server.proxy`.
  return { name: 'ts-serveren', configureServer: prefiks, configurePreviewServer: prefiks };
}

/**
 * Holder Svelte-komponentene utenfor modulcachen i vitest (`node_modules/.vitest-cache`).
 * CSS-modulen til en komponent leses fra kompileringen av komponenten. Hentes komponenten
 * fra cachen uten CSS-modulen, finnes ingen kompilering, og `@tailwindcss/vite` leser hele
 * `.svelte`-fila som CSS (`CssSyntaxError`, #1840, #1394).
 */
function svelteUtenforModulcachen(): Plugin {
  return {
    name: 'svelte-utenfor-modulcachen',
    configureVitest({ defineCacheKeyGenerator }) {
      defineCacheKeyGenerator(({ id }) => (id.endsWith('.svelte') ? false : undefined));
    },
  };
}

export default defineConfig({
  plugins: [
    tsServeren(),
    svelteUtenforModulcachen(),
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter({
        fallback: 'index.html',
      }),
    }),
  ],
  resolve: {
    conditions: ['browser', 'svelte'],
  },
  server: {
    port: 5173,
    // Legges til SvelteKits liste: TS-kjernen importeres fra kjerne/ (#kjerne), og demoruta
    // leser startjournalene for brukerforløpene (#1330). Er `node_modules` en lenke, som i
    // en worktree og arbeidskopiene til feilinnføringene, står målet også i lista (#2565).
    fs: {
      allow: [
        'kjerne',
        'docs/domenetabell/brukerforlop',
        'docs/design/prototyper',
        realpathSync('node_modules'),
      ],
    },
    proxy: {
      // TS-serveren (B-18, F0b-8): `npm run server -- 8090` mot testbasen.
      [TS_PREFIKS]: {
        target: 'http://127.0.0.1:8090',
        changeOrigin: true,
        rewrite: (url) => url.slice(TS_PREFIKS.length),
      },
    },
  },
  // Ett prosjekt per del, så oppsettet kjøres bare når en fil i delen er med: Testing
  // Library bare for frontenden, og malen for SQL Server-basene bare for serveren (#930, #934).
  test: {
    // Hele kjøringen deler prosessorene med SQL Server, og tester på 2–5 s alene gikk over
    // standardgrensene på 5 og 10 s under last (#1015, #1102). Et tidsavbrudd er ingen
    // assertion, så en høyere grense gjør ingen test grønn; en test som henger, feiler senere.
    testTimeout: 20_000,
    // Prosjektene arver grensen herfra; `--hookTimeout` når dem ikke (feilinnfoering.ts).
    hookTimeout: Number(process.env.KOE_HOOKGRENSE) || 30_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'frontend',
          include: ['src/**/*.test.ts'],
          exclude: ['src/lib/components/**/*.test.ts'],
          setupFiles: ['src/test-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'frontend-komponenter',
          include: ['src/lib/components/**/*.test.ts'],
          environment: 'jsdom',
          setupFiles: ['src/test-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'node',
          include: [
            'kjerne/**/*.test.ts',
            ...Object.values(PARALLELLE_FORLOEP).map((fil) => '!' + fil),
            'sprakprove/**/*.test.ts',
            '.claude/hooks/*.test.ts',
            '.claude/skills/*/*.test.ts',
            'verktoy/**/*.test.ts',
          ],
        },
      },
      ...Object.entries(PARALLELLE_FORLOEP).map(([name, fil], i) => ({
        extends: true as const,
        test: { name, include: [fil], sequence: { groupOrder: i + 1 } },
      })),
      {
        extends: true,
        test: {
          name: 'server',
          include: ['server/**/*.test.ts'],
          globalSetup: ['server/tester/globalt_oppsett.ts'],
        },
      },
    ],
  },
});
