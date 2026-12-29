/**
 * Begrepene i kjernen (modellforslaget, avsnitt 2, og domenetabellen): dokument,
 * krav, svar med standpunkter, andre utsagn med `gjelder` og `erstatter`, brevets
 * beslutningsgrunnlag og enighetsgrunnlaget. Lagringsformatet står i `format.ts`
 * (B-10, #273).
 */

import type {
  Fristresultat,
  Forholdsresultat,
  Vederlagsresultat,
  Saerskilt,
} from './regler/typer.ts';

export type Spor = 'forhold' | 'vederlag' | 'frist';
export type Part = 'TE' | 'BH';

/** Sakstypen for en KOE-sak (KT-U12, arbeidsvalget 15.12 i #2996). */
export const KRAV_OM_ENDRINGSORDRE = 'krav_om_endringsordre' as const;
/** Sakstypen for en EO-sak, der byggherren utsteder endringsordren (EO-U49 punkt 1). */
export const ENDRINGSORDRE = 'endringsordre' as const;
/** Sakstypene kjernen har regler for, hver med sin modul i `sakstyper/register.ts` (#2997). */
export const SAKSTYPENE = [KRAV_OM_ENDRINGSORDRE, ENDRINGSORDRE] as const;
export type Sakstype = (typeof SAKSTYPENE)[number];

/**
 * Artene av relasjon en henvisningsrad kan ha (#2998). Arten leses fra saken raden står i, mot
 * saken handlingen ble gjort i: `inngaar_i_endringsordre` er at saken inngår i endringsordren i
 * den andre saken (EO-U49 punkt 6 og 7), og `bestridt_i_krav_om_endringsordre` at KOE-en i den
 * andre saken bestrider utsagn i endringsordren i denne (EO-U54, EO-U55, #3175). Basen har samme
 * liste i `koe.relasjonsart`.
 */
export const RELASJONSARTER = [
  'inngaar_i_endringsordre',
  'bestridt_i_krav_om_endringsordre',
] as const;
export type Relasjonsart = (typeof RELASJONSARTER)[number];

/**
 * Henvisningsraden: en handling i en annen sak har virkning i denne (punkt 2 i anbefalingen
 * 12.12 i #1423). Den er ikke et brev og ikke et utsagn fra parten.
 */
export interface Henvisning {
  art: Relasjonsart;
  /** Saken handlingen ble gjort i. */
  fraSak: string;
  /** Raden i den saken som ga henvisningen. */
  fraHendelse: string;
  /** Utsagnene i endringsordren i denne saken som KOE-en bestrider (`bestridt_i_krav_om_endringsordre`). */
  utsagn?: string[];
}

/**
 * Gruppen en bestridelse virker og oppheves i (EO-U59 regel 6, BM-7): de tre vederlagsgruppene i
 * EO-U49 punkt 23 og fristen. Rigg og drift i forlenget byggetid er ikke i kravformatet ennå
 * (#1724), så kjernen kjenner bare vederlagsjusteringen og produktiviteten av de tre.
 */
export type Bestridelsesgruppe = 'vederlagsjustering' | 'produktivitet' | 'frist';

/**
 * Et utsagn i endringsordren som KOE-en bestrider, med sporet og den særskilte posten utsagnet
 * gjelder, avgjort av kjernen da bestridelsen ble sendt og frosset med brevet (DM-06).
 */
export interface BestridtUtsagn {
  id: string;
  spor: Kravspor;
  saerskilt?: 'produktivitet';
  /**
   * Postene som gjelder til et nytt oppgjør erstatter dem (EO-U73 ledd 1): posten selv, eller for
   * et avslag postene det lot stå. Mangler når avslaget gjelder et krav som aldri ga noen post.
   */
  staar?: StaaendePost[];
}

/** En post som står, slik den var da bestridelsen ble sendt, med navnet og koden til endringsordren. */
export type StaaendePost = { id: string; navn: string; endringsordre: string } & (
  | Pick<
      Extract<Endringsordrepost, { spor: 'vederlag' }>,
      'spor' | 'oppgjoersform' | 'justert' | 'beloep' | 'fradrag'
    >
  | Pick<Extract<Endringsordrepost, { spor: 'frist' }>, 'spor' | 'frister'>
);

/**
 * Sakens kode i kontrakten og løpenummeret for koden i prosjektet (LV-U44, LV-U46): koden
 * saken har, eller den sakens første brev fra løsningen gir den. Lagret i sakens metadata.
 */
export interface Sakskode {
  kode: 'koe' | 'eo';
  loepenummer: number;
}
/**
 * Typen korrespondanse sendt utenfor løsningen (OV-U79, D1 A i #1497). Navnene er fra kapittel D
 * i kontraktsgrunnlaget. `notat` er «notat eller annet dokument».
 */
export const KORRESPONDANSETYPER = ['brev', 'e_post', 'moetereferat', 'notat'] as const;
export type Korrespondansetype = (typeof KORRESPONDANSETYPER)[number];
/** Hvordan et brev sendt utenfor løsningen ble sendt (OV-U79). Bare typen brev har den. */
export const SENDEMAATER = ['post', 'pdf_e_post', 'prosjekthotell', 'annen_maate'] as const;
export type Sendemaate = (typeof SENDEMAATER)[number];
export const SPOR: readonly Spor[] = ['forhold', 'vederlag', 'frist'];
export const KRAVSPOR = ['vederlag', 'frist'] as const;
export type Kravspor = (typeof KRAVSPOR)[number];
/**
 * Siste gren der hvert spor, hver standpunktsart eller hver oppgjørsform har sin egen gren.
 * Argumentet har typen `never`, så en verdi ingen gren har tatt stilling til, gir en typefeil (#1781).
 */
export function utenGren(verdi: never): never {
  throw new Error(`Kjernen har ingen gren for ${JSON.stringify(verdi)}`);
}

/**
 * Sporet er et kravspor (`KRAVSPOR`), ikke forholdet. En gren som skiller forholdet fra
 * kravsporene, spør her, så et nytt spor gir en typefeil her og ikke faller i en av grenene (#2997).
 */
export function erKravspor(spor: Spor): spor is Kravspor {
  switch (spor) {
    case 'forhold':
      return false;
    case 'vederlag':
    case 'frist':
      return true;
    default:
      return utenGren(spor);
  }
}

/**
 * Hjemlene byggherren kan påberope i et standpunkt om rettidighet. Etter § 34.3.3 og § 34.4
 * gjelder standpunktet en kravpost (KA-U64, VS-U56).
 */
export type Hjemmel = '32.2' | '33.4' | '33.6.2' | '34.1.2' | '34.1.3' | Kravpostvarselhjemmel;

/** Hjemlene for en innsigelse et senere svar leses med: også § 33.6.1 mot antall dager (VS-U96 punkt 2). */
export type Innsigelseshjemmel = Hjemmel | '33.6.1';

