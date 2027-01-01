import { liste } from '#kjerne/frosset/brevdeler.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import type { Kravpost, Oppgjoersform, Standpunkt } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import type { Innsigelsen } from '../svarvilkaar';
import type { Posten } from '../vederlagsoversikt';
import { SKJEMA, innsigelsenOmVarselet, FEILET_VED_VARSELET } from './svaret';
import { brevref, brevrefStor } from './felles';
import { standpunkttekst } from './standpunkt';
import { dato, medSkille, punkt, haerdet } from './format';

// Behold store bokstaver i omtalen av brevet.
const midtISetning = (vilkaar: string) => vilkaar.replace(/^Hvis /, 'hvis ');

const MOT_BEREGNINGSREGELEN = 'innsigelsen mot beregningsregelen';

/** Hva hver oppgjørsform heter i en tabellcelle, med «pkt.» der hjemmelen står (OV-U75). */
const OPPGJOERSFORMEN: Record<Oppgjoersform, string> = {
  tilbud: 'Tilbud om fast sum (pkt. 34.2.1)',
  enhetspriser: 'Enhetspriser (pkt. 34.3)',
  regningsarbeid: 'Regningsarbeid (pkt. 34.4)',
};

const SAERSKILT_FORM: Record<Oppgjoersform, string> = {
  tilbud: 'tilbud om fast sum',
  enhetspriser: 'enhetspriser',
  regningsarbeid: 'regningsarbeid',
};

/** Utgiftene kravposten er krevd særskilt for, med brevets ord for rigg og drift. */
const SAERSKILT: Record<NonNullable<Kravpost['saerskilt']>, string> = {
  produktivitet: 'Nedsatt produktivitet',
  rigg_og_drift: 'Rigg og drift i forlenget byggetid',
};

