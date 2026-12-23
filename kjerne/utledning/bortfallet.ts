/**
 * Det som faller bort når totalentreprenøren trekker et krav eller påberopelsen, eller godtar
 * byggherrens avslag på forholdet (OV-U144, OV-U146). Det som er falt bort, står i
 * `Utledning.bortfalt` og ikke i `Utledning.spor`, så reglene leser et nytt krav som i en ny sak.
 */

import { dagenSendt, erRegistrert, foerDagen } from '../format/leser.ts';
import { avslaarForholdet } from '../spor/forhold/utledning.ts';
import {
  type Dokument,
  type Krav,
  type Kravspor,
  KRAVSPOR,
  SPOR,
  type Spor,
  type Svar,
  VARSELSPOR,
} from '../typer.ts';
import { enighetenOm } from './aksepten.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type { SakenPaaDagen } from './rettingen.ts';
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
      ...kraveneI(s).map((k) => sporelement(k.id, k.dokument, spor, true)),
      ...varsleneI(s).map((v) => sporelement(v.id, v.dokument, spor, false)),
    ];
  });

const sporelement = (id: string, dokument: string, spor: Spor, erKrav: boolean): Sporelement => ({
  id,
  dokument,
  spor,
  erKrav,
});

const elementeneI = (d: Dokument): Sporelement[] => [
  ...d.krav.map((k) => sporelement(k.id, d.id, k.spor, true)),
  ...d.utsagn.flatMap((x) =>
    x.art === 'varsel' ? [sporelement(x.id, d.id, VARSELSPOR[x.hjemmel], false)] : []
  ),
];

/**
 * Hva trekket eller aksepten gjelder: kravene i sporet, eller hele saken når det gjelder forholdet
 * (KA-U51 punkt 4). Etter en aksept står påberopelsen, så byggherren fortsatt kan godkjenne
 * forholdet (OV-U146 punkt 2).
 */
const omfatter = (
  a: Avslutning,
  { spor, erKrav }: Pick<Sporelement, 'spor' | 'erKrav'>
): boolean =>
  a.spor === 'forhold' ? spor !== 'forhold' || a.art === 'trekk' : a.spor === spor && erKrav;

/**
 * OV-U144 punkt 2: trekkene i dokumentet `d`, og aksepten av avslaget på forholdet, mot saken `u` før
 * det. Har byggherren svart på nytt på forholdet, faller ingenting bort (OV-U146 punkt 1).
 */
export function avslutningeneI(
  d: Dokument,
  u: Utledning,
  harVirkning: (id: string) => boolean
): Avslutning[] {
  return d.utsagn.flatMap((x): Avslutning[] => {
    if (!harVirkning(x.id) || (x.art !== 'trekk' && x.art !== 'aksept')) return [];
    const felles = {
      utsagn: x.id,
      dokument: d.id,
      sendt: dagenSendt({ id: x.id, dokument: d.id }, d),
    };
    if (x.art === 'aksept') {
      const { sisteSvar } = u.spor.forhold;
      return sisteSvar?.id === x.gjelder && avslaarForholdet(sisteSvar)
        ? [{ ...felles, art: 'aksept', spor: 'forhold' }]
        : [];
    }
    const spor = SPOR.find((n) => u.spor[n].krav.some((k) => k.id === x.gjelder));
    return spor ? [{ ...felles, art: 'trekk', spor }] : [];
  });
}

/** Aksepten av byggherrens siste svar på forholdet, når det svaret avslår det (HF-U35 punkt 9). */
function akseptenAvAvslaget(u: Utledning): Avslutning | null {
  const { sisteSvar } = u.spor.forhold;
  const enighet = u.forholdAvvist && sisteSvar ? enighetenOm(u.spor.forhold, sisteSvar) : null;
  if (!enighet?.aksept) return null;
  const aksepten = { id: enighet.aksept, dokument: enighet.holder };
  return {
    utsagn: aksepten.id,
    dokument: aksepten.dokument,
    sendt: datoenDetBleSendt(u, aksepten),
    art: 'aksept',
    spor: 'forhold',
  };
}

/**
 * OV-U144 punkt 3: en påberopelse i et brev sendt på dagen `p.dag`, eller fra løsningen, påberoper
 * forholdet på nytt etter at totalentreprenøren har godtatt avslaget på det.
 */
export function paaberopesPaaNytt({ saken, dag }: Pick<SakenPaaDagen, 'saken' | 'dag'>): boolean {
  const aksepten = akseptenAvAvslaget(saken);
  return aksepten !== null && (dag === null || foerDagen(aksepten.sendt, dag));
}

/**
 * Det som faller bort med dokumentet `d`, mot saken `u` før det: ID-en, og trekket eller aksepten det
 * falt bort ved. `nye` er trekkene og aksepten i dokumentet, og `tidligere` de før det. Det som er
 * sendt en senere dag, står (OV-U144 punkt 4), også et krav byggherren har svart på en senere dag
 * (OV-U146 punkt 1). Et brev fra løsningen er sendt etter det som alt står i saken. `samme` får
 * elementene sendt samme dag (OV-U104).
 */