/**
 * TEs eget varsel: om fristforlengelse etter § 33.4, om vederlagsjustering etter § 34.1.2
 * (OV-U5), og det særskilte varselet etter § 34.1.3 tredje ledd for kravet etter annet ledd,
 * som etter OV-U25 er det eneste særskilte varselet. Varselet etter § 32.2 i forholdet er
 * påberopelsen.
 * Varslene etter § 34.3.3 første ledd og § 34.4 gjelder kravpostene (`Kravpostvarselhjemmel`).
 */
export type Varselhjemmel = '32.2' | '33.4' | '34.1.2' | '34.1.3' | Kravpostvarselhjemmel;
/**
 * VS-U48, VS-U52: varselet om justering av enhetsprisene etter § 34.3.3 første ledd og varselet
 * før regningsarbeid etter § 34.4. Saken kan ha flere av dem, og løsningen leser ikke av
 * beskrivelsen hvilket arbeid de gjelder (VS-U87 punkt 27).
 */
export type Kravpostvarselhjemmel = '34.3.3' | '34.4';
export const erKravpostvarselhjemmel = (
  hjemmel: Innsigelseshjemmel
): hjemmel is Kravpostvarselhjemmel => hjemmel === '34.3.3' || hjemmel === '34.4';
/** Varslene i vederlaget byggherren kan svare på når de står alene (VS-U87 punkt 30–32). */
export type Vederlagsvarselhjemmel = '34.1.2' | '34.1.3' | Kravpostvarselhjemmel;
export const erVederlagsvarselhjemmel = (hjemmel: Hjemmel): hjemmel is Vederlagsvarselhjemmel =>
  hjemmel === '34.1.2' || hjemmel === '34.1.3' || erKravpostvarselhjemmel(hjemmel);
/** VS-U146 punkt 8 og 16. Ett kravbrev kan varsle etter flere bestemmelser. */
export type Fristvarselhjemmel = '33.4' | '33.6.1' | '33.6.2';
export type SvarbarVarselhjemmel = Fristvarselhjemmel | Vederlagsvarselhjemmel;
export const erFristvarselhjemmel = (h: Innsigelseshjemmel): h is Fristvarselhjemmel =>
  h === '33.4' || h === '33.6.1' || h === '33.6.2';
export const erSvarbarVarselhjemmel = (
  hjemmel: Innsigelseshjemmel
): hjemmel is SvarbarVarselhjemmel =>
  erFristvarselhjemmel(hjemmel) || erVederlagsvarselhjemmel(hjemmel);
/** Varslene TE kan sende fra løsningen. Fra løsningen er påberopelsen varselet etter § 32.2 (GR-U31). */
export type Kravvarselhjemmel = Exclude<Varselhjemmel, '32.2'>;
export const VARSELSPOR = {
  '32.2': 'forhold',
  '33.4': 'frist',
  '34.1.2': 'vederlag',
  '34.1.3': 'vederlag',
  '34.3.3': 'vederlag',
  '34.4': 'vederlag',
} as const satisfies Record<Varselhjemmel, Spor>;
export const erVarselhjemmel = (hjemmel: Hjemmel | Varselhjemmel): hjemmel is Varselhjemmel =>
  hjemmel in VARSELSPOR;

/**
 * Byggherrens standpunkter i ett svar. Standpunktene gjelder kravet svaret
 * gjelder, unntatt rettidigheten, som `gjelder` et varsel, kravversjonen
 * varselet er utledet av (MM-U1), eller kravposten varselet er for. Resultatet i `beloep` og `dager`, og dagene i fristen, leses
 * fra serverens utregning i svaret. I vederlaget bærer standpunktet `beloep` beløpet for posten og
 * rettidigheten etter § 34.1.3 beløpet etter begrensningen; leseren kontrollerer beløpet for
 * posten mot det siste laget i raden i utregningen, og summen mot totalene (OV-U31, KA-U57 (e)).
 */
export type Standpunkt =
  /**
   * `begrenset` er beløpet byggherren godkjenner for posten etter begrensningen etter § 34.1.3, og
   * står bare når varselet etter § 34.1.3 kom for sent (VS-U5, OV-U22).
   */
  | {
      id: string;
      art: 'rettidighet';
      foresporsler?: Foresporselshenvisning[];
      gjelder: string;
      hjemmel: Hjemmel;
      iTide: boolean;
      begrenset?: number;
      /** Hva innsigelsen i forholdet eller vederlaget går ut på, når byggherren har en (VS-U146 punkt 14). */
      mener?: MenerOmVarselet;
      /** Byggherren pekte selv ut varslene for kravposten (VS-U146 punkt 15). */
      motVarslene?: string[];
      foerstGitt?: FoerstGitt[];
      /** Ved samlet svar fryses alle varslene. Tom liste bare når posten ikke har noe slikt varsel (VS-U167). */
      alleVarslene?: string[];
    }
  /**
   * § 33.6.2 annet ledd, VS-U95: byggherren gjør gjeldende at TEs begrunnelse `gjelder` ikke er et
   * svar etter annet ledd. Står i stedet for rettidigheten etter § 33.6.2 og har ingen virkning.
   */
  | {
      id: string;
      art: 'ikke_svar';
      gjelder: string;
      hjemmel: '33.6.2';
      foresporsler: Foresporselshenvisning[];
    }
  /** «Frafalt» gjelder pålegget (§ 32.3 c), ikke TEs krav. */
  | { id: string; art: 'forhold'; resultat: Forholdsresultat }
  /**
   * OV-U26: `godkjent` er beløpet byggherren godkjenner for posten uten begrensningen etter
   * § 34.1.3, for kravposten `gjelder` (KA-U57 (c)). `resultat` er
   * svarets, som utregningen gir det. Uten `godkjent` når tilbudet for kravposten ikke er
   * akseptert (KA-U72).
   */
  | {
      id: string;
      art: 'beloep';
      resultat: Vederlagsresultat;
      godkjent?: number;
      rekkefolge?: Vederlagsvilkaar[];
      hvisForSent?: number | 'gjelder_ikke';
      staarIgjen?: string;
      /** Byggherren mener at posten skal bli 0 kr, og avslår ikke kravet (EO-U73 ledd 2). */
      blirNull?: true;
      gjelder: string;
    }
  /**
   * Standpunktet til TEs oppgjørsform for kravposten `gjelder` (KA-U57 (d), KA-U54, OV-U106). `hjemmel` er
   * TEs oppgjørsform: § 34.2.2 for tilbudet, § 34.3 eller § 34.4 for en beregningsregel.
   * `aksepterer` er om byggherren aksepterer tilbudet eller godtar beregningsregelen. Uten aksept
   * oppgir byggherren oppgjørsformen byggherren mener (`oensket`); appen avgjør ikke om § 34.3
   * eller § 34.4 gjelder (arbeidsvalget i #479, MM-U12, MM-U50). `kreverTilbud` er kravet om
   * spesifisert tilbud etter § 34.2.1 for en kravpost etter en beregningsregel (KA-U69, KA-U71),
   * og da kan `oensket` mangle (svar 3 A i spørsmålsfila 10.11 for #1663).
   */
  | {
      id: string;
      art: 'oppgjoersform';
      gjelder: string;
      hjemmel: '34.2.2' | '34.3' | '34.4';
      kravetsForm: Oppgjoersform | 'justerte_enhetspriser';
      godkjenner: Oppgjoersform | 'justerte_enhetspriser' | 'oppgjoersform_avslaatt';
      hvisKravetsOppgjoersform?: 'enhetspriser' | 'justerte_enhetspriser';
      aksepterer: boolean;
      oensket?: 'enhetspriser' | 'regningsarbeid';
      oensketJustert?: true;
      hvisKravetsForm?: true;
      kreverTilbud?: true;
    }
  /**
   * § 34.3.2: om byggherren godtar justeringen av enhetsprisene for kravposten `gjelder`
   * (KA-U68; det tekniske avsnittet punkt 2 i spørsmålsfila 09.11 for #1663). Godkjenner ingen
   * priser, mengder eller beløp (OV-U115 punkt 5).
   */
  | { id: string; art: 'justering'; gjelder: string; hjemmel: '34.3.2'; godtar: boolean }
  /** § 33.1: om byggherren godtar at fremdriften hindres som følge av forholdet saken gjelder. */
  | { id: string; art: 'hindring'; oppfylt: boolean }
  /** Punkt 33.6.1 gjelder kravversjonen. Dagene står på hver frist. */
  | { id: string; art: 'spesifisering'; gjelder: string; hjemmel: '33.6.1'; iTide: boolean }
  /** VS-U163 og VS-U169. Ett tall ved tap, ett ved begrensning og ett ellers. */
  | {
      id: string;
      art: 'dager';
      gjelder: string;
      vurdert: number;
      hvisTapt?: number;
      dagerMaatteForstaa?: number;
      gjelderIkke?: Fristinnsigelse[];
      /** Byggherren mener at fristen skal bli 0 dager, og avslår ikke kravet (EO-U73 ledd 2). */
      blirNull?: true;
    };

