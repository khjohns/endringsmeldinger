/**
 * Visningen i fristsporet: etiketten for varselet etter § 33.4 og forespørselen etter § 33.6.2.
 * `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { sakensKode } from '../../format/brevet.ts';
import { forlengetFrist } from '../../regler/hverdager.ts';
import { foresporselIDokumentet } from '../../utledning/dokumentene.ts';
import {
  foresporsleneISvaret,
  svarPaaForesporsler,
  type ForesporselOgSvar,
} from '../../utledning/foresporsler.ts';
import { somStaar } from '../../utledning/oppgjoeret.ts';
import {
  betingelsenVedVisning,
  enighetenVises,
  slikDenVises,
} from '../../utledning/slikdenvises.ts';
import type { Fristresultat } from '../../regler/typer.ts';
import { fristavslagene, type PostMedDager } from '../../utledning/godtattavslag.ts';
import type { Svarbetingelse } from '../../utledning/gjeldende.ts';
import { alleKravene, beggeDelene } from '../../utledning/bortfallet.ts';
import { sakenErAapen, prinsipaltOgSubsidiaert } from '../../utledning/predikater.ts';
import type { ForlengelseneISakene } from '../../utledning/forlengelsene.ts';
import type { Utledning } from '../../utledning/typer.ts';
import type { EnighetIRapporten, Enighetsvirkning, Sporsvisning } from '../../utledning/visning.ts';
import {
  betegnelsen,
  dagtallene,
  innholdIFristen,
  utregningIFristen,
  type FristIKravet,
} from './format.ts';
import {
  datoMedTillegg,
  fristenEtterForlengelsene,
  fristeneISporet,
  type Forlengelse,
} from './utledning.ts';
import type { Krav, Sakskode, Svar } from '../../typer.ts';
import { FRISTEN_I_BLANKETTEN, OM_FORESPORSELEN } from './ordlyd.ts';
import { kalenderdag, dokumenterI } from '../../format/leser.ts';

/** VS-U161. Bare hovedbrevets kvittering fra prosjekthotellet. */
export type Leveringskvittering = { event_id: string; levert: string | null };

// Et senere krav kan være svar uten at TE har valgt å knytte det til brevet (VS-U163 nr. 4).
const venterPaaDagene = (u: Utledning, f: Utledning['spor']['frist']['foresporsler'][number]) =>
  sakenErAapen(u) &&
  !u.bortfall[f.foresporsel] &&
  f.kilde === 'sendt_herfra' &&
  !f.kravVedSending &&
  !f.svar &&
  !f.etterfoelgendeKrav.length;

export function foresporsleneIVisningen(
  u: Utledning,
  kvitteringer: readonly Leveringskvittering[]
) {
  // MM-U31, #1141. Brevet og leveringen står også når det ikke lenger ventes svar.
  return beggeDelene(u, 'frist')
    .flatMap((s) => s.foresporsler)
    .map((f) => {
      const tidspunkt =
        f.kilde === 'sendt_herfra' && kvitteringer.find((k) => k.event_id === f.hendelse)?.levert;
      const levert = tidspunkt ? kalenderdag(tidspunkt) : undefined;
      return visForesporsel(u, f, levert);
    });
}

/** MM-U9. Hver rad i tråden følger henvisningene til og med sitt eget svar. */
export function foresporslerVedSvaret(
  u: Utledning,
  svar: Svar,
  synlige: ReturnType<typeof foresporsleneIVisningen>
) {
  const valg = foresporsleneISvaret(svar);
  if (!valg?.length) return [];
  const plass = u.journal.findIndex((h) => h.id === svar.dokument);
  const vedSvaret = svarPaaForesporsler(dokumenterI(u.journal.slice(0, plass + 1)));
  return vedSvaret
    .filter((f) => valg.some((h) => h.element === f.foresporsel))
    .map((f) => {
      const sendt = synlige.find((x) => x.foresporsel === f.foresporsel);
      // Kravet ved utsendelse og leveringskvitteringen hører til den opprinnelige forespørselen.
      return visForesporsel(u, { ...f, kravVedSending: sendt?.kravVedSending }, sendt?.levert);
    });
}

