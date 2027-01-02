import { PARTEN, PARTENS, stor } from '#kjerne/frosset/brevdeler.ts';
import { VEDERLAGSVARSLENES_NAVN } from '#kjerne/frosset/brevtittel.ts';
import { KORRESPONDANSETYPEN } from '#kjerne/frosset/tekst.ts';
import type { Betegnelse } from '#kjerne/utledning/visning.ts';
import type { Korrespondansetype, Oppgjoersform, Part, Spor } from '#kjerne/typer.ts';
import { OPPGJOERSHJEMMEL } from '#kjerne/spor/vederlag/format.ts';
import type { Utgiftene } from '#lib/kjernesak/vederlagskrav.ts';
import type { Brevet, Brevref, OppgittDato } from '../lesing';
import { STOERSTE_VEDLEGG } from '../vedlegg';
import { dato, haerdet } from './format';

export const VARSELNAVN = {
  '32.2': 'Varsel om irregulær endring',
  '33.4': 'Varsel om fristforlengelse',
  ...VEDERLAGSVARSLENES_NAVN,
};

export const BREVSTEG = {
  stegene: 'Stegene',
  sending: 'Sending',
  skriv: 'Skriv brevet',
  kontroller: 'Kontroller og send',
  punktene: 'Punktene i brevet',
  /** KA-U87, designdelen (svar 2A 18.11 i #2194): «Når du sender» i svaret på vederlaget og fristen. */
  valgene: 'Valgene i svaret avgjør om det stemmer med kravet, også når svaret har et forbehold.',
};

/** Et valgfritt spørsmål med radioknapper (oppdragsgiver 17.11 i #2137). */
export const VALG = {
  fjern: 'Fjern svaret',
  fjernNavn: (spoersmaal: string) => `Fjern svaret på «${spoersmaal}»`,
};

/** Grensen for et vedlegg, som serveren håndhever (`STOERSTE_VEDLEGG`). */
export const GRENSEN_FOR_VEDLEGG = `${STOERSTE_VEDLEGG / (1024 * 1024)} MB`;

export const SPORNAVN: Record<Spor, string> = haerdet({
  forhold: 'Forholdet',
  vederlag: 'Vederlagsjustering',
  frist: 'Fristforlengelse',
});

/** Kravet i bestemt form, slik visningen omtaler det (språkfila, «Kravet, ikke sporet»). */
/** «totalentreprenøren», eller «totalentreprenøren og byggherren» når begge har sagt noe. */
export const partene = (parter: readonly Part[]) => parter.map((p) => PARTEN[p]).join(' og ');

export const SAKSDELEN: Record<Spor, string> = haerdet({
  forhold: 'forholdet',
  vederlag: 'vederlagsjusteringen',
  frist: 'kravet om fristforlengelse',
});

export const KRAVET: Record<Spor, string> = haerdet({
  forhold: 'forholdet',
  vederlag: 'vederlagsjustering',
  frist: 'fristforlengelse',
});

/**
 * Tittelen som ble frosset med brevet, med sakens kode (LV-U27; frosset etter LV-U2 og LV-U25,
 * med MM-U9). Et registrert brev har ingen, og får etiketten «Dokument».
 */
export const brevtittel = (b: { art?: Brevet['art']; brevtittel: string | null }) =>
  b.brevtittel ?? (b.art === 'registrert' ? 'Dokument' : 'Brev');

/**
 * Henvisningen til et brev i visningen, i kortform: «brev 3», med brevets nummer i saken. Brevet
 * selv viser til et tidligere brev med merkingen og datoen (LV-U44); visningen er i saken, så
 * nummeret er nok. Registrert korrespondanse har ikke noe nummer og omtales slik brevteksten gjør
 * (LV-U45), eller med datoen den ble registrert.
 */
export const brevref = (b: Brevref) =>
  b.nummer !== null ? `brev ${b.nummer}` : (b.omtale ?? `brevet registrert ${dato(b.registrert)}`);

/** Brevet med dagen det ble sendt: «brev 3 av 2. november 2026». Omtalen har datoen selv (LV-U45). */
export const brevrefMedDatoen = (b: Brevref, sendt: string) =>
  b.nummer === null && b.omtale
    ? b.omtale
    : `${b.nummer === null ? 'brevet' : brevref(b)} av ${dato(sendt)}`;

/**
 * Henvisningen med avsenderen: «brev 3 fra TE». Omtalen av registrert korrespondanse nevner
 * parten selv (LV-U45), så den står ikke to ganger.
 */
export const brevrefFra = (b: Brevref, part: Part) =>
  b.nummer === null && b.omtale ? b.omtale : `${brevref(b)} fra ${part}`;

/** Henvisningen som begynner en linje: «Brev 3», eller «Brevet registrert …» uten nummer. */
export const brevrefStor = (b: Brevref) => stor(brevref(b));

export const brevrefMedDatoenStor = (b: Brevref, sendt: string) => stor(brevrefMedDatoen(b, sendt));

/**
 * Overskriften for brevet: «K201-KOE-017-03 · tittelen» med merkingen (LV-U44), og bare
 * tittelen for et brev uten merking.
 */