export const FRISTINNSIGELSER = ['33.4', '33.6.2', '33.6.1'] as const;
export type Fristinnsigelse = (typeof FRISTINNSIGELSER)[number];

/** Varselet kom for sent, det mangler, eller byggherren mener begge deler. */
export const MENER_OM_VARSELET = ['for_sent', 'mangler', 'for_sent_og_mangler'] as const;
export type MenerOmVarselet = (typeof MENER_OM_VARSELET)[number];

/** Standpunktet til om et varsel kom i tide. Varselet om dagene etter § 33.6.1 er kravet. */
export const erStandpunktTilVarsel = (
  p: Standpunkt
): p is Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' }> =>
  p.art === 'rettidighet' || p.art === 'spesifisering';

/** VS-U146 punkt 13. Ett sted per varsel, også når standpunktet er samlet. */
export interface FoerstGitt {
  post?: string;
  varsel?: string;
  hendelse: string;
  element: string;
  dato: string;
}

export type OppgittInnsigelse = Omit<FoerstGitt, 'dato'> & {
  hjemmel: string;
};

export type Standpunktsart = Standpunkt['art'];

/**
 * FM-77: hva godtakelsen eller trekket i forholdet fører til, med kravene som faller bort. Bare
 * brevteksten leser det, og ingen regel.
 */
export type Forholdsutfall = (
  | { /** Innsigelsen etter punkt 32.2 er godtatt, og saken er åpen. */ forholdet: 'tapt' }
  | { saken: 'avsluttet' }
) & { faller_bort?: string[] };

/** FM-77: utfallet som godtakelsesbrevet uttrykker. */
export type GodtattOppgjoer = { beloep: number } | { dager?: number } | Formutfall;
/** `mot_varslene` når byggherren sier hvilke av varslene innsigelsen gjelder (VS-U146 punkt 15). */
export type GodtattInnsigelse = { hjemmel: string; gjelder?: string; mot_varslene?: string[] };
export type Kravsutfall =
  | { kravet: 'trukket' }
  | {
      betinget?: true;
      poster: {
        gjelder: string;
        krevd: GodtattOppgjoer;
        godtatt: GodtattOppgjoer | { venter_paa: 'tilbud' };
        innsigelser?: GodtattInnsigelse[];
      }[];
    };
export type Brevutfall = Forholdsutfall | Kravsutfall;

/** Utsagnene i et dokument som ikke er krav eller svar. */
export type Utsagn =
  | {
      id: string;
      art: 'varsel';
      hjemmel: Varselhjemmel;
      dokument: string;
      /**
       * VS-U86 punkt 12: datoen TE oppgir å ha blitt klar over at økte utgifter etter § 34.1.3
       * annet ledd ville påløpe, i varselet etter § 34.1.3. Valgfri (punkt 13).
       */
      klar_over_utgiftene?: string;
      /** VS-U87 punkt 27: arbeidet varselet etter § 34.3.3 eller § 34.4 gjelder. */
      arbeid?: string;
      /** Utgiftene varselet etter § 34.1.3 gjelder (VS-U146 punkt 8). */
      gjelder?: string;
      utgifter?: Kravpost['saerskilt'];
    }
  | { id: string; art: 'trekk'; gjelder: string; utfall?: Brevutfall }
  | {
      id: string;
      art: 'aksept';
      gjelder: string;
      /** Regelversjonen TE fikk se (B-13, KA-U10 (opphevet av MM-U50)). Innholdet står i brevet. */
      regelversjon: number;
      utfall?: Brevutfall;
    }
  /** § 33.6.2 første ledd (VS-U19): byggherren ber TE angi og begrunne antall dager. */
  | { id: string; art: 'foresporsel'; hjemmel: '33.6.2'; gjelder: string }
  /**
   * § 33.6.2 annet ledd b (VS-U17, VS-U27): TE begrunner hvorfor grunnlaget for å beregne
   * kravet ikke foreligger. `gjelder` er forespørselen. Ikke en kravversjon; teksten står i brevteksten.
   */
  | { id: string; art: 'foresporselssvar'; svarer_paa: Foresporselshenvisning[] }
  /**
   * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): TE korrigerer sin opplysning
   * etter VS-U26 i et eget brev. `gjelder` er elementet med TEs siste opplysning, kravet eller
   * en tidligere korrigering. Ikke en kravversjon, og avslår ikke byggherrens svar.
   */
  | { id: string; art: 'korrigering'; gjelder: string; felt: OppgittDatofelt; dato: string }
  /**
   * VS-U146 punkt 11: påberopelsen i `poster` bygger på varslene i `til` i stedet for `fra`. Påberopelsen
   * og svaret på den står.
   */
  | {
      id: string;
      art: 'bytte_av_varsel';
      poster: string[];
      fra: string;
      til: (VarselIPaaberopelsen | Kravpostvarsel)[];
    }
  /** VS-U146 punkt 11: datoen for et varsel i et dokument, i hele saken. Brevene som er sendt, står. */
  | { id: string; art: 'retting_av_varseldato'; varsel: string; fra: string; til: string }
  /**
   * VS-U163 punkt 2, VS-U164: kravet `gjelder` bygger også på varslene i `til`. Kravet, svaret og retten til å
   * godta det står.
   */
  | {
      id: string;
      art: 'viser_til_varsel';
      gjelder: string;
      til: VarselOmVederlaget[] | VarselOmFristen[];
    }
  /**
   * VS-U86 punkt 14 (VS-U82): TE supplerer eller endrer datoen TE ble klar over at økte utgifter
   * etter § 34.1.3 annet ledd ville påløpe, i et eget utsagn. `gjelder` er varselet (`Kravpostvarsel.id`).
   */
  | { id: string; art: 'kunnskapsdato'; gjelder: string; klar_over_utgiftene: string }
  /**
   * Innlegget i fritekst fra en av partene (OV-U97, MM-U47 punkt 1–6). `gjelder` er brevet det viser
   * til (punkt 2). Tittelen og teksten står i brevet. Ingen regel leser innlegget (punkt 4).
   */
  | { id: string; art: 'innlegg'; gjelder: string }
  /**
   * GR-U34 punkt 6–7 (OV-U45): henvisningen til svaret på forholdet gitt utenfor løsningen.
   * `gjelder` er versjonen av påberopelsen.
   */
  | ({ id: string; art: 'henvisning_til_svar'; gjelder: string } & Dokumentet)
  /**
   * Endringsordren etter punkt 31.3 i en EO-sak (EO-U49 punkt 1, 5 og 20). `omfatter` er KOE-sakene
   * den omfatter, som `sak_id`-er, og `beskrivelse` er byggherrens pålegg. Bare i en EO-sak.
   */
  | {
      id: string;
      art: 'endringsordre';
      omfatter: string[];
      beskrivelse: string;
      konsekvenser?: Konsekvenser;
    }
  | Endringsordrepost
  /**
   * EO-U49 punkt 69 og 70: byggherren avslår kravet eller kravposten `gjelder` i en sak
   * endringsordren omfatter. `saerskilt` sier at kravposten er krevd særskilt. Avslaget er byggherrens standpunkt, ikke et tilbud. Bare i brevet
   * med endringsordren. `erstatter` som for posten.
   */
  | {
      id: string;
      art: 'avslag';
      gjelder: string;
      saerskilt?: 'produktivitet';
    }
  /**
   * EO-U54, EO-U55: utsagnene i endringsordren i EO-saken `endringsordre` som en ny KOE bestrider,
   * i brevet med den første påberopelsen. Bare i en KOE-sak.
   */
  | {
      id: string;
      art: 'bestridelse_av_utsagn';
      endringsordre: string;
      utsagn: BestridtUtsagn[];
    };

