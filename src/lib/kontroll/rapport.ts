/**
 * Rapporten for prosjektet (BF-53) slik serveren og rapportsiden deler den: svaret fra ruten, navnene
 * på gruppene og summene, og forklaringen av dem (U-4). Arket «Veiledning» i Excel-fila
 * (`server/rapportark.ts`) og siden leser teksten herfra, så begge har samme ordlyd (#3099 punkt 7).
 */

import type { Hovedkategori } from '../../../kjerne/regler/typer.ts';
import {
  kroner,
  oppgjoerstekst,
  VEDERLAGET_I_BLANKETTEN as BLANKETT,
} from '../../../kjerne/innganger/blankett.ts';
import type { Sakskode, StaaendePost, Vederlagsledd } from '../../../kjerne/typer.ts';
import type {
  Koerad,
  Rapporten,
  Rapportgruppe,
  Rapportsummer,
} from '../../../kjerne/utledning/rapport.ts';
import type { Stilling } from '../../../kjerne/utledning/telling.ts';
import {
  FEILET_VED_VARSELET,
  type Enighetsvirkning,
  type IDokument,
  type Saksbetegnelse,
} from '../../../kjerne/utledning/visning.ts';

/** En sak i rapporten med det lagringen vet om den. */
export interface SakIRapporten {
  sak_id: string;
  opprettet: string;
  kode: Sakskode['kode'] | null;
  loepenummer: number | null;
}

/** Svaret fra `GET /api/projects/<prosjekt>/rapport`. Feltnavnene er en kontrakt med klienten. */
export type Rapportsvaret = Rapporten & {
  /** Tidspunktet rapporten er regnet ut. */
  regnet_ut: string;
  regelversjon: string;
  saker: SakIRapporten[];
};

export const SVAR_IKKE_REGISTRERT = 'Svar ikke registrert';
/** Det raden sier i stedet når et dokument har svaret, varselet eller kravet (OV-U150 punkt 4). */
export const SVAR_I_DOKUMENT = 'Svar i et dokument';
export const VARSEL_ELLER_KRAV_I_DOKUMENT = 'Varsel eller krav i et dokument';
export const utenSvarteksten = ({ i_dokument }: { i_dokument: IDokument }): string =>
  i_dokument.svar ? SVAR_I_DOKUMENT : SVAR_IKKE_REGISTRERT;

export const FORBEHOLD_OM_FORHOLDET =
  'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.';

const oppramsing = new Intl.ListFormat('nb-NO');

/** VS-U169. Ta med dagtallene som ikke får plass i de to svarkolonnene. */
export function dagerMedVilkaar(
  dagtall: readonly number[] | undefined,
  betingelse: Koerad['frist']['svar_betinget'] | undefined
): string | null {
  if (!dagtall || (!betingelse && dagtall.length <= 2)) return null;
  return `Svaret oppgir ${oppramsing.format(dagtall.map(String))} dager under ulike vilkår.`;
}

export const avslaattOppgjoersform = (poster: string[]) =>
  `${poster.length === 1 ? 'Oppgjørsformen' : 'Oppgjørsformene'} for ${oppramsing.format(poster)} er avslått`;

type Svarpost = NonNullable<Koerad['vederlag']['svarposter']>[number];

function postensOppgjoer({ post, betinget_tilbud }: Svarpost, ledd: Vederlagsledd): string {
  if (ledd.beloep !== undefined) return `${post} ${kroner(ledd.beloep)}`;
  switch (ledd.oppgjoer.form) {
    case 'tapt':
      return `Kravet i ${post} er tapt`;
    case 'ikke_sagt':
      return `Oppgjørsformen for ${post} er uavklart`;
    case 'avslaatt': {
      const avslag = betinget_tilbud
        ? `Byggherren krever tilbud for ${post}`
        : avslaattOppgjoersform([post]);
      const rest = ledd.oppgjoer.staar_igjen;
      return rest === undefined ? avslag : `${avslag}. ${BLANKETT.staarIgjen(rest)}`;
    }
    default:
      return `${post} ${oppgjoerstekst(ledd.oppgjoer)}`;
  }
}

