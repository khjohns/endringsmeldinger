// Bare for `kjernen.proeve.ts`. Vanlig `npx vitest run` leser `vite.config.ts` og tar ikke med mappa.
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('../../../../', import.meta.url)),
  server: { fs: { strict: false } },
  test: { include: ['docs/vedlegg/varselvedtaket-2026-12-24/entydig/kjernen.proeve.ts'], testTimeout: 7_200_000, reporters: ['default'], silent: false },
});
