import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { dager, kroner } from '#kjerne/frosset/tekst.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type {
  Fristrad,
  Innsigelseshjemmel,
  Kravpost,
  MenerOmVarselet,
  Standpunkt,
} from '#kjerne/typer.ts';
import {
  forholdstilfellet,
  type Forholdsordene,
  type Forholdstilfelle,
} from '#kjerne/spor/forhold/tekst.ts';
import type { Brevref, Brevinnholdet, Standpunktet } from '../lesing';
import { utenforInnsigelsen } from '#lib/kjernesak/innsigelser.ts';
import type { Innsigelsesvisning } from '../innsigelser';
import type { Innsigelsen } from '../svarvilkaar';
import { FEILET_VED_VARSELET, innsigelsesordene, SKJEMA } from './svaret';
import { brevref, formnavn, metodenavn, oppgjoersformEtter } from './felles';
import { punkt, haerdet, oppramset } from './format';

/** Med «du» står utsagnet i panelet i svarskjemaet, uten henvisningen i parentes (#3021). */
const henvisningen = (du: boolean, hjemmel: string) => (du ? '' : ` (punkt ${hjemmel})`);

/** En grunn fra svaret på grunnlaget i brevet `brev`, som utsagn fra byggherren. */
export const grunntekst = haerdet((grunn: Subsidiaergrunn, du: boolean, brev: Brevref) =>
  grunn === 'avslaatt'
    ? `${du ? 'Du' : 'Byggherren'} har avslått forholdet i ${brevref(brev)}`
    : `${du ? 'Du' : 'Byggherren'} har en innsigelse mot varselet om forholdet i ${brevref(brev)}${henvisningen(du, '32.2')}`
);

/**
 * Standpunktet i den lukkede kravposten, kort og uten kravposten, som raden navngir (prototype v3,
 * `leselinje`). Bare standpunktene til oppgjørsformen, beløpet, varselet etter § 34.1.3, § 34.3.3 eller
 * § 34.4 og justeringen gjelder én kravpost; ellers `null`.
 */
function kortStandpunkt(
  s: Standpunkt,
  krevd: number | undefined,
  oppgir?: MenerOmVarselet
): string | null {
  switch (s.art) {
    case 'oppgjoersform': {
      const f = oppgjoersformEtter(s.hjemmel);
      // Svar 2 A 24.11: en beregningsregel godtas, fast sum godkjennes.
      const verb = f === 'enhetspriser' || f === 'regningsarbeid' ? 'Godtar' : 'Godkjenner';
      return (
        (s.aksepterer
          ? `${verb} ${formnavn(f)}`
          : s.oensket
            ? SKJEMA.menerForm(s.oensketJustert ? 'justerte_enhetspriser' : s.oensket)
            : `${verb} ikke ${formnavn(f)}`) +
        (s.kreverTilbud ? `, ${SKJEMA.kreverTilbudKort}` : '')
      );
    }
    // Byggherrens standpunkt, ikke løsningens konklusjon.
    case 'rettidighet':
      if (s.hjemmel === '34.1.3')
        return s.iTide
          ? null
          : SKJEMA.linjeInnsigelsen(s.hjemmel, s.mener ?? 'for_sent', s.begrenset);
      if (s.hjemmel !== '34.3.3' && s.hjemmel !== '34.4') return null;
      if (!s.iTide) return SKJEMA.linjeInnsigelsen(s.hjemmel, s.mener ?? 'for_sent');
      // VS-U77 punkt 10: «i tide» etter en innsigelse som står, er at innsigelsen gis opp.
      return oppgir
        ? `Gir opp innsigelsen om at ${innsigelsesordene(s.hjemmel, { henvisning: true, mener: oppgir })}`
        : `Ingen innsigelse mot varselet etter punkt ${s.hjemmel}`;
    case 'justering':
      return s.godtar ? 'Godtar justeringen' : 'Bestrider justeringen';
    case 'beloep':
      // KA-U72: uten aksept av tilbudet står ingen linje for beløpet.
      if (s.godkjent === undefined) return null;
      if (krevd === undefined) return `${kroner(s.godkjent)} godkjent`;
      if (s.godkjent === krevd) return `Hele beløpet på ${kroner(s.godkjent)} godkjent`;
      return `${kroner(s.godkjent)} av ${kroner(krevd)} godkjent`;
    default:
      return null;
  }
}

/** En linje i svaret på en lukket post: vilkåret, eller standpunktet under det. */
export interface Leselinje {
  tekst: string;
  vilkaar?: boolean;
}

/**
 * VS-U146 punkt 12–15. Selv med innsigelse mot ett varsel kan svaret frafalle en annen
 * innsigelse eller si at den ikke gjelder posten. Panelet og leselinjene viser det samme.
 */