function visForesporsel(
  u: Utledning,
  { byggherrenViserTil: valgt, ...f }: ForesporselOgSvar,
  levert?: string | null
) {
  const dokument =
    f.kilde === 'dokument' ? foresporselIDokumentet(u, f.hendelse, f.foresporsel) : undefined;
  const krav = f.kravVedSending && alleKravene(u, 'frist').find((k) => k.id === f.kravVedSending);
  return {
    ...f,
    venterPaaDagene: venterPaaDagene(u, f),
    ...dokument,
    ...(valgt && {
      byggherrenViserTil: {
        ...valgt,
        ...foresporselIDokumentet(u, valgt.hendelse, valgt.element),
      },
    }),
    ...(levert ? { levert } : {}),
    opplysninger: [
      ...(dokument ? [OM_FORESPORSELEN.brev] : []),
      ...(f.kravMedUkjentRekkefoelge ? [OM_FORESPORSELEN.sammeDag] : []),
      ...(krav
        ? FRISTEN_I_BLANKETTEN.alleredeKrevd(
            innholdIFristen(krav).frister.map((f) => ({ navn: betegnelsen(f), dager: f.dager }))
          )
        : []),
      ...(f.medKrav || (!krav && !f.svar && f.etterfoelgendeKrav.length)
        ? [OM_FORESPORSELEN.medDager]
        : f.svar
          ? [OM_FORESPORSELEN.utenDager]
          : []),
    ],
  };
}

export const VISNING_I_FRISTEN = {
  paaleggFrafalt: () => false,
  // § 33.6.2: til forespørselen er besvart.
  kravetErEtterspurt: (u) => u.spor.frist.foresporsler.some((f) => venterPaaDagene(u, f)),
  // Oppdragsgiver 22.10 (#1126): bare før kravet, som er varselet når sporet ikke har noe.
  varseletikett: (u) =>
    !slikDenVises(u).spor.frist.varsler['33.4'] && slikDenVises(u).spor.frist.krav.length === 0
      ? 'varsel_ikke_registrert'
      : null,
  // HF-U29 punkt 8, HF-U31 og HF-U32: dagene for hver frist, og punkt 33.7 annet ledd.
  senkning: {
    godkjenteTall: (svar) => dagtallene(svar.utregning),
    bestemmelse: () => '33.7',
  },
} satisfies Sporsvisning;

/** Én frist i kravet, svaret eller enigheten, med betegnelsen i kontrakten (U-1, KA-U74). */
export interface Fristdager {
  betegnelse: string;
  dager: number;
}

/** Én frist i enigheten. `dager` er `null` bare når kravet om fristen er avslått (`avslaatt`). */
export interface FristIEnigheten {
  betegnelse: string;
  dager: number | null;
  /**
   * Bare når enigheten er at kravet om fristen er avslått i en KOE som bestrider dager: postene som
   * står som før (EO-U73 ledd 1). `dager` er da `null`.
   */
  avslaatt?: PostMedDager[];
}

/** ID-en fristen har i alle kravversjonene, også når navnet er rettet (KA-U79). */
interface MedId {
  id: string;
}

/**
 * Én frist i en enighet i rapporten, med navnet fra kravversjonen enigheten gjelder.
 * `siste_betegnelse` er navnet i den siste kravversjonen som har fristen, også etter et trekk (KA-U79).
 */
interface FristIRapportensEnighet extends FristIEnigheten, MedId {
  siste_betegnelse: string;
}

/** Kravet, svaret og enigheten om fristen i sakslisten (#1022). Dagene står per frist og legges ikke sammen (KA-U74). */
export interface FristenISakslisten {
  svar_betinget?: Svarbetingelse;
  krav: { frister: Fristdager[] } | null;
  /**
   * `resultat` gjelder hele svaret, `antall_godkjent` er fristene som har fått alle dagene
   * (`resultatForSvaret`), og `subsidiaert` sier om minst én frist har et betinget svar.
   * Vilkåret kan gjelde forholdet eller dagene for den enkelte fristen.
   */
  svar: {
    resultat: Fristresultat;
    antall_godkjent: number;
    subsidiaert: boolean;
    frister: (Fristdager & { resultat: Fristresultat; subsidiaert: boolean })[];
  } | null;
  enighet: {
    frister: FristIEnigheten[];
    virkning: Enighetsvirkning;
  } | null;
}

