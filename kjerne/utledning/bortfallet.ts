import { erKravetSelv, kravposterI } from '../spor/vederlag/format.ts';
/**
 * Det som faller bort når totalentreprenøren trekker et krav eller påberopelsen, eller godtar
 * byggherrens avslag på forholdet (OV-U144, VS-U146 punkt 20) eller innsigelsen etter punkt 32.2
 * (VS-U146 punkt 12 og V1). Det som er falt bort, står i `Utledning.bortfalt` og ikke i
 * `Utledning.spor`, så reglene leser et nytt krav som i en ny sak.
 */

import { registrertDato } from '../format/leser.ts';
import { avslaarForholdet, preklusjonPaaberopt } from '../spor/forhold/frysing.ts';
import {
  type Dokument,
  type Forholdsutfall,
  type Krav,
  type Kravspor,
  KRAVSPOR,
  SPOR,
  type Spor,
  type Svar,
} from '../typer.ts';
import { bestridtAvFristkravet, gjelderSammePost } from './oppgjoeret.ts';
import type { Avslutning, LestVarsel, Sporutledning, Utledning } from './typer.ts';

/** Et krav eller et varsel i et spor. */
interface Sporelement {
  id: string;
  dokument: string;
  spor: Spor;
  erKrav: boolean;
}

/** Varslene i sporet. */
export const varsleneI = (s: Sporutledning): LestVarsel[] => [
  ...Object.values(s.varsler).flatMap((v) => (v ? [v] : [])),
  ...s.kravpostvarsler,
  ...s.tidligereVarsler,
];

const elementene = (u: Utledning): Sporelement[] =>
  SPOR.flatMap((spor) => {
    const s = u.spor[spor];
    return [
      ...s.krav.map((k) => sporelement(k.id, k.dokument, spor, true)),
      ...varsleneI(s).map((v) => sporelement(v.id, v.dokument, spor, false)),
    ];
  });

const sporelement = (id: string, dokument: string, spor: Spor, erKrav: boolean): Sporelement => ({
  id,
  dokument,
  spor,
  erKrav,
});

/**
 * Hva trekket eller aksepten gjelder: kravene i sporet, eller hele saken når det gjelder forholdet
 * (KA-U51 punkt 4). Etter en aksept står påberopelsen, og etter en godtatt innsigelse også varslene,
 * for saken er åpen.
 */
const omfatter = (
  a: Avslutning,
  { spor, erKrav }: Pick<Sporelement, 'spor' | 'erKrav'>
): boolean => {
  if (a.spor !== 'forhold') return a.spor === spor && erKrav;
  if (a.art === 'godtatt_innsigelse') return spor !== 'forhold' && erKrav;
  return spor !== 'forhold' || a.art === 'trekk';
};

/**
 * Hva en aksept av svaret `gjelder` på forholdet gjør i saken `u`: avslaget avslutter den, også når det
 * er subsidiært (HF-U37), og innsigelsen etter punkt 32.2 feller kravene. `null` når svaret ikke er
 * byggherrens siste, eller når det bare godtar innsigelsen mot en tidligere versjon av påberopelsen
 * (VS-U146 punkt 12).
 */
function akseptenIForholdet(
  gjelder: string,
  { spor: { forhold } }: Utledning
): 'aksept' | 'godtatt_innsigelse' | null {
  const { sisteSvar, gjeldendeSvar } = forhold;
  if (sisteSvar?.id !== gjelder) return null;
  if (avslaarForholdet(sisteSvar)) return 'aksept';
  return gjeldendeSvar && preklusjonPaaberopt(sisteSvar) ? 'godtatt_innsigelse' : null;
}

