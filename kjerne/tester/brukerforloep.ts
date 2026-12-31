/**
 * Brukerforløpene i `docs/domenetabell/brukerforlop/` (#1330). Et brukerforløp følger en
 * hel sak med samme stegformat (`Handling`), prefikser og kjører som bevis-sakene, og
 * har navngitte kontrollpunkter med egne kontroller. Bevis-sakene er regelbevis og endres
 * ikke herfra; et forløp viser til dem, men henvisningen erstatter ikke kontrollene.
 *
 *   node kjerne/tester/brukerforloep.ts --skriv
 *
 * skriver dekningsoversikten (`dekning.md`) og startjournalene demoruta laster
 * (`startjournaler.json`). Vakttesten i `brukerforloep.test.ts` feiler når de ikke
 * stemmer med forløpsfilene.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Journalrad, Part, Sakskode } from '../typer.ts';
import { minnebane, type Bane } from './bane.ts';
import { partFor, type Handling } from './klient.ts';
import {
  FRISTTABELLEN,
  kjoer,
  type Forloep,
  type Kjoering,
  type Kontroll,
  type Paastand,
} from './kjoerer.ts';
import { rapportstartjournal } from './rapportprosjekt.ts';
import { fasteIder, testklokke, type Klokke, type NyId } from './testmiljoe.ts';

export const MAPPE = resolve(
  fileURLToPath(import.meta.url),
  '../../../docs/domenetabell/brukerforlop'
);
const KONTROLLSETT = 'kontrollsett.json';
const STARTJOURNALER = 'startjournaler.json';
/** Eksempelprosjektet rapporten i demoruta regnes av (BF-53, #3101). */
const RAPPORTPROSJEKT = 'rapportprosjekt.json';
/**
 * Regelversjonen startjournalene skrives med (#2116, #2294). Fila bærer da ikke versjonen til
 * PR-en som sist skrev den, og demoruta setter inn gjeldende versjon når den laster fila
 * (`medGjeldendeRegelversjon` i `demosak.ts`).
 */
export const FAST_REGELVERSJON = 0;
const DEKNING = 'dekning.md';

export type Status = 'kjørbar' | 'planlagt';
/** `varden` er Varden i demoruta (#1331), med samme startjournal som dagens visning. */
export type Visning = 'demoruta' | 'saksruta' | 'varden';

export type Kontrollpunkt = {
  id: string;
  etter: number;
  beskrivelse: string;
  /** Koden til endringsordren som omfatter demosaken (EO-U49 punkt 68). */
  endringsordre?: string;
  /** Siden demoruta åpner kontrollpunktet som. */
  part?: Part;
  kontrollsett?: { sett: string; med: Record<string, unknown> }[];
  kontroller?: Omit<Kontroll, 'etter'>[];
  /** Det brukeren skal forstå her. Prøves manuelt og i brukertest, ikke i CI. */
  forstaaelse: Forstaaelse[];
};

/** Det brukeren skal forstå, med vedtakene eller radene i domenetabellen det bygger på. */
export type Forstaaelse = { tekst: string; kilde: string[] };

export type Brukerforloep = {
  id: string;
  tittel: string;
  brukerhistorie: string;
  status: Status;
  /**
   * `opprettes`: saken opprettes med det første steget (KT-U11), så kontrollpunktet etter 0
   * er før opprettelsen og får versjon 0 i startjournalen. Kjøringen har saken fra start.
   */
  utgangspunkt: { start: string | null; beskrivelse: string; opprettes?: boolean };
  /**
   * De andre sakene i prosjektet forløpet bruker, etter koden (#3057). Et steg eller en kontroll
   * med `sak` gjelder saken med koden. En KOE-sak har `sak_opprettet` fra start, og en EO-sak
   * får det når endringsordren utstedes. Forløpets egen sak er KOE-17 (`SAKSKODEN`).
   */
  saker?: { kode: string; tittel: string }[];
  steg?: Handling[];
  kontrollpunkter?: Kontrollpunkt[];
  /** Vedtakene et planlagt forløp bygger på. */
  kilder?: string[];
  /** Issuene et planlagt forløp venter på. */
  venter_paa?: string[];
  /** Bestillingen i samme mappe: ønsket arbeidsmåte, forventningene og de åpne spørsmålene. */
  bestilling?: string;
  /** Prototypen og klikkstiene den mekaniske forprøven følger (#1347). */
  prototype?: Prototype;
  bevis_saker: string[];
  visninger: Visning[];
  endringer: { dato: string; forhold: string; hva: string }[];
};