export function virkningenAvITide(
  ved: readonly Innsigelsesvisning[],
  post?: Kravpost,
  navn?: string
): string | null {
  const tekst = ved.flatMap((x) => {
    if (!x.iTideBetyr || (x.iTideBetyr === 'gjelder_ikke' && !post)) return [];
    const varsler = post?.varsler?.filter((v) => v.hjemmel === x.hjemmel);
    const om =
      varsler && varsler.length > 1 ? varsler.find((v) => v.id === x.varsel)?.gjelder : null;
    const linje =
      x.iTideBetyr === 'gjelder_ikke' && post
        ? gjelderIkkeTekst(x.brev, post.betegnelse)
        : oppgivelsestekst(x.hjemmel, x.omtale?.brev ?? x.brev, true, navn, x.omtale?.mener);
    return [om ? `${linje} (varselet om «${om}»)` : linje];
  });
  return tekst.join('. ') || null;
}

/** Ved delvis frafall navngis både varslene innsigelsen gjelder, og dem den ikke lenger gjelder. */
export function medInnsigelsene(
  tekst: string,
  s: Extract<Standpunkt, { art: 'rettidighet' }>,
  ved: readonly Innsigelsesvisning[],
  post?: Kravpost,
  navn?: string
): string {
  if (s.iTide) return virkningenAvITide(ved, post, navn) ?? tekst;
  const gittOpp = ved.filter((x) => utenforInnsigelsen(s, x.varsel));
  const virkning = virkningenAvITide(gittOpp, post, navn);
  if (!virkning) return tekst;
  const valgte = (post?.varsler ?? []).flatMap((v) =>
    v.hjemmel === s.hjemmel && v.gjelder && !utenforInnsigelsen(s, v.id) ? [`«${v.gjelder}»`] : []
  );
  return `${tekst}${valgte.length ? ` (${oppramset(valgte)})` : ''}. ${virkning}`;
}

/** Leselinjene for kravposten med vilkåret for hvert standpunkt. */
function leselinjeneIPosten(
  linjer: Standpunktet[],
  post: Kravpost,
  vilkaar: (innsigelser: Innsigelsen[], heller?: boolean) => string,
  ved: readonly Innsigelsesvisning[] = []
): Leselinje[] {
  // Vilkåret står én gang for standpunkter med samme vilkår (#2182), med innsigelsene som rammer
  // kravposten (`standpunkteneMedVilkaar`). Bare et vilkår etter et annet for posten sier «heller ikke»
  // (#2280).
  const oppgir = ved.find((x) => x.iTideBetyr === 'gir_opp');
  let forrige: Innsigelsen[] | undefined;
  let vist = false;
  return linjer.flatMap((l) => {
    if (!('standpunkt' in l)) return [];
    const s = l.standpunkt;
    if (!('gjelder' in s) || s.gjelder !== post.id) return [];
    const kort = kortStandpunkt(
      s,
      s.art === 'beloep' ? (post.beloep ?? 0) : undefined,
      oppgir && (oppgir.omtale?.mener ?? 'for_sent')
    );
    if (!kort) return [];
    const t =
      s.art === 'rettidighet' &&
      s.hjemmel !== '34.1.3' &&
      (!s.iTide || ved.length > 1 || ved[0]?.iTideBetyr === 'gjelder_ikke')
        ? medInnsigelsene(kort, s, ved, post, post.betegnelse)
        : kort;
    const nytt = l.vilkaar !== forrige;
    forrige = l.vilkaar;
    if (!nytt || !l.vilkaar?.length) return [{ tekst: t }];
    const linje = vilkaar(l.vilkaar, vist);
    vist = true;
    return [{ tekst: linje, vilkaar: true }, { tekst: t }];
  });
}

/**
 * Standpunktet som utsagn fra byggherren, med «du» når byggherren leser det selv og
 * «byggherren» ellers. `krevd` er det totalentreprenøren krevde for posten. `post` er betegnelsen på kravposten
 * standpunktet gjelder, når kravet har flere (KA-U57). `etterLeddsetning` gir verbet før
 * subjektet, for en setning som begynner med en leddsetning: «…, legger byggherren til grunn …».
 * Det gjelder standpunktene som begynner med parten. Beløpet og dagene begynner med posten
 * («Fristforlengelse: …») og står aldri etter en leddsetning (`FRISTEN.standpunkt`).
 */