interface Svarlinje {
  tekst: string;
  subsidiaert: boolean;
  venter?: true;
}

/** VS-U165 og #3631. Behold også like beløp med ulike vilkår. I Excel har ventingen egen kolonne. */
export function posteneMedVilkaar({
  svarposter,
  svar_betinget,
}: Koerad['vederlag']): Svarlinje[] | null {
  if (!svarposter?.some((p) => p.ledd.length > 1)) return null;
  return svarposter.flatMap((p): Svarlinje[] => {
    if (p.venter) {
      const rest = p.ledd[0]!.oppgjoer?.staar_igjen;
      const subsidiaert = !!svar_betinget;
      return [
        { tekst: `${p.post} venter på tilbud`, subsidiaert, venter: true },
        ...(rest ? [{ tekst: `${p.post} – ${BLANKETT.staarIgjen(rest)}`, subsidiaert }] : []),
      ];
    }
    return p.ledd.map((del) => {
      const vilkaar = BLANKETT.vilkaaret(del.foererIkkeFram, del.foererFram);
      const tekst = postensOppgjoer(p, del);
      return {
        tekst: BLANKETT.medVilkaar(tekst, vilkaar, del),
        subsidiaert: !!svar_betinget || del.foererIkkeFram.length > 0,
      };
    });
  });
}

export const KAN_IKKE_REGNES = 'Kan ikke regnes';

export const RESULTAT = {
  godkjent: 'Godkjent',
  delvis_godkjent: 'Delvis godkjent',
  avslaatt: 'Avslått',
};

/**
 * Om sporet telles, med eller uten beløp, og om kravet er med i summene (MM-U45 punkt 2 og 8), etter
 * stillingen kjernen gir.
 */
export const STILLINGENE: Record<Stilling, { telles: boolean; i_summene: string }> = {
  krevd: { telles: true, i_summene: 'Ja' },
  uten_beloep: { telles: true, i_summene: 'Nei, uten beløp' },
  varslet: { telles: true, i_summene: 'Nei, varslet' },
  bestrider: { telles: false, i_summene: 'Nei, bestrider en endringsordre' },
  inngaar_i_endringsordre: { telles: false, i_summene: 'Nei, inngår i en endringsordre' },
  trukket: { telles: false, i_summene: 'Nei, trukket' },
  paaberopelsen_trukket: { telles: false, i_summene: 'Nei, påberopelsen er trukket' },
  avslaget_paa_forholdet_godtatt: {
    telles: false,
    i_summene: 'Nei, avslaget på forholdet er godtatt',
  },
  falt_bort: { telles: false, i_summene: 'Nei, falt bort' },
  ikke_krevd: { telles: false, i_summene: 'Ikke krevd' },
};

/** Hva leseren må vite om et sammenfall (KA-U88 punkt 12 og 13). */
const OM_ENIGHETEN: Record<Enighetsvirkning, string | null> = {
  virksom: null,
  betinget: 'Betinget til forholdet er avklart',
  uten_virkning: 'Uten virkning',
};
export const omEnigheten = (
  enigheter: readonly { virkning: Enighetsvirkning | null }[]
): string[] =>
  enigheter.flatMap(
    ({ virkning }) =>
      (virkning === null ? 'Gjelder et tidligere svar' : OM_ENIGHETEN[virkning]) ?? []
  );

/** Enigheten når kravet mot en post i en endringsordre er avslått, i stedet for 0 kr eller 0 dager. */
export const AVSLAGET_GODTATT = 'Avslaget godtatt';
/**
 * En post avslaget lot stå (EO-U73 ledd 1), med beløpet eller dagene den hadde da. Teksten er i
 * fortid, fordi posten kan være erstattet etterpå (MM-U50).
 */
