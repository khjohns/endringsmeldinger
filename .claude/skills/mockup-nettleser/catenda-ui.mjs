// De manuelle stegene i Catendas nettklient under prøven ende til ende (#2668, #1027): en topic
// opprettet i grensesnittet (webhooken), lenken til en topic mot CATENDA_NETTADRESSE, og
// dokumentreferansene, kommentarene og varslene etter at et brev er levert (#1175 punkt 1).
//
// Oppskriften, lokalt (ikke i skyøkta, som ikke kan logge inn i Catenda):
//
// 1. Den globale playwright-pakken og installert Google Chrome, som i «Nettleseren» i SKILL.md.
// 2. Logg inn én gang per bruker. Profilen ligger i ~/.catenda-ui/<profil>, utenfor repoet:
//      node .claude/skills/mockup-nettleser/catenda-ui.mjs logg-inn --profil te --nettadresse https://<catenda>
//      node .claude/skills/mockup-nettleser/catenda-ui.mjs logg-inn --profil bh --nettadresse https://<catenda>
// 3. Opprett en topic som TE, og vent på kommentaren appen skriver når webhooken er behandlet:
//      node .claude/skills/mockup-nettleser/catenda-ui.mjs opprett-topic --profil te \
//        --prosjekt https://<catenda>/project/<prosjekt>/issues --vent-kommentar 120
// 4. Sammenlign lenken til topicen med formen appen lager:
//      node .claude/skills/mockup-nettleser/catenda-ui.mjs lenke --topic <adressen til topicen> \
//        --nettadresse https://<catenda>
// 5. Når appen har levert et brev, se topicen som begge parter:
//      node .claude/skills/mockup-nettleser/catenda-ui.mjs etter-levering --profil te --topic <adressen>
//      node .claude/skills/mockup-nettleser/catenda-ui.mjs etter-levering --profil bh --topic <adressen>
//
// Hvert steg skriver loggen i <utdata>/logg.txt og skjermbildene i en egen mappe per kjøring
// (standard <tmp>/catenda-ui), og ender med exit 1, et skjermbilde og navnet på velgeren når en
// velger ikke treffer. Skjermbildene viser prosjektdata og legges ikke i repoet eller et issue.
// Skriptet lagrer ingen passord. Kapslene for innloggingen ligger i profilmappa utenfor repoet,
// lesbare bare for eieren, som resten av Chrome-profilen. Loggen har adressene uten spørring og
// fragment.
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