function standpunkttekstMedVanligeMellomrom(
  s: Standpunkt,
  du: boolean,
  krevd?: number,
  post?: string,
  etterLeddsetning = false,
  frist?: Fristrad
): string {
  const forPosten = post ? ` for ${post}` : '';
  const hvemLiten = du ? 'du' : PARTEN.BH;
  const hvem = stor(hvemLiten);
  const sier = (verb: string, resten: string) =>
    etterLeddsetning ? `${verb} ${hvemLiten} ${resten}` : `${hvem} ${verb} ${resten}`;
  switch (s.art) {
    case 'rettidighet':
      if (s.hjemmel === '34.4' && !s.iTide && (s.mener ?? 'for_sent') === 'for_sent')
        return sier('gjør', `gjeldende at ${innsigelsesordene('34.4', { post, henvisning: !du })}`);
      if (s.hjemmel === '33.6.2')
        return s.iTide
          ? sier('har', `ingen innsigelse mot svaret på forespørselen etter punkt 33.6.2`)
          : sier(
              'gjør',
              `gjeldende at svaret på forespørselen etter punkt 33.6.2 ${FEILET_VED_VARSELET[s.mener ?? 'for_sent']}`
            );
      return s.iTide
        ? sier('har', `ingen innsigelse mot varselet etter ${punkt(s.hjemmel)}${forPosten}`)
        : sier(
            'gjør',
            `gjeldende at varselet etter ${punkt(s.hjemmel)}${forPosten} ${FEILET_VED_VARSELET[s.mener ?? 'for_sent']}`
          ) +
            (s.begrenset !== undefined
              ? `, og godkjenner ${kroner(s.begrenset)} etter begrensningen`
              : '');
    // VS-U95: uten virkning, så teksten sier ingen følge.
    case 'ikke_svar':
      return sier(
        'gjør',
        `gjeldende at begrunnelsen ikke er et svar etter punkt 33.6.2 annet ledd`
      );
    case 'oppgjoersform': {
      const f = oppgjoersformEtter(s.hjemmel);
      const verb = f === 'enhetspriser' || f === 'regningsarbeid' ? 'godtar' : 'godkjenner';
      const formen =
        f === 'tilbud'
          ? 'fast sum totalentreprenøren tilbyr'
          : du &&
              s.aksepterer &&
              s.kravetsForm === 'justerte_enhetspriser' &&
              s.godkjenner === 'enhetspriser'
            ? 'oppgjør etter enhetspriser'
            : 'oppgjørsformen totalentreprenøren krever';
      return (
        (s.aksepterer
          ? sier(verb, `${formen}${forPosten}`)
          : sier(verb, `ikke ${formen}${forPosten}`) +
            (s.oensket
              ? `, og mener vederlaget skal justeres etter ${s.oensketJustert ? 'justerte enhetspriser' : (du ? formnavn : metodenavn)(s.oensket)}`
              : '')) +
        (s.kreverTilbud ? `, og krever et spesifisert tilbud${henvisningen(du, '34.2.1')}` : '')
      );
    }
    case 'justering':
      return s.godtar
        ? sier('godtar', `justeringen av enhetsprisene${forPosten}${henvisningen(du, '34.3.2')}`)
        : sier(
            'bestrider',
            `justeringen av enhetsprisene${forPosten}${henvisningen(du, '34.3.2')}`
          );
    case 'beloep': {
      const av = krevd !== undefined ? ` av ${kroner(krevd)}` : '';
      // `standpunktene` i `lesing.ts` tar ikke med et beløp uten standpunkt (KA-U72).
      return `Vederlagsjustering${forPosten}: ${hvemLiten} godkjenner ${kroner(s.godkjent!)}${av}`;
    }
    case 'forhold':
      return sier('svarer', `på forholdet: ${s.resultat}`);
    // KA-U81: standpunktet om hindringen nevner begge vilkårene.
    case 'hindring':
      return s.oppfylt
        ? sier('legger', `til grunn at fremdriften er hindret, og at hindringen skyldes forholdet`)
        : sier(
            'legger',
            `ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet`
          );
    case 'spesifisering':
      return s.iTide
        ? sier(
            'har',
            `ingen innsigelse om at kravet ble spesifisert for sent${henvisningen(du, '33.6.1')}`
          )
        : sier('gjør', `gjeldende at kravet ble spesifisert for sent${henvisningen(du, '33.6.1')}`);
    case 'dager': {
      const hva = `Fristforlengelse${forPosten}`;
      const ellers = frist?.innsigelser.length ? ' ellers' : '';
      if ((frist?.subsidiaert_resultat ?? frist?.resultat) === 'avslaatt')
        return `${hva}: ${hvemLiten} avslår${ellers} dagene`;
      if (s.vurdert === krevd && s.vurdert > 0)
        return `${hva}: ${hvemLiten} godkjenner${ellers} ${s.vurdert === 1 ? dager(1) : `alle ${s.vurdert} dagene`}`;
      return `${hva}: ${hvemLiten} godkjenner${ellers} ${dager(s.vurdert)}${krevd !== undefined ? ` av ${dager(krevd)}` : ''}`;
    }
    default:
      return `${hvem} tar stilling til ${(s satisfies never as Standpunkt).art}`;
  }
}