/** Betegnelsen i kontrakten for fristen med `id`, i den siste formen den hadde i sporet. */
function betegnelseFor(sist: ReadonlyMap<string, FristIKravet>, id: string): string {
  const f = sist.get(id);
  return f ? betegnelsen(f) : id;
}

/**
 * Resultatet for hele svaret på fristen, som etikett i sakslisten (HF-U7, KA-U79): godkjent når hver
 * frist har fått alle dagene, avslått når ingen frist har fått dager, og ellers delvis godkjent.
 */
function resultatForSvaret(resultater: readonly Fristresultat[]): Fristresultat {
  if (resultater.every((r) => r === 'godkjent')) return 'godkjent';
  if (resultater.every((r) => r === 'avslaatt')) return 'avslaatt';
  return 'delvis_godkjent';
}

/**
 * Byggherrens gjeldende svar på fristen: dagene og resultatet for hver frist, og om
 * svaret har et subsidiært standpunkt, med resultatet for hele
 * svaret og hvor mange frister som har fått alle dagene.
 */
function fristsvaretISakslisten(
  u: Utledning,
  sist: ReadonlyMap<string, FristIKravet>,
  betingelse: Svarbetingelse | undefined
): FristenISakslisten['svar'] {
  const saken = slikDenVises(u);
  const svar = saken.spor.frist.gjeldendeSvar;
  if (!svar || !('frister' in svar.utregning)) return null;
  const frister = utregningIFristen(svar.utregning).frister.map((rad) => ({
    betegnelse: betegnelseFor(sist, rad.gjelder),
    resultat: rad.resultat,
    dager: rad.godkjent_dager,
    subsidiaert: !!betingelse || rad.subsidiaert_resultat !== undefined,
  }));
  if (!frister.length) return null;
  const resultater = frister.map((f) => f.resultat);
  return {
    resultat: resultatForSvaret(resultater),
    antall_godkjent: resultater.filter((r) => r === 'godkjent').length,
    subsidiaert: frister.some((f) => f.subsidiaert),
    frister,
  };
}

const fristeneIKravet = (krav: Krav): (Fristdager & MedId)[] =>
  innholdIFristen(krav).frister.map((f) => ({
    id: f.id,
    betegnelse: betegnelsen(f),
    dager: f.dager,
  }));

function fristeneIEnigheten(
  u: Utledning,
  enighet: EnighetIRapporten['enighet'],
  sist: ReadonlyMap<string, FristIKravet>
): (FristIEnigheten & MedId)[] {
  const avslagene = fristavslagene(u, enighet);
  return (enighet.grunnlag.utfall.frister ?? []).map((f) => {
    const avslaatt = avslagene.get(f.gjelder);
    return {
      id: f.gjelder,
      betegnelse: betegnelseFor(sist, f.gjelder),
      ...(avslaatt ? { dager: null, avslaatt } : { dager: f.dager }),
    };
  });
}

const utenId = <D>({ betegnelse, dager }: { betegnelse: string; dager: D }) => ({
  betegnelse,
  dager,
});

export function fristenISakslisten(u: Utledning): FristenISakslisten {
  const s = slikDenVises(u).spor.frist;
  const { sist } = fristeneISporet(s.krav, []);
  const krav = s.gjeldendeKrav;
  const virkning = enighetenVises(u, 'frist');
  const betingelse = betingelsenVedVisning(u, 'frist');
  return {
    krav: krav && { frister: fristeneIKravet(krav).map(utenId) },
    ...(betingelse && { svar_betinget: betingelse }),
    svar: fristsvaretISakslisten(u, sist, betingelse),
    enighet:
      s.enighet && virkning
        ? {
            frister: fristeneIEnigheten(u, s.enighet, sist).map((f) => ({
              ...utenId(f),
              ...(f.avslaatt && { avslaatt: f.avslaatt }),
            })),
            virkning,
          }
        : null,
  };
}

/** Resultat og dager per frist i rapporten, prinsipalt eller subsidiært. */
export interface Fristlaget {
  resultat: Fristresultat;
  dager: number;
}

export type PrinsipaltFristlag = Fristlaget | { resultat: null; dager: null };