/** Et krav eller en kravpost byggherren tar stilling til i en sak endringsordren omfatter (EO-U49 punkt 69). */
export interface Kravet {
  spor: 'vederlag' | 'frist';
  /** Kravposten i vederlaget, eller kravet i fristen. */
  gjelder: string;
  saerskilt?: Kravpost['saerskilt'];
  /** Kravpostens betegnelse i vederlaget. */
  betegnelse?: string;
  /** De bestridte utsagnene kravet står mot, i en KOE som bestrider (EO-U75). */
  bestrider?: string[];
}

/** En frist i kontrakten i en post om fristen, med dagene, i samme form som i fristkravet (VS-U88). */
export interface Postfrist {
  frist_id?: number;
  nummer?: string;
  navn: string;
  dager: number;
}

/**
 * En post i endringsordren (EO-U49 punkt 21–23): byggherrens tilbud, eller en gjengivelse av en
 * registrert enighet. `gjelder` er kravpostene posten svarer på i vederlaget, eller fristkravene i
 * fristen, også et krav som inngår etter punkt 69. Tom er den en post uten krav (punkt 22), og da
 * sier `omtale` hva den gjelder. Bare i brevet med endringsordren.
 */
export type Endringsordrepost =
  | {
      id: string;
      art: 'post';
      spor: 'vederlag';
      /**
       * Kravpostene, som alle er krevd særskilt når posten har `saerskilt`
       * (punkt 23: vederlaget samles per post av de tre).
       */
      gjelder: string[];
      saerskilt?: 'produktivitet';
      omtale?: string;
      oppgjoersform: Oppgjoersform;
      /** Justerte enhetspriser etter § 34.3.2 (EO-U43). */
      justert?: true;
      /** Kroner. Under 0 er det et fradrag for det som går ut av kontraktsarbeidet (GFK-U37). */
      beloep?: number;
      /** Et fradrag etter enhetsprisene uten beløp (GFK-U38). */
      fradrag?: true;
      /** Overslaget ved regningsarbeid, en opplysning og ikke et tilbud (punkt 24). */
      overslag?: number;
      /**
       * Utsagnene i tidligere endringsordrer som posten erstatter (EO-U49 punkt 39 og 40, EO-U59
       * regel 1): de bestridte utsagnene og postene som sto bak dem (`BestridtUtsagn.staar`).
       */
      erstatter?: string[];
    }
  | {
      id: string;
      art: 'post';
      spor: 'frist';
      gjelder: string[];
      omtale?: string;
      frister: Postfrist[];
      /**
       * Hendelsen som holder enigheten posten gjengir (`Enighet.holder`), avgjort av kjernen ved
       * utstedelsen og frosset med brevet (MM-U50, EO-U52). Uten den er posten et tilbud.
       */
      gjengir?: string;
      erstatter?: string[];
    };

/**
 * Om endringen har konsekvenser for SHA, kvalitet eller annet, med én beskrivelse (BF-06, malen).
 * Uten feltet er spørsmålet ikke besvart.
 */
export interface Konsekvenser {
  sha: boolean;
  kvalitet: boolean;
  annet: boolean;
  beskrivelse?: string;
}

/** Dokumentet byggherren viser til i henvisningen etter GR-U34 punkt 6. */
export type Dokumentet =
  | { korrespondanse: string }
  | { dokumenttype: Dokumenttype; dato: string; identifikasjon: string };

/** Dokumenttypene i GR-U34 punkt 6: brev, e-post eller annet dokument. */
export const DOKUMENTTYPER = ['brev', 'e_post', 'annet_dokument'] as const;
export type Dokumenttype = (typeof DOKUMENTTYPER)[number];

/**
 * VS-U26: feltet for datoen varslingsplikten løper fra, som TE oppgir i påberopelsen: datoen
 * pålegget ble mottatt, eller datoen TE ble klar over forholdet. Kategorien avgjør hvilket
 * (`OPPGITT_DATO` i `spor/forhold/format.ts`).
 */
export type OppgittDatofelt = 'paalegg_mottatt' | 'klar_over_forholdet';

export type Utsagnsart = Utsagn['art'];

/**
 * Oppgjørsformen for en kravpost (OV-U115 punkt 19–20). `tilbud` er fast sum etter § 34.2.1;
 * `enhetspriser` og `regningsarbeid` er kontraktens beregningsregler (§ 34.3, § 34.4).
 */