/**
 * Prototypen, med stien fra mappa med forløpene, og klikkstiene gjennom den.
 * `prototype.mjs` i skillen `mockup-nettleser` følger stiene.
 */
export type Prototype = { fil: string; klikkstier: Klikksti[] };

/**
 * Én vei gjennom prototypen fra ankeret `start`. `dekker` er stegene i stegtabellen og
 * kontrollpunktene (G-x) i bestillingen som veien prøver.
 */
export type Klikksti = { id: string; dekker: string[]; start: string; handlinger: Klikk[] };

/**
 * `klikk` er navnet på en synlig lenke, og `tilstand` ankeret den skal føre til. `trykk` er
 * navnet på en knapp som ikke bytter tilstand. `kryss`, `velg` og `fyll` er etiketten på et
 * skjemafelt. `staar` er en tekst som skal være synlig der veien er.
 */
export type Klikk =
  | { klikk: string; tilstand: string }
  | { trykk: string }
  | { kryss: string }
  | { velg: string }
  | { fyll: string; tekst: string }
  | { staar: string };

type Kontrollsett = {
  beskrivelse: string;
  parametre: string[];
  kontroller: Omit<Kontroll, 'etter'>[];
};

const lesJson = (fil: string): unknown => JSON.parse(readFileSync(join(MAPPE, fil), 'utf8'));

/** Forløpsfilene, sortert etter ID. */
export const forloepsfiler = (): string[] =>
  readdirSync(MAPPE)
    .filter((f) => /^BF-.+\.json$/.test(f))
    .sort();

export const BRUKERFORLOEP: Brukerforloep[] = forloepsfiler().map(
  (f) => lesJson(f) as Brukerforloep
);

export const SETT = (lesJson(KONTROLLSETT) as { sett: Record<string, Kontrollsett> }).sett;

/** Verdien med `{navn}` fylt ut. En verdi som bare er `{navn}`, får parameterens verdi. */
function fyll(verdi: unknown, med: Record<string, unknown>): unknown {
  if (typeof verdi === 'string') {
    const hel = /^\{(\w+)\}$/.exec(verdi);
    if (hel) {
      if (!(hel[1] in med)) throw new Error(`Parameteren ${hel[1]} mangler`);
      return med[hel[1]];
    }
    return verdi.replace(/\{(\w+)\}/g, (_, navn: string) => {
      if (!(navn in med)) throw new Error(`Parameteren ${navn} mangler`);
      return String(med[navn]);
    });
  }
  if (Array.isArray(verdi)) return verdi.map((v) => fyll(v, med));
  if (verdi && typeof verdi === 'object')
    return Object.fromEntries(
      Object.entries(verdi).map(([k, v]) => [fyll(k, med) as string, fyll(v, med)])
    );
  return verdi;
}

/** Kontrollene i kontrollpunktet: settene, fylt ut, og de egne. */
export function kontrollerI(p: Kontrollpunkt): Kontroll[] {
  const fraSett = (p.kontrollsett ?? []).flatMap(({ sett, med }) => {
    const s = SETT[sett];
    if (!s) throw new Error(`Kontrollsettet ${sett} finnes ikke`);
    const mangler = s.parametre.filter((x) => !(x in med));
    if (mangler.length) throw new Error(`${sett} mangler ${mangler.join(', ')}`);
    return s.kontroller.map((k) => fyll(k, med) as Omit<Kontroll, 'etter'>);
  });
  return [...fraSett, ...(p.kontroller ?? [])].map((k) => ({ ...k, etter: p.etter }));
}

