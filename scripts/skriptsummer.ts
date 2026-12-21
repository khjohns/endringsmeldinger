/**
 * Summene av skriptene som står i `index.html`, til `script-src` i CSP-en (#1807).
 * SvelteKit skriver oppstartsskriptet inn i siden med nye filnavn i hver bygging, så
 * summene regnes ut når nginx-bildet bygges (`Dockerfile`):
 *
 *   node scripts/skriptsummer.ts build/index.html > skriptsummer.envsh
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function skriptsummer(html: string): string[] {
  const summer: string[] = [];
  for (const [, attributter, skript] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))
    if (!/\ssrc\s*=/i.test(attributter))
      summer.push(`'sha256-${createHash('sha256').update(skript).digest('base64')}'`);
  return summer;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const summer = skriptsummer(readFileSync(process.argv[2], 'utf8'));
  if (!summer.length) throw new Error(`${process.argv[2]} har ingen skript`);
  process.stdout.write(`export KOE_SKRIPTSUMMER="${summer.join(' ')}"\n`);
}