export type Oppgjoersform = 'tilbud' | 'enhetspriser' | 'regningsarbeid';
export type Beregningsregel = Exclude<Oppgjoersform, 'tilbud'>;

/** Posten følger en beregningsregel: enhetspriser eller regningsarbeid, ikke en fast sum (OV-U115 punkt 5). */
export const etterBeregningsregel = <P extends { oppgjoersform?: Oppgjoersform }>(
  post: P
): post is P & { oppgjoersform: Beregningsregel } =>
  post.oppgjoersform === 'enhetspriser' || post.oppgjoersform === 'regningsarbeid';

/**
 * En kravpost i vederlagskravet, slik den er lagret (OV-U115 punkt 19–22; arbeidsvalget 07.11 i
 * domenetabellen, #1663). `id` settes av serveren og `betegnelse` av kommandoen, og
 * begge følger posten gjennom kravversjonene. Anslaget, kostnadsoverslaget og PNS er
 * opplysninger som ingen regel leser (KA-U55, KA-U66).
 */
export interface Kravpost {
  id: string;
  betegnelse: string;
  beskrivelse: string;
  oppgjoersform?: Oppgjoersform;
  /** Kravet etter § 34.1.3 annet ledd (OV-U152). */
  saerskilt?: Saerskilt;
  enhetspris?: string;
  pns?: string;
  /** Det bestridte utsagnet kravposten gjelder, i en KOE som bestrider (EO-U75). */
  bestrider?: string;
  /** Det krevde beløpet i en kravpost med fast sum. */
  beloep?: number;
  /** Justerte enhetspriser etter § 34.3.2 (KA-U68). */
  justert?: boolean;
  anslag?: number;
  kostnadsoverslag?: number;
  /** Varslene kravposten bygger på (VS-U146 punkt 9). */
  varsler?: readonly Kravpostvarsel[];
}

/** Bestemmelsene en kravpost viser til egne varsler etter (VS-U164). */
export const KRAVPOSTVARSLER = ['34.1.3', '34.3.3', '34.4'] as const;

/**
 * Et varsel kravposten bygger på, med stedet det står og datoen det hadde da kravet ble sendt (VS-U146 punkt 8 til 10).
 * `id` følger varselet i alle versjonene av kravet.
 */
export interface Kravpostvarsel {
  id: string;
  hjemmel: (typeof KRAVPOSTVARSLER)[number];
  henvisning: VarselIPaaberopelsen['henvisning'];
  /** Det varselet gjelder, med totalentreprenørens ord. */
  gjelder?: string;
  utgifter?: Kravpost['saerskilt'];
  /** Når totalentreprenøren ble klar over utgiftene, bare etter § 34.1.3 (VS-U146 punkt 17). */
  klar_over_utgiftene?: string;
}

/** VS-U163 punkt 2: et varsel fristkravet bygger på, slik det sto ved sending. */
export interface VarselOmFristen {
  id: string;
  hjemmel: '33.4';
  henvisning: VarselIPaaberopelsen['henvisning'];
}

/** Et varsel etter § 34.1.2 vederlagskravet viser til (VS-U164). */
export interface VarselOmVederlaget {
  id: string;
  hjemmel: '34.1.2';
  henvisning: VarselIPaaberopelsen['henvisning'];
}

// Formatet krever minst ett varsel og samme hjemmel i hele det korte brevet.
export const erFristvarsler = (
  til: VarselOmVederlaget[] | VarselOmFristen[]
): til is VarselOmFristen[] => til[0]?.hjemmel === '33.4';

export interface Krav {
  id: string;
  spor: Spor;
  dokument: string;
  /** Forrige kravversjon i sporet; `null` for den første. */
  erstatter: string | null;
  /** Varslene påberopelsen bygger på, i det nye formatet (VS-U146, #3524). */
  varsler?: readonly VarselIPaaberopelsen[];
  innhold: Record<string, unknown>;
}

/**
 * Varselet etter § 32.2, med stedet det står og datoen det hadde da påberopelsen ble sendt (VS-U146
 * punkt 10). `id` følger varselet i alle versjonene av påberopelsen.
 */
export interface VarselIPaaberopelsen {
  id: string;
  hjemmel: '32.2';
  henvisning: Varselsted & {
    dato: string;
    /**
     * Varselet etter en annen bestemmelse, eller kravet, totalentreprenøren viser til (VS-U146 punkt 9).
     * Uten feltet er `id` varselet på stedet.
     */
    element?: string;
  };
}

/**
 * Et brev i saken, eller et dokument partene har lagt til. Utledningen av utfallet ser ikke
 * dokumentene, så henvisningen sier at den gjelder et (OV-U150 punkt 1).
 */
export type Varselsted = { hendelse: string } | { dokument: string };

export interface Svar {
  id: string;
  spor: Spor;
  dokument: string;
  /** Kravversjonen svaret gjelder. */
  gjelder: string;
  /**
   * VS-U96 punkt 38 og 39: svaret gjelder bare varselet i kravversjonen `gjelder`, når kravet selv
   * er varselet etter § 33.4, § 34.3.3 første ledd eller § 34.4, og er ikke et svar på kravet.
   */
  bareVarselet: boolean;
  /** Svaret denne revisjonen erstatter, på samme kravversjon. */
  erstatter: string | null;
  /**
   * HF-U1, #342: påberopelsesversjonen et svar på vederlag eller frist ble regnet mot.
   * `null` i et svar på forholdet.
   */
  paaberopelse: string | null;
  /**
   * Akseptfristen byggherren satte i svaret, som en kalenderdag (HF-U23 punkt 1 og 2). En
   * opplysning uten virkning i løsningen (punkt 5). `null` uten frist, og alltid i forholdet.
   */
  akseptfrist: string | null;
  standpunkter: Standpunkt[];
  /**
   * Serverens utregning etter B-13, utledet fra standpunktene og kravet. Leses gjennom formatfila for sporet
   * med typen for sporet: `Vederlagsutregning` eller `Fristutregning`.
   */
  utregning: Record<string, unknown>;
  /** Brevet slik det ble sendt. Virkningen leses herfra (MM-U9). */
  beslutningsgrunnlag: Beslutningsgrunnlag;
  /**
   * Svaret er lest i det nye formatet, og varselet og beslutningsgrunnlaget er ikke regnet ut ennå.
   * Utledningen gjør det (`oversettSvarene`), så ingen regel leser feltet.
   */
  uoversatt?: true;
}

/** Oppgjøret i et ledd uten fast sum (VS-U158, VS-U160, VS-U164). */
export type Formutfall =
  | {
      form: 'enhetspriser' | 'regningsarbeid';
      justert?: true;
      begrenset_av?: ('34.1.3' | '34.3.3')[];
      staar_igjen?: string;
    }
  | { form: 'avslaatt' | 'tapt' | 'ikke_sagt'; staar_igjen?: string };

/** VS-U158, VS-U160: «annen» gjelder oppgjørsformen, «avslag» gjelder justeringen av enhetsprisene. */
export const VEDERLAGSVILKAAR = ['34.1.2', '34.1.3', '34.3.3', 'annen', 'avslag'] as const;
export type Vederlagsvilkaar = (typeof VEDERLAGSVILKAAR)[number];