/** Forløpet som bevis-sakene har det, så kjøreren kan kjøre det. Bare et kjørbart forløp. */
export function somForloep(b: Brukerforloep): Forloep {
  if (b.status !== 'kjørbar') throw new Error(`${b.id} er planlagt og kjøres ikke`);
  return {
    id: b.id,
    rader: [],
    start: b.utgangspunkt.start,
    steg: b.steg ?? [],
    kontroller: (b.kontrollpunkter ?? []).flatMap(kontrollerI),
  };
}

export const kjoerbare = (): Brukerforloep[] => BRUKERFORLOEP.filter((b) => b.status === 'kjørbar');

export function finn(id: string): Brukerforloep {
  const b = BRUKERFORLOEP.find((x) => x.id === id);
  if (!b) throw new Error(`Brukerforløpet ${id} finnes ikke`);
  return b;
}

export function kontrollpunkt(b: Brukerforloep, id: string): Kontrollpunkt {
  const p = b.kontrollpunkter?.find((x) => x.id === id);
  if (!p) throw new Error(`${b.id} har ikke kontrollpunktet ${id}`);
  return p;
}

/** Tidspunktet saken opprettes i et isolert forløp; klokka går ett minutt per hendelse. */
export const START = '2026-10-01T08:00:00.000Z';

/** ID-ene og klokka i et isolert forløp: faste, med forløpets ID som navnerom. */
export function isolert(b: Brukerforloep): { nyId: NyId; klokke: Klokke } {
  return { nyId: fasteIder(b.id), klokke: testklokke(START) };
}

/** Navnerommet demoruta lager ID-ene sine i etter kontrollpunktet. */
export const demonavnerom = (b: Brukerforloep) => `${b.id}/demoruta`;

/** En sak i minnet for forløpet. Kjøringen må bruke de samme ID-ene og klokka (`valg`). */
function isolertBane(b: Brukerforloep, valg: { nyId: NyId; klokke: Klokke }): Bane {
  return minnebane({
    nyId: valg.nyId,
    opprettet: valg.klokke.naa().toISOString(),
    sakstittel: b.tittel,
  });
}

/** Koden «KOE-18» eller «EO-14» som `Sakskode`. */
export function sakskodeFra(kode: string): Sakskode {
  const funnet = /^(KOE|EO)-([1-9]\d*)$/.exec(kode);
  if (!funnet) throw new Error(`${kode} er ikke en sakskode som «KOE-18» eller «EO-14»`);
  return { kode: funnet[1].toLowerCase() as Sakskode['kode'], loepenummer: Number(funnet[2]) };
}

/** De andre sakene i forløpet, i minnet, etter forløpets egen sak og med samme ID-er og klokke. */
function andreSaker(b: Brukerforloep, valg: { nyId: NyId; klokke: Klokke }): Bane[] {
  return (b.saker ?? []).map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({
      nyId: valg.nyId,
      opprettet: valg.klokke.naa().toISOString(),
      sakstittel: tittel,
      sakskode,
      tom: sakskode.kode === 'eo',
    });
  });
}

/**
 * Kjør forløpet i `bane`, til og med kontrollene i kontrollpunktet `til` når det er
 * oppgitt. Uten `bane` kjøres det isolert i minnet.
 */
export async function kjoerBrukerforloep(
  b: Brukerforloep,
  {
    bane,
    til,
    paastand,
    kontroller,
    valg = isolert(b),
  }: {
    bane?: Bane;
    til?: string;
    paastand?: Paastand;
    kontroller?: boolean;
    valg?: { nyId: NyId; klokke: Klokke };
  } = {}
): Promise<{ k: Kjoering; bane: Bane }> {
  if (bane && b.saker?.length)
    throw new Error(`${b.id} har flere saker og kjøres bare i minnet (#3057)`);
  const b2 = bane ?? isolertBane(b, valg);
  const k = await kjoer(somForloep(b), b2, {
    paastand,
    kontroller,
    til: til === undefined ? undefined : kontrollpunkt(b, til).etter,
    valg,
    saker: andreSaker(b, valg),
  });
  return { k, bane: b2 };
}

