/** Vederlagets ordlyd i brev og i linjen for byggherrens standpunkt. */

import { opplistet, SENT_I_LINJEN, SOM_FOER } from '../../frosset/ordlyd.ts';
import type { Hjemmel, Standpunkt } from '../../typer.ts';

const KRAVET_OM = 'justering av vederlaget';
const SAERSKILT_JUSTERING = 'Særskilt vederlagsjustering';
const JUSTERING = 'Vederlagsjustering';
const SAERSKILT_POST = 'den særskilte vederlagsjusteringen';
/** «eks. mva.» én gang i brevet: i innledningen til svaret og over tabellen i kravet (V12 i brevform C). */
const BELOEPENE_EKS_MVA = 'Beløpene i brevet er eks. mva.';

/** Det særskilte kravet etter § 34.1.3 annet ledd, med ordene i bestemmelsen. */
export const PRODUKTIVITET =
  'økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid';

export const VEDERLAGSKRAVETS_ORDLYD = {
  kravetOm: KRAVET_OM,
  begrunnelse: 'Begrunnelse',
  justeringsoverskrift: JUSTERING,
  saerskiltOverskrift: SAERSKILT_JUSTERING,
  riggoverskrift: 'Rigg og drift i forlenget byggetid',
  saerskiltPost: SAERSKILT_POST,
  /** Innledningen i kravet, med «eks. mva.» én gang i brevet, som i svaret (V12 i brevform C, svar A 11.12 i #2857). */
  innledning: (sak: string) =>
    `Totalentreprenøren krever justering av vederlaget i ${sak}. ${BELOEPENE_EKS_MVA}`,
  /** Overskriften på punktet for en kravpost etter en beregningsregel (svar B 11.12 i #2857). */
  kravpostoverskrift: (
    navn: string,
    pns: string | undefined,
    regel: 'enhetspriser' | 'regningsarbeid',
    justert: boolean | undefined
  ) => {
    const form =
      regel === 'regningsarbeid'
        ? 'regningsarbeid'
        : justert
          ? 'justerte enhetspriser'
          : 'enhetspriser';
    return `${navn} (${pns ? `PNS ${pns}, ${form}` : form})`;
  },
  enhetspriser: (post: string, justert: boolean | undefined) =>
    justert
      ? `Totalentreprenøren krever at ${post} gjøres opp etter kontraktens enhetspriser, justert etter NS 8407 punkt 34.3.2.`
      : `Totalentreprenøren krever at ${post} gjøres opp etter kontraktens enhetspriser etter NS 8407 punkt 34.3.1.`,
  varselOmEnhetspriser:
    'Varselet om justering av enhetsprisene etter NS 8407 punkt 34.3.3 første ledd',
  varslerOmEnhetspriser:
    'Kravet er også varsel om justering av enhetsprisene etter NS 8407 punkt 34.3.3 første ledd.',
  anslag: (beloep: string) => `Anslaget er ${beloep}. Anslaget er en opplysning og ikke et tilbud.`,
  regningsarbeid: (post: string) =>
    `Totalentreprenøren krever at ${post} gjøres opp som regningsarbeid etter NS 8407 punkt 30 og 34.4.`,
  varselOmRegningsarbeid: 'Varselet før regningsarbeidet settes i gang (NS 8407 punkt 34.4)',
  /** Hjemmelen står i setningen foran (#2857). */
  varslerOmRegningsarbeid: 'Kravet er også varsel før regningsarbeidet settes i gang.',
  kostnadsoverslag: (beloep: string) =>
    `Kostnadsoverslaget er ${beloep}. Overslaget er en opplysning og ikke et tilbud.`,
  varslene: {
    '34.1.2': {
      overskrift: 'Varselet om vederlagsjustering',
      gitt: 'Varsel om vederlagsjustering etter NS 8407 punkt 34.1.2',
      naa: 'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.',
    },
    '34.1.3': {
      overskrift: 'Varselet om særskilt vederlagsjustering',
      gitt: 'Varsel om særskilt vederlagsjustering etter NS 8407 punkt 34.1.3 tredje ledd',
      naa: 'Totalentreprenøren varsler særskilt etter NS 8407 punkt 34.1.3 tredje ledd.',
    },
  },
  trukketPost: (beskrivelse: string, post: string, brev: string) =>
    ` ${beskrivelse}. Totalentreprenøren trekker kravet i ${post}, fremsatt i ${brev}.`,
  saerskilt: (medKravposter: boolean) =>
    `Totalentreprenøren krever ${medKravposter ? 'i tillegg ' : ''}særskilt justering av vederlaget etter NS 8407 punkt 34.1.3 annet ledd for ${PRODUKTIVITET}.`,
  /** OV-U106: uten fast sum sier kravbrevet oppgjørsformen for posten i stedet for beløpet. */
  saerskiltEtterRegel: (regel: 'enhetspriser' | 'regningsarbeid', medKravposter: boolean) =>
    `Totalentreprenøren krever ${medKravposter ? 'i tillegg ' : ''}særskilt justering av vederlaget etter NS 8407 punkt 34.1.3 annet ledd for ${PRODUKTIVITET}, gjort opp ${regel === 'enhetspriser' ? 'etter kontraktens enhetspriser etter NS 8407 punkt 34.3.1' : 'som regningsarbeid etter NS 8407 punkt 30 og 34.4'}.`,
  trukketSaerskilt: (brev: string) =>
    `Totalentreprenøren trekker kravet om særskilt justering av vederlaget etter NS 8407 punkt 34.1.3 annet ledd, fremsatt i ${brev}.`,
  tilbudtePoster: (poster: string[]) =>
    `Kravet for ${opplistet(poster)} er et tilbud etter NS 8407 punkt 34.2.1.`,
  posterEtterBeregningsregel: (poster: string[]) =>
    `Kravet for ${opplistet(poster)} er ikke et tilbud, fordi ${poster.length > 1 ? 'postene' : poster[0]} gjøres opp etter en beregningsregel.`,
  postbeloep: (beloep: string, post: string) => `${beloep} i ${post}`,
  saerskiltBeloep: (beloep: string) => `${beloep} etter NS 8407 punkt 34.1.3 annet ledd`,
  riggbeloep: (beloep: string) => `${beloep} for rigg og drift`,
  kravetsBeloep: (deler: string[]) => (deler.length ? deler.join(' og ') : 'uten krevd beløp'),
};

