/**
 * Utledningen i forholdssporet: virkningen av svaret på forholdet, endringsordren etter § 31.3,
 * TEs opplysninger om datoen og lesereglene i 4.2 som er forholdets egne
 * (`KONTROLLER_I_FORHOLDET`, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`, #1783).
 */

import { innsigelserAaSvarePaa } from '../../utledning/innsigelser.ts';
import { dokumenterI, registrertDato } from '../../format/leser.ts';
import { standpunktet } from '../../frosset/byggeklosser.ts';
import { enighetenOm } from '../../utledning/aksepten.ts';
import { gjeldendeDokumenter } from '../../utledning/dokumentene.ts';
import { varseletFoerBrevet } from '../../utledning/varslene.ts';
import type {
  Bakover,
  Datoopplysning,
  DokumentISaken,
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
  Varselhjemmel,
  Varselsted,
} from '../../typer.ts';
import {
  rettidighetEtter322,
  datoenIPaaberopelsen,
  innholdIForholdet,
  varseloppslag,
  type KjentVarsel,
  stedet,
  ordnedeVarsler,
  varselkilder,
} from './format.ts';
import { endringsordrenI, forholdetErAvklart, preklusjonPaaberopt } from './frysing.ts';

/** Kontrollene i forholdet, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`. */
export const KONTROLLER_I_FORHOLDET = {
  utledSvar(s, krav, foer) {
    const gjelder = varseletForForholdssvaret(foer, krav) ?? s.gjelder;
    const omVarselet = standpunktet(s, 'rettidighet');
    if (omVarselet) {
      if (omVarselet.gjelder === gjelder) return s;
      // Et enkeltbrev kan være lest uten journalen foran (blant annet ved sending).
      return {
        ...s,
        standpunkter: s.standpunkter.map((p) => (p === omVarselet ? { ...p, gjelder } : p)),
      };
    }
    if (!frafallerInnsigelsen(foer, s.gjelder)) return s;
    return { ...s, standpunkter: [rettidighetEtter322(s.id, gjelder), ...s.standpunkter] };
  },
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

export { avvikIVarslene } from '../../utledning/varselendringer.ts';

/** Brevene i saken, i rekkefølgen i journalen. */
export const brevene = (u: Pick<Utledning, 'journal'>): Dokument[] => [...dokumenterI(u.journal)];

/** Varslene påberopelsene i saken bygger på eller har bygget på, etter ID-en. */
export const varsleneISaken = (u: Pick<Utledning, 'journal'>): Map<string, KjentVarsel> =>
  new Map(
    [...varseloppslag(brevene(u)).kjente].filter(
      (x): x is [string, KjentVarsel] => x[1].varsel.hjemmel === '32.2'
    )
  );

/** Et varsel eller et krav fra totalentreprenøren i saken (`muligeVarsler`). */
export interface MuligVarsel {
  kilde: 'brev' | 'dokument';
  /** Valget slik kommandoen tar det. `valg.varsel` er entydig i lista. */
  valg: { varsel: string } | { varsel: string; dokument: string; dato: string };
  /** Brevet eller dokumentet varselet står i, og det kravet viser til når varselet er brukt. */
  sted: Varselsted;
  dato: string;
  art: 'varsel' | 'krav';
  hjemmel: Varselhjemmel | null;
  /** Sporet for et krav, og for et varsel i et dokument når det er oppgitt. */
  spor: Spor | null;
  /** Hva varselet gjelder, med totalentreprenørens egne ord, når de har sagt det. */
  gjelder: string | null;
}

function* kildeneIBrevet(d: Dokument) {
  if (d.avsender !== 'TE') return;
  const sted = { hendelse: d.id, dato: registrertDato(d) };
  for (const krav of d.krav) {
    const eget = krav.varsler?.find((v) => stedet(v) === d.id);
    yield { sted, krav, id: eget?.id ?? krav.id, hjemmel: eget?.hjemmel ?? null };
  }
  for (const utsagn of d.utsagn)
    if (utsagn.art === 'varsel') yield { sted, utsagn, id: utsagn.id, hjemmel: utsagn.hjemmel };
}

export function kildeIBrev(u: Utledning, id: string, kravbrev?: string) {
  for (const d of dokumenterI(u.journal)) {
    const kilder = [...kildeneIBrevet(d)];
    const kilde = kilder.find((k) => k.id === id || k.krav?.id === id);
    if (kilde) return kilde;
    if (d.id === kravbrev) return kilder.find((k) => k.krav?.spor === 'vederlag') ?? null;
  }
  return null;
}

export function kildeIDokument(
  u: Utledning,
  valg: { dokument: string; varsel: string },
  element?: string
) {
  const dokument = u.dokumentene.find((d) => d.id === valg.dokument);
  const punkt = dokument?.innhold.find(
    (p) => p.varsel_id === (element ?? valg.varsel) && p.avsender === 'TE'
  );
  return dokument && punkt ? { dokument, punkt } : null;
}

function varsleneIEtBrev(d: Dokument): MuligVarsel[] {
  return [...kildeneIBrevet(d)].map(({ sted, id, krav, hjemmel }) => ({
    kilde: 'brev',
    sted: { hendelse: sted.hendelse },
    dato: sted.dato,
    gjelder: null,
    valg: { varsel: id },
    art: hjemmel ? 'varsel' : 'krav',
    hjemmel,
    spor: krav?.spor ?? null,
  }));
}

export const varsleneIDokumentet = (d: DokumentISaken): MuligVarsel[] =>
  d.innhold.flatMap((p) =>
    p.avsender === 'TE' && p.varsel_id !== undefined
      ? [
          {
            kilde: 'dokument' as const,
            valg: { dokument: d.id, varsel: p.varsel_id, dato: d.sendt },
            sted: { dokument: d.id },
            dato: d.sendt,
            art: 'varsel' as const,
            hjemmel: p.hjemmel ?? null,
            spor: p.spor ?? null,
            gjelder: p.gjelder ?? null,
          },
        ]
      : []
  );

/** Varslene og kravene totalentreprenøren har sendt, i de gjeldende dokumentene og i brevene (VS-U146 punkt 10). */
export const muligeVarsler = (u: Utledning): MuligVarsel[] => [
  ...gjeldendeDokumenter(u).flatMap(varsleneIDokumentet),
  ...brevene(u).flatMap(varsleneIEtBrev),
];

/** VS-U170. Ved revisjon eller et tidligere varsel etter 32.2 må TE velge selv. */
export const maaVelgeVarsel = (u: Utledning) =>
  !!u.spor.forhold.gjeldendeKrav || muligeVarsler(u).some((v) => v.hjemmel === '32.2');

type DatertVarsel = { id: string; henvisning: { dato: string | null } };

/** Endringer i varslene påberopelsen eller kravet bygger på (VS-U146 punkt 11). */
export function varselendringene(
  foer: readonly DatertVarsel[],
  naa: readonly DatertVarsel[]
): Varselendring[] {
  const datoene = new Map(naa.map((v) => [v.id, v.henvisning.dato]));
  const byttet = foer.length !== naa.length || foer.some((v) => !datoene.has(v.id));
  const rettet = foer.some((v) => (datoene.get(v.id) ?? v.henvisning.dato) !== v.henvisning.dato);
  return [
    ...(byttet ? (['varselet_byttet'] as const) : []),
    ...(rettet ? (['varseldatoen_rettet'] as const) : []),
  ];
}

export function varsleneEtterDato(
  u: Utledning,
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): VarselIPaaberopelsen[] {
  return ordnedeVarsler(brevene(u), krav);
}

/**
 * Varslene etter § 32.2 et nytt svar på påberopelsen `krav` gjelder (VS-U146 punkt 9 og 12, VS-U166).
 * Står varselet i et dokument, er det ID-en i påberopelsen: dokumentet leses ikke her. Sier påberopelsen det ikke,
 * er det det første i saken. Bare et trekk av påberopelsen tar bort varselet, ikke bortfallet av kravet det står i
 * (VS-U146 punkt 10).
 */
export function varsleneForForholdssvaret(
  u: Utledning,
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): string[] {
  const varslene = varselkilder(brevene(u), krav).filter(
    (id) => u.bortfall[id]?.art !== 'trekk' || u.bortfall[id].spor !== 'forhold'
  );
  if (varslene.length) return varslene;
  const foerste = varseletFoerBrevet(u, '32.2');
  return foerste ? [foerste] : [];
}

/* VS-U146 punkt 12. Et nytt svar uten innsigelsen frafaller den også etter retting av varselet. */
export const frafallerInnsigelsen = (u: Utledning, gjelder: string) =>
  innsigelserAaSvarePaa(u, 'forhold', gjelder).length > 0;

export function varseletForForholdssvaret(
  u: Utledning,
  krav: Pick<Krav, 'id' | 'varsler'> | null | undefined
): string | undefined {
  return varsleneForForholdssvaret(u, krav)[0];
}

/** Det totalentreprenøren viser til i et brev i saken, eller `null` når det ikke er et varsel eller et krav. */
export function varseletIBrevet(
  u: Utledning,
  id: string
): (VarselIPaaberopelsen['henvisning'] & { id?: string }) | null {
  const kilde = kildeIBrev(u, id);
  if (!kilde) return null;
  return kilde.hjemmel === '32.2'
    ? { ...kilde.sted, id: kilde.id }
    : { ...kilde.sted, element: id };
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
 * GR-U3, GR-U9 og VS-U167. Bare et prinsipalt frafall etter § 32.3 c avklarer forholdet.
 */
export const frafaller = (s: Svar): boolean =>
  !preklusjonPaaberopt(s) && standpunktet(s, 'forhold')?.resultat === 'paalegg_frafalt';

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
    forholdAvklart: venterEtterFrafall || (gBrev !== null && forholdetErAvklart(gBrev.svar)),
    // HF-U35 punkt 9, KA-U92: TE har godtatt byggherrens siste svar, og det avslår forholdet.
    forholdAvvist: godtatt !== null && avslaarForholdet(godtatt),
    // HF-U35 punkt 10 (svar 6 B), MM-U13: TE har godtatt et svar som prinsipalt påberoper
    // preklusjon etter § 32.2.
    preklusjonGodtatt: godtatt !== null && preklusjonPaaberopt(godtatt),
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