export function bortfalletVed(
  d: Dokument,
  u: Utledning,
  nye: readonly Avslutning[],
  tidligere: readonly Avslutning[],
  harVirkning: (id: string) => boolean,
  samme: (element: string, med: string) => void
): Map<string, Avslutning> {
  const falt = new Map<string, Avslutning>();
  const aksepten = nye.find((a) => a.art === 'aksept') ?? akseptenAvAvslaget(u);
  if (!nye.length && !tidligere.length && !aksepten) return falt;
  const lagtTil = erRegistrert(d.opplysninger);
  const egne = elementeneI(d).filter((e) => harVirkning(e.id));
  /** Elementet er sendt en senere dag enn `a`. Ett av dem står i `d`. */
  const senere = (a: Avslutning, e: Pick<Sporelement, 'id' | 'dokument'>): boolean => {
    const iBrevet = e.dokument === d.id;
    if (iBrevet && !lagtTil) return true;
    const dag = iBrevet ? dagenSendt(e, d) : datoenDetBleSendt(u, e);
    const med = iBrevet ? [e.id, a.utsagn] : [a.utsagn, e.id];
    return foerDagen(a.sendt, dag, () => lagtTil && samme(med[0], med[1]));
  };

  const saken = elementene(u);
  const svarene = KRAVSPOR.flatMap((n) => {
    const s = u.spor[n];
    return [...s.svar, ...s.svarUtenforRekken, ...s.svarPaaVarsler];
  });
  for (const a of nye) {
    const besvartSenere = (id: string) => svarene.some((s) => gjelder(s, id) && senere(a, s));
    for (const e of saken)
      if (omfatter(a, e) && !senere(a, e) && !besvartSenere(e.id)) falt.set(e.id, a);
    for (const f of a.spor === 'forhold' ? u.spor.frist.foresporsler : [])
      if (!foerDagen(a.sendt, f.sendt)) falt.set(f.foresporsel, a);
  }
  for (const e of egne) {
    const a = [...tidligere, ...nye].find(
      (x) => (omfatter(x, e) || paaberoptPaaNyttEtter(x, u, e)) && !senere(x, e)
    );
    if (a) falt.set(e.id, a);
  }

  // OV-U144 punkt 3: påberopes forholdet på nytt, eller varsles det på nytt etter punkt 32.2, faller
  // påberopelsen eller varselet før aksepten bort.
  if (aksepten) {
    const forholdet = [...saken, ...egne].filter((e) => e.spor === 'forhold' && !falt.has(e.id));
    const paaNytt = new Set(forholdet.filter((e) => senere(aksepten, e)));
    const medKrav = [...paaNytt].some((e) => e.erKrav);
    if (paaNytt.size)
      for (const e of forholdet)
        if (!paaNytt.has(e) && (medKrav || !e.erKrav)) falt.set(e.id, aksepten);
  }
  return falt;
}

/**
 * Forholdet er påberopt eller varslet på nytt etter aksepten `a`, så det tidligere falt bort. Da faller
 * også en påberopelse eller et varsel sendt før den bort når det legges til (OV-U143, OV-U144 punkt 3).
 */
function paaberoptPaaNyttEtter(a: Avslutning, u: Utledning, e: Sporelement): boolean {
  if (a.art !== 'aksept' || e.spor !== 'forhold') return false;
  const { forhold } = u.bortfalt;
  const falt = e.erKrav ? kraveneI(forhold) : [...kraveneI(forhold), ...varsleneI(forhold)];
  return falt.some((x) => u.bortfall[x.id].utsagn === a.utsagn);
}

const gjelder = (s: Svar, id: string): boolean =>
  s.gjelder === id || s.standpunkter.some((p) => 'gjelder' in p && p.gjelder === id);

/** Det som er falt bort i sporet, og det som står. */
export const beggeDelene = (
  { bortfalt, spor }: Pick<Utledning, 'bortfalt' | 'spor'>,
  n: Spor
): Sporutledning[] => [bortfalt[n], spor[n]];

/** Alle kravene i rekken i sporet, også de som er falt bort. */
export const alleKravene = (u: Utledning, spor: Spor): Krav[] =>
  beggeDelene(u, spor).flatMap((s) => s.krav);

/** Kravene i sporet, også dem utenfor rekken (OV-U102). */
export const kraveneI = (s: Sporutledning): Krav[] => [...s.krav, ...s.kravUtenforRekken];

/** `alleKravene`, og kravene utenfor rekken. */
export const alleKraveneMedEldre = (u: Utledning, spor: Spor): Krav[] =>
  beggeDelene(u, spor).flatMap(kraveneI);

/** Varselet i sporet med id-en, også når det er falt bort: et krav som står, kan vise til det. */
export const varseletMedId = (u: Utledning, spor: Spor, id: string): LestVarsel | undefined =>
  beggeDelene(u, spor)
    .flatMap(varsleneI)
    .find((v) => v.id === id);

/** Totalentreprenøren har trukket påberopelsen og ikke påberopt forholdet på nytt. */
export const paaberopelsenErTrukket = (u: Utledning): boolean =>
  bortfalletISporet(u, 'forhold')?.art === 'trekk';

/** Totalentreprenøren har trukket kravet i sporet for seg, ikke påberopelsen, og ikke sendt et nytt. */
export const kravetErTrukketForSeg = (u: Utledning, spor: Kravspor): boolean =>
  bortfalletISporet(u, spor)?.spor === spor;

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
 * enighetene fylles inn i hver del etterpå (`fyllSporene`).
 */
export function del(
  s: Sporutledning,
  falt: ReadonlyMap<string, unknown>
): { staar: Sporutledning; bortfalt: Sporutledning } {
  const velg = (med: boolean): Sporutledning => {
    const ja = (id: string) => falt.has(id) === med;
    return {
      ...s,
      krav: s.krav.filter((k) => ja(k.id)),
      kravUtenforRekken: s.kravUtenforRekken.filter((k) => ja(k.id)),
      svar: s.svar.filter((x) => ja(x.gjelder)),
      svarUtenforRekken: s.svarUtenforRekken.filter((x) => ja(x.gjelder)),
      svarPaaVarsler: s.svarPaaVarsler.filter((x) => ja(x.gjelder)),
      varsler: {},
      kravpostvarsler: [],
      tidligereVarsler: [],
      foresporsler: [],
    };
  };
  return { staar: velg(false), bortfalt: velg(true) };
}