/** Et utsagn uten subjektet, med verbet for seg, så leddet kan stå først («Subsidiært er …»). */
type Utsagnet = readonly [verb: string, resten: string];

/**
 * Byggherrens standpunkt til forholdet i hvert tilfelle, med ordene brevet har (GR-U32, LV-U41,
 * `STANDPUNKTENE_I_FORHOLDET` i kjernen) i kortform.
 */
export const I_FORHOLDET: Record<Forholdstilfelle, Utsagnet> = haerdet({
  frafall: ['frafaller', 'pålegget (punkt 32.3 første ledd c)'],
  endringsordre: ['er', 'enig, og svaret er en endringsordre (punkt 32.3 første ledd a)'],
  endringsordren_staar: ['er', 'enig, og endringsordren i saken står'],
  enig_i_endring: ['er', 'enig i at pålegget innebærer en endring'],
  har_risikoen: ['har', 'risikoen for forholdet'],
  enig_31_3: ['er', 'enig i at forholdet er en endringsordre (punkt 31.3)'],
  avslag_endringsordre: ['avslår', 'kravet på endringsordre (punkt 32.3 første ledd b)'],
  har_ikke_risikoen: ['har', 'ikke risikoen for forholdet'],
  avslag: ['avslår', 'forholdet'],
});

/**
 * Byggherrens standpunkt i svaret på forholdet: varselet eller forholdet. Tråden og statuslinjen
 * bruker begge denne, så de sier det samme.
 */
export function iSvaretPaaForholdet(
  s: Standpunkt,
  brev: Brevref | null,
  f: Forholdsordene
): Utsagnet | null {
  const i = brev ? ` i ${brevref(brev)}` : '';
  if (s.art === 'rettidighet')
    return s.iTide
      ? ['har', `ingen innsigelse mot varselet etter ${punkt(s.hjemmel)}${i}`]
      : [
          'gjør',
          `gjeldende at varselet etter ${punkt(s.hjemmel)}${i} ${FEILET_VED_VARSELET[s.mener ?? 'for_sent']}`,
        ];
  if (s.art === 'forhold') return I_FORHOLDET[forholdstilfellet(s.resultat, f)];
  return null;
}

export const utsagnet = ([verb, resten]: Utsagnet) => `${verb} ${resten}`;

/** Radene i statuslinjen og roten i «Tilknyttede krav» (#2038). */
export const setningene = (rader: Brevinnholdet['standpunkter']): string[] =>
  rader
    .filter(({ standpunkt: s }) => s.art !== 'rettidighet' || !s.iTide)
    .map((r) => {
      const u = iSvaretPaaForholdet(r.standpunkt, null, r.ordene);
      if (!u) return standpunkttekst(r.standpunkt, false);
      return r.vilkaar?.length
        ? `subsidiært ${u[0]} byggherren ${u[1]}`
        : `byggherren ${utsagnet(u)}`;
    });

export const leselinjeneMedVilkaar = haerdet(leselinjeneIPosten);
export const leselinjene = (...x: Parameters<typeof leselinjeneMedVilkaar>): string[] =>
  leselinjeneMedVilkaar(...x).map((l) => l.tekst);

/**
 * VS-U77 punkt 10: byggherren gir opp innsigelsen mot varselet for kravposten fra `brev`, med
 * samme ord som brevet (oppdragsgiver 24.11 i #2314).
 */
export const oppgivelsestekst = haerdet(
  (
    hjemmel: Innsigelseshjemmel,
    brev: Brevref,
    du: boolean,
    post?: string,
    mener?: MenerOmVarselet
  ) =>
    `${du ? 'Du' : stor(PARTEN.BH)} gir opp innsigelsen i ${brevref(brev)} om at ${innsigelsesordene(hjemmel, { post, mener, henvisning: !du || hjemmel !== '34.4' || (!!mener && mener !== 'for_sent') })}`
);
/** Det en innsigelse gjelder eller ikke gjelder: `post`, eller et annet varsel enn før. */
export const postenEllerVarselet = (post: string, annetVarsel: boolean): string =>
  annetVarsel ? `varselet ${post} viser til nå` : post;

/** VS-U146 punkt 12. Innsigelsen i `brev` gjelder en annen post med samme varsel. */
const gjelderIkkeTekst = haerdet(
  (brev: Brevref, post: string) => `Innsigelsen i ${brevref(brev)} gjelder ikke ${post}`
);
export const standpunkttekst = haerdet(standpunkttekstMedVanligeMellomrom);