/** Metoden byggherren mener vederlaget skal justeres etter, når tilbudet ikke er akseptert. */
const METODEN = {
  enhetspriser: 'etter enhetspriser (NS 8407 punkt 34.3)',
  regningsarbeid: 'som regningsarbeid (NS 8407 punkt 34.4)',
} as const satisfies Record<
  NonNullable<Extract<Standpunkt, { art: 'oppgjoersform' }>['oensket']>,
  string
>;

/** Oppgjøret byggherren mener, når tilbudet om fast sum ikke er akseptert (#2588, V9 i brevform C). */
const OPPGJOERET_BYGGHERREN_MENER = {
  enhetspriser: 'etter enhetsprisene i kontrakten (NS 8407 punkt 34.3)',
  regningsarbeid: 'som regningsarbeid (NS 8407 punkt 34.4)',
} as const satisfies Record<keyof typeof METODEN, string>;

/** TEs beregningsregel i standpunktet, etter hjemmelen. */
const REGELEN = {
  '34.3': METODEN.enhetspriser,
  '34.4': METODEN.regningsarbeid,
} as const;

/**
 * Standpunktet til beregningsregelen for en kravpost (KA-U54, OV-U115 punkt 5) og kravet om
 * spesifisert tilbud (KA-U69, KA-U71). Ordlyden er design (prototype v3, `#svar`).
 */
export function beregningsregeltekst(
  hjemmel: keyof typeof REGELEN,
  aksepterer: boolean,
  oensket: keyof typeof METODEN | undefined,
  kreverTilbud: boolean | undefined,
  post: string | null,
  ukjentPost: 'kravposten' | 'saerskilt'
): string {
  const forPosten = forKravpost(post);
  const regelen = REGELEN[hjemmel];
  if (aksepterer)
    return `byggherren godtar at ${post ?? 'vederlaget'} gjøres opp ${regelen}. Byggherren godkjenner ikke mengder, priser, kostnader eller noe beløp.`;
  const mener = oensket ? `, og mener det skal justeres ${METODEN[oensket]}` : '';
  const tilbud = kreverTilbud
    ? ` Byggherren krever at totalentreprenøren gir et spesifisert tilbud for ${post ?? (ukjentPost === 'saerskilt' ? SAERSKILT_POST : 'kravposten')} (NS 8407 punkt 34.2.1 første ledd).`
    : '';
  return `byggherren godtar ikke at vederlaget${forPosten} justeres ${regelen}${mener}.${tilbud}`;
}