// --- Velgerne i nettklienten --------------------------------------------------------
// Alle velgerne står her. Skyøkta har ikke kunnet logge inn i Catenda, så de er ikke prøvd mot
// den ekte nettklienten. Treffer ingen av kandidatene, stopper steget med navnet og et
// skjermbilde. Rett da kandidatene her, eller legg til en ny først i lista.
// En kandidat er en funksjon som får siden og gir en Playwright-locator.
export const VELGERE = {
  // Knappen på topiclista som åpner skjemaet for en ny topic.
  nyTopic: [
    (s) => s.locator('[data-track-id="Open new topic form"]'),
    (s) => s.getByRole('link', { name: /^(åpne skjema for ny sak|new topic)$/i }),
    (s) => s.locator('[data-test*="new-issue" i], [data-testid*="new-issue" i], [data-test*="create-issue" i]'),
    (s) => s.getByRole('button', { name: /^(\+|ny|nytt|new)$/i }),
  ],
  // Tittelfeltet i skjemaet for en ny topic.
  tittel: [
    (s) => s.getByPlaceholder(/^legg til en tittel/i),
    (s) => s.getByLabel(/^(tittel|title)/i),
    (s) => s.getByPlaceholder(/(tittel|title)/i),
    (s) => s.locator('input[name="title"], input[name*="title" i]'),
  ],
  // Feltet for typen (topic_type). Er det en vanlig <select>, velges typen med selectOption.
  type: [
    (s) => s.locator('xpath=//*[normalize-space(text())="Type"]/following::button[1]'),
    (s) => s.getByLabel(/^(type|topic type|sakstype)$/i),
    (s) => s.getByRole('combobox', { name: /type/i }),
    (s) => s.locator('select[name*="type" i]'),
  ],
  // Valget i en nedtrekksliste som ikke er <select>; navnet er typen.
  typevalg: [
    (s, navn) => s.getByRole('menuitem', { name: navn, exact: true }),
    (s, navn) => s.getByRole('option', { name: navn, exact: true }),
    (s, navn) => s.getByText(navn, { exact: true }),
  ],
  // Knappen som lagrer den nye topicen.
  lagreTopic: [
    (s) => s.getByRole('button', { name: /^(send inn|lagre|opprett|save|create|ok)$/i }),
    (s) => s.locator('button[type="submit"]'),
    (s) => s.getByText(/^send inn$/i),
  ],
  // Knappen eller menyvalget som kopierer lenken til topicen.
  kopierLenke: [
    (s) => s.getByRole('button', { name: /(kopier|copy).*(lenke|link)/i }),
    (s) => s.getByRole('menuitem', { name: /(kopier|copy).*(lenke|link)/i }),
    (s) => s.getByTitle(/(kopier|copy).*(lenke|link)/i),
  ],
  // Delen av topicen med dokumentreferansene (lenkede dokumenter).
  dokumentreferanser: [
    // Catenda Hub: dokumentene står under «Relaterte elementer» i sidepanelet.
    (s) => s.locator('[class*="libraries--"]'),
    (s) => s.getByRole('region', { name: /(dokument|document)/i }),
    (s) => s.locator('section, div').filter({ has: s.getByRole('heading', { name: /(dokument|document)/i }) }).last(),
  ],
  // Knappen som viser og skjuler sidepanelet på topicen (veksler).
  sidepanel: [(s) => s.locator('[data-region-toggle="side-panel"]')],
  // Overskriften i sidepanelet, som viser at panelet er åpent.
  sidepanelAapent: [(s) => s.getByText('Relaterte elementer', { exact: true })],
  // Delen av topicen med kommentarene.
  kommentarer: [
    // Catenda Hub: kommentarene er `comment--<hash>` i en `list--<hash>` (CSS-moduler).
    (s) => s.locator('[class*="list--"]:has(> [class*="comment--"])'),
    (s) => s.getByRole('region', { name: /(kommentar|comment)/i }),
    (s) => s.locator('section, div').filter({ has: s.getByRole('heading', { name: /(kommentar|comment)/i }) }).last(),
  ],
  // Knappen som åpner varslene i Catenda (bjella).
  varsler: [
    (s) => s.getByRole('button', { name: /(varsl|notification)/i }),
    (s) => s.locator('[data-test*="notification" i], [aria-label*="notification" i], [aria-label*="varsl" i]'),
  ],
};

// Kommentaren appen skriver på topicen etter at webhooken er behandlet (`kommentartekst` i
// server/hendelser.ts). Steget `opprett-topic` med --vent-kommentar venter på en av dem.
export const APPENS_KOMMENTARER = [
  { utfall: 'sak_opprettet', moenster: /KOE-saken \S+ er opprettet i appen/ },
  { utfall: 'topic_fra_bh', moenster: /Bare totalentreprenøren kan opprette en KOE-sak/ },
  { utfall: 'sakstype_ikke_stoettet', moenster: /Topicer av denne typen kan ikke behandles i appen/ },
  { utfall: 'tittel_kan_ikke_vises', moenster: /Endre tittelen i topicen, så opprettes saken/ },
];

// Typen som gir en sak (`TOPICTYPE` i server/catenda.ts).
const TOPICTYPE = 'Krav om endringsordre';

// --- Argumentene --------------------------------------------------------------------

export const STEGENE = ['logg-inn', 'opprett-topic', 'lenke', 'etter-levering'];

