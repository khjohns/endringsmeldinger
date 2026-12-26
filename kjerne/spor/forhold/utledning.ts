/**
 * Utledningen i forholdssporet: virkningen av svaret på forholdet, endringsordren etter § 31.3,
 * TEs opplysninger om datoen og lesereglene i 4.2 som er forholdets egne
 * (`KONTROLLER_I_FORHOLDET`, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`, #1783).
 */

import { dokumenterI, registrertDato } from '../../format/leser.ts';
import { prinsipalt, standpunktet } from '../../frosset/byggeklosser.ts';
import { enighetenOm } from '../../utledning/aksepten.ts';
import { datoenDetBleSendt } from '../../utledning/dagene.ts';
import { varseletFoerBrevet } from '../../utledning/varslene.ts';
import type {
  Bakover,
  Datoopplysning,
  Element,
  Sporskontroller,
  Sporutledning,
  Svarberegning,
  Ugyldig,
  Utledning,
  Utsagn,
  Varselendring,
} from '../../utledning/typer.ts';
import type {
  Dokument,
  Domenehendelse,
  Krav,
  OppgittDatofelt,
  Spor,
  Svar,
  VarselIPaaberopelsen,
} from '../../typer.ts';
import {
  datoenIPaaberopelsen,
  innholdIForholdet,
  kjenteVarsler,
  type KjentVarsel,
  stedet,
  varsleneEtter,
} from './format.ts';
import { endringsordrenI, forholdetErAvklart, preklusjonPaaberopt } from './frysing.ts';

/** Kontrollene i forholdet, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`. */
export const KONTROLLER_I_FORHOLDET = {
  kravet: () => null,
  kravene: () => {},
  svaret: () => {},
  // VS-U96 punkt 38: forholdet har ikke noe varsel som besvares bare i kravet.
  svaretBarePaaVarselet: (s, _, ugyldig) =>
    ugyldig(s.id, 'svaret på påberopelsen kan ikke gjelde bare varselet'),
  leserDatoen: true,
  // Et frafall av pålegget kan TE ikke godta (GR-U9), så det står ikke som et svar som ikke
  // er godtatt. Unntaket gjelder bare forholdet (arbeidsvalget 20.10 i #1050).
  svaretKanGodtas: (u) => !u.frafalt,
  saken: () => {},
} satisfies Sporskontroller;

/**
 * Hvorfor varslene påberopelsen viser til, ikke kan leses, eller `null`: varselet er brevet selv,
 * eller et varsel eller et krav i et tidligere brev fra løsningen, med datoen det hadde (VS-U146,
 * #3524). `foer` er saken før brevet. Et varsel i et dokument prøves av `avvikIHenvisningene`.
 */
export function avvikIVarslene(d: Dokument, foer: Utledning): string | null {
  const bytter = d.utsagn.filter((x) => x.art === 'bytte_av_varsel');
  const kravene = new Map(
    brevene(foer)
      .flatMap((b) => b.krav)
      .map((k) => [k.id, k])
  );
  const etterByttet: VarselIPaaberopelsen[][] = [];
  for (const { poster, fra, til } of bytter)
    for (const id of poster) {
      const varslene = varsleneEtter(kravene.get(id) ?? {}, brevene(foer));
      if (!varslene.some((v) => v.id === fra))
        return `byttet gjelder varselet ${fra}, som påberopelsen ${id} ikke bygger på`;
      if (til.some((v) => v.id === fra))
        return `byttet av varselet ${fra} er til det samme varselet`;
      etterByttet.push([...varslene.filter((v) => v.id !== fra), ...til]);
    }
  for (const x of d.utsagn) {
    if (x.art !== 'retting_av_varseldato') continue;
    const henvisning = varsleneISaken(foer).get(x.varsel)?.varsel.henvisning;
    if (!henvisning || !('dokument' in henvisning) || henvisning.dato !== x.fra)
      return `rettingen gjelder datoen ${x.fra} for varselet ${x.varsel}, som totalentreprenøren ikke har oppgitt for et dokument`;
  }
  for (const varsler of [...d.krav.map((k) => k.varsler ?? []), ...etterByttet]) {
    if (
      new Set(varsler.map((v) => v.id)).size < varsler.length ||
      new Set(varsler.map(stedet)).size < varsler.length
    )
      return 'påberopelsen viser til samme varsel to ganger';
    for (const v of varsler) {
      if ('dokument' in v.henvisning) continue;
      const dato = v.henvisning.hendelse === d.id ? registrertDato(d) : datoenForVarselet(v, foer);
      if (dato === undefined)
        return `påberopelsen viser til varselet ${v.id}, som ikke står i et tidligere brev i saken`;
      if (dato !== v.henvisning.dato)
        return `påberopelsen viser til varselet ${v.id} med datoen ${v.henvisning.dato}, men varselet er sendt ${dato}`;
    }
  }
  return null;
}