/**
 * Kravet, svaret og enighetene om fristen i rapporten (#3098, U-6 og U-7 i BF-53). Dagene står per
 * frist og legges ikke sammen (KA-U74). Det prinsipale, det subsidiære og `virkning` er som i
 * `VederlagetIRapporten`. En enighet om et eldre svar har betegnelsen fra kravversjonen den gjelder,
 * så listene kobles på `id`.
 */
export interface FristenIRapporten {
  svar_betinget?: Svarbetingelse;
  krav: { frister: (Fristdager & MedId)[] } | null;
  svar: {
    frister: (MedId & {
      betegnelse: string;
      /** VS-U169. Ved egne innsigelser i fristen gjelder vilkåret fra forholdet alle dagtallene. */
      dagtall?: number[];
      /** Ubesvart forhold gir verken prinsipalt avslag eller et ubetinget dagtall. */
      prinsipalt: PrinsipaltFristlag;
      subsidiaert: Fristlaget | null;
    })[];
  } | null;
  enigheter: { virkning: Enighetsvirkning | null; frister: FristIRapportensEnighet[] }[];
}

function fristsvaretIRapporten(
  u: Utledning,
  sist: ReadonlyMap<string, FristIKravet>,
  betingelse: Svarbetingelse | undefined
): FristenIRapporten['svar'] {
  const svar = slikDenVises(u).spor.frist.gjeldendeSvar;
  if (!svar || !('frister' in svar.utregning)) return null;
  const dagtall = dagtallene(svar.utregning);
  return {
    frister: utregningIFristen(svar.utregning).frister.map((f) => {
      const foerste = { resultat: f.resultat, dager: f.godkjent_dager };
      const siste =
        f.subsidiaert_resultat && f.subsidiaert_godkjent_dager !== undefined
          ? { resultat: f.subsidiaert_resultat, dager: f.subsidiaert_godkjent_dager }
          : null;
      return {
        id: f.gjelder,
        betegnelse: betegnelseFor(sist, f.gjelder),
        ...(siste && { dagtall: dagtall.get(f.gjelder)! }),
        ...prinsipaltOgSubsidiaert<Fristlaget, PrinsipaltFristlag>(
          betingelse,
          foerste,
          siste,
          (grunn) =>
            grunn === 'avvist'
              ? { resultat: 'avslaatt', dager: 0 }
              : { resultat: null, dager: null }
        ),
      };
    }),
  };
}

export function fristenIRapporten(
  u: Utledning,
  enigheter: readonly EnighetIRapporten[],
  betingelse: Svarbetingelse | undefined
): FristenIRapporten {
  const { krav: alle, gjeldendeKrav: krav } = slikDenVises(u).spor.frist;
  const { sist } = fristeneISporet(alle, []);
  return {
    krav: krav && { frister: fristeneIKravet(krav) },
    ...(betingelse && { svar_betinget: betingelse }),
    svar: fristsvaretIRapporten(u, sist, betingelse),
    enigheter: enigheter.map(({ enighet, virkning, kravet }) => ({
      virkning,
      frister: fristeneIEnigheten(u, enighet, fristeneISporet([kravet], []).sist).map((f) => ({
        ...f,
        siste_betegnelse: betegnelseFor(sist, f.id),
      })),
    })),
  };
}

/** En annen sak i samme kontrakt i fristtabellen (`GET /api/projects/<p>/kontraktsfrister`). */
export interface SakIFristtabellen {
  sak_id: string;
  /** Koden saken har, eller `null` før saken har et brev fra løsningen (LV-U46). */
  sakskode: Sakskode | null;
}

/** Dagene for en frist i en annen sak. */
export interface Forlengelseslinje extends SakIFristtabellen {
  /** Kalenderdagene (NS 8407 punkt 1.2). */
  dager: number;
}

/** Dagene i en post i en sendt endringsordre, med kravene den svarer på (`Postdager`). */
export interface Endringsordrelinje extends Forlengelseslinje {
  gjelder: string[][];
}

/**
 * En frist i fristtabellen slik klienten får den, til kravskjemaet (KA-U79, BF-20 G-3 og U-2).
 * Feltnavnene er en kontrakt med klienten. Serveren lager linjen med `fristtabellsvaret`.
 *
 * Forlengelsene er lest i alle sakene klienten kan lese i prosjektet, også saken skjemaet
 * fylles ut i. Skjemaet skal regne datoen uten dagene i den saken og ikke nevne den (KA-U77,
 * HF-U5); det gjør ikke inngangen, som ikke får sak-ID fra klienten.
 */
