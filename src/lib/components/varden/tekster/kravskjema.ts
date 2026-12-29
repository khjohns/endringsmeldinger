import { hjemmelForUtgiftene } from '#kjerne/innganger/blankett.ts';
import { opplistet, stor } from '#kjerne/frosset/brevdeler.ts';
import { VEDERLAGSVARSLENES_NAVN } from '#kjerne/frosset/brevtittel.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import type { Utgiftene } from '#lib/kjernesak/vederlagskrav.ts';
import type { Brevref } from '../lesing';
import { BREVSTEG, brevref, klarOverUtgiftene } from './felles';
import { dato, punkt, haerdet, oppramset } from './format';
import { BREVTYPER } from './handlingene';
import { FRISTKRAV } from './fristkrav';
import { SKJEMA } from './svaret';

const GODTA = BREVTYPER.find((b) => b.type === 'godta')!.tekst;
const IKKE_VALGT = 'Ikke valgt ennå.';

/**
 * TEs krav om vederlagsjustering (BF-14, prototype v4, økt 3 i #1663). Ordene følger språkfila:
 * «vederlagsjustering» og «særskilt vederlagsjustering», partene fullt ut, «brev» og ikke
 * «versjon», og et trekk kalles ikke avkall (KA-U75, D-18).
 */