export const bleStaaende = (
  { navn, endringsordre, frist }: Pick<StaaendePost, 'navn' | 'endringsordre'> & { frist?: string },
  verdi: string | null
): string =>
  `${navn} i ${endringsordre} ble stående ${verdi === null ? 'uten beløp' : `på ${verdi}`}${frist ? ` for ${frist}` : ''}`;

/** Merket når totalentreprenøren har trukket påberopelsen eller godtatt avslaget (MM-U45 punkt 8). */
const SAKSMERKENE: Partial<Record<Saksbetegnelse, string>> = {
  paaberopelsen_trukket: 'Påberopelsen trukket',
  avslaget_paa_forholdet_godtatt: 'Avslaget godtatt av totalentreprenøren',
};
export const saksmerke = ({
  saksbetegnelse,
}: {
  saksbetegnelse: Saksbetegnelse | null;
}): string | null => (saksbetegnelse && SAKSMERKENE[saksbetegnelse]) ?? null;

/** De bestridte utsagnene i endringsordrene som gjelder vederlaget. De andre gjelder fristen. */
export const bestridtOmVederlaget = (koe: Koerad) =>
  new Set(koe.bestrider?.differansene.flatMap((d) => d.bestridt));

/** Byggherrens svar på påberopelsen med kontraktens ord (GR-U32, LV-U41). */
const FORHOLDSSVARET: Record<Hovedkategori, { godkjent: string; avslaatt: string }> = {
  endring: { godkjent: 'Enig i påberopelsen', avslaatt: 'Avslår kravet på endringsordre' },
  svikt: { godkjent: 'Har risikoen for forholdet', avslaatt: 'Har ikke risikoen for forholdet' },
  andre_forhold: {
    godkjent: 'Har risikoen for forholdet',
    avslaatt: 'Har ikke risikoen for forholdet',
  },
  force_majeure: {
    godkjent: 'Enig i at forholdet er force majeure',
    avslaatt: 'Avslår forholdet',
  },
};
/** Svaret når totalentreprenøren påberoper en endringsordre etter punkt 31.3. */
const SVARET_ETTER_31_3 = {
  godkjent: 'Enig i at forholdet er en endringsordre',
  avslaatt: 'Avslår forholdet',
};

export function forholdssvaret({ gruppe, underkategori, forhold }: Koerad): string | null {
  if (forhold.uten_svar) return utenSvarteksten(forhold);
  if (!forhold.svar || !gruppe) return null;
  const { resultat, mener_om_varselet: mener } = forhold.svar;
  const ordene = underkategori === 'endringsordre' ? SVARET_ETTER_31_3 : FORHOLDSSVARET[gruppe];
  const svaret = resultat === 'paalegg_frafalt' ? 'Frafaller pålegget' : ordene[resultat];
  return mener
    ? `Gjør gjeldende at varselet ${FEILET_VED_VARSELET[mener]}. Subsidiært: ${svaret.charAt(0).toLowerCase()}${svaret.slice(1)}`
    : svaret;
}

export const GRUPPENES_NAVN: Record<Rapportgruppe, string> = {
  endring: 'Endringer',
  svikt: 'Forsinkelse eller svikt ved byggherrens ytelser',
  andre_forhold: 'Andre forhold byggherren har risikoen for',
  force_majeure: 'Force majeure',
  flere_forhold: 'Endringsordrer for flere forhold',
  uten_krav: 'Endringsordrer uten krav om endringsordre',
};

/** Navnene på de fem nøkkeltallene (U-2 og U-15). */
export const NOEKKELTALLENE = {
  vederlagUtenforEo: 'Vederlag krevd utenfor EO',
  vederlagIEo: 'Vederlag i endringsordrer',
  uenighet: 'Uenighet om endringsordrer',
  fristUtenforEo: 'Fristforlengelse krevd utenfor EO',
  fristIEo: 'Endringsordrer med fristforlengelse',
};

/** En sum eller et antall i rapporten, med forklaringen. */
export interface Rapportsum {
  navn: string;
  enhet: 'kroner' | 'antall';
  forklaring: string;
  verdi: (s: Rapportsummer) => number;
}