export interface Fristtabellinje {
  frist_id: number;
  nummer: string | null;
  navn: string;
  /** Fristens dato i kontrakten, `ÅÅÅÅ-MM-DD`, til U-4, U-5 og datoen ved hver frist i BF-20. */
  dato: string;
  dagmulktbelagt: boolean;
  /**
   * Datoen etter forlengelsene i `forlengelser`, `ÅÅÅÅ-MM-DD`, eller `null` når en sak
   * i `saker_ikke_forstaatt` kan ha forlenget fristen (MM-U2).
   */
  dato_etter_forlengelsene: string | null;
  /** Dagene i postene i de sendte endringsordrene (EO-U77 punkt 1). */
  forlengelser: Endringsordrelinje[];
  /**
   * Dagene som ikke flytter datoen, med grunnen: `avtalt` og `godkjent` står ikke i en endringsordre
   * ennå (EO-U77 punkt 2), og de subsidiære er bare godkjent subsidiært (`Forlengelse`).
   */
  ikke_tatt_med: (Forlengelseslinje & {
    grunnlag: Exclude<Forlengelse['grunnlag'], 'i_endringsordre'>;
  })[];
}

/** Fristtabellen med forlengelsene i sakene og sakene kjernen ikke forstår (EO-U77, MM-U2). */
export interface Fristtabellsvar {
  frister: Fristtabellinje[];
  saker_ikke_forstaatt: SakIFristtabellen[];
}

/** Dagene i saken `sakId` for en frist i fristtabellen (`forlengelseneISaken`). */
export interface SakensForlengelse extends Forlengelse {
  sakId: string;
}

/** Forlengelsene i sakene i prosjektet, slik serveren leser dem med kjernen. */
export interface Forlengelsene extends ForlengelseneISakene {
  /** Sakene kjernen ikke forstår eller ikke har skrevet, som kan ha forlenget en frist (MM-U2). */
  ikkeForstaatt: string[];
  /** Koden til hver sak som er lest, for sakene som nevnes. */
  sakskoder: ReadonlyMap<string, Sakskode | null>;
}

/** En frist i fristtabellen fra kontrakten. */
export interface FristIKontrakten {
  /**
   * Fristens ID i prosjektet. Den endres ikke, og et krav viser til fristen med den. Den
   * er en teknisk nøkkel og står ikke i brevet.
   */
  fristId: number;
  /**
   * Kontraktens nummer på fristen, eller `null` når kontrakten ikke nummererer den.
   * Brevet viser fristen med nummeret og navnet (`betegnelsen` i `format.ts`).
   */
  nummer: string | null;
  navn: string;
  /** `ÅÅÅÅ-MM-DD`. */
  dato: string;
  dagmulktbelagt: boolean;
}

/** KA-U77 og HF-U5. Listen og datoen må bygge på de samme sakene. */
export function fristUtenSaken<T extends { sakId: string; dager: number; fristId: number }>(
  dato: string,
  fristId: number,
  forlengelser: readonly T[],
  ikkeForstaatt: readonly string[],
  utenom?: string
) {
  const andre = forlengelser.filter((f) => f.sakId !== utenom);
  return {
    gjeldende: ikkeForstaatt.some((s) => s !== utenom)
      ? null
      : fristenEtterForlengelsene(dato, fristId, andre),
    forlengelserIAndreSaker: andre,
  };
}

/**
 * Fristen `dato` etter dagene i `forlengelser` for fristen `fristId`, uten dagene i saken
 * `utenom` (GFK-U19, KA-U77, HF-U5), eller `null` når en annen sak kjernen ikke forstår, kan ha
 * forlenget den (MM-U2).
 */
export const datoenEtterForlengelsene = (
  dato: string,
  fristId: number,
  forlengelser: readonly Pick<SakensForlengelse, 'fristId' | 'dager' | 'sakId'>[],
  ikkeForstaatt: readonly string[],
  utenom?: string
): string | null => fristUtenSaken(dato, fristId, forlengelser, ikkeForstaatt, utenom).gjeldende;