/**
 * Standpunktet til justeringen av enhetsprisene (KA-U68, OV-U115 punkt 5), for kravposten `post`,
 * eller i svaret på varselet etter § 34.3.3 når `post` er `null` (VS-U77 punkt 30). Standpunktet
 * godkjenner ingen priser, mengder eller beløp.
 */
export function justeringstekst(godtar: boolean, post: string | null): string {
  const forPosten = forKravpost(post);
  if (godtar)
    return `byggherren godtar at enhetsprisene${forPosten} justeres (NS 8407 punkt 34.3.2). Byggherren godkjenner ikke priser, mengder eller beløp.`;
  return post
    ? `byggherren bestrider at enhetsprisene for ${post} skal justeres (NS 8407 punkt 34.3.2), og mener ${post} skal gjøres opp etter kontraktens enhetspriser.`
    : 'byggherren bestrider at enhetsprisene skal justeres (NS 8407 punkt 34.3.2).';
}

/** Varslene i vederlaget i svaret, og hjemmelen for hvert (LV-U34, V8 i brevform C). */
const VARSELET_OG_HJEMMELEN = {
  '34.1.2': { varselet: 'varselet om vederlagsjustering', hjemmel: 'NS 8407 punkt 34.1.2' },
  '34.1.3': {
    varselet: 'varselet om særskilt justering for nedsatt produktivitet eller forstyrrelser',
    hjemmel: 'NS 8407 punkt 34.1.3 tredje ledd',
  },
  '34.3.3': {
    varselet: 'varselet om justering av enhetsprisene',
    hjemmel: 'NS 8407 punkt 34.3.3 første ledd',
  },
  '34.4': { varselet: 'varselet om regningsarbeid', hjemmel: 'NS 8407 punkt 34.4' },
} as const satisfies Partial<Record<Hjemmel, { varselet: string; hjemmel: string }>>;

const medHjemmelen = <T extends Record<string, { varselet: string; hjemmel: string }>>(
  varslene: T
): Record<keyof T, string> =>
  Object.fromEntries(
    Object.entries(varslene).map(([h, v]) => [h, `${v.varselet} etter ${v.hjemmel}`])
  ) as Record<keyof T, string>;

