/**
 * Sammenligningsgrunnlaget (#3498, steg 0): brevene, beløpene, dagene og tallene i rapporten for de
 * faste forløpene, slik kjernen på `DAGENS_VERSJON` laget dem. Når kjernen bygges om, har hver
 * forskjell et vedtak.
 *
 *   node kjerne/tester/sammenligning.ts [forløp …]
 *   node kjerne/tester/sammenligning.ts --foer <vedtak>[,<vedtak>] [forløp …]
 *   node kjerne/tester/sammenligning.ts --venter "<steg>" <forløp …>
 *   node kjerne/tester/sammenligning.ts --lag-grunnlaget
 *
 * Uten valg vises forskjellene, også dem som er ført. `--foer` fører dem som ikke er ført, med
 * vedtaket. `--venter` er for et forløp der kjernen avviser noe som ikke er bygget om ennå. Fila med
 * grunnlaget endres ikke. Filene er beskrevet i `docs/domenetabell/sammenligning/README.md`.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blankettrammeI, brevtekstI, rammetekstI } from '../format/leser.ts';
import { gjengi } from '../frosset/brevtekst.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { rapporten } from '../utledning/rapport.ts';
import { KJERNE } from '../versjon.ts';
import { kjoerbare, somForloep } from './brukerforloep.ts';
import { kjoeringene, type FastForloep } from './journalsett.ts';
import { MAALMODELL } from './kjoerer.ts';
import { rapportstartjournal } from './rapportprosjekt.ts';

/** Versjonen grunnlaget er laget av. */
export const DAGENS_VERSJON = 'ed6dbfe55015339a118cc9e55f0bbdf920ecf14c';

const ROTEN = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const MAPPE = join(ROTEN, 'docs/domenetabell/sammenligning');
const GRUNNLAG = join(MAPPE, 'grunnlag.json');
const FORSKJELLER = join(MAPPE, 'forskjeller.json');

/** Datoen rapporten regnes for. Den er fast, så antallet dager uten svar bare følger kravet. */
const RAPPORTDATO = '2027-12-31';

/** Innholdet etter stedet: «KOE-17 brev 2», «KOE-17 vederlag» eller «Rapporten». */
export type Steder = Record<string, unknown>;
/** Stedene i hvert forløp. */
export type Resultat = Record<string, Steder>;

/** Vedtakene bak en forskjell, og summen av det nye innholdet. En ny endring samme sted må føres på nytt. */
export interface Foert {
  vedtak: string[];
  naa: string;
}
/** Steget som bygger det forløpet trenger, eller forskjellene etter stedet. */
export type Foeringen = { venter: string } | Record<string, Foert>;
export type Foeringene = Record<string, Foeringen>;

export interface Forskjell {
  forloep: string;
  sted: string;
  /** `undefined` når stedet ikke finnes. */
  foer: unknown;
  naa: unknown;
}

const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/** Alle tekstene i verdien, i rekkefølgen de står, uten ID-ene og arten til hver del. */
const tekstene = (verdi: unknown): string[] =>
  typeof verdi === 'string'
    ? verdi.replace(ID, '') === ''
      ? []
      : verdi.split('\n')
    : verdi !== null && typeof verdi === 'object'
      ? Object.entries(verdi).flatMap(([felt, v]) => (felt === 'art' ? [] : tekstene(v)))
      : [];

