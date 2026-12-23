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
  KRAVSPOR,
  SPOR,
  type Spor,
  type Svar,
  VARSELSPOR,
} from '../typer.ts';
import { enighetenOm } from './aksepten.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import type { Avslutning, Sporutledning, Utledning } from './typer.ts';

/** Et krav eller et varsel i et spor. */
interface Sporelement {
  id: string;
  dokument: string;
  spor: Spor;
  erKrav: boolean;
}

const elementene = (u: Utledning): Sporelement[] =>
  SPOR.flatMap((spor) => {
    const s = u.spor[spor];
    const varsler = [...Object.values(s.varsler), ...s.kravpostvarsler];
    return [
      ...[...s.krav, ...s.kravUtenforRekken].map((k) => ({ k, erKrav: true })),
      ...varsler.flatMap((k) => (k ? [{ k, erKrav: false }] : [])),
    ].map(({ k, erKrav }) => ({ id: k.id, dokument: k.dokument, spor, erKrav }));
  });

const elementeneI = (d: Dokument): Sporelement[] => [
  ...d.krav.map((k) => ({ id: k.id, dokument: d.id, spor: k.spor, erKrav: true })),
  ...d.utsagn.flatMap((x) =>
    x.art === 'varsel'
      ? [{ id: x.id, dokument: d.id, spor: VARSELSPOR[x.hjemmel], erKrav: false }]
      : []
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
  const enighet = sisteSvar && u.forholdAvvist ? enighetenOm(u.spor.forhold, sisteSvar) : null;
  return enighet?.aksept
    ? {
        utsagn: enighet.aksept,
        dokument: enighet.holder,
        sendt: datoenDetBleSendt(u, { id: enighet.aksept, dokument: enighet.holder }),
        art: 'aksept',
        spor: 'forhold',
      }
    : null;
}

/**
 * OV-U144 punkt 3: en påberopelse i et brev sendt på dagen `p.dag`, eller fra løsningen, påberoper
 * forholdet på nytt etter at totalentreprenøren har godtatt avslaget på det.
 */
export function paaberopesPaaNytt({ saken, dag }: SakenPaaDagen): boolean {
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
  for (const a of nye) {
    const svarene = KRAVSPOR.flatMap((n) => {
      const s = u.spor[n];
      return [...s.svar, ...s.svarUtenforRekken, ...s.svarPaaVarsler];
    });
    const besvartSenere = (id: string) => svarene.some((s) => gjelder(s, id) && senere(a, s));
    for (const e of saken)
      if (omfatter(a, e) && !senere(a, e) && !besvartSenere(e.id)) falt.set(e.id, a);
    for (const f of a.spor === 'forhold' ? u.spor.frist.foresporsler : [])
      if (!foerDagen(a.sendt, f.sendt)) falt.set(f.foresporsel, a);
  }
  for (const e of egne) {
    const a = [...tidligere, ...nye].find((x) => omfatter(x, e) && !senere(x, e));
    if (a) falt.set(e.id, a);
  }

  // OV-U144 punkt 3: påberopes forholdet på nytt, eller varsles det på nytt etter punkt 32.2, faller
  // påberopelsen eller varselet før aksepten bort.
  const aksepten = nye.find((a) => a.art === 'aksept') ?? akseptenAvAvslaget(u);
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

const gjelder = (s: Svar, id: string): boolean =>
  s.gjelder === id || s.standpunkter.some((p) => 'gjelder' in p && p.gjelder === id);

/** Alle kravene i rekken i sporet, også de som er falt bort. */
export const alleKravene = (u: Utledning, spor: Spor): Krav[] => [
  ...u.bortfalt[spor].krav,
  ...u.spor[spor].krav,
];

/** Totalentreprenøren har trukket påberopelsen og ikke påberopt forholdet på nytt. */
export const paaberopelsenErTrukket = (u: Utledning): boolean =>
  trekketISporet(u, 'forhold') !== null;

/**
 * Trekket eller aksepten kravet i sporet falt bort ved, når totalentreprenøren ikke har sendt et nytt
 * krav i sporet, ellers `null`.
 */
export function bortfalletISporet(u: Utledning, spor: Spor): Avslutning | null {
  const siste = u.spor[spor].krav.length ? undefined : u.bortfalt[spor].krav.at(-1);
  return siste ? u.bortfall[siste.id] : null;
}

/**
 * Saken slik visningen viser den: det som står, og i en avsluttet sak og etter et trekk av kravet i et
 * spor, det som er falt bort i det (GR-U25, KA-U51 designdelen). Ingen regel leser den, og
 * predikatene for hva partene kan gjøre, leses av saken selv.
 */
export function slikDenVises(u: Utledning): Utledning {
  let vist = VIST.get(u);
  if (!vist) {
    const spor = { ...u.spor };
    for (const n of SPOR) if (visesSomBortfalt(u, n)) spor[n] = u.bortfalt[n];
    vist = { ...u, spor };
    VIST.set(u, vist).set(vist, vist);
  }
  return vist;
}
const VIST = new WeakMap<Utledning, Utledning>();

/** Visningen viser det som er falt bort i sporet (`slikDenVises`). */
export function visesSomBortfalt(u: Utledning, spor: Spor): boolean {
  if (harInnhold(u.spor[spor]) && (spor === 'forhold' || u.spor[spor].krav.length)) return false;
  return (
    harInnhold(u.bortfalt[spor]) &&
    (paaberopelsenErTrukket(u) || u.forholdAvvist || bortfalletISporet(u, spor)?.spor === spor)
  );
}

/** Sporet har et krav eller et varsel. */
export const harInnhold = (s: Sporutledning): boolean =>
  s.krav.length > 0 || Object.keys(s.varsler).length > 0 || s.kravpostvarsler.length > 0;

const trekketISporet = (u: Utledning, spor: Spor): Avslutning | null => {
  const a = bortfalletISporet(u, spor);
  return a?.art === 'trekk' ? a : null;
};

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
      foresporsler: [],
    };
  };
  return { staar: velg(false), bortfalt: velg(true) };
}