/** Det FM-77 lagrer når totalentreprenøren trekker påberopelsen eller godtar svaret på den. */
export function utfalletIForholdet(
  u: Utledning,
  handling: { art: 'trekk' } | { art: 'aksept'; gjelder: string }
): Forholdsutfall | undefined {
  const art = handling.art === 'trekk' ? 'trekk' : akseptenIForholdet(handling.gjelder, u);
  if (art === null) return undefined;
  const krav = KRAVSPOR.flatMap((n) => u.spor[n].gjeldendeKrav?.id ?? []);
  return {
    ...(art === 'godtatt_innsigelse' ? { forholdet: 'tapt' } : { saken: 'avsluttet' }),
    ...(krav.length ? { faller_bort: krav } : {}),
  };
}

/**
 * OV-U144 punkt 2, VS-U146 punkt 12 og V1: trekkene i dokumentet `d`, og aksepten av avslaget på
 * forholdet eller av innsigelsen etter punkt 32.2, mot saken `u` før det.
 */
export function avslutningeneI(d: Dokument, u: Utledning): Avslutning[] {
  return d.utsagn.flatMap((x): Avslutning[] => {
    if (x.art !== 'trekk' && x.art !== 'aksept' && x.art !== 'trekk_av_bestridelse') return [];
    const felles = {
      utsagn: x.id,
      dokument: d.id,
      sendt: registrertDato(d),
    };
    if (x.art === 'aksept') {
      const art = akseptenIForholdet(x.gjelder, u);
      return art ? [{ ...felles, art, spor: 'forhold' }] : [];
    }
    if (x.art === 'trekk_av_bestridelse')
      return heleFristkravetErTrukket(d, x.utsagn, u)
        ? [{ ...felles, art: 'trekk', spor: 'frist' }]
        : [];
    const spor = SPOR.find((n) => u.spor[n].krav.some((k) => k.id === x.gjelder));
    return spor ? [{ ...felles, art: 'trekk', spor }] : [];
  });
}

/**
 * Bestridelsen av alt fristkravet gjelder, trekkes i et brev som verken trekker kravet eller har et nytt
 * (EO-U96).
 */
function heleFristkravetErTrukket(d: Dokument, utsagn: readonly string[], u: Utledning): boolean {
  const krav = u.spor.frist.gjeldendeKrav;
  if (!krav || d.krav.length || d.utsagn.some((x) => x.art === 'trekk')) return false;
  const alle = u.bestridelsen?.utsagn ?? [];
  const trukne = alle.filter((b) => utsagn.includes(b.id));
  const igjen = alle.filter((b) => !trukne.some((x) => gjelderSammePost(b, x)));
  return !bestridtAvFristkravet(igjen, krav).length;
}

/** Det i saken `u` som faller bort med avslutningene i et brev, etter ID-en. */
export function bortfalletVed(
  u: Utledning,
  avslutninger: readonly Avslutning[]
): Map<string, Avslutning> {
  const falt = new Map<string, Avslutning>();
  for (const a of avslutninger) {
    for (const e of elementene(u)) if (omfatter(a, e)) falt.set(e.id, a);
    if (a.spor === 'forhold' && a.art !== 'godtatt_innsigelse')
      for (const f of u.spor.frist.foresporsler) falt.set(f.foresporsel, a);
  }
  return falt;
}

/** Svaret eller et standpunkt i det gjelder elementet `id`. */
export const svaretGjelder = (s: Svar, id: string): boolean =>
  s.gjelder === id || s.standpunkter.some((p) => 'gjelder' in p && p.gjelder === id);

/** Det som er falt bort i sporet, og det som står. */
export const beggeDelene = (
  { bortfalt, spor }: Pick<Utledning, 'bortfalt' | 'spor'>,
  n: Spor
): Sporutledning[] => [bortfalt[n], spor[n]];

/** Alle kravene i sporet, også de som er falt bort. */
export const alleKravene = (u: Utledning, spor: Spor): Krav[] =>
  beggeDelene(u, spor).flatMap((s) => s.krav);

/** Varselet i sporet med id-en, også når det er falt bort: et krav som står, kan vise til det. */
export const varseletMedId = (u: Utledning, spor: Spor, id: string): LestVarsel | undefined =>
  beggeDelene(u, spor)
    .flatMap(varsleneI)
    .find((v) => v.id === id) ??
  (spor === 'vederlag' ? varslerIKrav(u).find((v) => v.id === id) : undefined);