/** Sakene i ett forløp uten ID-er, som har et nummer som følger antallet rader og ikke innholdet. */
export function stedene({ saker }: Pick<FastForloep, 'saker'>): Steder {
  const ut: Steder = {};
  const koder = new Map(Object.entries(saker).map(([kode, j]) => [j[0].sak_id, kode]));
  for (const [kode, journal] of Object.entries(saker)) {
    let nummer = 0;
    for (const rad of journal) {
      const tekst = brevtekstI(rad);
      if (!tekst) continue;
      ut[`${kode} brev ${++nummer}`] = {
        tittel: rad.data.brevtittel,
        ramme: tekstene(blankettrammeI(rad) ?? rammetekstI(rad)),
        tekst: gjengi(tekst).split('\n'),
      };
    }
  }
  const sakene = Object.values(saker).map((j) => {
    const u = utledJournal(j, KJERNE);
    return { sakId: j[0].sak_id, lest: u.journal, u };
  });
  const { koene, endringsordrene, gruppene, ...resten } = rapporten(sakene, RAPPORTDATO);
  for (const rad of koene) {
    const kode = koder.get(rad.sak_id)!;
    const { forhold, vederlag, frist, ...saken } = rad;
    Object.assign(ut, {
      [`${kode} forholdet`]: forhold,
      [`${kode} vederlaget`]: vederlag,
      [`${kode} fristen`]: frist,
      [`${kode} saken`]: saken,
    });
  }
  for (const rad of endringsordrene) ut[`${koder.get(rad.sak_id)!} endringsordren`] = rad;
  ut.Rapporten = {
    ...resten,
    gruppene: gruppene.filter(({ summer: { saker: s } }) => s.krav || s.endringsordrer),
  };
  const uten = JSON.stringify(ut).replace(ID, (id) => koder.get(id) ?? 'id');
  return JSON.parse(uten) as Steder;
}

const PROSJEKTET = 'Rapportprosjektet';

async function rapportprosjektet(): Promise<FastForloep> {
  const p = await rapportstartjournal();
  const egen = p.kontrollpunkter[0];
  if (!egen || !p.saker) throw new Error('Rapportprosjektet har ingen saker');
  return {
    forloep: PROSJEKTET,
    saker: {
      'Den åpne saken': p.journal,
      ...Object.fromEntries(p.saker.map((s) => [s.kode, s.journal])),
    },
  };
}

/** Forløpene slik kjernen skriver dem nå. Et forløp som stopper, eller som kjernen ikke forstår, er ikke med. */
export async function resultatet(bare?: ReadonlySet<string>): Promise<Resultat> {
  const ut: Resultat = {};
  for (const [id, kjoeringen] of [...kjoeringene(), [PROSJEKTET, rapportprosjektet] as const]) {
    if (bare && !bare.has(id)) continue;
    const steder = await kjoeringen()
      .then((f) => f && stedene(f))
      .catch(() => null);
    if (steder) ut[id] = steder;
  }
  return ut;
}

const sum = (verdi: unknown): string =>
  createHash('sha256')
    .update(JSON.stringify(verdi) ?? 'mangler')
    .digest('hex')
    .slice(0, 16);

/** Forskjellene i forløpene grunnlaget har. Et nytt forløp er ikke en forskjell. */
export function forskjellene(foer: Resultat, naa: Resultat): Forskjell[] {
  return Object.entries(foer).flatMap(([forloep, gamle]) => {
    const nye = naa[forloep] ?? {};
    return [...new Set([...Object.keys(gamle), ...Object.keys(nye)])]
      .filter((sted) => sum(gamle[sted]) !== sum(nye[sted]))
      .map((sted) => ({ forloep, sted, foer: gamle[sted], naa: nye[sted] }));
  });
}

const venter = (f: Foeringen | undefined): f is { venter: string } =>
  typeof (f as { venter?: unknown } | undefined)?.venter === 'string';

const erFoert = (f: Forskjell, foert: Foeringene): boolean => {
  const her = foert[f.forloep];
  return venter(her) || (her?.[f.sted] as Foert | undefined)?.naa === sum(f.naa);
};

export const ikkeFoert = (alle: readonly Forskjell[], foert: Foeringene): Forskjell[] =>
  alle.filter((f) => !erFoert(f, foert));

/** Feilene i føringene: et vedtak som ikke finnes, en forskjell som er borte, og et forløp som ikke venter. */
export function feilIFoeringene(
  alle: readonly Forskjell[],
  foert: Foeringene,
  finnes: (vedtak: string) => boolean
): string[] {
  return Object.entries(foert).flatMap(([forloep, her]) => {
    const egne = alle.filter((f) => f.forloep === forloep);
    if (venter(her))
      return egne.some((f) => f.naa === undefined && f.sted.includes(' brev '))
        ? []
        : [`${forloep} venter på ${her.venter}, men alle brevene blir skrevet`];
    return Object.entries(her).flatMap(([sted, f]) => [
      ...(egne.some((x) => x.sted === sted)
        ? []
        : [`${forloep}, ${sted}: er lik grunnlaget, så føringen skal bort`]),
      ...(f.vedtak.length ? [] : [`${forloep}, ${sted}: mangler vedtaket`]),
      ...f.vedtak.filter((v) => !finnes(v)).map((v) => `${forloep}, ${sted}: ${v} finnes ikke`),
    ]);
  });
}

