// Kjører axe-core med WCAG 2.1 A og AA mot Varden i demoruta (#1331), i lys og mørk modus
// (#1465), bred og smal skjerm (#1187). Med --sti <sti> (kan gjentas) kjøres stiene i stedet, som
// showcasen /demo/komponenter (#1371). --varden godtas og er standard.
// axe finner bare en del av feilene; resten står i skillen uu-sjekk.
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { globalPlaywright, startNettleser, startVite, stopp } from './nettleser.mjs';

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
  await page.getByRole('radio', { name: 'Varselet kom for sent', exact: true }).check();
  await page.getByRole('radio', { name: /^Fast sum/ }).check();
  await page.getByRole('radio', { name: 'Deler', exact: true }).check();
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
        .getByRole('region', { name: /^Varselet om vederlagsjustering/ })
        .getByRole('textbox', { name: /^Begrunnelse/ })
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
    navn: 'Varden: en ny versjon av påberopelsen med et vedlegg og en feil ved vedlegget (BF-10)',
    vei: iVarden(
      'te-vil-sende-ny-versjon',
      async (page) => {
        await fane(page, /^Forholdet/, /^Forholdet/).click();
        await page.getByRole('button', { name: 'Oppdater påberopelse' }).first().click();
        const fil = (name, stoerrelse) => ({
          name,
          mimeType: 'application/pdf',
          buffer: Buffer.alloc(stoerrelse),
        });
        await page
          .locator('input[type=file]')
          .setInputFiles([fil('tegning.pdf', 100), fil('for stor.pdf', 15 * 1024 * 1024 + 1)]);
        await page.getByRole('button', { name: 'Fjern tegning.pdf' }).waitFor();
        await page.getByText(/^for stor\.pdf/).waitFor();
      },
      'BF-02C'
    ),
  },
  {
    navn: 'Varden: svaret på påberopelsen med endringsordren (BF-08)',
    vei: iVarden(
      'bh-har-mottatt-paaberopelsen',
      async (page) => {
        await fane(page, /^Forholdet/, /^Forholdet/).click();
        await page.getByRole('button', { name: 'Svar på påberopelsen', exact: true }).click();
        await page.getByRole('radio', { name: 'Ingen innsigelse' }).check();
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
        await fane(page, /^Forholdet/, /^Forholdet/).click();
        await page.getByRole('button', { name: 'Svar på påberopelsen', exact: true }).click();
        await page.getByRole('radio', { name: 'Varselet kom for sent' }).check();
        await page.getByRole('radio', { name: 'Avslår' }).check();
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
        await page.getByRole('button', { name: 'Fjern fristen', exact: true }).waitFor();
      },
      'BF-45'
    ),
  },
  {
    // Knapperaden med et valg, feltet for beløpet og datoene som rader (#3016).
    navn: 'Varden: vederlagssvaret med knapperaden (BF-48, #3016)',
    vei: iVarden(
      'bh-har-mottatt-kravet',
      async (page) => {
        await page.getByRole('button', { name: 'Svar på kravet', exact: true }).click();
        await page.getByRole('radio', { name: 'Ingen innsigelse', exact: true }).check();
        await page.getByRole('radio', { name: /^Fast sum/ }).first().check();
        await page.getByRole('radio', { name: 'Deler', exact: true }).first().check();
        await page.getByRole('button', { name: 'Svar på P2', exact: true }).click();
        await page
          .locator('fieldset[id$="-saerskilt-P2"]')
          .getByRole('radio', { name: 'Varselet kom for sent', exact: true })
          .check();
      },
      'BF-48'
    ),
  },
  {
    // Tre kravposter, en åpen kravpost på innfelt flate og den særskilte justeringen (#3016).
    navn: 'Varden: vederlagssvaret med tre kravposter (BF-50, #3016)',
    vei: iVarden(
      'byggherren-kan-svare-paa-tre-kravposter',
      async (page) => {
        await page.getByRole('button', { name: 'Svar på kravet', exact: true }).click();
        await page.getByRole('radio', { name: /^Fast sum/ }).first().check();
        await page.getByRole('radio', { name: 'Hele', exact: true }).first().check();
      },
      'BF-50'
    ),
  },
  {
    // Knapperadene for varselet, hindringen, spesifiseringen og dagene i fristsvaret (#3018).
    navn: 'Varden: fristsvaret med knapperadene (BF-45, #3018)',
    vei: iVarden(
      'bh-har-mottatt-kravet',
      async (page) => {
        await page.getByRole('button', { name: 'Svar på kravet', exact: true }).click();
        const spoersmaal = (name) => page.getByRole('group', { name });
        await spoersmaal('Ble det varslet uten ugrunnet opphold?')
          .getByRole('radio', { name: 'Nei, kravet er tapt' })
          .check();
        await spoersmaal('Er fremdriften hindret av forholdet?')
          .getByRole('radio', { name: 'Ja' })
          .check();
        await spoersmaal('Ble kravet spesifisert uten ugrunnet opphold?')
          .getByRole('radio', { name: 'Nei, dagene begrenses' })
          .check();
        await page.getByRole('radio', { name: 'Noen', exact: true }).first().check();
      },
      'BF-45'
    ),
  },
  {
    // Svaret på varselet etter punkt 33.4 som står alene, med knapperaden (#3022).
    navn: 'Varden: svaret på varselet om fristforlengelse (BF-47, #3022)',
    vei: iVarden(
      'bh-skal-be-om-dagene',
      async (page) => {
        await fane(page, /^Fristforlengelse/, /^Fristen/).click();
        await page.getByRole('button', { name: 'Svar på varselet om fristforlengelse' }).click();
        await page.getByRole('radio', { name: 'Varselet kom for sent' }).check();
      },
      'BF-47'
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
let kontrollert = 0;
const ikkeKontrollert = [];

try {
  browser = await startNettleser(chromium, start);
  console.log(`Nettleseren: Chromium ${browser.version()}`);
  // Vite svarer med HTML før klientmodulene er bygget. Ved egen oppstart
  // laster vi første side én gang før to vinduer henter den samtidig (#3638).
  // Alle prøvene kjøres fortsatt i nye kontekster med samme tidsgrense.
  if (vite) {
    const side = await browser.newPage();
    const starttid = Date.now();
    await (arg.sti ? STIENE : VARDEN)[0].vei(side);
    await side.close();
    console.log(`Oppstart av demoen: ${Date.now() - starttid} ms`);
  }
  const proevOppsettet = async (oppsett) => {
    for (const tilstand of arg.sti ? STIENE : VARDEN) {
      const tittel = `${oppsett.navn} · ${tilstand.navn}`;
      const kontekst = await browser.newContext({
        colorScheme: oppsett.colorScheme,
        viewport: oppsett.viewport,
      });
      let resultat;
      try {
        const page = await kontekst.newPage();
        page.setDefaultTimeout(15000);
        const feil = [];
        page.on('pageerror', (e) => feil.push(e.message));
        await tilstand.vei(page);
        const mørk = await page.evaluate(() => document.documentElement.classList.contains('dark'));
        if (mørk !== (oppsett.colorScheme === 'dark'))
          throw new Error(`<html> har ikke ventet tema (dark=${mørk}).`);
        await page.addScriptTag({ path: axeSti });
        resultat = await page.evaluate(
          (tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags } }),
          REGLER
        );
        if (feil.length) throw new Error(`JavaScript-feil i siden:\n${feil.join('\n')}`);
      } catch (e) {
        ikkeKontrollert.push(tittel);
        console.log(`\n${tittel}: IKKE KONTROLLERT\n  ${e.message}`);
        continue;
      } finally {
        await kontekst.close();
      }
      kontrollert++;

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
  };
  // To vinduer om gangen. Fire samtidige innlastinger ved kald start kan gi tidsavbrudd (#3638).
  for (const tema of [OPPSETT, MØRK]) await Promise.all(tema.map(proevOppsettet));
  console.log(`\nKontrollert ${kontrollert} av ${kontrollert + ikkeKontrollert.length} tilstander, summert over oppsettene.`);
  if (ikkeKontrollert.length)
    console.log(`AVVIK: ikke kontrollert:\n${ikkeKontrollert.sort().map((t) => `  ${t}`).join('\n')}`);
  console.log(
    `${brudd ? `AVVIK: ${brudd} regelbrudd på WCAG 2.1 A eller AA, summert over oppsettene.` : `${ikkeKontrollert.length ? 'Ingen' : 'OK: ingen'} brudd på WCAG 2.1 A eller AA i det som er kontrollert.`} axe finner bare en del av feilene; resten står i uu-sjekk.`
  );
  if (brudd || ikkeKontrollert.length) process.exitCode = 1;
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  stopp(vite);
}