/** Datoen varselet i et tidligere brev har, eller `undefined` når varselet ikke står der. */
function datoenForVarselet(v: VarselIPaaberopelsen, foer: Utledning): string | undefined {
  const varselet = elementetMedVarselet(v, foer);
  return varselet && datoenDetBleSendt(foer, varselet);
}

/**
 * Varselutsagnet, eller påberopelsen som selv er varselet, i et tidligere brev fra totalentreprenøren.
 * Med `element` er det et varsel etter en annen bestemmelse, eller et krav.
 */
function elementetMedVarselet(
  v: VarselIPaaberopelsen,
  foer: Utledning
): Pick<Krav, 'id' | 'dokument'> | undefined {
  const { henvisning } = v;
  if ('dokument' in henvisning) return undefined;
  for (const d of dokumenterI(foer.journal)) {
    if (d.id !== henvisning.hendelse) continue;
    const { element } = henvisning;
    const varselet =
      element !== undefined
        ? [...d.utsagn.filter((u) => u.art === 'varsel'), ...d.krav].find((x) => x.id === element)
        : varseletEtter322(d, v.id);
    return varselet && { id: varselet.id, dokument: d.id };
  }
  return undefined;
}

/** Varselet etter § 32.2 med ID-en i brevet: et utsagn, eller påberopelsen som selv er varselet. */
const varseletEtter322 = (d: Dokument, id: string): { id: string } | undefined =>
  d.utsagn.find((u) => u.art === 'varsel' && u.hjemmel === '32.2' && u.id === id) ??
  d.krav.find((k) => k.varsler?.some((x) => x.id === id && stedet(x) === d.id));

/** Brevene i saken, i rekkefølgen i journalen. */
export const brevene = (u: Pick<Utledning, 'journal'>): Dokument[] => [...dokumenterI(u.journal)];

/** Varslene påberopelsene i saken bygger på eller har bygget på, etter ID-en (`kjenteVarsler`). */
export const varsleneISaken = (u: Pick<Utledning, 'journal'>): Map<string, KjentVarsel> =>
  kjenteVarsler(brevene(u));

/** Det som er endret i varslene påberopelsen bygger på, fra `foer` til `naa` (VS-U146 punkt 11). */
export function varselendringene(
  foer: readonly VarselIPaaberopelsen[],
  naa: readonly VarselIPaaberopelsen[]
): Varselendring[] {
  const datoene = new Map(naa.map((v) => [v.id, v.henvisning.dato]));
  const byttet = foer.length !== naa.length || foer.some((v) => !datoene.has(v.id));
  const rettet = foer.some((v) => (datoene.get(v.id) ?? v.henvisning.dato) !== v.henvisning.dato);
  return [
    ...(byttet ? (['varselet_byttet'] as const) : []),
    ...(rettet ? (['varseldatoen_rettet'] as const) : []),
  ];
}

/**
 * Varslene påberopelsen `krav` bygger på, det som ble sendt først, først. Samme dag avgjør rekkefølgen i
 * journalen (OV-U104). Et bytte og en rettet dato er med (VS-U146 punkt 11). Et dokument har ingen plass i den når utfallet utledes, så det står foran brevene.
 */
export function varsleneEtterDato(
  u: Utledning,
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): VarselIPaaberopelsen[] {
  const rekken = u.journal.map((h) => h.id);
  const plassen = (v: VarselIPaaberopelsen) =>
    'dokument' in v.henvisning ? -1 : rekken.indexOf(v.henvisning.hendelse);
  return [...varsleneEtter(krav ?? {}, brevene(u))].sort(
    (a, b) => a.henvisning.dato.localeCompare(b.henvisning.dato) || plassen(a) - plassen(b)
  );
}

/**
 * Varselet etter § 32.2 et nytt svar på påberopelsen `krav` gjelder: det av varslene påberopelsen
 * bygger på som ble sendt først (VS-U146 punkt 9 og 12), for den tolkede formen har plass til ett.
 * Står varselet i et dokument, er det ID-en i påberopelsen: dokumentet leses ikke her. Sier påberopelsen det ikke,
 * er det det første i saken. Bare et trekk av påberopelsen tar bort varselet, ikke bortfallet av kravet det står i
 * (VS-U146 punkt 10).
 */
export function varseletForForholdssvaret(
  u: Utledning,
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): string | undefined {
  const varslene = varsleneEtterDato(u, krav)
    .map((v) => elementetMedVarselet(v, u)?.id ?? v.id)
    .filter((id) => u.bortfall[id]?.art !== 'trekk' || u.bortfall[id].spor !== 'forhold');
  return varslene[0] ?? varseletFoerBrevet(u, '32.2');
}