/** Varslene der en kravpost i `kravene` selv er varselet. De har en egen ID (VS-U146 punkt 9). */
export const varsleneIKravene = (kravene: Iterable<Krav>): LestVarsel[] =>
  [...kravene]
    .filter((k) => k.spor === 'vederlag')
    .flatMap((k) =>
      kravposterI(k)
        .flatMap((p) => p.varsler ?? [])
        .filter((v) => erKravetSelv(v, k.dokument))
        .map((v) => ({
          id: v.id,
          art: 'varsel' as const,
          hjemmel: v.hjemmel,
          dokument: k.dokument,
          ...(v.gjelder ? { gjelder: v.gjelder } : {}),
          ...('utgifter' in v && v.utgifter ? { utgifter: v.utgifter } : {}),
        }))
    );

/** Varslene i vederlagskravene i saken, også dem som er falt bort. */
export const varslerIKrav = (u: Utledning): LestVarsel[] =>
  beggeDelene(u, 'vederlag').flatMap((s) => varsleneIKravene(s.krav));

/** Totalentreprenøren har trukket påberopelsen. */
export const paaberopelsenErTrukket = (u: Utledning): boolean =>
  bortfalletISporet(u, 'forhold')?.art === 'trekk';

/** Kravet `id` falt bort da totalentreprenøren trakk kravet i sporet, og ikke påberopelsen. */
export const falletVedEgetTrekk = (
  { bortfall }: Pick<Utledning, 'bortfall'>,
  spor: Kravspor,
  id: string
): boolean => bortfall[id]?.spor === spor;

/** Totalentreprenøren har trukket kravet i sporet for seg, ikke påberopelsen, og ikke sendt et nytt. */
export const kravetErTrukketForSeg = (u: Utledning, spor: Kravspor): boolean =>
  bortfalletISporet(u, spor)?.spor === spor;

/** Kravet i sporet falt bort med innsigelsen etter punkt 32.2, og det er ikke sendt et nytt. */
export const kravetFaltMedInnsigelsen = (u: Utledning, spor: Kravspor): boolean =>
  bortfalletISporet(u, spor)?.art === 'godtatt_innsigelse';

/**
 * Trekket eller aksepten kravet i sporet falt bort ved, når totalentreprenøren ikke har sendt et nytt
 * krav i sporet, ellers `null`.
 */
export function bortfalletISporet(u: Utledning, spor: Spor): Avslutning | null {
  const siste = u.spor[spor].krav.length ? undefined : u.bortfalt[spor].krav.at(-1);
  return siste ? u.bortfall[siste.id] : null;
}

/** Sporet har et krav eller et varsel. */
export const harInnhold = (s: Sporutledning): boolean =>
  s.krav.length > 0 || varsleneI(s).length > 0;

/**
 * Kravene og svarene i sporet, delt i det som står, og det som er falt bort. Varslene, forespørslene og
 * enighetene fylles inn i hver del etterpå (`delSporene`).
 */
export function del(
  s: Sporutledning,
  falt: ReadonlyMap<string, Avslutning>
): { staar: Sporutledning; bortfalt: Sporutledning } {
  const velg = (med: boolean): Sporutledning => {
    const ja = (id: string) => falt.has(id) === med;
    return {
      ...s,
      krav: s.krav.filter((k) => ja(k.id)),
      svar: s.svar.filter((x) => ja(x.gjelder)),
      svarPaaVarsler: s.svarPaaVarsler.filter((x) =>
        x.spor === 'frist' && falt.get(x.gjelder)?.spor === 'frist' ? !med : ja(x.gjelder)
      ),
      varsler: {},
      kravpostvarsler: [],
      tidligereVarsler: [],
      foresporsler: [],
    };
  };
  return { staar: velg(false), bortfalt: velg(true) };
}
