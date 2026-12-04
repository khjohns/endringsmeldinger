/** Vederlagets ordlyd i brev og i linjen for byggherrens standpunkt. */

import { opplistet, SENT_I_LINJEN, stor } from '../../frosset/ordlyd.ts';
import type { Hjemmel, Standpunkt } from '../../typer.ts';

const KRAVET_OM = 'justering av vederlaget';
const SAERSKILT_JUSTERING = 'Særskilt vederlagsjustering';
const JUSTERING = 'Vederlagsjustering';
const SAERSKILT_POST = 'den særskilte vederlagsjusteringen';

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
  kravpostbeskrivelse: (beskrivelse: string, pns?: string) =>
    `${beskrivelse}${pns ? ` (PNS ${pns})` : ''}.`,
  tilbud: (beloep: string) => `Totalentreprenøren tilbyr ${beloep}`,
  enhetspriser: (post: string, justert: boolean | undefined) =>
    justert
      ? `Totalentreprenøren krever at ${post} gjøres opp etter kontraktens enhetspriser, justert etter NS 8407 punkt 34.3.2.`
      : `Totalentreprenøren krever at ${post} gjøres opp etter kontraktens enhetspriser etter NS 8407 punkt 34.3.1.`,
  varselOmEnhetspriser: 'Varselet om justering av enhetsprisene etter NS 8407 punkt 34.3.3',
  varslerOmEnhetspriser:
    'Kravet er varsel om justering av enhetsprisene etter NS 8407 punkt 34.3.3.',
  anslag: (beloep: string) => `Anslaget er ${beloep} Anslaget er en opplysning og ikke et tilbud.`,
  regningsarbeid: (post: string) =>
    `Totalentreprenøren krever at ${post} gjøres opp som regningsarbeid etter NS 8407 punkt 34.4 og punkt 30.`,
  varselOmRegningsarbeid: 'Varselet før regningsarbeidet settes i gang (NS 8407 punkt 34.4)',
  varslerOmRegningsarbeid:
    'Kravet er varsel før regningsarbeidet settes i gang (NS 8407 punkt 34.4).',
  kostnadsoverslag: (beloep: string) =>
    `Kostnadsoverslaget er ${beloep} Overslaget er en opplysning og ikke et tilbud.`,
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
  saerskilt: (beloep: string, medKravposter: boolean) =>
    `Totalentreprenøren krever ${medKravposter ? 'i tillegg ' : ''}særskilt justering av vederlaget etter NS 8407 punkt 34.1.3 annet ledd for ${PRODUKTIVITET} med ${beloep}`,
  /** OV-U106: uten fast sum sier kravbrevet oppgjørsformen for posten i stedet for beløpet. */
  saerskiltEtterRegel: (regel: 'enhetspriser' | 'regningsarbeid', medKravposter: boolean) =>
    `Totalentreprenøren krever ${medKravposter ? 'i tillegg ' : ''}særskilt justering av vederlaget etter NS 8407 punkt 34.1.3 annet ledd for ${PRODUKTIVITET}, gjort opp ${regel === 'enhetspriser' ? 'etter kontraktens enhetspriser etter NS 8407 punkt 34.3.1' : 'som regningsarbeid etter NS 8407 punkt 34.4 og punkt 30'}.`,
  trukketSaerskilt: (brev: string) =>
    `Totalentreprenøren trekker kravet om særskilt justering av vederlaget etter NS 8407 punkt 34.1.3 annet ledd, fremsatt i ${brev}.`,
  rigg: (beloep: string) =>
    `Totalentreprenøren krever ${beloep} for rigg og drift i forlenget byggetid.`,
  tilbudtePoster: (poster: string[]) =>
    `Kravet for ${opplistet(poster)} er et tilbud etter NS 8407 punkt 34.2.1.`,
  posterEtterBeregningsregel: (poster: string[]) =>
    `${stor(opplistet(poster))} gjøres opp etter en beregningsregel, og kravet for ${poster.length > 1 ? 'dem' : 'den'} er ikke et tilbud.`,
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