export const RAPPORTENS_SUMMER: readonly Rapportsum[] = [
  {
    navn: 'Krav om endringsordre',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren har påberopt et forhold.',
    verdi: (s) => s.saker.krav,
  },
  {
    navn: 'Endringsordrer',
    enhet: 'antall',
    forklaring: 'Antall endringsordrer fra byggherren.',
    verdi: (s) => s.saker.endringsordrer,
  },
  {
    navn: NOEKKELTALLENE.vederlagUtenforEo,
    enhet: 'kroner',
    forklaring:
      'Summen av det totalentreprenøren krever nå i sakene som ikke inngår i en endringsordre. Trukne krav, krav som bestrider en endringsordre, og krav i saker der påberopelsen er trukket eller avslaget på den er godtatt, er ikke med.',
    verdi: (s) => s.krevd.sum,
  },
  {
    navn: 'Krav med beløp',
    enhet: 'antall',
    forklaring: 'Antall krav i «Vederlag krevd utenfor EO».',
    verdi: (s) => s.krevd.krav,
  },
  {
    navn: 'Krav uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall krav der ingen kravpost har et beløp. Kravene er ikke med i «Vederlag krevd utenfor EO», og hvert av dem gjør summen for lav.',
    verdi: (s) => s.krevd.uten_beloep,
  },
  {
    navn: 'Kravposter uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall kravposter etter regningsarbeid eller enhetspriser i kravene i de to radene over. Et krav kan ha både poster med beløp og poster uten.',
    verdi: (s) => s.krevd.kravposter_uten_beloep,
  },
  {
    navn: 'Varsler om vederlagsjustering',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren har varslet, men ikke sendt kravet.',
    verdi: (s) => s.krevd.varslet,
  },
  {
    navn: NOEKKELTALLENE.vederlagIEo,
    enhet: 'kroner',
    forklaring:
      'Summen av postene med beløp i endringsordrene. Fradrag med beløp er trukket fra. En post som en senere endringsordre har erstattet, er ikke med.',
    verdi: (s) => s.i_endringsordrer.sum,
  },
  {
    navn: 'Poster med beløp',
    enhet: 'antall',
    forklaring: 'Antall poster i «Vederlag i endringsordrer».',
    verdi: (s) => s.i_endringsordrer.poster,
  },
  {
    navn: 'Endringsordrer med beløp',
    enhet: 'antall',
    forklaring: 'Antall endringsordrer postene med beløp står i.',
    verdi: (s) => s.i_endringsordrer.endringsordrer,
  },
  {
    navn: 'Poster uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall poster uten beløp som ikke er erstattet. Postene er ikke med i «Vederlag i endringsordrer», og hver av dem gjør summen for lav.',
    verdi: (s) => s.i_endringsordrer.uten_beloep,
  },
  {
    navn: 'Overslag for poster uten beløp',
    enhet: 'kroner',
    forklaring:
      'Summen av overslagene byggherren har oppgitt i endringsordrene for poster uten beløp. Overslagene er ikke med i «Vederlag i endringsordrer».',
    verdi: (s) => s.i_endringsordrer.overslag.sum,
  },
  {
    navn: 'Poster med overslag',
    enhet: 'antall',
    forklaring: 'Antall poster uten beløp der byggherren har oppgitt et overslag.',
    verdi: (s) => s.i_endringsordrer.overslag.poster,
  },
  {
    navn: 'Fradrag uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall fradrag uten beløp som ikke er erstattet. Fradragene er ikke trukket fra «Vederlag i endringsordrer», og hvert av dem gjør summen for høy.',
    verdi: (s) => s.i_endringsordrer.fradrag_uten_beloep,
  },
  {
    navn: NOEKKELTALLENE.uenighet,
    enhet: 'kroner',
    forklaring:
      'Summen av differansene mellom kravene som bestrider en endringsordre, og postene de bestrider.',
    verdi: (s) => s.uenighet.sum,
  },
  {
    navn: 'Vederlagskrav som bestrider en endringsordre',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren bestrider vederlaget i en endringsordre.',
    verdi: (s) => s.krevd.bestrider,
  },
  {
    navn: 'Krav der differansen er regnet',
    enhet: 'antall',
    forklaring: 'Antall krav i «Uenighet om endringsordrer».',
    verdi: (s) => s.uenighet.regnet,
  },
  {
    navn: 'Krav der differansen ikke kan regnes',
    enhet: 'antall',
    forklaring:
      'Antall krav som bestrider en endringsordre der kravet eller posten er uten beløp. Et krav om både vederlagsjustering og særskilt vederlagsjustering kan være med i begge antallene.',
    verdi: (s) => s.uenighet.kan_ikke_regnes,
  },
  {
    navn: NOEKKELTALLENE.fristUtenforEo,
    enhet: 'antall',
    forklaring:
      'Antall saker med krav om fristforlengelse som ikke inngår i en endringsordre. De samme kravene er utelatt som i «Vederlag krevd utenfor EO».',
    verdi: (s) => s.frist.krav,
  },
  {
    navn: 'Varsler om fristforlengelse',
    enhet: 'antall',
    forklaring:
      'Antall saker der totalentreprenøren har varslet, men ikke sendt et krav med et antall dager.',
    verdi: (s) => s.frist.varslet,
  },
  {
    navn: 'Fristkrav som bestrider en endringsordre',
    enhet: 'antall',
    forklaring:
      'Antall krav om fristforlengelse i saker der totalentreprenøren bestrider en endringsordre.',
    verdi: (s) => s.frist.bestrider,
  },
  {
    navn: NOEKKELTALLENE.fristIEo,
    enhet: 'antall',
    forklaring:
      'Antall endringsordrer med minst én post som gir fristforlengelse og ikke er erstattet.',
    verdi: (s) => s.frist.endringsordrer,
  },
];