/** VS-U165, OV-U155: vilkårene foran leddet faller bort, resten fører fram. */
export type Vederlagsledd<T = number> = {
  foererFram: Vederlagsvilkaar[];
  foererIkkeFram: Vederlagsvilkaar[];
} & ({ beloep: T; oppgjoer?: never } | { oppgjoer: Formutfall; beloep?: never });

/** Det byggherren godkjenner for kravposten under hvert vilkår (OV-U155). */
export interface Utregningsrad {
  ledd: Vederlagsledd[];
  gjelder: string;
}

/** Utregningen som kjernen utleder av svaret på vederlaget (MM-U79). */
export interface Vederlagsutregning {
  resultat: Vederlagsresultat;
  godkjent_beloep: number;
  subsidiaert_resultat?: Vederlagsresultat;
  subsidiaert_godkjent_beloep?: number;
  poster: Utregningsrad[];
}

/** Utledet av standpunktene og kravversjonen. Lagres ikke i svaret. */
export interface Fristutregning {
  /** Én rad per frist i kravet, i kravets rekkefølge (KA-U74). Dagene legges ikke sammen. */
  frister: Fristrad[];
}

/** Utregningen for én frist (`gjelder`) i svaret på fristen. */
export interface Fristrad {
  /** LV-U124. Tap uten et oppgitt tall omtales som tapt i begge brevene. */
  taptUtenTall?: true;
  /** Bare innsigelsene som gjelder denne fristen, i brevets rekkefølge. */
  innsigelser: Standpunkt[];
  gjelder: string;
  resultat: Fristresultat;
  godkjent_dager: number;
  subsidiaert_resultat?: Fristresultat;
  subsidiaert_godkjent_dager?: number;
  /**
   * Dagene i rekkefølge for denne fristen. De to tapsgrunnene deler ett tall. Det første er
   * `godkjent_dager`, og det siste er det subsidiære når svaret har mer enn ett lag.
   */
  lag: Fristlag[];
}

/** Ett lag i raden for en frist i utregningen: dagene fristen får når standpunktet i laget gjelder. */
export interface Fristlag {
  lag: number;
  dager: number;
}

/**
 * Ett avsnitt i brevteksten (LV-U2, LV-U3): det appen lager av partens valg for
 * elementet `gjelder`, og partens utdypning hver for seg (B-13 om
 * begrunnelsestekst). Ingen regel leser teksten.
 *
 * Et element med punkter har ett avsnitt per punkt (LV-U70): `punkt` sier hvilket punkt
 * i elementet avsnittet gjelder, og `overskrift` er overskriften med nummeret, som også står
 * først i `laast`. Et punkt uten overskrift står under overskriften i punktet foran. Et
 * element uten punkter har ett avsnitt, uten `punkt`.
 */
export interface Avsnitt {
  gjelder: string;
  punkt?: string;
  overskrift?: string;
  laast: string;
  utdypning?: string;
  /** Nøkkelen til posten for hver rad i oversiktstabellen (OV-U73, svaret 16.11 i #1997). */
  poster?: string[];
  /**
   * Inndelingen av den låste teksten (MM-U57). I en blankett står også partens egen tekst her, i
   * rutene med arten `utdypning`, og `laast` er alle de andre ordene i leserekkefølgen.
   */
  oppbygning?: Avsnittsoppbygning;
  /** Ledeteksten over partens begrunnelse, frosset med punktet i format 3 (LV-U100). */
  ledetekst?: string;
}

export type Avsnittsdel =
  | { art: 'tekst'; tekst: string }
  | { art: 'lagslinje'; etikett: string; fortsettelse?: string }
  | { art: 'kravpost'; betegnelse: string; fortsettelse?: string };

export type Avsnittsoppbygning =
  | { art: 'avsnitt'; deler?: Avsnittsdel[] }
  | { art: 'tabell'; rader: string[][] }
  | Blankett;

/**
 * En del av et brev i blankettform (#3160, BL-1–BL-27 i `docs/design/prototyper/brevblankett.md`),
 * frosset i format 5. `del` er delnummeret, som også står først i overskriften. Sammendraget og en
 * del som fortsetter under overskriften foran, har ikke noe nummer. Rutene står i leserekkefølgen
 * (`deleneIBlanketten` i `format/blanketten.ts`).
 */
export interface Blankett {
  art: 'blankett';
  del?: number;
  ruter: Blankettrute[];
}

/**
 * Brevet et ledd viser til, i samme sak (BL-20, #3168): dokumentet, og kravet, svaret, utsagnet
 * eller standpunktet i det når henvisningen gjelder ett av dem.
 */
export interface Kilde {
  dokument: string;
  element?: string;
}

/**
 * Et ledd i en tekst i blanketten. Et tall står med verdien ved siden av teksten, så 0 skilles fra
 * intet tall. En brevhenvisning har ordene slik de ble skrevet, og kilden. `erklaering` står når
 * parten uttrykkelig fastholder eller endrer standpunktet i kilden, og ikke når brevet bare
 * opplyser om det (BL-19). `standpunkt` er leddene som er partens standpunkt (BL-2).
 */
export type Blankettledd = { standpunkt?: true } & (
  | { art: 'tekst'; tekst: string }
  | { art: 'beloep'; beloep: number; tekst: string }
  | { art: 'dager'; dager: number; tekst: string }
  | { art: 'brevhenvisning'; tekst: string; kilde: Kilde; erklaering?: 'fastholder' | 'endrer' }
  | { art: 'delhenvisning'; del: number }
);

/** Partens egen tekst i blanketten, med nøkkelen begrunnelsen har i kommandoen (`utdypninger`). */
export interface Blankettutdypning {
  noekkel: string;
  /** Navnet på fristen teksten gjelder, når den står under en tabell med frister (BL-5). */
  navn?: string;
  tekst: string;
}

/** Rutene som kan stå under en kravpost eller en frist. */
export type Blankettradrute =
  | {
      art: 'felt';
      ledetekst?: string;
      /** Linjen under ledeteksten, som bestemmelsen. */
      tillegg?: string;
      tekst: Blankettledd[];
      verdi?: Blankettledd[];
    }
  /** Tallet i en svarrad, med vilkåret det gjelder under (BL-3, BL-22). */
  | { art: 'tallrad'; ledetekst: string; vilkaar?: string; verdi: Blankettledd[] }
  | { art: 'utdypning'; ledetekst: string; tekster: Blankettutdypning[] };

export type Blankettrute =
  | Blankettradrute
  /** Forutsetningen for alt som står i `deler` (BL-4, BL-10, BL-11). */
  | { art: 'forutsetning'; tekst: Blankettledd[]; deler: number[] }
  /** Én kravpost eller én frist med rutene sine (BL-1). */
  | { art: 'post'; gjelder: 'kravpost' | 'frist'; rad: Blankettrad }
  | {
      art: 'tabell';
      gjelder: 'kravpost' | 'frist' | 'del';
      kolonner: Blankettkolonne[];
      rader: Blankettrad[];
      sum?: Blankettcelle[];
      fotnoter?: { merke: string; tekst: Blankettledd[] }[];
    };