// --- Startjournalene og dekningsoversikten ---------------------------------------

/** Det demoruta trenger for å starte forløpet fra et kontrollpunkt. */
export type Startjournal = {
  id: string;
  tittel: string;
  brukerhistorie: string;
  /** Aktørene og teamene radene i journalen har, per side. */
  aktoerer: Record<Part, { aktor_id: string; aktor_team_id: string }>;
  /**
   * De første åtte sifrene i ID-ene demoruta lager etter kontrollpunktet, fra `fasteIder`
   * med `demonavnerom`. Resten er nummeret, som i `fasteIder`.
   */
  idhode: string;
  kontrollpunkter: {
    id: string;
    beskrivelse: string;
    /** Saksversjonen ved kontrollpunktet: journalen er radene til og med den. */
    versjon: number;
    forstaaelse: string[];
    endringsordre?: string;
    part?: Part;
    /** Parten som handler i neste steg i forløpet, eller `null` etter siste steg. */
    neste: { part: Part; handling: string } | null;
    /**
     * Tidspunktet klokka står på ved kontrollpunktet, når et steg før det har latt tid gå
     * (`tiden_gaar`, BF-46 G-1). Demoruta fortsetter klokka derfra.
     */
    klokke?: string;
    /** Versjonen til hver av de andre sakene ved kontrollpunktet, etter koden, eller 0 (#3057). */
    saker?: Record<string, number>;
  }[];
  journal: Journalrad[];
  /** De andre sakene i forløpet, med hele journalen (#3057). */
  saker?: { kode: string; sakskode: Sakskode; sakId: string; journal: Journalrad[] }[];
};

export async function startjournal(b: Brukerforloep): Promise<Startjournal> {
  const steg = b.steg ?? [];
  const versjoner: number[] = [];
  const klokker: (string | undefined)[] = [];
  const andre: Record<string, number>[] = [];
  for (const p of b.kontrollpunkter ?? []) {
    const valg = isolert(b);
    const { k, bane } = await kjoerBrukerforloep(b, { til: p.id, valg });
    versjoner.push(
      b.utgangspunkt.opprettes && p.etter === 0 ? 0 : (await bane.journal()).at(-1)!.versjon
    );
    andre.push(await versjonene(b, k));
    const tidGaar = steg.slice(0, p.etter).some((h) => h.handling === 'tiden_gaar');
    klokker.push(tidGaar ? valg.klokke.naa().toISOString() : undefined);
  }
  const { k, bane } = await kjoerBrukerforloep(b);
  return {
    id: b.id,
    tittel: b.tittel,
    brukerhistorie: b.brukerhistorie,
    aktoerer: {
      TE: { aktor_id: bane.aktor('TE'), aktor_team_id: 'team-te' },
      BH: { aktor_id: bane.aktor('BH'), aktor_team_id: 'team-bh' },
    },
    idhode: fasteIder(demonavnerom(b))().slice(0, 8),
    kontrollpunkter: (b.kontrollpunkter ?? []).map((p, i) => ({
      id: p.id,
      beskrivelse: p.beskrivelse,
      versjon: versjoner[i],
      forstaaelse: p.forstaaelse.map((f) => f.tekst),
      neste:
        p.etter < steg.length
          ? { part: partFor(steg[p.etter]), handling: steg[p.etter].handling }
          : null,
      ...(p.part ? { part: p.part } : {}),
      ...(p.endringsordre ? { endringsordre: p.endringsordre } : {}),
      ...(klokker[i] ? { klokke: klokker[i] } : {}),
      ...(b.saker?.length ? { saker: andre[i] } : {}),
    })),
    journal: await bane.journal(),
    ...(b.saker?.length
      ? {
          saker: await Promise.all(
            b.saker.map(async ({ kode }) => ({
              kode,
              sakskode: sakskodeFra(kode),
              sakId: k.sak(kode).sakId,
              journal: await k.sak(kode).journal(),
            }))
          ),
        }
      : {}),
  };
}

