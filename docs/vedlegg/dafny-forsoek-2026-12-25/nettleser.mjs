/** Kjører målingen og forløpene i Chromium. Bruk: `node nettleser.mjs <mappen bygg.sh skrev> <forløp uten endring> <forløp med endring>` */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const her = dirname(fileURLToPath(import.meta.url));
const [bygg, uten, med] = process.argv.slice(2).map((p) => resolve(p));
const pakke = join(bygg, 'nettleser.js');
execFileSync(resolve(her, '../../../node_modules/.bin/rolldown'), [join(bygg, 'nettleser.ts'), '--format', 'esm', '-o', pakke]);
const filer = { '/': '<!doctype html><meta charset="utf-8"><script type="module" src="/n.js"></script>', '/n.js': readFileSync(pakke), '/uten-endring.jsonl': readFileSync(uten), '/endring.jsonl': readFileSync(med) };
const typer = { '/': 'text/html', '/n.js': 'text/javascript' };
const server = createServer((q, s) => {
  s.writeHead(filer[q.url] ? 200 : 404, { 'content-type': typer[q.url] ?? 'text/plain', 'content-security-policy': "default-src 'self'" });
  s.end(filer[q.url]);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const nettleser = await chromium.launch();
try {
  const side = await nettleser.newPage();
  side.on('pageerror', (e) => console.error(String(e)));
  await side.goto(`http://127.0.0.1:${server.address().port}/`);
  const resultat = await side.waitForSelector('#resultat', { timeout: 60_000 });
  console.log(`Chromium ${nettleser.version()}\n${await resultat.textContent()}`);
} finally {
  await nettleser.close();
  server.close();
}