/** Føringene med forskjellene ført med vedtakene. Vedtakene som alt står der, blir stående. */
export function foerForskjellene(
  forskjeller: readonly Forskjell[],
  foert: Foeringene,
  vedtak: readonly string[]
): Foeringene {
  const ut = structuredClone(foert);
  for (const f of forskjeller) {
    const her = (ut[f.forloep] ??= {}) as Record<string, Foert>;
    her[f.sted] = {
      vedtak: [...new Set([...(her[f.sted]?.vedtak ?? []), ...vedtak])],
      naa: sum(f.naa),
    };
  }
  return ut;
}

const lesJson = <T>(fil: string): T => JSON.parse(readFileSync(fil, 'utf8')) as T;
export const grunnlaget = () => lesJson<{ laget_av: string; forloep: Resultat }>(GRUNNLAG);
export const foeringene = () => lesJson<Foeringene>(FORSKJELLER);

const vedtaksfila = readFileSync(join(ROTEN, 'docs/plans/vedtak.md'), 'utf8');
export const vedtaketFinnes = (vedtak: string): boolean =>
  vedtaksfila.includes(`<a id="${vedtak.toLowerCase()}"></a>`);

const linjene = (verdi: unknown): string[] =>
  verdi === undefined ? ['(finnes ikke)'] : JSON.stringify(verdi, null, 1).split('\n');

/** Linjene som er ulike, uten rekkefølgen. */
function ulikeLinjer({ foer, naa }: Forskjell): string {
  const uten = (a: string[], b: string[]) => {
    const igjen = [...b];
    return a.filter((l) => {
      const i = igjen.indexOf(l);
      if (i >= 0) igjen.splice(i, 1);
      return i < 0;
    });
  };
  const [a, b] = [linjene(foer), linjene(naa)];
  const ut = [
    ...uten(a, b).map((l) => `  - ${l.trim()}`),
    ...uten(b, a).map((l) => `  + ${l.trim()}`),
  ];
  return ut.length ? ut.join('\n') : '  (bare rekkefølgen er ulik)';
}

/** Forskjellene som tekst. Den samme forskjellen flere steder står én gang. */
export function vis(forskjeller: readonly Forskjell[]): string {
  const like = new Map<string, string[]>();
  for (const f of forskjeller) {
    const tekst = ulikeLinjer(f);
    like.set(tekst, [...(like.get(tekst) ?? []), `${f.forloep}, ${f.sted}`]);
  }
  return [...like].map(([tekst, steder]) => `${steder.join('\n')}\n${tekst}`).join('\n\n');
}

const skriv = (fil: string, verdi: unknown) =>
  writeFileSync(fil, JSON.stringify(verdi, null, 1) + '\n');

/** Hvorfor forløpet ikke kan uttrykkes i det nye formatet, eller `null`. Bare dokumentene er vurdert. */
function hindringen({ saker }: FastForloep): string | null {
  const lagtTil = Object.values(saker)
    .flat()
    .filter((r) => r.event_type === 'dokument_registrert' && !brevtekstI(r));
  const har = (felt: string) => lagtTil.some((r) => Array.isArray(r.data[felt]));
  if (har('krav') || har('svar')) return 'Et krav eller svar i et dokument endrer ikke utfallet';
  return har('utsagn')
    ? 'Et varsel i et dokument virker ikke alene. Kan skrives om når kravet kan vise til dokumentet'
    : null;
}