/** Siden for vederlaget (BF-44, prototypen `vederlagsoversikt.html` v3, oppsett B). */
export const VEDERLAGET = haerdet({
  tittel: 'Vederlagsjustering',
  kortet: 'Kravet og svaret',
  stilling: {
    avgjort: 'Avklart',
    trukket: 'Trukket',
    bortfalt: 'Falt bort',
    venter_paa_tilbud: 'Venter på tilbud',
    betinget: 'Betinget enighet',
    ubesvart: '',
    besvart: '',
  },
  betinget: 'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.',
  /** EO-U49 punkt 15: ved vilkåret svaret ble sendt med, og i forbeholdet. */
  endringsordrenErSvaret: 'Endringsordren er byggherrens svar på forholdet.',
  /** Vilkåret for svaret i brevet når endringsordren er det siste svaret på kravet (#3728). */
  tidligereBetinget: (svaret: Brevref) =>
    `Svaret i ${brevref(svaret)} gjaldt bare hvis forholdet ga grunnlag for kravet.`,
  senereVilkaar: (vilkaar: Innsigelsen[]): string =>
    `Svaret gjelder bare ${midtISetning(VEDERLAGET.lagetVilkaar(vilkaar))}.`,
  tapt: 'Kravet er tapt hvis innsigelsen fører frem.',

  /** Navnet på beløpet i svaret. `tidligere`: endringsordren er det siste svaret (#3728). */
  godkjent: (vilkaar: readonly Innsigelsen[], tidligere: boolean): string =>
    tidligere
      ? 'Byggherren godkjente'
      : `Byggherren godkjenner${
          vilkaar.length ? ` ${midtISetning(VEDERLAGET.lagetVilkaar(vilkaar))}` : ''
        }`,
  /**
   * Under beløpet i et tidligere svar, for innsigelsen mot varselet etter punkt 34.1.2, som er det
   * eneste vilkåret summen kan ha (#3728). Mener byggherren at varselet mangler, sier teksten ikke
   * at det er gitt.
   */
  gjaldtBareHvis: (vilkaar: readonly Innsigelsen[]): string | null => {
    const [i] = vilkaar;
    if (i?.art !== 'varsel') return null;
    return !i.mener || i.mener === 'for_sent'
      ? `Gjaldt bare hvis varselet etter ${punkt(i.hjemmel)} kom i tide.`
      : `Gjaldt bare hvis det ble varslet i tide etter ${punkt(i.hjemmel)}.`;
  },

  /** Brevene kortet leser kravet og svaret av (U-2). */
  kilde: (krav: Brevref, svar: Brevref | null) =>
    svar ? `Kravet i ${brevref(krav)} og svaret i ${brevref(svar)}` : `Kravet i ${brevref(krav)}`,
  krever: 'Totalentreprenøren krever',
  /** Kravet er trukket eller falt bort uten et svar. */
  krevde: 'Totalentreprenøren krevde',
  ikkeSvart: 'Byggherren har ikke svart på dette kravet.',
  /** Beløpet i et krav i registreringene i høyre kolonne, med hjemlene kravet også varsler etter (U-12). */
  kravbeloep: (beloep: number, varsler: readonly string[] = []) =>
    varsler.length
      ? `${kroner(beloep)}, med varsel etter ${punkt(...varsler)}.`
      : `${kroner(beloep)}.`,
  /** Innsigelsen som ikke må føre frem (U-2), med brevets ord. */
  innsigelsen: (i: Innsigelsen) =>
    i.art === 'grunn'
      ? SKJEMA.grunnen(i.grunn, i.brev)
      : i.art === 'varsel'
        ? i.hjemmel === '33.6.2'
          ? `innsigelsen om at svaret på forespørselen ${FEILET_VED_VARSELET[i.mener ?? 'for_sent']}`
          : innsigelsenOmVarselet(i.hjemmel, i.mener)
        : i.art === 'beregningsregel'
          ? MOT_BEREGNINGSREGELEN
          : i.art === 'justering'
            ? 'avslaget på justeringen av enhetsprisene'
            : i.art === 'spesifisering'
              ? 'innsigelsen om at kravet ble spesifisert for sent'
              : 'innsigelsen om hindringen',
  /** Vilkåret ved beløpet: «Hvis innsigelsen … ikke fører frem» (U-2, LV-U4 punkt 4). */
  vilkaar: (innsigelser: string[], heller: boolean) =>
    heller
      ? `Hvis heller ikke ${liste(innsigelser)} fører frem`
      : `Hvis ${liste(innsigelser)} ikke fører frem`,
  lagetVilkaar: (innsigelser: readonly Innsigelsen[], heller = false): string =>
    VEDERLAGET.vilkaar(innsigelser.map(VEDERLAGET.innsigelsen), heller),
  /** Kortformen i «Tilknyttede krav» gjelder bare innsigelsen om et sent varsel. */
  vilkaarVedSummen: (vilkaar: readonly Innsigelsen[]): string => {
    const [i] = vilkaar;
    return i?.art === 'varsel' && (!i.mener || i.mener === 'for_sent')
      ? `Hvis varselet etter ${punkt(i.hjemmel)} kom i tide`
      : VEDERLAGET.lagetVilkaar(vilkaar);
  },
  eksMva: 'eks. mva.',
  /** Beløpet ved navnet på posten i linja under summen (BF-44 U-2). */
  postbeloep: (navn: string, verdi: string) => `${navn} ${verdi}`,
  /** Det byggherren skriver at står igjen når varselet etter punkt 34.1.2 kom for sent (VS-U164). */
  staarIgjen: (post: string, tekst: string) =>
    `Dette står igjen for ${post} hvis innsigelsen fører frem: ${tekst}`,
  /** Innsigelsen, med kravposten når kravet har flere. */
  utenLag: (s: Standpunkt, post: Pick<Posten, 'post'> | null) =>
    `${standpunkttekst(s, false, undefined, post?.post)}.`,
  perPost: 'Per post',
  /**
   * Vilkåret ved en post i tabellen «Per post» når byggherren ikke godtar beregningsregelen for
   * posten (svar A 24.11 i #2242, OV-U32).
   */
  postvilkaar: (innsigelser: readonly 'beregningsregel'[]) =>
    VEDERLAGET.vilkaar(
      innsigelser.map(() => MOT_BEREGNINGSREGELEN),
      false
    ),
  post: 'Post',
  krevd: 'Krevd',
  /** Oppgjørsformen for posten, med utgiftene kravet etter punkt 34.1.3 gjelder (OV-U106, OV-U152). */
  oppgjoersform: (
    f: Oppgjoersform | undefined,
    { saerskilt, justert }: Pick<Kravpost, 'saerskilt' | 'justert'> = {}
  ) =>
    saerskilt
      ? medSkille(
          SAERSKILT[saerskilt],
          f ? (justert ? 'justerte enhetspriser' : SAERSKILT_FORM[f]) : null
        )
      : f === undefined
        ? ''
        : justert
          ? 'Justerte enhetspriser (pkt. 34.3.2)'
          : OPPGJOERSFORMEN[f],
  /** Forbeholdet etter GR-U34, som svaret ble sendt med, og stillingen i forholdet nå (U-3, D-3). */
  forbehold: (
    svar: Brevref,
    forholdssvar: Brevref | null,
    avklartVedEndringsordren: boolean,
    tidligere = false
  ) =>
    (tidligere
      ? `${VEDERLAGET.tidligereBetinget(svar)} `
      : `Svaret i ${brevref(svar)} gis under forutsetning av at forholdet gir grunnlag for kravet. `) +
    (avklartVedEndringsordren
      ? VEDERLAGET.endringsordrenErSvaret
      : forholdssvar
        ? `Byggherren har senere svart på forholdet i ${brevref(forholdssvar)}.`
        : 'Svar på forholdet er ikke registrert.'),
  tilForholdet: 'Gå til forholdet',
  /** Regningsarbeid som liste, uten tabell (U-13). */
  regning: {
    oppgjoersform: 'Oppgjørsform',
    regningsarbeid: 'Regningsarbeid etter punkt 34.4.',
    svaret: (godtar: boolean, svar: Brevref, tidligere: boolean) =>
      `Byggherren ${tidligere ? 'godtok' : 'godtar'}${godtar ? '' : ' ikke'} regningsarbeid i ${brevref(svar)}.`,
    varsel: 'Varsel før arbeidet',
    /** `b` er `null` når varselet står i en annen sak. */
    varselet: (b: Brevref | null, sendt: string) =>
      `${b ? `${brevrefStor(b)}, ${dato(sendt)}` : `Varsel sendt ${dato(sendt)}`} (pkt. 34.4 første ledd)`,
    overslag: 'Kostnadsoverslag',
    overslaget: (beloep: number, krav: Brevref) =>
      `${kroner(beloep)} ifølge totalentreprenøren i ${brevref(krav)}, ${dato(krav.registrert)}`,
  },
});