/**
 * Den nye datoen et fristkrav gir, uten dagene som er svaret på det samme kravet (KA-U77), og uten
 * dagene kravet skal erstatte (FT-97, EO-U73 ledd 2). Hver bestridt post kan erstatte én linje som er
 * med i datoen for fristen. En post som også svarer på krav i andre saker, kan ikke deles mellom dem,
 * og da er det ingen ny dato.
 */
export function datoVedFristkrav(
  frist: {
    fristId: number;
    dato: string;
    gjeldende: string | null;
    forlengelserIAndreSaker: readonly {
      sakId: string;
      sakskode: Sakskode | null;
      dager: number;
      gjelder: readonly (readonly string[])[];
    }[];
  },
  u: Pick<Utledning, 'bestridelsen' | 'bortfalt' | 'spor'>,
  krevd: number | undefined
) {
  if (frist.gjeldende === null) return null;
  const { bestridelsen } = u;
  const egne = new Set(alleKravene(u, 'frist').map((k) => k.id));
  const iSaken = (linje: { gjelder: readonly (readonly string[])[] }) =>
    linje.gjelder.find((ledd) => ledd.some((id) => egne.has(id)));
  const svaret = frist.forlengelserIAndreSaker.filter(iSaken);
  const tillegg = frist.forlengelserIAndreSaker.filter((f) => !iSaken(f));
  const felles = svaret.some((f) => iSaken(f)!.some((id) => !egne.has(id)));
  const gitt = svaret.reduce((sum, f) => sum + f.dager, 0);
  let erstatter = 0;
  if (bestridelsen) {
    for (const post of somStaar(bestridelsen.utsagn)) {
      if (post.spor !== 'frist') continue;
      // Bak et avslag kan posten stå i en tidligere endringsordre (EO-U73 ledd 1).
      const direkte = bestridelsen.utsagn.some((x) => x.id === post.id);
      for (const f of post.frister) {
        if (f.frist_id !== frist.fristId) continue;
        const i = tillegg.findIndex(
          (t) =>
            t.dager === f.dager &&
            (direkte
              ? t.sakId === bestridelsen.endringsordre
              : t.sakskode !== null && sakensKode(t.sakskode) === post.endringsordre)
        );
        if (i < 0) continue;
        tillegg.splice(i, 1);
        erstatter += f.dager;
      }
    }
  }
  const fra = erstatter || gitt ? datoMedTillegg(frist.dato, tillegg) : frist.gjeldende;
  return { erstatter, gitt, felles, nyDato: krevd && !felles ? forlengetFrist(fra, krevd) : null };
}

/**
 * Fristtabellen med forlengelsene i sakene (EO-U77 punkt 1 og 2): datoen regnes med dagene i de
 * sendte endringsordrene, og de andre dagene nevnes med grunnen. En sak kjernen ikke forstår,
 * gjør datoen ukjent for hver frist og nevnes (MM-U2).
 */
export function fristtabellsvaret(
  frister: readonly FristIKontrakten[],
  { iEndringsordrene, ikkeIEndringsordre, ikkeTattMed, ikkeForstaatt, sakskoder }: Forlengelsene
): Fristtabellsvar {
  const sak = (sakId: string): SakIFristtabellen => ({
    sak_id: sakId,
    sakskode: sakskoder.get(sakId) ?? null,
  });
  const linje = (x: SakensForlengelse): Forlengelseslinje => ({ ...sak(x.sakId), dager: x.dager });
  const utenforDatoen = [...ikkeIEndringsordre, ...ikkeTattMed];
  return {
    frister: frister.map((f) => ({
      frist_id: f.fristId,
      nummer: f.nummer,
      navn: f.navn,
      dato: f.dato,
      dagmulktbelagt: f.dagmulktbelagt,
      dato_etter_forlengelsene: datoenEtterForlengelsene(
        f.dato,
        f.fristId,
        iEndringsordrene,
        ikkeForstaatt
      ),
      forlengelser: iEndringsordrene
        .filter((x) => x.fristId === f.fristId)
        .map((x) => ({ ...linje(x), gjelder: x.gjelder })),
      ikke_tatt_med: utenforDatoen.flatMap((x) =>
        x.fristId === f.fristId && x.grunnlag !== 'i_endringsordre'
          ? [{ ...linje(x), grunnlag: x.grunnlag }]
          : []
      ),
    })),
    saker_ikke_forstaatt: ikkeForstaatt.map(sak),
  };
}
