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

import { AssertionError } from 'node:assert';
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
import { Forutsetning, MAALMODELL } from './kjoerer.ts';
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
/** Forskjellene i forløpet etter stedet, og steget som bygger det forløpet trenger når det venter. */
export interface Foeringen {
  venter?: string;
  steder?: Record<string, Foert>;
}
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
      [`${kode} forholdet`]: utenIDokument(forhold),
      [`${kode} vederlaget`]: utenIDokument(vederlag),
      [`${kode} fristen`]: utenIDokument(frist),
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

/** Grunnlaget er eldre enn `i_dokument`, som er lik i hver rad uten et dokument. `idokument.test.ts` prøver feltet. */
const utenIDokument = (sporet: object) =>
  Object.fromEntries(Object.entries(sporet).filter(([felt]) => felt !== 'i_dokument'));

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

/**
 * Forløpene slik kjernen skriver dem nå. Et steg kjernen avviser, hoppes over, så brevet mangler. Et
 * forløp der et steg ikke kan prøves, eller som kjernen ikke forstår, er ikke med. `feil` har de andre feilene, som aldri kan føres.
 */
export async function resultatet(
  bare?: ReadonlySet<string>
): Promise<{ resultat: Resultat; feil: string[] }> {
  const resultat: Resultat = {};
  const feil: string[] = [];
  // Forventningene prøves i testene av forløpene. Her utføres bare stegene, så en forventning som ikke
  // holder, ikke stopper forløpet og skjuler en forskjell lenger ut.
  const alle = kjoeringene(undefined, false);
  for (const [id, kjoeringen] of [...alle, [PROSJEKTET, rapportprosjektet] as const]) {
    if (bare && !bare.has(id)) continue;
    try {
      const f = await kjoeringen();
      if (f) resultat[id] = stedene(f);
    } catch (e) {
      if (!(e instanceof Forutsetning || e instanceof AssertionError))
        feil.push(`${id} stopper: ${String(e)}`);
    }
  }
  return { resultat, feil };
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

/** Kjernen avviser noe forløpet trenger, så et brev mangler. */
const manglerBrev = (egne: readonly Forskjell[]): boolean =>
  egne.some((f) => f.naa === undefined && f.sted.includes(' brev '));

export const ikkeFoert = (alle: readonly Forskjell[], foert: Foeringene): Forskjell[] =>
  alle.filter((f) => {
    const her = foert[f.forloep];
    return !her?.venter && her?.steder?.[f.sted]?.naa !== sum(f.naa);
  });

/** Vedtakene i registeret, og dem av dem som gjelder. */
export interface Vedtakene {
  kjente: ReadonlySet<string>;
  gjelder: ReadonlySet<string>;
}

/** Feilene i føringene: et vedtak som ikke gjelder, en forskjell som er borte, og et forløp som ikke venter. */
export function feilIFoeringene(
  alle: readonly Forskjell[],
  foert: Foeringene,
  { kjente, gjelder }: Vedtakene
): string[] {
  return Object.entries(foert).flatMap(([forloep, { venter, steder }]) => {
    const egne = alle.filter((f) => f.forloep === forloep);
    return [
      ...(venter && !manglerBrev(egne)
        ? [`${forloep} venter på ${venter}, men alle brevene blir skrevet`]
        : []),
      ...Object.entries(steder ?? {}).flatMap(([sted, f]) => [
        ...(venter || egne.some((x) => x.sted === sted)
          ? []
          : [`${forloep}, ${sted}: er lik grunnlaget, så føringen skal bort`]),
        ...f.vedtak
          .filter((v) => !kjente.has(v))
          .map((v) => `${forloep}, ${sted}: ${v} finnes ikke`),
        ...(f.vedtak.some((v) => gjelder.has(v))
          ? []
          : [`${forloep}, ${sted}: mangler et vedtak som gjelder`]),
      ]),
    ];
  });
}

/**
 * Føringene i forløpene `valgte` med forskjellene ført med vedtakene. Vedtakene som alt står der, blir
 * stående. En føring som er lik grunnlaget, fjernes, og et forløp venter ikke lenger når alle brevene
 * blir skrevet.
 */
export function foerForskjellene(
  alle: readonly Forskjell[],
  foert: Foeringene,
  vedtak: readonly string[],
  valgte: Iterable<string>
): Foeringene {
  const ut = { ...foert };
  for (const forloep of valgte) {
    const egne = alle.filter((f) => f.forloep === forloep);
    const foer = foert[forloep] ?? {};
    if (foer.venter && manglerBrev(egne)) continue;
    const steder = Object.fromEntries(
      egne.map(({ sted, naa }): [string, Foert] => {
        const gammel = foer.steder?.[sted];
        return gammel?.naa === sum(naa)
          ? [sted, gammel]
          : [sted, { vedtak: [...new Set([...(gammel?.vedtak ?? []), ...vedtak])], naa: sum(naa) }];
      })
    );
    if (egne.length) ut[forloep] = { steder };
    else delete ut[forloep];
  }
  return ut;
}

const lesJson = <T>(fil: string): T => JSON.parse(readFileSync(fil, 'utf8')) as T;
export const grunnlaget = () => lesJson<{ laget_av: string; forloep: Resultat }>(GRUNNLAG);
export const foeringene = () => lesJson<Foeringene>(FORSKJELLER);

/** Vedtakene slik `saerregler.py` leser dem av vedtaksregisteret. */
export function vedtakene(): Vedtakene {
  const { status, stdout, stderr } = spawnSync(
    'python3',
    [
      '-c',
      'import json, saerregler as s; k, o = s.vh.vedtak(s.vh.vr.les()); print(json.dumps([sorted(k), sorted(set(k) - set(o))]))',
    ],
    {
      cwd: ROTEN,
      encoding: 'utf8',
      env: { ...process.env, PYTHONPATH: join(ROTEN, 'docs/verktoy') },
    }
  );
  if (status !== 0) throw new Error(`Vedtaksregisteret kan ikke leses: ${stderr}`);
  const [kjente, gjelder] = JSON.parse(stdout) as [string[], string[]];
  return { kjente: new Set(kjente), gjelder: new Set(gjelder) };
}

/** Verdiene med stien til hver av dem. En liste med tekster har ikke nummer, så en ny linje ikke flytter resten. */
function verdiene(verdi: unknown, sti = ''): string[] {
  if (verdi === undefined) return ['(finnes ikke)'];
  if (verdi === null || typeof verdi !== 'object' || !Object.keys(verdi).length)
    return [`${sti}: ${JSON.stringify(verdi)}`];
  return Object.entries(verdi).flatMap(([felt, v]) =>
    verdiene(
      v,
      Array.isArray(verdi) && typeof v === 'string' ? sti : [sti, felt].filter(Boolean).join('.')
    )
  );
}

/** Verdiene som er ulike. */
function ulikeVerdier({ foer, naa }: Forskjell): string {
  const uten = (a: string[], b: string[]) => {
    const igjen = [...b];
    return a.filter((l) => {
      const i = igjen.indexOf(l);
      if (i >= 0) igjen.splice(i, 1);
      return i < 0;
    });
  };
  const [a, b] = [verdiene(foer), verdiene(naa)];
  const [borte, nye] = [uten(a, b), uten(b, a)];
  // Bare rekkefølgen er ulik, så begge vises i sin helhet.
  const [ut, inn] = borte.length || nye.length ? [borte, nye] : [a, b];
  return [...ut.map((l) => `  - ${l}`), ...inn.map((l) => `  + ${l}`)].join('\n');
}

/** Forskjellene som tekst. Den samme forskjellen flere steder står én gang. */
export function vis(forskjeller: readonly Forskjell[]): string {
  const like = new Map<string, string[]>();
  for (const f of forskjeller) {
    const tekst = ulikeVerdier(f);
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
  const { resultat, feil } = await resultatet();
  if (feil.length) throw new Error(feil.join('\n'));
  skriv(GRUNNLAG, { laget_av: DAGENS_VERSJON, forloep: resultat });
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
  const { resultat, feil: stopp } = await resultatet(bare);
  const alle = forskjellene(foer, resultat);
  const lagret = foeringene();
  const nye = ikkeFoert(alle, lagret);
  const vedtak = verdi.split(',').map((v) => v.trim());
  const foert =
    foerste === '--foer'
      ? foerForskjellene(alle, lagret, vedtak, Object.keys(foer))
      : foerste === '--venter'
        ? {
            ...lagret,
            ...Object.fromEntries(valgte.map((id) => [id, { ...lagret[id], venter: verdi }])),
          }
        : lagret;
  const kontrollert = Object.fromEntries(
    Object.entries(foert).filter(([id]) => !bare || bare.has(id))
  );
  const feil = [...stopp, ...feilIFoeringene(alle, kontrollert, vedtakene())];
  if (foerer && !feil.length) {
    skriv(FORSKJELLER, foert);
    console.log(
      foerste === '--foer'
        ? `Ført med ${verdi}: ${nye.length}`
        : `Venter på ${verdi}: ${valgte.join(', ')}`
    );
  } else {
    if (alle.length) console.log(vis(alle));
    console.log(`Forskjeller fra ${DAGENS_VERSJON}: ${alle.length}. Ikke ført: ${nye.length}.`);
  }
  for (const f of feil) console.error(f);
  process.exit(feil.length || (!foerer && nye.length) ? 1 : 0);
}