/** Versjonen til hver av de andre sakene i kjøringen, etter koden. */
async function versjonene(b: Brukerforloep, k: Kjoering): Promise<Record<string, number>> {
  const ut: Record<string, number> = {};
  for (const { kode } of b.saker ?? [])
    ut[kode] = (await k.sak(kode).journal()).at(-1)?.versjon ?? 0;
  return ut;
}

/**
 * Startjournalene til demoruta, med fristtabellen for prosjektet de er skrevet med
 * (`FRISTTABELLEN`), så demoen har samme tabell som kjøringen i minnet og saksruta (#2691).
 */
export async function startjournaler(): Promise<{
  generert_av: string;
  kontraktsfrister: typeof FRISTTABELLEN;
  forlop: Startjournal[];
}> {
  const ut: Startjournal[] = [];
  for (const b of kjoerbare().filter((x) => x.visninger.includes('demoruta')))
    ut.push(await startjournal(b));
  return {
    generert_av: 'node kjerne/tester/brukerforloep.ts --skriv',
    kontraktsfrister: FRISTTABELLEN,
    forlop: ut,
  };
}

/** Et forløp med flere saker kjøres ikke gjennom testbasen (#3057). */
const PROEVD_I = (b: Brukerforloep): string[] =>
  b.status === 'kjørbar'
    ? ['kjernen i minnet', ...(b.saker?.length ? [] : ['testbasen']), ...b.visninger]
    : [];

const celle = (t: string) => t.replaceAll('|', '\\|').replaceAll('\n', ' ');

