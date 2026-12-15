// Oppstarten skriptene i mockup-nettleser deler: den globale playwright-pakken, nettleseren og
// vite (IV-16 i #2853).
//
// Den globale playwright-pakken er den som passer med nettleserne i PLAYWRIGHT_BROWSERS_PATH; en
// lokal `npm i playwright` henter en nyere som ikke gjør det. Uten PLAYWRIGHT_BROWSERS_PATH
// startes installert Google Chrome (#1410).
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

export const NETTLESEROPPSETT = '«Nettleseren» i .claude/skills/mockup-nettleser/SKILL.md';

/**
 * Playwright-pakken med `start`, valgene `chromium.launch` trenger for nettleseren som finnes.
 * `kontrollerSkallet` kontrollerer at revisjonen av `chromium-headless-shell` finnes, som bare
 * en nettleser uten vindu bruker.
 */
export function globalPlaywright({ kontrollerSkallet = true } = {}) {
  const rot = execFileSync('npm', ['root', '-g']).toString().trim();
  let krev;
  try {
    krev = createRequire(join(realpathSync(join(rot, 'playwright')), 'package.json'));
  } catch {
    throw new Error(
      `Finner ikke den globale playwright-pakken i ${rot}. Oppsettet står i ${NETTLESEROPPSETT}. Kjør ikke «npm i playwright» eller «playwright install».`
    );
  }
  const mappe = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (!mappe) return { ...krev('playwright'), start: { channel: 'chrome' } };
  if (!kontrollerSkallet) return { ...krev('playwright'), start: {} };
  const kjerne = krev.resolve('playwright-core/package.json');
  const nettlesere = JSON.parse(readFileSync(join(kjerne, '..', 'browsers.json'), 'utf8'));
  const skall = nettlesere.browsers.find((b) => b.name === 'chromium-headless-shell');
  const forventet = join(mappe, `chromium_headless_shell-${skall.revision}`);
  if (!existsSync(forventet)) {
    throw new Error(
      `Global playwright ${krev('playwright/package.json').version} venter ${forventet}, som ikke finnes. Oppsettet står i ${NETTLESEROPPSETT}. Kjør ikke «playwright install».`
    );
  }
  return { ...krev('playwright'), start: {} };
}

/** Miljøet nettleseren startes med. Datofeltet følger `LANG` i prosessen, ikke `locale` i konteksten eller `--lang`. */
export const nettlesermiljoe = () => ({ ...process.env, LANG: 'nb_NO.UTF-8' });

export async function startNettleser(chromium, start, valg = {}) {
  try {
    return await chromium.launch({ ...start, ...valg, env: nettlesermiljoe() });
  } catch (e) {
    throw new Error(`${e.message}\nNettleseren startet ikke. Kjør ikke «playwright install»; oppsettet står i ${NETTLESEROPPSETT}.`);
  }
}

export async function svarer(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

export function stopp(vite) {
  if (vite && vite.exitCode === null && vite.signalCode === null) process.kill(-vite.pid);
}

/** Starter `vite dev` på porten i `url`, eller gir `null` når noe alt svarer der. */
export async function startVite(url) {
  if (await svarer(url)) return null;
  const port = new URL(url).port || '5173';
  const vite = spawn('npx', ['vite', 'dev', '--port', port, '--strictPort'], {
    stdio: 'ignore',
    detached: true,
  });
  for (let i = 0; i < 60; i++) {
    if (await svarer(url)) return vite;
    await new Promise((r) => setTimeout(r, 1000));
  }
  stopp(vite);
  throw new Error(`vite svarte ikke på ${url} innen 60 s`);
}