/** Det totalentreprenøren viser til i et brev i saken, eller `null` når det ikke er et varsel eller et krav. */
export function varseletIBrevet(
  u: Utledning,
  id: string
): (VarselIPaaberopelsen['henvisning'] & { id?: string }) | null {
  for (const d of dokumenterI(u.journal)) {
    if (d.avsender !== 'TE') continue;
    const dato = registrertDato(d);
    const eget = d.krav.find((k) => k.id === id)?.varsler?.find((v) => stedet(v) === d.id)?.id;
    const etter322 = eget ?? (varseletEtter322(d, id) && id);
    if (etter322 !== undefined) return { id: etter322, hendelse: d.id, dato };
    if (d.krav.some((k) => k.id === id) || d.utsagn.some((x) => x.art === 'varsel' && x.id === id))
      return { hendelse: d.id, dato, element: id };
  }
  return null;
}

/**
 * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): en korrigering viser bakover
 * til grunnlagskravet eller en tidligere korrigering, som har opplysningen den endrer.
 */
export function kontrollerKorrigeringene(
  korrigeringer: readonly Utsagn<'korrigering'>[],
  kravMedUten: Map<string, Krav>,
  elementer: Record<string, Element>,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const x of korrigeringer) {
    const maal = elementer[x.gjelder];
    const kanGjelde = kravMedUten.get(x.gjelder)?.spor === 'forhold' || maal?.art === 'korrigering';
    if (!maal || !kanGjelde || !bakover(x.id, x.gjelder))
      ugyldig(x.id, 'korrigeringen viser ikke til et grunnlagskrav eller en korrigering før den');
  }
}

/**
 * TEs opplysninger om datoen etter VS-U26 (`Datoopplysning`), i rekkefølgen i journalen: hver
 * versjon av grunnlagskravet som oppgir en annen dato enn TEs siste opplysning, og
 * hver korrigering (punkt 10 i samlevedtaket for retting av sendt brev, MM-U59).
 */
export function opplysningerOmDatoen(
  journal: readonly Domenehendelse[],
  forholdskrav: readonly Krav[],
  korrigeringer: readonly Utsagn<'korrigering'>[]
): Datoopplysning[] {
  const krav = new Set(forholdskrav.map((k) => k.id));
  const korr = new Set(korrigeringer.map((k) => k.id));
  const ut: Datoopplysning[] = [];
  for (const h of journal) {
    if (h.art !== 'dokument') continue;
    for (const k of h.dokument.krav) {
      if (!krav.has(k.id)) continue;
      const oppgitt = datoenIPaaberopelsen(innholdIForholdet(k));
      const siste = ut.at(-1);
      if (!oppgitt || (siste?.felt === oppgitt.felt && siste.dato === oppgitt.dato)) continue;
      ut.push({ id: k.id, dokument: h.dokument.id, ...oppgitt, korrigering: false });
    }
    for (const u of h.dokument.utsagn)
      if (u.art === 'korrigering' && korr.has(u.id))
        ut.push({
          id: u.id,
          dokument: h.dokument.id,
          felt: u.felt,
          dato: u.dato,
          korrigering: true,
        });
  }
  return ut;
}

/**
 * TEs siste opplysning om datoen (punkt 10 i samlevedtaket for retting av sendt brev, MM-U59), eller
 * `null` når TE ikke har oppgitt den. Med `felt` bare når den siste opplysningen er i det feltet: en
 * korrigering kan også rette hva datoen gjelder (`kontrollerKorrigering`).
 */
export function sisteDatoopplysning(
  u: Pick<Utledning, 'datoopplysninger'>,
  felt?: OppgittDatofelt
): Datoopplysning | null {
  const siste = u.datoopplysninger.at(-1) ?? null;
  return felt === undefined || siste?.felt === felt ? siste : null;
}

/**
 * GR-U3, GR-U9: svaret frafaller pålegget etter § 32.3 c, og frafallet er svarets
 * prinsipale standpunkt. Kommandoene avviser et frafall sammen med en påberopelse
 * etter § 32.2 som har virkning (#235), så et svar fra appen som frafaller, har alltid
 * frafallet prinsipalt (#562).
 */
export const frafaller = (s: Svar): boolean =>
  prinsipalt(s.beslutningsgrunnlag.virkninger)?.art === 'forhold' &&
  standpunktet(s, 'forhold')?.resultat === 'paalegg_frafalt';

/** HF-U35 punkt 9, HF-U37: svaret avslår forholdet, også subsidiært til en påberopt preklusjon. */
export const avslaarForholdet = (s: Svar): boolean =>
  standpunktet(s, 'forhold')?.resultat === 'avslaatt';