/** `vilkaar` sier hvor vilkåret for tallene i kolonnen står. Uten det har kolonnen ikke noe eget vilkår. */
export interface Blankettkolonne {
  overskrift: string;
  merke?: string;
  vilkaar?: 'overskriften' | 'fotnoten';
}

/** `noekkel` er kravpostens betegnelse, fristens `id` eller punktet delen har i brevet. */
export interface Blankettrad {
  noekkel: string;
  celler: Blankettcelle[];
  ruter?: Blankettradrute[];
}

/** En celle uten ledd har ikke noe tall. */
export interface Blankettcelle {
  ledetekst?: string;
  tekst: Blankettledd[];
  merke?: string;
  tillegg?: string;
}

/** Saken og forholdet den frosne brevtittelen nevner (MM-U57). */
export interface Tittelopplysninger {
  sak: Sakskode;
  paaberopt_forhold?: string;
}

/**
 * Et vedlegg brevet binder (LV-U14): ID-en klienten oppga, og filnavnet og summen
 * av innholdet serveren fant i mellomlageret.
 */
export interface Vedlegg {
  vedlegg_id: string;
  filnavn: string;
  innhold_sha256: string;
}

export interface Kopimottaker {
  navn: string;
  organisasjon: string;
}

/** Opplysningene fra prosjektet og avsenderen, frosset med brevet (LV-U88). */
/** En linje i brevhodet. Partens betegnelse er dempet. */
export interface Hodelinje {
  tekst: string;
  dempet?: boolean;
}

/** Et felt i brevhodet med ledeteksten og verdiene under den. */
export interface Referansefelt {
  etikett: string;
  verdier: string[];
}

/**
 * Ordene rundt brevteksten slik brevet viste dem da det ble sendt: hodet med ledetekstene, datoen
 * og prosjektet, og hilsenen, underskriften og kopilisten (LV-U100, LV-U88 punkt 5).
 */
export interface Rammetekst {
  avsender: Hodelinje[];
  mottaker: Hodelinje[];
  deres: Referansefelt;
  vaar: Referansefelt;
  dato: Referansefelt;
  prosjekt: string | null;
  hilsen: string | null;
  underskrift: string[];
  kopi: Referansefelt | null;
}

/**
 * Ordene rundt brevteksten i et brev i blankettform (BL-14–BL-16), i stedet for `Rammetekst`.
 * `viser_til` er «Svarer på» og «Gjelder», med kildene.
 */
export interface Blankettramme {
  prosjekt: string | null;
  kontrakt: string | null;
  /** Linjen ved tittelen, som «Beløp eks. mva.». */
  merknad: string | null;
  sak: Referansefelt;
  brev: Referansefelt;
  dato: Referansefelt;
  fra: Referansefelt;
  til: Referansefelt;
  viser_til: { etikett: string; linjer: Blankettledd[][] }[];
  underskrift: {
    overskrift: string;
    navn: {
      etikett: string | null;
      navn: string;
      stilling: string | null;
      telefon: string | null;
    }[];
    bekreftelse: string | null;
  };
  vedlegg: Referansefelt | null;
  kopi: Referansefelt | null;
  bunntekst: string[];
}

/** En adresse i Enhetsregisterets form. Et felt som mangler, er `null` (LV-U103). */
export interface Adresse {
  adresse: string | null;
  postnummer: string | null;
  poststed: string | null;
}

/** Opplysningene om en kontraktspart, etter Enhetsregisteret uten næringskoden (LV-U103). */
export interface Partsopplysninger {
  organisasjonsnummer: string | null;
  organisasjonsform: string | null;
  forretningsadresse: Adresse | null;
  postadresse: Adresse | null;
  epost: string | null;
  telefon: string | null;
}

export interface Brevhode {
  prosjektnavn: string | null;
  kontraktsnavn: string | null;
  websak_saksnummer: string | null;
  /** `opplysninger` fryses fra format 4 (LV-U103). Et eldre brev har dem ikke. */
  avsender: { navn: string | null; organisasjon: string | null; opplysninger?: Partsopplysninger };
  mottaker: { navn: string | null; stilling: string | null; organisasjon: string | null };
  kopi: Kopimottaker[];
}

/** Underskriveren av et svar byggherren har godkjent i løsningen, med stillingen hen selv har oppgitt. */
export interface Underskriver {
  navn: string | null;
  stilling: string | null;
}

/** De to som står bak et svar byggherren har godkjent i løsningen (GFK-U34 punkt 6). */
export interface Godkjenning {
  utarbeidetAv: Underskriver;
  godkjentAv: Underskriver;
}

/**
 * Et brev sendt fra løsningen. Bare brev endrer utfallet (OV-U150 punkt 1). Et dokument partene har lagt til,
 * er `LagtTil`, og kan ikke brukes der et brev kreves.
 */
export interface Dokument {
  id: string;
  /** Parten som sendte brevet (`aktor_rolle`). */
  avsender: Part;
  /** Satt av serveren. Det eneste tidspunktet systemet selv vet (2.4). */
  registrert: string;
  dokumentasjon: Vedlegg[];
  krav: Krav[];
  svar: Svar[];
  utsagn: Utsagn[];
  /** Teksten i et brev appen sendte, frosset da det ble skrevet (MM-U50). */
  brevtekst: Avsnitt[] | null;
  /** Tittelen på et brev løsningen sendte, frosset med teksten (LV-U2, LV-U25, MM-U9, MM-U50, #1536). `null` ellers. */
  brevtittel: string | null;
  brevhode: Brevhode | null;
  /** Ordene rundt brevteksten, frosset med brevet i format 3 (LV-U100). `null` ellers. */
  rammetekst: Rammetekst | null;
  /** Ordene rundt brevteksten i et brev i blankettform, frosset i format 5 (#3160). */
  blankettramme?: Blankettramme;
  /** Brevets frosne betegnelse i tråden (MM-U57). */
  traadtittel?: string;
  /**
   * Brevets nummer i saken (LV-U44, N3 i #1497), satt av kjernen for et brev fra løsningen.
   * Ikke unikt i saken.
   */
  brevnummer: number | null;
  /**
   * Merkingen på et brev fra løsningen, `K201-KOE-017-03`, frosset da brevet ble skrevet
   * (LV-U24, LV-U44, oppdragsgiver 04.11 i #1570). Henvisningene, brevhodet og dokumentnavnet leser
   * den. `null` når prosjektet ikke hadde kontraktsforkortelsen.
   */
  merking: string | null;
  /**
   * Deres ref. i brevhodet: merkingen på hvert av motpartens brev som brevet svarer på, godtar
   * eller bestrider, i rekkefølgen etter brevnummeret, frosset da brevet ble skrevet (LV-U27,
   * LV-U49, LV-U50, LV-U51, A-3 A i #1497). Tom når brevet ikke viser til noe slikt brev med
   * merking.
   */
  deresRef: string[];
}

