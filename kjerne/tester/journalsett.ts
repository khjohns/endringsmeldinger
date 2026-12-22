/**
 * De faste journalene (#1058): saker slik kjernen har skrevet dem, som hver ny utgave skal lese.
 * De andre testene bygger radene med dagens skriver, så et felt som endres både i skriveren og i
 * leseren, gir ingen rød test der.
 *
 *   node kjerne/tester/journalsett.ts --legg-til <issuenummer>
 *   node kjerne/tester/journalsett.ts --les-paa-nytt
 *
 * `--legg-til` skriver `<issuenummer>.jsonl` i `docs/domenetabell/journalsett/` med sakene fra bevis-sakene og
 * brukerforløpene som mangler i settet. En fil som er merget, endres ikke
 * (`.github/scripts/journalvakt.py`). `--les-paa-nytt` skriver `<issuenummer>.lesning.json` ved
 * siden av, som har det utledningen sier om hver sak. Diffen i dem er listen over saker utgaven
 * leser annerledes.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { opprettelse } from '../kommandoer/opprettelse.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { SPOR, type Journalrad } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane, type Bane } from './bane.ts';
import { kjoerbare, kjoerBrukerforloep, sakskodeFra } from './brukerforloep.ts';
import { kjoer, MAALMODELL, type Kjoering } from './kjoerer.ts';
import { fasteIder } from './testmiljoe.ts';

export const MAPPE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../docs/domenetabell/journalsett'
);

/** Sakene i ett forløp, med utgaven av kjernen som skrev dem. */
export interface FastForloep {
  forloep: string;
  projeksjonsversjon: number;
  regelversjon: number;
  /** Journalen til hver sak i forløpet, etter koden. */
  saker: Record<string, Journalrad[]>;
}

/** Navnet på forløpet i `lesning.json`. Samme forløp kan stå flere ganger, skrevet av ulike utgaver. */
export const navnet = (f: FastForloep): string =>
  `${f.forloep} (${f.projeksjonsversjon}/${f.regelversjon})`;

/** Issuenumrene filene i settet er lagt til for. */
const filene = (): number[] =>
  readdirSync(MAPPE)
    .flatMap((f) => /^(\d+)\.jsonl$/.exec(f)?.[1] ?? [])
    .map(Number)
    .sort((a, b) => a - b);

const forloepeneI = (fil: number): FastForloep[] =>
  readFileSync(join(MAPPE, `${fil}.jsonl`), 'utf8')
    .trimEnd()
    .split('\n')
    .map((linje) => JSON.parse(linje) as FastForloep);

export const settet = (): FastForloep[] => filene().flatMap(forloepeneI);

/** Raden serveren skriver når saken opprettes: `minnebane` setter den inn uten kommandoen. */
function medOpprettelsen(rad: Journalrad): Journalrad {
  const o = opprettelse({ type: 'opprett_sak', sakstittel: rad.data.sakstittel }, 'TE');
  if (!o.godtatt) throw new Error(`Saken ble ikke opprettet: ${o.avvisning.melding}`);
  return { ...rad, format: o.format, data: { ...o.data } };
}

/** Forløpet når kjernen har skrevet alle radene med gjeldende regler, og forstår dem, ellers `null`. */
async function fraKjoeringen(forloep: string, k: Kjoering): Promise<FastForloep | null> {
  const saker: Record<string, Journalrad[]> = {};
  for (const [kode, bane] of k.saker) {
    const journal = await bane.journal();
    if (!journal.length) continue;
    const [foerste, ...resten] = journal;
    const egen = (r: Journalrad) => k.skrevet.includes(r.event_id);
    if (!resten.every(egen)) return null;
    saker[kode] = [egen(foerste) ? foerste : medOpprettelsen(foerste), ...resten];
    if (!utledJournal(saker[kode], KJERNE).forstaatt) return null;
  }
  return {
    forloep,
    projeksjonsversjon: KJERNE.projeksjonsversjon,
    regelversjon: KJERNE.regler.versjon,
    saker,
  };
}