/** Forløpene som ikke kan uttrykkes, med regelen de prøvde. */
async function utenforFormatet(): Promise<Record<string, unknown>> {
  const beskrivelsene = new Map<string, string>([
    ...MAALMODELL.forlop.map((f) => [f.id, 'forslag' in f ? String(f.forslag) : ''] as const),
    ...kjoerbare().map((b) => [b.id, b.tittel] as const),
  ]);
  const kontrollene = new Map(
    [...MAALMODELL.forlop, ...kjoerbare().map(somForloep)].map((f) => [f.id, f.kontroller])
  );
  const ut: Record<string, unknown> = {};
  for (const [id, kjoeringen] of kjoeringene()) {
    const f = await kjoeringen();
    const grunn = f && hindringen(f);
    if (grunn)
      ut[id] = {
        grunn,
        proevde: beskrivelsene.get(id),
        kilder: [...new Set(kontrollene.get(id)!.flatMap((k) => k.kilde))],
      };
  }
  return ut;
}

async function lagGrunnlaget(): Promise<void> {
  const lik = spawnSync(
    'git',
    [
      'diff',
      '--quiet',
      DAGENS_VERSJON,
      '--',
      'kjerne',
      ':!kjerne/tester/journalsett.ts',
      ':!kjerne/tester/sammenligning*',
      'docs/domenetabell/bevis-saker-maalmodell.json',
      'docs/domenetabell/brukerforlop',
    ],
    { cwd: ROTEN }
  );
  if (lik.status !== 0)
    throw new Error(
      `Kjernen eller forløpene er ikke lik ${DAGENS_VERSJON}. Grunnlaget lages bare av den.`
    );
  skriv(GRUNNLAG, { laget_av: DAGENS_VERSJON, forloep: await resultatet() });
  skriv(join(MAPPE, 'utenfor-formatet.json'), await utenforFormatet());
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [foerste = '', ...resten] = process.argv.slice(2);
  if (foerste === '--lag-grunnlaget') {
    await lagGrunnlaget();
    process.exit();
  }
  const foerer = foerste === '--foer' || foerste === '--venter';
  const verdi = foerer ? (resten.shift() ?? '') : '';
  const valgte = foerer ? resten : [foerste, ...resten].filter(Boolean);
  if (
    valgte.some((v) => v.startsWith('--')) ||
    (foerer && !verdi) ||
    (foerste === '--venter' && !valgte.length)
  ) {
    console.error(
      'Bruk: node kjerne/tester/sammenligning.ts [forløp …] | --foer <vedtak>[,<vedtak>] [forløp …] | --venter "<steg>" <forløp …> | --lag-grunnlaget'
    );
    process.exit(2);
  }
  const { forloep } = grunnlaget();
  const ukjente = valgte.filter((v) => !(v in forloep));
  if (ukjente.length) {
    console.error(`Grunnlaget har ikke ${ukjente.join(', ')}`);
    process.exit(2);
  }
  const bare = valgte.length ? new Set(valgte) : undefined;
  const foer = Object.fromEntries(Object.entries(forloep).filter(([id]) => !bare || bare.has(id)));
  const alle = forskjellene(foer, await resultatet(bare));
  const lagret = foeringene();
  const nye = ikkeFoert(alle, lagret);
  const vedtak = verdi.split(',').map((v) => v.trim());
  const foert = foerste === '--foer' ? foerForskjellene(nye, lagret, vedtak) : lagret;
  if (foerste === '--venter') for (const id of valgte) foert[id] = { venter: verdi };
  const kontrollert = Object.fromEntries(
    Object.entries(foert).filter(([id]) => !bare || bare.has(id))
  );
  const feil = feilIFoeringene(alle, kontrollert, vedtaketFinnes);
  if (foerer && !feil.length) {
    skriv(FORSKJELLER, foert);
    console.log(
      foerste === '--foer' ? `Ført: ${nye.length}` : `Venter på ${verdi}: ${valgte.join(', ')}`
    );
  } else {
    if (alle.length) console.log(vis(alle));
    console.log(`Forskjeller fra ${DAGENS_VERSJON}: ${alle.length}. Ikke ført: ${nye.length}.`);
  }
  for (const f of feil) console.error(f);
  process.exit(feil.length || (!foerer && nye.length) ? 1 : 0);
}