const BRUK = `Bruk: node .claude/skills/mockup-nettleser/catenda-ui.mjs <steg> [valg]

Stegene:
  logg-inn         Åpner Catenda i profilen. Logg inn, og trykk Enter i terminalen.
  opprett-topic    Oppretter en topic på topiclista i --prosjekt (webhooken).
  lenke            Kopierer lenken til --topic og sammenligner med CATENDA_NETTADRESSE.
  etter-levering   Viser dokumentreferansene, kommentarene og varslene for --topic.

Valgene:
  --profil te|bh          Profilen (brukeren) steget kjøres som. Standard: te.
  --profilmappe <mappe>   Mappa for profilene. Standard: ~/.catenda-ui. Ikke i repoet.
  --utdata <mappe>        Skjermbildene og loggen. Standard: <tmp>/catenda-ui.
  --nettadresse <url>     Nettklienten, som CATENDA_NETTADRESSE. Standard: miljøvariabelen.
  --prosjekt <url>        Topiclista i testprosjektet (opprett-topic).
  --topic <url>           Topicen (lenke, etter-levering).
  --tittel <tekst>        Tittelen på topicen. Standard: «Prøve <tidspunkt>».
  --type <tekst>          Typen. Standard: «${TOPICTYPE}».
  --vent-kommentar <s>    Vent til appen har kommentert topicen, høyst s sekunder.
  --nettleser <sti>       En annen Chrome eller Chromium enn installert Google Chrome.
  --hodeloes              Uten synlig vindu (bare for å prøve skriptet).
  --hjelp                 Denne teksten.`;

export class Bruksfeil extends Error {}

const MED_VERDI = new Set([
  'profil',
  'profilmappe',
  'utdata',
  'nettadresse',
  'prosjekt',
  'topic',
  'tittel',
  'type',
  'vent-kommentar',
  'nettleser',
]);

export function lesArgumenter(argv, miljoe = process.env, repo = repoRot()) {
  const valg = { hjelp: false, hodeloes: false };
  let steg;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--hjelp' || a === '-h') valg.hjelp = true;
    else if (a === '--hodeloes') valg.hodeloes = true;
    else if (a.startsWith('--') && MED_VERDI.has(a.slice(2))) {
      const verdi = argv[++i];
      if (verdi === undefined || verdi.startsWith('--')) throw new Bruksfeil(`${a} mangler verdi.`);
      valg[a.slice(2)] = verdi;
    } else if (a.startsWith('-')) throw new Bruksfeil(`Ukjent valg: ${a}`);
    else if (steg === undefined) steg = a;
    else throw new Bruksfeil(`Bare ett steg om gangen; fikk også «${a}».`);
  }
  if (valg.hjelp) return { hjelp: true };
  if (!steg) throw new Bruksfeil('Mangler steget.');
  if (!STEGENE.includes(steg)) throw new Bruksfeil(`Ukjent steg «${steg}». Stegene: ${STEGENE.join(', ')}.`);

  const profil = valg.profil ?? 'te';
  if (!/^[a-z0-9-]{1,30}$/.test(profil))
    throw new Bruksfeil(`--profil kan bare ha a–z, sifre og -, for eksempel te eller bh.`);

  const profilmappe = resolve(valg.profilmappe ?? join(homedir(), '.catenda-ui'));
  if (!repo)
    console.warn('Fant ikke repoet med git; kontrollen av at profilmappa er utenfor repoet er ikke gjort.');
  else if (erInnenfor(virkeligSti(profilmappe), repo))
    throw new Bruksfeil(`Profilmappa ${profilmappe} er i repoet. Innloggingen i profilen skal ikke kunne committes.`);

  const utdata = resolve(valg.utdata ?? join(tmpdir(), 'catenda-ui'));
  if (repo && erInnenfor(virkeligSti(utdata), repo))
    throw new Bruksfeil(`Utdatamappa ${utdata} er i repoet. Skjermbildene og loggen har prosjektdata.`);

  const nettadresse = valg.nettadresse ?? miljoe.CATENDA_NETTADRESSE;
  const origin = nettadresse ? httpsOrigin(nettadresse, '--nettadresse') : null;
  const prosjekt = valg.prosjekt ? httpsUrl(valg.prosjekt, '--prosjekt') : null;
  const topic = valg.topic ? httpsUrl(valg.topic, '--topic') : null;

  if (steg === 'logg-inn' && !origin && !prosjekt)
    throw new Bruksfeil('logg-inn trenger --nettadresse (eller CATENDA_NETTADRESSE) eller --prosjekt.');
  if (steg === 'logg-inn' && valg.hodeloes)
    throw new Bruksfeil('logg-inn trenger et synlig vindu; kjør uten --hodeloes.');
  if (steg === 'opprett-topic' && !prosjekt) throw new Bruksfeil('opprett-topic trenger --prosjekt.');
  if ((steg === 'lenke' || steg === 'etter-levering') && !topic)
    throw new Bruksfeil(`${steg} trenger --topic.`);
  if (steg === 'lenke' && !origin)
    throw new Bruksfeil('lenke trenger --nettadresse eller CATENDA_NETTADRESSE å sammenligne med.');

  let ventKommentar = 0;
  if (valg['vent-kommentar'] !== undefined) {
    if (steg !== 'opprett-topic') throw new Bruksfeil('--vent-kommentar gjelder bare opprett-topic.');
    ventKommentar = Number(valg['vent-kommentar']);
    if (!Number.isInteger(ventKommentar) || ventKommentar < 1 || ventKommentar > 3600)
      throw new Bruksfeil('--vent-kommentar er et helt antall sekunder fra 1 til 3600.');
  }

  return {
    hjelp: false,
    steg,
    profil,
    profilsti: join(profilmappe, profil),
    utdata,
    origin,
    prosjekt,
    topic,
    tittel: valg.tittel ?? `Prøve ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
    type: valg.type ?? TOPICTYPE,
    ventKommentar,
    nettleser: valg.nettleser ?? null,
    hodeloes: valg.hodeloes,
  };
}

function httpsUrl(verdi, navn) {
  let url;
  try {
    url = new URL(verdi);
  } catch {
    throw new Bruksfeil(`${navn} er ikke en adresse: ${verdi}`);
  }
  if (url.protocol !== 'https:') throw new Bruksfeil(`${navn} må være en https-adresse.`);
  if (url.username || url.password) throw new Bruksfeil(`${navn} kan ikke ha brukernavn eller passord.`);
  return url.href;
}

function httpsOrigin(verdi, navn) {
  const url = new URL(httpsUrl(verdi, navn));
  if (url.pathname !== '/' || url.search || url.hash)
    throw new Bruksfeil(`${navn} skal være bare verten, som https://catenda.example, slik CATENDA_NETTADRESSE.`);
  return url.origin;
}