/** Bevis-sakene og brukerforløpene slik kjernen skriver dem nå. */
export async function dagensForloep(): Promise<FastForloep[]> {
  const ut: (FastForloep | null)[] = [];
  for (const f of MAALMODELL.forlop) {
    // En framtidig regelendring og en rad satt inn utenom kommandoene finnes bare i testene.
    if (f.steg.some((h) => h.handling === 'regelendring' || h.handling === 'rad')) continue;
    const nyId = fasteIder(f.id);
    const saker: Bane[] = (f.saker ?? []).map(({ kode, tittel }) => {
      const sakskode = sakskodeFra(kode);
      return minnebane({ nyId, sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
    });
    ut.push(
      await fraKjoeringen(f.id, await kjoer(f, minnebane({ nyId }), { valg: { nyId }, saker }))
    );
  }
  for (const b of kjoerbare()) ut.push(await fraKjoeringen(b.id, (await kjoerBrukerforloep(b)).k));
  return ut.filter((f) => f !== null);
}

const KODE = /^(?:[a-z][a-z0-9]*(?:_[a-z0-9]+)*|\d\d\.\d+(?:\.\d+)?)$/;
const ID_SOM_NOEKKEL = /^(?:[0-9a-f]{8}-|\d+$)/;

type Objekter = Map<string, Set<string>[]>;

/** Hver form i `verdi` under `sti`: feltene, artene, kodene og verdiene som er tomme. */
function gaaGjennom(verdi: unknown, sti: string, former: Set<string>, objekter: Objekter): void {
  if (Array.isArray(verdi)) {
    if (!verdi.length) former.add(`${sti} = []`);
    for (const v of verdi) gaaGjennom(v, `${sti}[]`, former, objekter);
  } else if (verdi !== null && typeof verdi === 'object') {
    const o = verdi as Record<string, unknown>;
    const art = o.art ?? o.slag;
    const her = typeof art === 'string' ? `${sti}<${art}>` : sti;
    const felt = new Set(Object.keys(o).map((n) => (ID_SOM_NOEKKEL.test(n) ? '*' : n)));
    objekter.set(her, [...(objekter.get(her) ?? []), felt]);
    for (const [n, v] of Object.entries(o))
      gaaGjennom(v, `${her}.${ID_SOM_NOEKKEL.test(n) ? '*' : n}`, former, objekter);
  } else if (typeof verdi === 'string')
    former.add(`${sti} = ${KODE.test(verdi) ? verdi : 'tekst'}`);
  else former.add(`${sti} = ${typeof verdi === 'number' ? 'tall' : String(verdi)}`);
}

/**
 * Formene i radene til forløpene. Et felt som mangler i et objekt, er også en form: blir feltet
 * påkrevd, er det radene uten det som ikke lenger blir forstått.
 */
export function formene(alle: readonly FastForloep[]): Map<FastForloep, Set<string>> {
  const felt = new Map<string, Set<string>>();
  const lest = alle.map((f) => {
    const former = new Set<string>();
    const objekter: Objekter = new Map();
    for (const rad of Object.values(f.saker).flat())
      gaaGjennom(rad.data, `${rad.event_type}/${rad.format} $`, former, objekter);
    for (const [sti, sett] of objekter)
      felt.set(sti, new Set([...(felt.get(sti) ?? []), ...sett.flatMap((s) => [...s])]));
    return { f, former, objekter };
  });
  for (const { former, objekter } of lest)
    for (const [sti, sett] of objekter)
      for (const n of felt.get(sti)!)
        if (sett.some((s) => !s.has(n))) former.add(`${sti} uten ${n}`);
  return new Map(lest.map(({ f, former }) => [f, former]));
}

/** Formene kjernen skriver nå, som ingen fast journal har, og et forløp som har hver av dem. */
export function formerSomMangler(
  faste: readonly FastForloep[],
  dagens: readonly FastForloep[]
): Map<string, FastForloep> {
  const former = formene([...faste, ...dagens]);
  const dekket = new Set(faste.flatMap((f) => [...former.get(f)!]));
  const ut = new Map<string, FastForloep>();
  for (const f of dagens)
    for (const form of former.get(f)!) if (!dekket.has(form) && !ut.has(form)) ut.set(form, f);
  return ut;
}

/** Det utledningen sier om saken. Et felt som er tomt, `null` eller `false`, står ikke. */
export function lesningen(u: Utledning): Record<string, unknown> {
  const medInnhold = (o: Record<string, unknown>): Record<string, unknown> | null => {
    const felt = Object.entries(o).filter(
      ([, v]) => v !== null && v !== undefined && v !== false && !(Array.isArray(v) && !v.length)
    );
    return felt.length ? Object.fromEntries(felt) : null;
  };
  return (
    medInnhold({
      ikke_forstaatt: u.forstaatt ? null : u.begrensninger.map((b) => b.grunn),
      ...Object.fromEntries(
        SPOR.map((n) => [
          n,
          medInnhold({
            krav: u.spor[n].gjeldendeKrav?.id,
            svar: u.spor[n].gjeldendeSvar?.id,
            enighet: u.spor[n].enighet?.holder,
            trukket: u.spor[n].trukket,
          }),
        ])
      ),
      virkninger: medInnhold(
        Object.fromEntries(
          Object.entries(u.svar).map(([id, s]) => [
            id,
            s.virkninger.map((v) => `${v.art}: ${v.virkning}`),
          ])
        )
      ),
      uten_virkning: u.utenVirkning.map((x) => x.element),
      forhold_avklart: u.forholdAvklart,
      forhold_avvist: u.forholdAvvist,
      inngaar_i_endringsordre: u.inngaarIEndringsordre?.sak,
    }) ?? {}
  );
}

/** Lesningen av hver sak i settet, etter forløpet og koden. */
export const lesningene = (
  faste: readonly FastForloep[]
): Record<string, Record<string, unknown>> =>
  Object.fromEntries(
    faste.map((f) => [
      navnet(f),
      Object.fromEntries(
        Object.entries(f.saker).map(([kode, j]) => [kode, lesningen(utledJournal(j, KJERNE))])
      ),
    ])
  );

const lesningsfil = (fil: number): string => join(MAPPE, `${fil}.lesning.json`);

export const lagretLesning = (): Record<string, Record<string, unknown>> =>
  Object.assign(
    {},
    ...filene().map((fil) => JSON.parse(readFileSync(lesningsfil(fil), 'utf8')) as object)
  ) as Record<string, Record<string, unknown>>;

/** Forløpene i dag som ikke står i settet, og de som har en form settet mangler. */
async function leggTil(issue: string): Promise<void> {
  const fil = join(MAPPE, `${issue}.jsonl`);
  const andre = settet();
  const dagens = await dagensForloep();
  const nyForm = new Set(formerSomMangler(andre, dagens).values());
  const nye = dagens.filter((f) => nyForm.has(f) || !andre.some((x) => x.forloep === f.forloep));
  if (!nye.length) return void console.log('Settet har alle forløpene og formene.');
  const foer = existsSync(fil) ? readFileSync(fil, 'utf8') : '';
  writeFileSync(fil, foer + nye.map((f) => JSON.stringify(f) + '\n').join(''));
  console.log(`La ${nye.length} forløp til i ${fil}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [valg, issue] = process.argv.slice(2);
  if (valg === '--legg-til' && /^\d+$/.test(issue ?? '')) await leggTil(issue);
  else if (valg !== '--les-paa-nytt') {
    console.error(
      'Bruk: node kjerne/tester/journalsett.ts --legg-til <issuenummer> | --les-paa-nytt'
    );
    process.exit(2);
  }
  for (const fil of filene())
    writeFileSync(lesningsfil(fil), JSON.stringify(lesningene(forloepeneI(fil)), null, 1) + '\n');
}
