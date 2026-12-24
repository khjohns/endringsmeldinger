/**
 * Det som faller bort når totalentreprenøren trekker et krav eller påberopelsen, eller godtar
 * byggherrens avslag på forholdet (OV-U144, OV-U146). Det som er falt bort, står i
 * `Utledning.bortfalt` og ikke i `Utledning.spor`, så reglene leser et nytt krav som i en ny sak.
 */

import { dagenSendt, dokumenterI, erRegistrert, foerDagen } from '../format/leser.ts';
import { avslaarForholdet, godtattAvslag } from '../spor/forhold/utledning.ts';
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
import { datoenDetBleSendt } from './dagene.ts';
import type { SakenPaaDagen } from './rettingen.ts';
import type { Avslutning, Bortfall, LestVarsel, Sporutledning, Utledning } from './typer.ts';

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

/** Den siste aksepten av et avslag på forholdet, når forholdet er avvist (`forholdAvvist`). */
function akseptenAvAvslaget(u: Utledning): Avslutning | null {
  const { forhold } = u.spor;
  if (!u.forholdAvvist) return null;
  const enighet = godtattAvslag(
    forhold,
    new Map([...dokumenterI(u.journal)].map((d) => [d.id, d]))
  );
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

/** Forholdet er varslet på nytt etter punkt 32.2 etter at totalentreprenøren godtok avslaget på det. */
export function varsletPaaNytt(saken: Utledning): boolean {
  const aksepten = akseptenAvAvslaget(saken);
  const varselet = saken.spor.forhold.varsler['32.2'];
  return !!aksepten && !!varselet && foerDagen(aksepten.sendt, datoenDetBleSendt(saken, varselet));
}

/** Dokumentet er sendt fra løsningen etter dokumentet `foer`, også når det er samme dag. */
export function sendtEtter(u: Pick<Utledning, 'journal'>, foer: string, dokument: string): boolean {
  const dokumentene = [...dokumenterI(u.journal)];
  const plassen = (id: string) => dokumentene.findIndex((d) => d.id === id);
  const [plass, foerste] = [plassen(dokument), plassen(foer)];
  return foerste >= 0 && plass > foerste && !erRegistrert(dokumentene[plass].opplysninger);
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
): Map<string, Omit<Bortfall, 'versjon'>> {
  const falt = new Map<string, Omit<Bortfall, 'versjon'>>();
  const bort = (id: string, a: Avslutning, fra = a.sendt) => falt.set(id, { ...a, fra });
  const gjeldende = nye.find((a) => a.art === 'aksept') ?? akseptenAvAvslaget(u);
  if (!nye.length && !tidligere.length && !gjeldende) return falt;
  const lagtTil = erRegistrert(d.opplysninger);
  const egne = elementeneI(d).filter((e) => harVirkning(e.id));
  const dagenFor = (e: Pick<Sporelement, 'id' | 'dokument'>) =>
    e.dokument === d.id ? dagenSendt(e, d) : datoenDetBleSendt(u, e);
  /** Elementet er sendt en senere dag enn `a`, eller etter `a` fra løsningen. */
  const senere = (a: Avslutning, e: Pick<Sporelement, 'id' | 'dokument'>): boolean => {
    const iBrevet = e.dokument === d.id;
    if (iBrevet ? !lagtTil : sendtEtter(u, a.dokument, e.dokument)) return true;
    const dag = dagenFor(e);
    const med = iBrevet ? [e.id, a.utsagn] : [a.utsagn, e.id];
    return foerDagen(a.sendt, dag, () => lagtTil && samme(med[0], med[1]));
  };

  const saken = elementene(u);
  const svarene = KRAVSPOR.flatMap((n) => {
    const s = u.spor[n];
    return [...svareneI(s), ...s.svarPaaVarsler];
  });
  for (const a of nye) {
    const besvartSenere = (id: string) => svarene.some((s) => svaretGjelder(s, id) && senere(a, s));
    for (const e of saken)
      if (omfatter(a, e) && !senere(a, e) && !besvartSenere(e.id)) bort(e.id, a);
    for (const f of a.spor === 'forhold' ? u.spor.frist.foresporsler : [])
      if (!foerDagen(a.sendt, f.sendt)) bort(f.foresporsel, a);
  }
  for (const e of egne) {
    const a = [...tidligere, ...nye].find((x) => omfatter(x, e) && !senere(x, e));
    if (a) bort(e.id, a);
  }

  // OV-U144 punkt 3: påberopes forholdet på nytt, eller varsles det på nytt etter punkt 32.2, faller
  // påberopelsen eller varselet før aksepten bort, også når det legges til etterpå (OV-U143).
  for (const aksepten of [
    ...tidligere.filter((a) => tattOppIgjen(u, a)),
    ...(gjeldende ? [gjeldende] : []),
  ]) {
    const forholdet = [...saken, ...egne].filter((e) => e.spor === 'forhold' && !falt.has(e.id));
    const paaNytt = new Set(forholdet.filter((e) => senere(aksepten, e)));
    const foerst = (nye: readonly Sporelement[]) => nye.map(dagenFor).sort()[0];
    for (const e of forholdet) {
      const nye = [...paaNytt].filter((x) => x.erKrav || !e.erKrav);
      if (nye.length && !paaNytt.has(e)) bort(e.id, aksepten, foerst(nye));
    }
  }
  return falt;
}

/** Forholdet er påberopt eller varslet på nytt etter aksepten `a`, så det før den er falt bort. */
const tattOppIgjen = ({ bortfalt, bortfall }: Utledning, a: Avslutning): boolean =>
  a.art === 'aksept' &&
  [...kraveneI(bortfalt.forhold), ...varsleneI(bortfalt.forhold)].some(
    (x) => bortfall[x.id].utsagn === a.utsagn
  );

/** Svaret eller et standpunkt i det gjelder elementet `id`. */
export const svaretGjelder = (s: Svar, id: string): boolean =>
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

/** Svarene på kravene i sporet, også dem utenfor rekken (OV-U103). */
export const svareneI = (s: Sporutledning): Svar[] => [...s.svar, ...s.svarUtenforRekken];

/** `alleKravene`, og kravene utenfor rekken. */
export const alleKraveneMedEldre = (u: Utledning, spor: Spor): Krav[] =>
  beggeDelene(u, spor).flatMap(kraveneI);

/** OV-U144: det med bortfallet `falt` sto på dagen `dag`, eller står nå uten dag. */
export const stoPaaDagen = (falt: Pick<Bortfall, 'fra'> | undefined, dag: string | null): boolean =>
  falt === undefined || foerDagen(dag, falt.fra);

/**
 * OV-U123 punkt 13 og 16: det med bortfallet `falt` kunne besvares i et brev lagt til, sendt på dagen
 * `dag`. Falt det bort samme dag, er rekkefølgen ukjent, og brevet er ikke sendt etterpå. Et brev fra
 * løsningen (`dag` er `null`) er sendt etter bortfallet.
 */
export const kunneBesvares = (
  falt: Pick<Bortfall, 'fra'> | undefined,
  dag: string | null
): boolean => falt === undefined || (dag !== null && !foerDagen(falt.fra, dag));

/** Varselet i sporet med id-en, også når det er falt bort: et krav som står, kan vise til det. */
export const varseletMedId = (u: Utledning, spor: Spor, id: string): LestVarsel | undefined =>
  beggeDelene(u, spor)
    .flatMap(varsleneI)
    .find((v) => v.id === id);

/** Totalentreprenøren har trukket påberopelsen og ikke påberopt forholdet på nytt. */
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