// Den virkelige stien til den nærmeste mappa som finnes, med resten lagt til, så en symbolsk
// lenke til repoet ikke slipper profilmappa inn der.
function virkeligSti(sti) {
  let mappe = sti;
  while (!existsSync(mappe) && dirname(mappe) !== mappe) mappe = dirname(mappe);
  return join(realpathSync(mappe), relative(mappe, sti));
}

function erInnenfor(sti, mappe) {
  const r = relative(mappe, sti);
  return r === '' || (!r.startsWith('..') && !isAbsolute(r));
}

function repoRot() {
  try {
    return realpathSync(
      execFileSync('git', ['rev-parse', '--show-toplevel'], {
        cwd: dirname(fileURLToPath(import.meta.url)),
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim()
    );
  } catch {
    return null;
  }
}

// --- Lenken -------------------------------------------------------------------------

/**
 * Sammenligner lenken nettklienten ga, med formen `sakslenkeFraMiljoe` i server/catenda.ts lager:
 * `<origin>/project/<32 tegn>/issues/<nummer>`. Gir det som avviker, og delene som ble funnet.
 */
export function sammenlignLenke(lenke, origin) {
  const avvik = [];
  let url;
  try {
    url = new URL(lenke.trim());
  } catch {
    return { lik: false, avvik: [`Lenken er ikke en adresse (${lenke.length} tegn; teksten logges ikke).`] };
  }
  if (url.origin !== origin) avvik.push(`Verten er ${url.origin}, ikke ${origin} (CATENDA_NETTADRESSE).`);
  if (url.search || url.hash) avvik.push('Lenken har en spørring eller et fragment etter stien (logges ikke).');
  const treff = /^\/project\/([^/]+)\/issues\/([^/]+)\/?$/.exec(url.pathname);
  if (!treff) {
    avvik.push(`Stien ${url.pathname} har ikke formen /project/<prosjekt>/issues/<nummer>.`);
    return { lik: false, avvik };
  }
  const [, prosjekt, nummer] = treff;
  if (!/^[0-9a-f]{32}$/.test(prosjekt)) {
    if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(prosjekt))
      avvik.push(`Prosjekt-ID-en ${prosjekt} har bindestreker; appen setter inn 32 tegn uten (catendaId).`);
    else if (/^[0-9A-F]{32}$/i.test(prosjekt))
      avvik.push(`Prosjekt-ID-en ${prosjekt} har store bokstaver; appen setter inn små.`);
    else avvik.push(`Prosjekt-ID-en ${prosjekt} er ikke en GUID.`);
  }
  if (!/^[1-9][0-9]*$/.test(nummer))
    avvik.push(`Siste ledd ${nummer} er ikke topicens nummer; appen setter inn løpenummeret (bimsync_issue_number).`);
  return { lik: avvik.length === 0, avvik, prosjekt, nummer };
}

// --- Kjøringen ----------------------------------------------------------------------

class Velgerfeil extends Error {}

function lagLogg(utdata) {
  mkdirSync(utdata, { recursive: true });
  const fil = join(utdata, 'logg.txt');
  return (tekst) => {
    const linje = `${new Date().toISOString()} ${tekst}`;
    console.log(linje);
    appendFileSync(fil, linje + '\n');
  };
}

// Adressen uten spørring og fragment, så et token i adressen ikke havner i loggen.
const utenSporring = (adresse) => {
  try {
    const u = new URL(adresse);
    return u.origin + u.pathname;
  } catch {
    return '(ugyldig adresse)';
  }
};

function globalPlaywright() {
  const rot = execFileSync('npm', ['root', '-g']).toString().trim();
  try {
    return createRequire(join(realpathSync(join(rot, 'playwright')), 'package.json'))('playwright');
  } catch {
    throw new Error(
      `Finner ikke den globale playwright-pakken i ${rot}. Oppsettet står i «Nettleseren» i .claude/skills/mockup-nettleser/SKILL.md. Kjør ikke «npm i playwright» eller «playwright install».`
    );
  }
}

/** `foer` får konteksten før steget, så en prøve kan svare i stedet for Catenda (`kontekst.route`). */
export async function kjoer(a, { foer } = {}) {
  const logg = lagLogg(a.utdata);
  // Hver kjøring får en egen mappe for skjermbildene, så en ny kjøring ikke skriver over den forrige.
  const bilder = join(a.utdata, `${new Date().toISOString().replace(/[:.]/g, '-')}-${a.steg}-${a.profil}`);
  mkdirSync(bilder, { recursive: true });
  let bildeNr = 0;
  const bildefil = (navn) => join(bilder, `${String(++bildeNr).padStart(2, '0')}-${navn}.png`);
  const { chromium } = globalPlaywright();
  // Uten PLAYWRIGHT_BROWSERS_PATH startes installert Google Chrome, som demoruta.mjs (#1410).
  const start = a.nettleser
    ? { executablePath: a.nettleser }
    : process.env.PLAYWRIGHT_BROWSERS_PATH
      ? {}
      : { channel: 'chrome' };
  mkdirSync(a.profilsti, { recursive: true, mode: 0o700 });
  const kontekst = await chromium.launchPersistentContext(a.profilsti, {
    ...start,
    headless: a.hodeloes,
    viewport: { width: 1440, height: 900 },
  });
  // Catenda holder innloggingen i øktkapsler, som Chrome kaster når nettleseren lukkes, også
  // i en vedvarende profil. `logg-inn` lagrer dem i profilmappa, og de andre stegene legger dem inn.
  const kapselfil = join(a.profilsti, 'catenda-ui-kapsler.json');
  if (a.steg !== 'logg-inn' && existsSync(kapselfil))
    await kontekst.addCookies(JSON.parse(readFileSync(kapselfil, 'utf8')));
  let side;

  async function bilde(navn) {
    const fil = bildefil(navn);
    await side.screenshot({ path: fil, fullPage: true });
    logg(`skjermbilde ${fil}`);
    return fil;
  }

  async function finn(navn, { tid = 10_000, ekstra } = {}) {
    const kandidater = VELGERE[navn];
    const slutt = Date.now() + tid;
    while (Date.now() < slutt) {
      for (const [i, kandidat] of kandidater.entries()) {
        const loc = kandidat(side, ekstra).first();
        if (await loc.isVisible().catch(() => false)) {
          logg(`velger ${navn}: kandidat ${i + 1} traff`);
          return loc;
        }
      }
      await side.waitForTimeout(250);
    }
    throw new Velgerfeil(
      `Ingen av de ${kandidater.length} kandidatene for velgeren «${navn}» traff på ${utenSporring(side.url())}. Rett VELGERE.${navn} i catenda-ui.mjs.`
    );
  }

  async function aapne(adresse) {
    await side.goto(adresse, { waitUntil: 'domcontentloaded' });
    await side.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    logg(`åpnet ${utenSporring(side.url())}`);
    if (a.steg !== 'logg-inn' && /login|signin|oauth|auth/i.test(new URL(side.url()).pathname))
      throw new Velgerfeil(
        `Siden ble sendt til innloggingen (${utenSporring(side.url())}). Kjør «logg-inn --profil ${a.profil}» først.`
      );
  }

  logg(`steg ${a.steg}, profil ${a.profil}`);
  try {
    if (foer) await foer(kontekst);
    side = kontekst.pages()[0] ?? (await kontekst.newPage());
    if (a.steg === 'logg-inn') await loggInn();
    else if (a.steg === 'opprett-topic') await opprettTopic();
    else if (a.steg === 'lenke') await lenke();
    else await etterLevering();
    logg(`steg ${a.steg} ferdig`);
    return 0;
  } catch (feil) {
    logg(`STOPP: ${feil.message}`);
    if (side) await bilde('feil').catch(() => {});
    return 1;
  } finally {
    await kontekst.close().catch(() => {});
  }

  async function loggInn() {
    await aapne(a.prosjekt ?? a.origin);
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    await rl.question('Logg inn i Catenda i vinduet, og trykk Enter her når du ser prosjektet. ');
    rl.close();
    logg(`innlogget side: ${utenSporring(side.url())}`);
    writeFileSync(kapselfil, JSON.stringify(await kontekst.cookies()), { mode: 0o600 });
    chmodSync(kapselfil, 0o600);
    logg('kapslene for innloggingen er lagret i profilmappa');
    await bilde('innlogget');
  }

  async function opprettTopic() {
    await aapne(a.prosjekt);
    await bilde('topiclista');
    await (await finn('nyTopic')).click();
    await (await finn('tittel')).fill(a.tittel);
    const type = await finn('type');
    if ((await type.evaluate((e) => e.tagName)) === 'SELECT') await type.selectOption({ label: a.type });
    else {
      await type.click();
      await (await finn('typevalg', { ekstra: a.type })).click();
    }
    logg(`tittel «${a.tittel}», type «${a.type}»`);
    await bilde('skjema');
    const lista = side.url();
    await (await finn('lagreTopic')).click();
    await side.waitForURL((u) => u.href !== lista, { timeout: 15_000 }).catch(() => {});
    await side.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    logg(`topicen er lagret; siden er ${utenSporring(side.url())}`);
    await bilde('lagret');
    if (side.url() === lista) {
      logg('adressen er den samme som topiclistas; åpne topicen, og bruk adressen dens som --topic');
      if (a.ventKommentar)
        throw new Velgerfeil('Siden er ikke topicen etter lagringen, så appens kommentar kan ikke leses av den.');
      return;
    }
    logg('bruk adressen over som --topic');
    if (a.ventKommentar) await ventPaaKommentar();
  }

  async function ventPaaKommentar() {
    const slutt = Date.now() + a.ventKommentar * 1000;
    logg(`venter på appens kommentar, høyst ${a.ventKommentar} s`);
    const topic = side.url();
    for (;;) {
      // Bare i kommentarene til topicen med tittelen, så en annen topic på siden ikke teller.
      const tittelVises = await side
        .getByText(a.tittel, { exact: true })
        .filter({ visible: true })
        .first()
        .isVisible()
        .catch(() => false);
      const kommentarer = tittelVises ? await finn('kommentarer', { tid: 5_000 }).catch(() => null) : null;
      const tekst = kommentarer ? await kommentarer.innerText() : '';
      const treff = APPENS_KOMMENTARER.find((k) => k.moenster.test(tekst));
      if (treff) {
        logg(`appens kommentar: ${treff.utfall}: «${tekst.match(treff.moenster)[0]}»`);
        await bilde('kommentar');
        return;
      }
      if (Date.now() >= slutt) break;
      await side.waitForTimeout(10_000);
      // Gjennom `aapne`, så en økt som går ut under ventingen, stopper med innloggingen.
      await aapne(topic);
    }
    throw new Velgerfeil(
      `Ingen kommentar fra appen på topicen etter ${a.ventKommentar} s. Se innboksen (koe.innkommende_hendelse og koe.innkommende_behandling) og serverloggen.`
    );
  }

  async function lenke() {
    await aapne(a.topic);
    await bilde('topic');
    await kontekst.grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: new URL(side.url()).origin,
    });
    let kopiert = null;
    try {
      await side.bringToFront();
      const knapp = await finn('kopierLenke', { tid: 5_000 });
      // En merkeverdi i utklippstavlen først, så en gammel verdi der ikke leses som lenken.
      const merke = `catenda-ui-${Date.now()}`;
      await side.evaluate((m) => navigator.clipboard.writeText(m), merke);
      await knapp.click();
      const slutt = Date.now() + 5_000;
      while (Date.now() < slutt && !kopiert) {
        const verdi = (await side.evaluate(() => navigator.clipboard.readText())).trim();
        if (verdi && verdi !== merke) kopiert = verdi;
        else await side.waitForTimeout(200);
      }
      if (!kopiert) logg('knappen la ingen lenke i utklippstavlen; sammenligner med adressen i adressefeltet');
    } catch (feil) {
      logg(
        feil instanceof Velgerfeil
          ? 'fant ingen knapp for å kopiere lenken; sammenligner med adressen i adressefeltet'
          : `utklippstavlen kunne ikke leses (${feil.message}); sammenligner med adressen i adressefeltet`
      );
    }
    const adresselinje = side.url();
    const lenken = kopiert ?? adresselinje;
    logg(`lenken fra ${kopiert ? 'kopieringen' : 'adressefeltet'}: ${utenSporring(lenken)}`);
    if (kopiert && utenSporring(kopiert) !== utenSporring(adresselinje))
      logg(`adressefeltet har en annen adresse: ${utenSporring(adresselinje)}`);
    const svar = sammenlignLenke(lenken, a.origin);
    if (svar.lik) logg(`lenken har formen appen lager: ${a.origin}/project/<prosjekt>/issues/<nummer>`);
    else {
      for (const avvik of svar.avvik) logg(`avvik: ${avvik}`);
      throw new Error('Lenken har ikke formen appen lager. Avvikene står over; se sakslenkeFraMiljoe i server/catenda.ts.');
    }
  }

  async function etterLevering() {
    await aapne(a.topic);
    await bilde('topic');
    // Knappen veksler, så den trykkes bare når panelet er lukket.
    if (!(await finn('sidepanelAapent', { tid: 2_000 }).catch(() => null))) {
      await (await finn('sidepanel')).click();
      await finn('sidepanelAapent');
    }
    for (const del of ['dokumentreferanser', 'kommentarer']) {
      const loc = await finn(del).catch((feil) => {
        if (feil instanceof Velgerfeil) return null;
        throw feil;
      });
      if (!loc) {
        // Uten treff kan topicen mangle delen, eller velgeren kan være utdatert.
        logg(`${del}: fant ingen. Topicen kan mangle dem, eller VELGERE.${del} treffer ikke; se skjermbildet.`);
        await bilde(`ingen-${del}`);
        continue;
      }
      await loc.scrollIntoViewIfNeeded();
      const tekst = (await loc.innerText()).replace(/\s+/g, ' ').trim();
      logg(`${del}: ${tekst.slice(0, 2000)}`);
      const fil = bildefil(del);
      await loc.screenshot({ path: fil });
      logg(`skjermbilde ${fil}`);
    }
    const varsler = await finn('varsler').catch((feil) => {
      if (!(feil instanceof Velgerfeil)) throw feil;
      logg(`fant ikke varslene: ${feil.message}`);
      return null;
    });
    if (varsler) {
      await varsler.click();
      await side.waitForTimeout(1_000);
      await bilde('varsler');
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let a;
  try {
    a = lesArgumenter(process.argv.slice(2));
  } catch (feil) {
    if (!(feil instanceof Bruksfeil)) throw feil;
    console.error(`${feil.message}\n\n${BRUK}`);
    process.exit(2);
  }
  if (a.hjelp) {
    console.log(BRUK);
    process.exit(0);
  }
  process.exit(await kjoer(a));
}