export function dekning(): string {
  const linjer = [
    '<!-- Generert av `node kjerne/tester/brukerforloep.ts --skriv` fra forløpsfilene. Rett i forløpsfilene, ikke her. -->',
    '',
    '# Dekningsoversikten for brukerforløpene',
    '',
    'Formatet og arbeidsregelen står i [README](README.md).',
    '',
    '| Forløp | Brukerhistorie | Status | Prøvd i | Venter på | Bevis-saker | Bestilling |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const b of BRUKERFORLOEP)
    linjer.push(
      `| [${b.id}](${b.id}.json) ${celle(b.tittel)} | ${celle(b.brukerhistorie)} | ${b.status} | ${
        PROEVD_I(b).join(', ') || '—'
      } | ${(b.venter_paa ?? []).join(', ') || '—'} | ${b.bevis_saker.join(', ') || '—'} | ${
        b.bestilling ? `[${b.bestilling}](${b.bestilling})` : '—'
      } |`
    );
  linjer.push(
    '',
    '## Kildene',
    '',
    'Hvert vedtak og hver rad i domenetabellen forløpene viser til, og hvor. En kontroll',
    'kjøres i CI. En forståelse prøves manuelt og i brukertest. Et planlagt forløp bygger',
    'på kilden, men har ingen kontroller ennå.',
    '',
    '| Kilde | Kontroller | Forståelse | Planlagt |',
    '| --- | --- | --- | --- |'
  );
  for (const [kilde, bruk] of kildebruk())
    linjer.push(
      `| ${kildelenke(kilde)} | ${bruk.kontroll.join(', ') || '—'} | ${
        bruk.forstaaelse.join(', ') || '—'
      } | ${bruk.planlagt.join(', ') || '—'} |`
    );
  return linjer.join('\n') + '\n';
}

type Kildebruk = { kontroll: string[]; forstaaelse: string[]; planlagt: string[] };

/** Hvor forløpene viser til hver kilde, sortert etter kilden. */
export function kildebruk(forloep = BRUKERFORLOEP): [string, Kildebruk][] {
  const bruk = new Map<string, Kildebruk>();
  const legg = (kilder: string[], hvor: keyof Kildebruk, sted: string) => {
    for (const k of kilder) {
      const b = bruk.get(k) ?? { kontroll: [], forstaaelse: [], planlagt: [] };
      if (!b[hvor].includes(sted)) b[hvor].push(sted);
      bruk.set(k, b);
    }
  };
  for (const b of forloep) {
    if (b.status === 'planlagt') legg(b.kilder ?? [], 'planlagt', b.id);
    for (const p of b.kontrollpunkter ?? []) {
      for (const k of kontrollerI(p)) legg(k.kilde, 'kontroll', `${b.id} ${p.id}`);
      for (const f of p.forstaaelse) legg(f.kilde, 'forstaaelse', `${b.id} ${p.id}`);
    }
  }
  return [...bruk].sort(([a], [b]) => a.localeCompare(b, 'nb', { numeric: true }));
}

/** Vedtaks-ID-en, med samme mønster som `HENVISNING` i `docs/verktoy/vedtakshenvisninger.py`. */
const VEDTAKS_ID = String.raw`[A-Z]{2,3}-U\d+|B-\d{2}`;

/** Et vedtak lenkes til raden i vedtaksfila. En rad i domenetabellen står som den er. */
const kildelenke = (kilde: string) =>
  new RegExp(`^(?:${VEDTAKS_ID})$`).test(kilde)
    ? `[${kilde}](../../plans/vedtak.md#${kilde.toLowerCase()})`
    : kilde;

/** Vedtaks-ID-ene i bestillingen, sortert og uten gjentakelser. */
export function vedtakIBestilling(b: Brukerforloep): string[] {
  const tekst = b.bestilling ? (lagret(b.bestilling) ?? '') : '';
  const henvisning = new RegExp(`(?<![\\w-])(?:${VEDTAKS_ID})(?![\\w-])`, 'g');
  return [...new Set(tekst.match(henvisning))].sort((a, c) =>
    a.localeCompare(c, 'nb', { numeric: true })
  );
}

/**
 * Kildene forløpet viser til, slik dekningsoversikten viser dem: for et planlagt forløp
 * `kilder`, ellers kildene i kontrollene og forståelsen. Hvert vedtak bestillingen viser
 * til, skal stå her (#1346, #1350).
 */
export const kilderI = (b: Brukerforloep): Set<string> =>
  new Set(kildebruk([b]).map(([kilde]) => kilde));

/** JSON med `FAST_REGELVERSJON` i stedet for kjernens regelversjon. */
const medFastRegelversjon = (data: unknown): string =>
  JSON.stringify(
    data,
    (felt, verdi: unknown) =>
      felt === 'regelversjon' && typeof verdi === 'number' ? FAST_REGELVERSJON : verdi,
    2
  ) + '\n';

export async function genererte(): Promise<Record<string, string>> {
  return {
    [DEKNING]: dekning(),
    [STARTJOURNALER]: medFastRegelversjon(await startjournaler()),
    [RAPPORTPROSJEKT]: medFastRegelversjon({
      generert_av: 'node kjerne/tester/brukerforloep.ts --skriv',
      prosjektet: await rapportstartjournal(),
    }),
  };
}

/** Om den lagrede fila er lik den genererte. */
export const stemmer = (fil: string, innhold: string): boolean => lagret(fil) === innhold;

export const lagret = (fil: string): string | null => {
  try {
    return readFileSync(join(MAPPE, fil), 'utf8');
  } catch {
    return null;
  }
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--skriv')) {
    console.error('Bruk: node kjerne/tester/brukerforloep.ts --skriv');
    process.exit(2);
  }
  for (const [fil, innhold] of Object.entries(await genererte())) {
    if (stemmer(fil, innhold)) continue;
    writeFileSync(join(MAPPE, fil), innhold);
    console.log(`Skrev ${join('docs/domenetabell/brukerforlop', fil)}`);
  }
}