/**
 * Svaret på forholdet TE har godtatt med virkning nå, eller `null`: det gjeldende svaret, eller
 * byggherrens siste avslag, også etter en ny versjon av påberopelsen (KA-U92). En enighet om et
 * svar byggherren senere har erstattet, gjelder ikke det nye (OV-U112).
 */
function godtattForholdssvar(forhold: Sporutledning): Svar | null {
  const { gjeldendeSvar, sisteSvar } = forhold;
  if (!sisteSvar || !(gjeldendeSvar || avslaarForholdet(sisteSvar))) return null;
  return enighetenOm(forhold, sisteSvar)?.aksept ? sisteSvar : null;
}

/**
 * Virkningen av svaret på forholdet (`alleSvar` er også svarene som er falt bort): om forholdet er avklart, avvist eller frafalt, om TE har
 * godtatt en påberopt preklusjon, og om svaret er en endringsordre.
 */
export function forholdssvaretsVirkning(
  spor: Record<Spor, Sporutledning>,
  alleSvar: readonly Svar[],
  svar: Record<string, Svarberegning>
): Pick<
  Utledning,
  'forholdAvklart' | 'forholdAvvist' | 'preklusjonGodtatt' | 'endringsordre' | 'frafalt'
> {
  const gSvar = spor.forhold.gjeldendeSvar;
  const gBrev = gSvar ? svar[gSvar.id] : null;
  const godtatt = godtattForholdssvar(spor.forhold);
  // GR-U23: venter en ny påberopelsesversjon på svar etter et frafall, er forholdet avklart
  // ved frafallet til byggherren svarer. Det siste svaret leses, så et frafall byggherren
  // senere har revidert til avslag, avklarer ikke (MM-U34 punkt 7).
  const { sisteSvar } = spor.forhold;
  const venterEtterFrafall =
    gSvar === null &&
    spor.forhold.gjeldendeKrav !== null &&
    sisteSvar !== null &&
    frafaller(sisteSvar);
  return {
    // Utledet av standpunktene i brevet om forholdet, som også er innholdet i en
    // enighet om det (KA-U10, MM-U11, MM-U50).
    forholdAvklart:
      venterEtterFrafall ||
      (gBrev !== null && forholdetErAvklart(gBrev.svar, gBrev.svar.beslutningsgrunnlag)),
    // HF-U35 punkt 9, KA-U92: TE har godtatt byggherrens siste svar, og det avslår forholdet.
    forholdAvvist: godtatt !== null && avslaarForholdet(godtatt),
    // HF-U35 punkt 10 (svar 6 B), MM-U13: TE har godtatt et svar som prinsipalt påberoper
    // preklusjon etter § 32.2.
    preklusjonGodtatt:
      godtatt !== null && preklusjonPaaberopt(godtatt, godtatt.beslutningsgrunnlag),
    // GR-U12: om § 32.2 gjaldt, er frosset i brevet. Dagens regelsett vurderer det
    // ikke på nytt (MM-U9), og det avhenger ikke av om brevet sier noe om varslingen.
    // § 31.3: et brev sendt i appen oppfyller den, fordi appen lager brevet (#310).
    // EO-U12, KA-U93: en ny påberopelse eller et nytt svar tar ikke bort endringsordren.
    // GR-U46: det er den første som står.
    endringsordre: endringsordrenI(alleSvar)?.id ?? null,
    // GR-U3, GR-U9: frafallet er byggherrens standpunkt, uavhengig av hva TE har sagt.
    frafalt: venterEtterFrafall || (gSvar !== null && frafaller(gSvar)),
  };
}

/**
 * EO-U49 punkt 19: forholdet i saken er ikke besvart, eller det gjeldende svaret avslår det. Da
 * sier endringsordren uttrykkelig at byggherren er enig i forholdet. Et frafall er et svar, også
 * mens en ny versjon av påberopelsen venter på svar (GR-U41 punkt 3, svar A 16.12 i #2999).
 */
export function forholdetErIkkeBesvartEllerAvslaatt(u: Utledning): boolean {
  const g = u.spor.forhold.gjeldendeSvar;
  if (g === null) return !u.frafalt;
  return avslaarForholdet(g);
}

/**
 * EO-U49 punkt 19, EO-U22: forholdet totalentreprenøren påberoper, er en endring. En sak om svikt
 * eller et annet forhold som ikke er en endring, får den faste teksten (EO-U47), som nevner
 * sporene endringsordren har poster for.
 */
export function forholdetErEnEndring(u: Utledning): boolean {
  const krav = u.spor.forhold.gjeldendeKrav;
  return krav !== null && innholdIForholdet(krav).hovedkategori === 'endring';
}