/** Hva et punkt i et dokument er (OV-U150 punkt 1 og 2). */
export const PUNKTARTER = [
  'varsel',
  'krav',
  'svar',
  'godtakelse',
  'trekk',
  'foresporsel',
  'annet',
] as const;
export type Punktart = (typeof PUNKTARTER)[number];

/** Brevet eller dokumentet, eventuelt elementet i det, med datoen parten oppgir. */
export interface HenvisningTilHendelse {
  hendelse: string;
  element?: string;
  dato: string;
}

export type Foresporselshenvisning = HenvisningTilHendelse & { element: string };

/**
 * Én ting en part har sagt i et dokument. Et brev kan vise til punktet med ID-en, som er den samme
 * når dokumentet rettes.
 */
export interface Dokumentpunkt {
  id: string;
  /** Parten som har sagt det. Et møtereferat kan ha punkter fra begge. */
  avsender: Part;
  art: Punktart;
  spor?: Spor;
  hjemmel?: Varselhjemmel;
  /** Hva varselet eller kravet gjelder, med partens egne ord. */
  gjelder?: string;
  utgifter?: Kravpostvarsel['utgifter'];
  svarer_paa?: HenvisningTilHendelse;
  /** ID-en et brev viser til når det bygger på varselet. Bare et varsel har den. */
  varsel_id?: string;
}

/**
 * Et dokument en part har lagt til: noe partene har skrevet eller sagt utenfor løsningen (OV-U150).
 * Det er dokumentasjon, og bare visningen og henvisningene leser det.
 */
export interface LagtTil {
  id: string;
  /** Parten som la det til, og som kan rette det (OV-U150 punkt 2). */
  lagtTilAv: Part;
  registrert: string;
  /** Datoen parten oppgir at det ble sendt eller sagt. */
  sendt: string;
  beskrivelse: string;
  korrespondansetype: Korrespondansetype;
  sendemaate: Sendemaate | null;
  /** Filene. Et dokument har alltid minst én (OV-U153). */
  dokumentasjon: Vedlegg[];
  innhold: Dokumentpunkt[];
  /** Dokumentet dette retter (OV-U17). */
  retter: string | null;
  /** Dokumentet motparten har lagt til, som er samme korrespondanse (OV-U130, OV-U131). */
  sammeKorrespondanse: string | null;
}

/**
 * Én rad i `hendelse`, med feltene API-et bruker. `format` er kolonnen med
 * formatversjonen (4.4 i designnotatet); en rad uten den er ikke skrevet av
 * TS-kjernen. `refererer_til_event_id` er kolonnen `referstoid`, som formatet
 * ikke bruker.
 */
export interface Journalrad {
  event_id: string;
  sak_id: string;
  event_type: string;
  versjon: number;
  tidsstempel: string;
  aktor_id: string;
  aktor_rolle: Part;
  aktor_team_id: string | null;
  refererer_til_event_id: string | null;
  format: number | null;
  data: Record<string, unknown>;
}

/** Én rad i journalen, lest av leseren. */
export type Domenehendelse =
  | { art: 'sak'; id: string; versjon: number; type: string; tittel: string; sakstype: Sakstype }
  | { art: 'dokument'; id: string; versjon: number; type: string; dokument: Dokument }
  | { art: 'lagt_til'; id: string; versjon: number; type: string; lagtTil: LagtTil }
  /** Dokumentet `retter` hører ikke til saken (OV-U18). */
  | {
      art: 'ikke_i_saken';
      id: string;
      versjon: number;
      type: string;
      lagtTilAv: Part;
      /** Tidspunktet parten sa det. */
      registrert: string;
      retter: string;
    }
  | { art: 'henvisning'; id: string; versjon: number; type: string; henvisning: Henvisning }
  | { art: 'ukjent'; id: string; versjon: number; type: string; grunn: string };

/** Hendelsene utfallet utledes av. Et dokument er ikke med (OV-U150 punkt 1). */
export type Utfallshendelse = Exclude<Domenehendelse, { art: 'lagt_til' | 'ikke_i_saken' }>;

/**
 * Virkningen et standpunkt har i brevet: laget det står i, fra 1 og uten øvre grense,
 * eller upåvirket når ingen av byggherrens innsigelser rammer det (OV-U32). Lagene
 * regnes uten forholdet. Uten virkning er appens vurdering og ikke noe byggherren har
 * sagt (HF-U2).
 */
export type Virkning = number | 'upaavirket' | 'uten_virkning';

/** Virkningen ett standpunkt i et svar har etter regelsettet brevet ble regnet med. */
export interface Standpunktsvirkning {
  standpunkt: string;
  art: Standpunktsart;
  virkning: Virkning;
}

/**
 * Det som gjelder ved sending (MM-U9, MM-U79). Fristen har beslutningslinje
 * og virkninger. Forholdet gir lag til fristen. Vederlaget leses av standpunktene.
 */
export interface Beslutningsgrunnlag {
  regelversjon: number;
  virkninger?: Standpunktsvirkning[];
  linje?: string;
  /** Svaret godkjenner hele kravet, så partene er enige uten aksept (GR-U7, GR-U10). */
  sammenfall: boolean;
  godkjenner_hele_kravet?: boolean;
  /** MM-U79: måtte byggherren svare på punkt 34.1.2 da vederlagssvaret ble sendt? */
  svarplikt_3412?: boolean;
  maa_godtas_paa_nytt?: true;
  /**
   * GR-U12: appens vurdering av om § 32.2 gjaldt, etter reglene og
   * underkategorien da brevet ble sendt. Ikke en rettslig avgjørelse (MM-U9).
   * Bare i et svar på forholdet.
   */
  varslingsplikt?: boolean;
}

export interface Utfall {
  beloep?: number;
  /** Kravpostene uten fast beløp i det første laget, som `beloep` ikke regner med (OV-U73). */
  uten_fast_beloep?: string[];
  /** Oppgjøret i det første leddet for postene uten fast sum (VS-U164). */
  oppgjoersformer?: { gjelder: string; oppgjoer: Formutfall }[];
  /** Dagene for hver frist i kravet (KA-U74). */
  frister?: { gjelder: string; dager: number }[];
}

/**
 * Innholdet i en enighet: brevets standpunkter, med kilden, og utfallet og
 * vilkåret utledet av dem. Det lagres ikke, men leses fra brevet, så innholdet
 * har ett hjem (KA-U10, MM-U3, MM-U11, MM-U50).
 */
export interface Enighetsgrunnlag {
  spor: Spor;
  svar: string;
  kilde: 'aksept' | 'sammenfall';
  regelversjon: number;
  virkninger?: Standpunktsvirkning[];
  utfall: Utfall;
  /** Vilkåret for at enigheten får virkning: forholdet er avklart (GR-U7). Ingen for forholdet. */
  vilkaar: 'forhold_avklart' | null;
}

export interface Avvisning {
  regel: string;
  melding: string;
}

export const avvis = (regel: string, melding: string): Avvisning => ({ regel, melding });