/** Oppgjøret byggherren mener, når tilbudet om fast sum ikke er akseptert (#2588). */
const OPPGJOERET_BYGGHERREN_MENER = {
  enhetspriser: 'etter enhetsprisene i kontrakten (NS 8407 punkt 34.3)',
  regningsarbeid: 'som regningsarbeid, etter regningene for arbeidet (NS 8407 punkt 34.4)',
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
    return `byggherren godtar at vederlaget${forPosten} justeres ${regelen}. Det godkjenner ikke mengder, priser, kostnader eller noe beløp.`;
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
    return `byggherren godtar at enhetsprisene${forPosten} justeres (NS 8407 punkt 34.3.2). Det godkjenner ikke priser, mengder eller beløp.`;
  return post
    ? `byggherren bestrider at enhetsprisene for ${post} skal justeres (NS 8407 punkt 34.3.2), og mener ${post} skal gjøres opp etter kontraktens enhetspriser.`
    : 'byggherren bestrider at enhetsprisene skal justeres (NS 8407 punkt 34.3.2).';
}

export const VEDERLAGSSVARETS_ORDLYD = {
  svaretGjelder: () => `kravet om ${KRAVET_OM}`,
  innledning: (brev: string) =>
    `Byggherren svarer på totalentreprenørens krav om ${KRAVET_OM} i ${brev}. Beløpene i brevet er eks. mva.`,
  forholdet: 'Forholdet',
  varselet: 'Varselet om vederlagsjustering (punkt 34.1.2)',
  kravpostoverskrift: (navn: string, hjemmel: string) =>
    `Vederlagsjustering for ${navn} (punkt ${hjemmel})`,
  saerskiltOverskrift: `${SAERSKILT_JUSTERING} (punkt 34.1.3 annet ledd)`,
  enigI: 'beløpet',
  varseletISvaret: {
    '34.1.2': 'varselet om vederlagsjustering etter NS 8407 punkt 34.1.2',
    '34.1.3':
      'varselet om særskilt justering for nedsatt produktivitet eller forstyrrelser etter NS 8407 punkt 34.1.3 tredje ledd',
    '34.3.3': 'varselet om justering av enhetsprisene etter NS 8407 punkt 34.3.3 første ledd',
    '34.4': 'varselet om regningsarbeid etter NS 8407 punkt 34.4',
  },
  // VS-U4 og VS-U87 punkt 30 for § 34.3.3, § 34.1.3 tredje ledd.
  foelgenAvSentVarsel: {
    '34.1.3':
      'at totalentreprenøren har tapt retten til å påberope seg påløpte utgifter som grunnlag for kravet',
    '34.3.3':
      'at totalentreprenøren bare har krav på den justeringen av enhetsprisene byggherren måtte forstå at forholdet ville føre til',
  },
  ingenBeloep: (harKravposter: boolean, harSaerskilt: boolean) => {
    const poster = [
      ...(harKravposter ? ['vederlagsjusteringen'] : []),
      ...(harSaerskilt ? [SAERSKILT_POST] : []),
    ];
    return `Byggherren godkjenner etter dette ikke noe beløp for ${poster.join(' eller ')}.`;
  },
  fastSum: (aksepterer: boolean, post: string | null, oensket?: keyof typeof METODEN) =>
    aksepterer
      ? `byggherren godkjenner oppgjør som fast sum${post ? ` for ${post}` : ''} med beløpet og forbeholdene som fremgår av svaret.`
      : `byggherren aksepterer ikke tilbudet${post ? ` for ${post}` : ''} (NS 8407 punkt 34.2.2 første ledd). Byggherren mener vederlaget${post ? ' for kravposten' : ''} skal justeres ${OPPGJOERET_BYGGHERREN_MENER[oensket!]}.`,
  godkjent: (godkjent: string) => `byggherren godkjenner ${godkjent}.`,
  delvis_godkjent: (godkjent: string, krevd: string) =>
    `byggherren godkjenner ${godkjent} av de krevde ${krevd}.`,
  avslaatt: () => 'byggherren avslår kravet.',
  oversiktPost: 'Post',
  oversiktKrevd: 'Krevd',
  oversiktSum: 'Sum',
};

// ---------- Linjen for byggherrens standpunkt (MM-U9) ----------

/** VS-U81: innsigelsen svaret leses med, står i et tidligere svar. */
const SOM_FOER = ', som gjort gjeldende i et tidligere svar';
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