export const brevhode = (b: Pick<Brevet, 'merking' | 'art' | 'brevtittel'>) =>
  b.merking === null ? brevtittel(b) : `${b.merking} · ${brevtittel(b)}`;

/** Utgiftene etter punkt 34.1.3 i navnet på datoen (U-2 i BF-48, U-7 i BF-52). */
const UTGIFTENE_I_DATOEN: Record<Utgiftene, string> = {
  produktivitet: 'utgiftene ved produktivitetstap',
  rigg_og_drift: 'utgiftene til rigg og drift',
};
export const klarOverUtgiftene = (utgifter: Utgiftene) =>
  `Klar over ${UTGIFTENE_I_DATOEN[utgifter]}`;

/** Navnet på datoen parten har oppgitt. */
export const oppgittDato = (d: Pick<OppgittDato, 'hva' | 'utgifter'>): string =>
  d.hva === 'klar_over_utgiftene'
    ? klarOverUtgiftene(d.utgifter ?? 'produktivitet')
    : OPPGITT[d.hva];

export const OPPGITT: Record<Exclude<OppgittDato['hva'], 'klar_over_utgiftene'>, string> = haerdet({
  paalegg_mottatt: 'Pålegget mottatt',
  klar_over_forholdet: 'Klar over forholdet',
  mottatt: 'Dokumentet mottatt',
});

const FORMEN: Record<Oppgjoersform, readonly [navn: string, punkt: string]> = {
  tilbud: ['fast sum', '34.2.1'],
  enhetspriser: ['enhetspriser', '34.3'],
  regningsarbeid: ['regningsarbeid', '34.4'],
};
const UKJENT_FORM = 'metoden totalentreprenøren oppgir';

export const metodenavn = haerdet((m: unknown) => {
  const f = FORMEN[m as Oppgjoersform];
  return f ? `${f[0]} (punkt ${f[1]})` : UKJENT_FORM;
});

/** Oppgjørsformen uten henvisningen, i panelet og leselinjene (#3021). */
export const formnavn = (m: unknown) => FORMEN[m as Oppgjoersform]?.[0] ?? UKJENT_FORM;

/** Oppgjørsformen etter hjemmelen i standpunktet, som kjernen fører i `OPPGJOERSHJEMMEL`. */
export const oppgjoersformEtter = (hjemmel: string): Oppgjoersform | undefined =>
  (Object.keys(OPPGJOERSHJEMMEL) as Oppgjoersform[]).find((f) => OPPGJOERSHJEMMEL[f] === hjemmel);

/** Betegnelsene i MM-U30, slik lista står i system.md. */
export const BETEGNELSE: Record<Betegnelse, string> = haerdet({
  trukket: 'Trukket',
  falt_bort: 'Falt bort',
  spesifisert_krav_etterspurt: 'Byggherren har bedt om spesifisert krav (punkt 33.6.2)',
  venter_paa_svar: 'Svar ikke registrert',
  paalegg_frafalt: 'Byggherren har frafalt pålegget',
  enige: 'Sammenfall',
  byggherren_har_svart: 'Byggherren har svart',
  varslet: 'Varslet',
  ingen_varsel_eller_krav: 'Ingen varsel eller krav i saken',
});

/** Korrespondansen slik et brev omtaler den (LV-U45): parten, typen og datoen. Har begge partene
 * sagt noe i det, nevnes ingen av dem. */
export const omtalenAvKorrespondansen = (
  parter: readonly Part[],
  type: Korrespondansetype,
  d: string
) =>
  `${parter.length === 1 ? `${PARTENS[parter[0]!]} ` : ''}${KORRESPONDANSETYPEN[type].ubestemt} av ${dato(d)}`;

/** VS-U146 punkt 20: hva totalentreprenøren kan gjøre når saken er avsluttet, eller blir det. */
export const I_EN_NY_SAK =
  'Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak.';

/** Det totalentreprenøren har godtatt, så teksten skiller et avslag fra andre svar (#3622). */
export const detGodtatte = (avslag: boolean) => (avslag ? 'avslaget' : 'svaret');

/** Hvorfor saken ikke lenger er åpen (VS-U146 «Felles for vedtakene»). */
export type Lukning = 'avsluttet' | 'stengt';
export const SAKEN_ER: Record<Lukning, string> = {
  avsluttet: 'Saken er avsluttet.',
  stengt: 'Saken er stengt.',
};

/** Tekstene i de korte brevene fra totalentreprenøren (`Kortbrev`). */
export const KORTBREV = {
  forklaring: 'Forklaring',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  seBrevet: 'Se brevet før sending',
  tilbakeTil: 'utkastet',
};

/** Meldingen når det ikke er kjent om brevet eller endringsordren ble sendt (spørsmål 23 i #3670). */
export const ukjentOmSendt = (hva: string, omtalt: string, pronomen: 'den' | 'det') => ({
  tittel: `Vi vet ikke om ${hva} ble sendt`,
  forklaring: `Prøv å sende igjen. Ble ${omtalt} sendt, får du kvitteringen, og ${pronomen} sendes ikke to ganger.`,
});