export const KRAVSKJEMA = haerdet({
  /** Den nye påberopelsen: påminnelsen om tilbudet gjelder kravene (MM-U34 punkt 1). */
  svaretPaaPaaberopelsen: (svar: Brevref) =>
    `Gjeldende svar på påberopelsen er ${brevref(svar)}. Du kan ikke godta det svaret her etter at du har sendt brevet.`,
  // 1. Vederlagsjusteringen.
  postene: 'Vederlagsjustering',
  posteneHjemmel: ['34.1.1', '34.1.2'],
  posteneIntro: 'Beløpene er eks. mva.',
  kolonner: ['Post', 'Oppgjørsform', 'PNS', 'Beløp'],
  nyPost: 'Ny kravpost',
  // Kjernen gir betegnelsen når kravet sendes (KA-U53).
  nyBetegnelse: 'Ny',
  beskrivelse: 'Beskrivelse av posten',
  beskrivelseHjelp: 'Står i brevet og i endringsordren.',
  form: 'Oppgjørsform',
  former: [
    { verdi: 'tilbud' as const, tekst: 'Fast sum' },
    { verdi: 'enhetspriser' as const, tekst: 'Enhetspriser' },
    { verdi: 'regningsarbeid' as const, tekst: 'Regningsarbeid' },
  ],
  formnavn: { tilbud: 'Fast sum', enhetspriser: 'Enhetspriser', regningsarbeid: 'Regningsarbeid' },
  beloep: 'Beløpet du krever',
  beloepHjelp: 'Beløpet er et tilbud byggherren kan godkjenne.',
  justert: 'Enhetsprisene',
  justeringer: [
    { verdi: false, tekst: 'Kontraktens' },
    { verdi: true, tekst: 'Justerte' },
  ],
  // VS-U136.
  enhetspris: 'Enhetsprisene i posten',
  enhetsprisHjelp: 'Skriv en eller flere, for eksempel «Graving, 1 000 kr per tonn».',
  anslag: 'Anslag',
  anslagHjelp: 'En opplysning, ikke et tilbud.',
  overslag: 'Kostnadsoverslag',
  overslagKort: 'Overslag',
  overslagHjelp:
    'En opplysning, ikke et tilbud. Varsle byggherren hvis overslaget ser ut til å bli overskredet.',
  pns: 'PNS',
  pnsHjelp: 'Byggherren kan velge en annen PNS-kode i endringsordren.',
  /**
   * Varselet heter etter hva det gjelder (språkfila, «Navnet på et varsel»). Et navn som ender
   * med en leddsetning, får komma foran verbet. Uten valg er det stedet som ikke er valgt.
   */
  varsellinje: (hjemmel: string, tekst: string) => {
    const navn =
      VEDERLAGSVARSLENES_NAVN[hjemmel as keyof typeof VEDERLAGSVARSLENES_NAVN] ??
      `Varsel etter ${punkt(hjemmel)}`;
    if (tekst === IKKE_VALGT.toLowerCase()) return `${navn}: ${tekst}`;
    const komma = navn.endsWith('settes i gang') ? ',' : '';
    return `${navn}${komma} ${tekst.startsWith('gis ') ? '' : 'er '}${tekst}`;
  },
  tilVarslene: 'Se «Varslene»',
  ferdig: 'Ferdig',
  endre: 'Endre',
  endrePost: (post: string) => `Endre ${post}`,
  fyllUt: 'Fyll ut',
  fyllUtPost: (post: string) => `Fyll ut ${post}`,
  fjernNy: 'Fjern posten',
  trekk: (post: string) => `Trekk ${post}`,
  trekkes: 'Trekkes',
  trekket: (post: string) => `Kravet i ${post} trekkes i dette brevet. Du kan angre før du sender.`,
  angre: 'Angre',
  angreTrekk: (post: string) => `Angre trekket av ${post}`,
  utenBeloep: 'Uten beløp',
  anslaatt: (b: string) => `anslag ${b}`,
  overslaget: (b: string) => `overslag ${b}`,
  justerte: 'justerte',
  endretFra: (brev: Brevref, foer: string, naa: string) =>
    `Endret fra ${brevref(brev)}: ${foer} → ${naa}`,
  ny: 'Ny post i dette brevet',
  sumFaste: 'Sum faste beløp',
  leggTil: 'Legg til kravpost',
  taMedIgjen: (post: string, beskrivelse: string) => `Ta med igjen ${post} ${beskrivelse}`,
  /** Utkastet når et annet krav er blitt gjeldende mens det sto (svaret på spørsmål 53 i #1065). */
  oppdatertMed: (brev: Brevref) =>
    `Utkastet er oppdatert med kravet i ${brevref(brev)}. Det du selv har skrevet eller endret, står.`,
  /** Postene og fristene kravet i brevet ikke har (svaret 23.12 i #3342). */
  staarEndret: (brev: Brevref, poster: string[]) =>
    `${stor(oppramset(poster))} er ikke med i kravet i ${brevref(brev)}, men står i utkastet fordi du har endret ${poster.length > 1 ? 'dem' : 'den'}.`,
  // 2. Den særskilte vederlagsjusteringen, og rigg og drift, er kravposter (OV-U89, OV-U152).
  saerskilt: {
    produktivitet: {
      navn: 'Særskilt vederlagsjustering',
      hjemmel: [hjemmelForUtgiftene('produktivitet')],
      hjelp: 'Økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid.',
      leggTil: 'Legg til særskilt vederlagsjustering',
    },
    rigg_og_drift: {
      navn: 'Rigg og drift i forlenget byggetid',
      hjemmel: [hjemmelForUtgiftene('rigg_og_drift')],
      hjelp:
        'Kompensasjonen for rigg og drift i uendret byggetid gjelder kontrakten samlet og kreves utenfor saken.',
      leggTil: 'Legg til rigg og drift i forlenget byggetid',
    },
  },
  /** Rigg og drift er ikke et tilbud (OV-U115 punkt 4). */
  riggBeloepHjelp: 'Beløpet følger av hvor lenge byggetiden forlenges.',
  // 3. Varslene (prototype v4).
  varslene: 'Varslene',
  varselkolonner: ['Punkt', 'Varselet', 'Slik står det i brevet'],
  varselnavn: { ...VEDERLAGSVARSLENES_NAVN } as Record<string, string>,
  gjelderHele: 'Gjelder hele kravet',
  gjelderPost: (post: string) => `Gjelder ${post}`,
  gjelderPoster: (poster: string[]) => `Gjelder ${opplistet(poster)}`,
  ingenPostViserTil: 'Ingen kravpost viser til det',
  gisIBrevet: 'Gis i dette brevet.',
  gittI: (b: Brevref) => `Gitt i ${brevref(b)}.`,
  gittMedKravet: (b: Brevref) => `Gitt med kravet i ${brevref(b)}.`,
  /** U-3 i BF-51: datoen varselet ble sendt, og om totalentreprenøren har oppgitt den (OV-U5). */
  sendtDato: (sendt: string, oppgitt: boolean) =>
    `Sendt ${dato(sendt)}${oppgitt ? ' (datoen er oppgitt)' : ''}.`,
  /** Datoene ved varselet etter punkt 34.1.2 når det gis i brevet: radene fra svaret (#3016, #3017). */
  datorader: {
    ...SKJEMA.datorader,
    // Datoen heter etter det som skjer: varselet er ikke sendt før brevet sendes (språkfila).
    varsles: 'Varsles',
  },
  virkningVarselet: 'Kravet kan tapes hvis varselet kommer for sent.',
  gittFoerNavn: FRISTKRAV.gittFoer,
  /** Varslene kravposten eller kravet bygger på (VS-U146 punkt 9, VS-U164), som i `VARSELVALGET`. */
  hvilkeVarsler: (hva: string) => `Hvilke varsler bygger ${hva} på?`,
  kravet: 'kravet',
  /** Kunnskapsdatoen for et varsel gitt før (VS-U146 punkt 17). */
  klarOverUtgiftene: (d: string, b: Brevref | null, utgifter: Utgiftene) =>
    `${klarOverUtgiftene(utgifter)} ${dato(d)}${b ? `, oppgitt i ${brevref(b)}` : ''}.`,
  ikkeValgt: IKKE_VALGT,
  /** LV-U74. Forbeholdet er for det skjemaet ellers ikke fanger opp (oppdragsgiver 06.12, #1901). */
  forbeholdHjelp: 'Skriv forbehold som ikke står andre steder i skjemaet.',
  /** KA-U90: varselet i brevkontrollen når den nye versjonen har det byggherren godkjente (U-20 i BF-14). */
  sammeBeloep: (svar: Brevref) =>
    `Kravet har samme beløp som byggherren godkjente i ${brevref(svar)}.`,
  sammeDager: (svar: Brevref) =>
    `Kravet har samme antall dager som byggherren godkjente i ${brevref(svar)}.`,
  /** MM-U34 punkt 1: i brevkontrollen for en ny versjon, under «Når du sender» (U-20 i BF-14). */
  virkningNyttBrev: (svar: Brevref) =>
    `Du kan ikke godta svaret i ${brevref(svar)} etter at brevet er sendt. Vil du godta svaret, bruker du «${GODTA}» i stedet.`,
  // Det som mangler, med feltet (MM-U32, språkfila: «<Verb> <feltet>.»).
  mangler: 'Dette mangler før brevet kan lages:',
  iPosten: (post: string, tekst: string) => `${post}: ${tekst}`,
  ingenPoster: 'Legg til en kravpost.',
  alleTrekkes: 'Legg til en kravpost, eller trekk hele kravet på siden for vederlagsjusteringen.',
  manglerBeskrivelse: 'Beskriv posten.',
  manglerForm: 'Velg oppgjørsformen.',
  manglerBeloep: 'Skriv beløpet.',
  manglerJustert: 'Velg kontraktens eller justerte enhetspriser.',
  merEnnNull: 'Beløpet må være mer enn 0 kr.',
  manglerEnhetspris: 'Skriv enhetsprisene.',
  manglerVarselet: (hjemmel: string) => `Velg varselet etter ${punkt(hjemmel)}.`,
  // Panelet til høyre (U-15, U-16).
  punktene: BREVSTEG.punktene,
  punkteneHjelp: 'Oppdateres mens du skriver.',
  antallPoster: (n: number) => (n === 1 ? '1 kravpost' : `${n} kravposter`),
  antallVarsler: (n: number, iBrevet: number) =>
    `${n === 1 ? '1 varsel' : `${n} varsler`}${iBrevet ? ` · ${iBrevet} gis i dette brevet` : ''}`,
  skrevet: 'Skrevet',
  ikkeSkrevet: 'Ikke skrevet',
  forbeholdPunkt: 'Forbehold',
  fasteBeloep: 'Faste beløp',
  anslagIkkeKrevd: 'Anslag og overslag, ikke krevd',
  fordelingPns: 'Fordeling på PNS',
  pnsRad: (faste: number, anslag: number) => {
    if (!anslag) return kroner(faste);
    const anslaatt = `${kroner(anslag)} anslått`;
    return faste ? `${kroner(faste)} + ${anslaatt}` : anslaatt;
  },
  // U-3: veiledningen etter Del II punkt 184 stopper ikke kravet.
  pnsOver: (pns: string[], grense: number) =>
    `${pns.length === 1 ? `PNS ${pns[0]} har` : `PNS ${pns.join(' og ')} har hver`} over ${kroner(grense)}. Ved fakturering etter endringsordren skal endringen da fordeles på PNS-kodene (Del II punkt 184). Byggherren kan velge en annen PNS-kode i endringsordren.`,
  tilbudet: (poster: string[]) =>
    `Kravet for ${opplistet(poster)} er et tilbud etter punkt 34.2.1. Byggherren kan godkjenne ${poster.length === 1 ? 'beløpet' : 'beløpene'}.`,
  trekkesListe: (poster: string[]) => `${stor(opplistet(poster))} trekkes.`,
  oppgisIKravet: 'Oppgis i kravet',
  tidslinjeSendes: 'Kravet sendes',
  naarDuSender: 'I dag når du sender',
  // Brevkontrollen og kvitteringen.
  forrigeKravet: (krav: Brevref) => `Kravet i ${brevref(krav)}`,
  seBrevet: 'Se brevet før sending',
  sendTekst: 'Send til byggherren',
  tilbakeTil: 'utkastet',
  kvittering: 'Brevet er sendt til byggherren.',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  forkastTekst: 'Utkastet slettes med kravpostene og forbeholdet. Det kan ikke gjøres om.',
});