/** Det leseren må vite før tallene brukes (U-4). */
export const RAPPORTENS_FORBEHOLD: readonly string[] = [
  'Beløpene er eks. mva.',
  `«${NOEKKELTALLENE.vederlagUtenforEo}», «${NOEKKELTALLENE.vederlagIEo}» og «${NOEKKELTALLENE.uenighet}» legges ikke sammen.`,
  'Summene er beregninger og viser ikke hva partene har avtalt.',
  'Krav og poster uten beløp og varsler er ikke med i kronebeløpene.',
];

/** «Slik leses summene» (U-4), som spørsmålene leseren har. */
export const SLIK_LESES_SUMMENE: readonly { spoersmaal: string; svar: string }[] = [
  {
    spoersmaal: 'Hva er krevd?',
    svar: '«Vederlag krevd utenfor EO» er det totalentreprenøren krever nå i sakene som ingen endringsordre omfatter. Et krav som er erstattet av et nytt, telles bare med det nye beløpet. Kravet telles også når byggherren har svart. Et krav som bestrider en endringsordre, er ikke med.',
  },
  {
    spoersmaal: 'Hva står i endringsordrene?',
    svar: 'En endringsordre er som en bestilling, og hver post er en ordrelinje. «Vederlag i endringsordrer» er summen av postene med beløp, også i endringsordrer uten krav om endringsordre. Fradrag med beløp er trukket fra. En post som en senere endringsordre har erstattet, telles ikke. Kolonnen «I brevet» viser beløpene i endringsordren, og «Telles i summen» viser det som er med i summen. Byggherren krever en endringsordre som underlag for en faktura om vederlagsjustering. Rapporten viser ikke hva som er fakturert.',
  },
  {
    spoersmaal: 'Hva er uenigheten om endringsordrene?',
    svar: 'Totalentreprenøren kan bestride en post i en endringsordre med et nytt krav. Kravet legges ikke til summen av kravene. Rapporten viser i stedet differansen fra posten når den kan regnes. Eksempel: Kravet er på 420 000 kr, og posten det bestrider, er på 300 000 kr. Differansen er 120 000 kr. «Uenighet om endringsordrer» er summen av differansene. Den legges ikke til noen sum og sier ikke hva partene er enige om.',
  },
  {
    spoersmaal: 'Hvorfor mangler noen beløp?',
    svar: 'Et krav eller en post etter regningsarbeid eller enhetspriser står uten beløp i rapporten, også etter at arbeidet er gjort opp. Et krav som bare er varslet, har heller ikke et beløp. Et ukjent beløp er ikke 0. Rapporten viser hvor mange det er. De andre postene i endringsordren er med i summen. Et overslag fra byggherren står ved siden av summen når det er oppgitt i endringsordren.',
  },
  {
    spoersmaal: 'Hva betyr et fradrag uten beløp?',
    svar: 'Endringsordren har et fradrag etter enhetsprisene, og rapporten får ikke det endelige beløpet. Fradraget er derfor ikke trukket fra, og det gjør summen for høy. De andre postene kan fortsatt være underlag for en faktura.',
  },
  {
    spoersmaal: 'Hva er sammenfall?',
    svar: 'Byggherrens svar stemmer med kravet, eller totalentreprenøren har godtatt svaret. Har totalentreprenøren godtatt et svar på kravet, gir et nytt svar først sammenfall når de godtar det også.',
  },
  {
    spoersmaal: 'Hvorfor er ikke svarene og sammenfallet lagt sammen?',
    svar: 'Byggherrens svar og sammenfallet står ved hver sak. Et svar kan være subsidiært, og samme beløp kan stå både som svar og som sammenfall. Dagene med fristforlengelse legges heller ikke sammen. Rapporten teller antall krav og antall endringsordrer, og dagene står ved hver sak.',
  },
  {
    spoersmaal: 'Hvilke krav er ikke med i summen av kravene?',
    svar: 'Krav i saker som inngår i en endringsordre. Der telles postene i endringsordren i stedet. Trukne krav og krav som bestrider en endringsordre, er heller ikke med. Det samme gjelder krav i saker der totalentreprenøren har trukket påberopelsen eller godtatt at byggherren avslo den.',
  },
  {
    spoersmaal: 'Hva er tillegget?',
    svar: 'Tillegget er det nye beløpet minus det gamle når en ny post erstatter en gammel. Det regnes når postene gjelder det samme arbeidet og har beløp og samme oppgjørsform. Det står ved endringsordren og i arket «Poster» i Excel-fila, så fakturaene kan stemmes mot det. Tillegget legges ikke til summen, fordi den nye posten telles med hele beløpet.',
  },
  {
    spoersmaal: 'Hva sier rapporten ikke?',
    svar: `Rapporten viser brevene som er sendt eller registrert i løsningen. Den sier ikke hva partene har avtalt, hvem som har rett, eller om en frist er oversittet. «${SVAR_IKKE_REGISTRERT}» viser datoen totalentreprenøren sendte kravet eller påberopelsen, og antall dager fra den datoen til dagen rapporten er regnet ut. Fristene står ved kravet i saken. «${SVAR_I_DOKUMENT}» og «${VARSEL_ELLER_KRAV_I_DOKUMENT}» viser at det finnes et dokument partene har lagt til i saken. Dokumentet endrer ikke utfallet eller summene.`,
  },
];

/** Hvordan postene i arket «Poster» føres som ordrelinjer (U-20). */
export const SLIK_FOERES_POSTENE: readonly string[] = [
  'Arket «Poster» har én rad per post om vederlag i endringsordrene, så postene kan føres som ordrelinjer. En post som er erstattet, står i arket med henvisning til den nye posten.',
  'Er den erstattede posten ført, øker bestillingen bare med tillegget. Er den ikke ført, føres bare den nye posten.',
  `Står det «${KAN_IKKE_REGNES}», føres den nye posten i stedet for den gamle.`,
  'En post uten beløp har ikke et beløp å føre. Overslaget er en opplysning og ikke beløpet i posten.',
];
