// Kjører axe-core med WCAG 2.1 A og AA mot Varden i demoruta (#1331), i lys og mørk modus
// (#1465), bred og smal skjerm (#1187). Med --sti <sti> (kan gjentas) kjøres stiene i stedet, som
// showcasen /demo/komponenter (#1371). --varden godtas og er standard.
// axe finner bare en del av feilene; resten står i skillen uu-sjekk.
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

let arg;
try {
  ({ values: arg } = parseArgs({
    options: {
      url: { type: 'string', default: 'http://localhost:5173' },
      vis: { type: 'string', default: '5' },
      varden: { type: 'boolean', default: false },
      sti: { type: 'string', multiple: true },
    },
  }));
} catch (e) {
  console.error(`Flaggene kan ikke leses: ${e.message}`);
  process.exit(1);
}
if (!/^\d+$/.test(arg.vis)) {
  console.error(`--vis må være et helt tall, fikk «${arg.vis}».`);
  process.exit(1);
}

const REGLER = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const OPPSETT = [
  { navn: 'lys, bred', colorScheme: 'light', viewport: { width: 1440, height: 1000 } },
  { navn: 'lys, smal', colorScheme: 'light', viewport: { width: 390, height: 844 } },
];
const MØRK = [
  { navn: 'mørk, bred', colorScheme: 'dark', viewport: { width: 1440, height: 1000 } },
  { navn: 'mørk, smal', colorScheme: 'dark', viewport: { width: 390, height: 844 } },
];

// Oppsettet lokalt står i skillen; uten PLAYWRIGHT_BROWSERS_PATH startes installert Google
// Chrome (#1410).
const NETTLESEROPPSETT = '«Nettleseren» i .claude/skills/mockup-nettleser/SKILL.md';

function globalPlaywright() {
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

async function startNettleser(chromium, start) {
  try {
    return await chromium.launch(start);
  } catch (e) {
    throw new Error(`${e.message}\nNettleseren startet ikke. Kjør ikke «playwright install»; oppsettet står i ${NETTLESEROPPSETT}.`);
  }
}

async function svarer(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

function stopp(vite) {
  if (vite && vite.exitCode === null && vite.signalCode === null) process.kill(-vite.pid);
}

async function startVite(url) {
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

// Varden i demoruta, med BF-01 om ikke et annet forløp er gitt: hver tilstand starter ved
// kontrollpunktet sitt. Demopanelet legges sammen først, så det ikke står over det som prøves.
const iVarden = (punkt, vei, forloep = 'BF-01') => async (page) => {
  await page.goto(`${arg.url}/demo/${forloep}?punkt=${punkt}`, {
    waitUntil: 'networkidle',
  });
  await page.getByRole('main').first().waitFor();
  const demo = page
    .getByRole('complementary', { name: 'Demo av brukerforløpet' })
    .locator('details')
    .first();
  if ((await demo.getAttribute('open')) !== null) await demo.locator('summary').first().click();
  await vei?.(page);
};
// Fanene har den lange teksten på bred skjerm og den korte på telefon (390 px).
const fane = (page, bred, smal) =>
  page.getByRole('button', { name: page.viewportSize().width < 768 ? smal : bred }).first();
const bhSvarer = async (page) => {
  await page.getByRole('button', { name: 'Svar på kravet', exact: true }).click();
  await page.getByRole('radio', { name: 'Kom for sent', exact: true }).check();
  await page.getByRole('radio', { name: 'Godkjenner fast sum (punkt 34.2.1)', exact: true }).check();
  await page.getByRole('radio', { name: 'Deler av beløpet' }).check();
  await page.getByRole('textbox', { name: 'Beløpet du godkjenner' }).fill('60000');
};
const VARDEN = [
  { navn: 'Varden: BH har mottatt kravet', vei: iVarden('bh-har-mottatt-vederlagskravet') },
  {
    navn: 'Varden: BHs svarskjema',
    vei: iVarden('bh-har-mottatt-vederlagskravet', bhSvarer),
  },
  {
    navn: 'Varden: brevet før sending',
    vei: iVarden('bh-har-mottatt-vederlagskravet', async (page) => {
      await bhSvarer(page);
      await page
        .getByRole('textbox', { name: /Varselet om vederlagsjustering/ })
        .fill('Varselet kom for sent.');
      await page.getByRole('button', { name: 'Se brevet før sending' }).first().click();
      await page.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }).waitFor();
    }),
  },
  {
    navn: 'Varden: siden for vederlaget med tre lag (BF-44)',
    vei: iVarden(
      'bh-har-registrert-eposten',
      (page) => fane(page, /^Vederlagsjustering/, /^Vederlaget/).click(),
      'BF-44'
    ),
  },
  {
    navn: 'Varden: siden for fristforlengelsen med tre frister (BF-45)',
    vei: iVarden(
      'bh-har-registrert-fremdriftsplanen',
      (page) => fane(page, /^Fristforlengelse/, /^Fristen/).click(),
      'BF-45'
    ),
  },
  {
    navn: 'Varden: svaret på påberopelsen med endringsordren (BF-08)',
    vei: iVarden(
      'bh-har-mottatt-paaberopelsen',
      async (page) => {
        await fane(page, /^Irregulær endring/, /^Forholdet/).click();
        await page.getByRole('button', { name: 'Svar på påberopelsen', exact: true }).click();
        await page.getByRole('radio', { name: 'Nei', exact: true }).check();
        await page.getByRole('radio', { name: 'Enig. Svaret er en endringsordre' }).check();
      },
      'BF-08'
    ),
  },
  {
    navn: 'Varden: svaret på påberopelsen med det som mangler (BF-08)',
    vei: iVarden(
      'bh-har-mottatt-paaberopelsen',
      async (page) => {
        await fane(page, /^Irregulær endring/, /^Forholdet/).click();
        await page.getByRole('button', { name: 'Svar på påberopelsen', exact: true }).click();
        await page.getByRole('radio', { name: 'Ja, varselet kom for sent' }).check();
        await page.getByRole('radio', { name: 'Avslår kravet på endringsordre' }).check();
        await page.getByRole('button', { name: 'Se brevet før sending' }).first().click();
        await page.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }).waitFor();
      },
      'BF-08'
    ),
  },
  {
    navn: 'Varden: en ny frist i fristkravet med flere frister (BF-45, #2954)',
    vei: iVarden(
      'te-skal-kreve-fristen',
      async (page) => {
        await fane(page, /^Fristforlengelse/, /^Fristen/).click();
        await page.getByRole('button', { name: 'Send krav om fristforlengelse' }).first().click();
        await page.getByRole('radio').first().check();
        await page.getByRole('button', { name: 'Ferdig', exact: true }).click();
        await page.getByRole('button', { name: 'Legg til frist', exact: true }).click();
        await page.getByRole('button', { name: /^Fjern fristen/ }).waitFor();
      },
      'BF-45'
    ),
  },
  {
    navn: 'Varden: akseptbrevet før sending',
    vei: iVarden('te-har-mottatt-svaret', (page) =>
      page.getByRole('button', { name: /^Godta svaret/ }).click()
    ),
  },
];