export const VEDERLAGSSVARETS_ORDLYD = {
  svaretGjelder: () => `kravet om ${KRAVET_OM}`,
  innledning: (brev: string) =>
    `Byggherren svarer på totalentreprenørens krav om ${KRAVET_OM} i ${brev}. ${BELOEPENE_EKS_MVA}`,
  forholdet: 'Forholdet',
  varselet: 'Varselet om vederlagsjustering (punkt 34.1.2)',
  /** V5 i brevform C: overskriften er posten selv. */
  kravpostoverskrift: (navn: string, hjemmel: string) => `${navn} (punkt ${hjemmel})`,
  saerskiltOverskrift: `${SAERSKILT_JUSTERING} (punkt 34.1.3 annet ledd)`,
  enigI: 'beløpet',
  varseletISvaret: medHjemmelen(VARSELET_OG_HJEMMELEN),
  /** V8 i brevform C: varselet uten hjemmelen, som står i parentes sist i setningen. */
  varseletOgHjemmelen: VARSELET_OG_HJEMMELEN,
  /**
   * LV-U98 punkt 2 og LV-U99: følgen byggherren gjør gjeldende, med «derfor» eller «derfor uansett»
   * (V14 i brevform C). Ordene er arbeidsvalget 07.12 i #2737, etter kontraktsteksten.
   */
  foelgenAvSentVarsel: {
    '34.1.2': (derfor: string) => `at kravet på vederlagsjustering ${derfor} er tapt`,
    '34.1.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} har tapt retten til å påberope seg påløpte utgifter som grunnlag for krav på vederlagsjustering`,
    '34.3.3': (derfor: string) =>
      `at totalentreprenøren ${derfor} bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til`,
    '34.4': (derfor: string) =>
      `at totalentreprenøren ${derfor} bare har krav på dekning av de utgiftene byggherren måtte forstå at totalentreprenøren har hatt, med tillegg av påslag til dekning av indirekte kostnader, risiko og fortjeneste, jf. punkt 30.3.1 tredje ledd`,
  },
  /** LV-U98 punkt 3: avslaget av forholdet, etter setningen om det (arbeidsvalget 07.12 i #2737). */
  ikkeGrunnlag: 'Byggherren mener derfor at det ikke er grunnlag for kravet om vederlagsjustering.',
  fastSum: (aksepterer: boolean, post: string | null, oensket?: keyof typeof METODEN) =>
    aksepterer
      ? `byggherren godkjenner oppgjør som fast sum${post ? ` for ${post}` : ''} med beløpet og forbeholdene som ellers fremgår av svaret i dette brevet.`
      : `byggherren aksepterer ikke tilbudet${post ? ` for ${post}` : ''} (NS 8407 punkt 34.2.2 første ledd). Byggherren mener ${post ?? 'vederlaget'} skal gjøres opp ${OPPGJOERET_BYGGHERREN_MENER[oensket!]}.`,
  oversiktPost: 'Post',
  oversiktKrevd: 'Krevd',
  /** V7 i brevform C: laget i overskriften, og uten lag bare «Godkjent». */
  oversiktGodkjent: (laget: string | null) => (laget ? `Godkjent ${laget}` : 'Godkjent'),
  oversiktSum: 'Sum',
  /** V10 i brevform C: oppgjørsformen i cellen for en post uten fast beløp. */
  oppgjoersformICellen: {
    regningsarbeid: 'Regningsarbeid',
    enhetspriser: 'Enhetspriser',
  } satisfies Record<keyof typeof METODEN, string>,
  /** LV-U97 punkt 5: posten har ikke noe standpunkt i laget, fordi en innsigelse rammer den. */
  ikkeILagetICellen: '–',
  /** KA-U69: byggherren krever et spesifisert tilbud for posten. */
  tilbudKrevesICellen: 'Tilbud kreves',
};

// ---------- Linjen for byggherrens standpunkt (MM-U9) ----------

const forKravpost = (post: string | null | undefined) => (post ? ` for ${post}` : '');

export const VEDERLAGSLINJENS_ORDLYD = {
  saerskilt: 'særskilt justering (punkt 34.1.3 annet ledd)',
  justeringenEllers: 'justeringen ellers',
  begrenset: (beloep: string) => `begrenset etter punkt 34.1.3 til ${beloep}`,
  tilbudetIkkeAkseptert: (post?: string) =>
    `tilbudet${forKravpost(post)} ikke akseptert (punkt 34.2.2)`,
  beregningsregelenIkkeGodtatt: (hjemmel: string, post?: string) =>
    `beregningsregelen${forKravpost(post)} ikke godtatt (punkt ${hjemmel})`,
  forSent: (hjemmel: Hjemmel, post?: string) =>
    `${SENT_I_LINJEN[hjemmel]}${forKravpost(post)} kom for sent`,
  forSentFoer: (hjemmel: Hjemmel, post?: string) =>
    `${SENT_I_LINJEN[hjemmel]}${forKravpost(post)} kom for sent${SOM_FOER}`,
  iTide: (hjemmel: Hjemmel) => `${SENT_I_LINJEN[hjemmel]} kom i tide`,
  gittOpp: (hjemmel: Hjemmel) => `innsigelsen mot ${SENT_I_LINJEN[hjemmel]} gitt opp`,
  justeringBestridt: (post?: string) =>
    `justeringen av enhetsprisene${forKravpost(post)} bestridt (punkt 34.3.2)`,
  justering: (godtar: boolean) =>
    `justeringen av enhetsprisene ${godtar ? 'godtatt' : 'bestridt'} (punkt 34.3.2)`,
  avslaatt: (post?: string) => `avslått${forKravpost(post)}`,
  godkjent: (beloep: string, post?: string) => `godkjent med ${beloep}${forKravpost(post)}`,
};