const STIENE = (arg.sti ?? []).map((sti) => ({
  navn: sti,
  vei: async (page) => {
    await page.goto(`${arg.url}${sti}`, { waitUntil: 'networkidle' });
    // Hovedområdet finnes i Varden, også ved lastefeil, og i showcasen. Overskriften kan være skjult.
    await page.getByRole('main').first().waitFor();
    // Showcasen har en fast overskrift, og sakene i den lastes etterpå.
    await page.waitForFunction(() => !document.body.innerText.includes('Laster saken'));
  },
}));

const axeSti = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const { chromium, start } = globalPlaywright();
const vite = await startVite(`${arg.url}/demo`);
let browser;
let brudd = 0;

try {
  browser = await startNettleser(chromium, start);
  for (const oppsett of [...OPPSETT, ...MØRK]) {
    for (const tilstand of arg.sti ? STIENE : VARDEN) {
      const kontekst = await browser.newContext({
        colorScheme: oppsett.colorScheme,
        viewport: oppsett.viewport,
      });
      const page = await kontekst.newPage();
      page.setDefaultTimeout(15000);
      const feil = [];
      page.on('pageerror', (e) => feil.push(e.message));
      await tilstand.vei(page);
      const mørk = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (mørk !== (oppsett.colorScheme === 'dark'))
        throw new Error(`${oppsett.navn}: <html> har ikke ventet tema (dark=${mørk}).`);
      await page.addScriptTag({ path: axeSti });
      const resultat = await page.evaluate(
        (tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags } }),
        REGLER
      );
      await kontekst.close();
      if (feil.length)
        throw new Error(`${oppsett.navn} · ${tilstand.navn}: JavaScript-feil i siden:\n${feil.join('\n')}`);

      const tittel = `${oppsett.navn} · ${tilstand.navn}`;
      console.log(
        `\n${tittel}: regler brutt ${resultat.violations.length}, til kontroll for hånd ${resultat.incomplete.length}`
      );
      for (const v of resultat.violations) {
        brudd++;
        console.log(`  BRUDD ${v.id} (${v.impact}, ${v.nodes.length} steder): ${v.help}`);
        for (const n of v.nodes.slice(0, Number(arg.vis))) {
          const kontrast = n.any.find((k) => k.data?.contrastRatio)?.data;
          const tall = kontrast ? ` (${kontrast.contrastRatio}:1, krav ${kontrast.expectedContrastRatio})` : '';
          console.log(`    ${n.target.join(' ')}${tall}`);
        }
      }
      for (const v of resultat.incomplete)
        console.log(`  kontroller ${v.id} (${v.nodes.length} steder): ${v.help}`);
    }
  }
  console.log(
    `\n${brudd ? `AVVIK: ${brudd} regelbrudd på WCAG 2.1 A eller AA, summert over oppsettene.` : 'OK: ingen brudd på WCAG 2.1 A eller AA.'} axe finner bare en del av feilene; resten står i uu-sjekk.`
  );
  if (brudd) process.exitCode = 1;
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  stopp(vite);
}
