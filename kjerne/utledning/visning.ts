/**
 * `visning(u, regler)`: etiketter, betegnelsen per spor (MM-U30), sakens status i de fire
 * tilfellene i MM-U22 og merknader, avledet av utledningen. Ingen regel leser visningen;
 * arkitekturtesten håndhever det (INV-MM-9). En ny etikett, som `paalegg_frafalt`, endrer derfor ikke reglene.
 *
 * Visningen er det eneste stedet dagens regler vurderer et sendt brev på nytt.
 * Gir de et standpunkt en annen virkning enn brevet, vises det som en merknad
 * som oppfordrer byggherren til å revidere svaret (MM-U9), eller som at regelen
 * er endret etter enigheten (MM-U3 (opphevet av MM-U50)).
 */

import { tidligereSvar } from './innsigelser.ts';
import { utregningIFristen } from '../spor/frist/format.ts';
import type { Vederlagsledd, Fristrad } from '../typer.ts';
import { GJELDENDE_REGLER, type Regelsett } from '../regler/regelsett.ts';
import { etterAkseptfristen } from '../regler/akseptfrist.ts';
import { dokumenterI, registrertDato, sakstittelen } from '../format/leser.ts';
import {
  kravposterI,
  svarenePaaKravpostene,
  venterPaaTilbud,
  stedetForVarselet,
  vederlagsvarsleneI,
} from '../spor/vederlag/format.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import { innholdIForholdet } from '../spor/forhold/format.ts';
import {
  forholdetISakslisten,
  VISNING_I_FORHOLDET,
  type ForholdetISakslisten,
} from '../spor/forhold/visning.ts';
import {
  vederlagetISakslisten,
  VISNING_I_VEDERLAGET,
  type VederlagetISakslisten,
} from '../spor/vederlag/visning.ts';
import {
  fristenISakslisten,
  VISNING_I_FRISTEN,
  type FristenISakslisten,
  foresporsleneIVisningen,
  type Leveringskvittering,
} from '../spor/frist/visning.ts';
import { forserbareDager } from '../spor/frist/utledning.ts';
import {
  alleKravene,
  beggeDelene,
  bortfalletISporet,
  falletVedEgetTrekk,
  kravetErTrukketForSeg,
  kravetFaltMedInnsigelsen,
  harInnhold,
  paaberopelsenErTrukket,
  varseletMedId,
  varsleneI,
} from './bortfallet.ts';
import { datoenDetBleSendt } from './dagene.ts';
import {
  enighetenVises,
  nesteIRekken,
  sakenFoerBrevet,
  slikDenVises,
  visesSomBortfalt,
} from './slikdenvises.ts';
export { vederlagetIEnigheten } from './godtattavslag.ts';
import { enighetenOm } from './aksepten.ts';
export { enighetenOm };
export { FEILET_VED_VARSELET } from '../frosset/ordlyd.ts';

import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import {
  enighetensVirkning,
  harVarsel,
  kraveneErAvgjort,
  avsluttetAvTe,
  sakenErAapen,
  svarIkkeGodtatt,
  venterPaaSvar,
} from './predikater.ts';
import { gjeldendeDokumenter } from './dokumentene.ts';
import type { Avslutning, DokumentISaken, Enighet, Utledning } from './typer.ts';
import { varseloppslag } from '../format/varselendringer.ts';
import {
  egetVarselEtter3412,
  varselIdEtter3412,
  varsleneForFristkravet,
  varsleneForVederlagskravet,
} from './varslene.ts';
import { varselendringene } from '../spor/forhold/utledning.ts';
import {
  SPOR,
  VARSELSPOR,
  type Dokument,
  type Dokumentpunkt,
  type Krav,
  type Kravpostvarselhjemmel,
  type Kravspor,
  type Part,
  type Sakskode,
  type Spor,
  type Svar,
  type Varselhjemmel,
  erKravspor,
} from '../typer.ts';

// Inngangen for visningen (`kjernegrense.test.ts`).
export {
  alleKravene,
  avsluttetAvTe,
  sakenErAapen,
  beggeDelene,
  bortfalletISporet,
  falletVedEgetTrekk,
  nesteIRekken,
  sakenFoerBrevet,
  slikDenVises,
  varseletMedId,
};
export {
  datoenForDokumentet,
  datoeneVedVarselet,
  utsagnetMedDatoen,
  type DatertUtsagn,
} from './varselsdatoene.ts';
export { varsleneSomKanVelges, type ValgbartVarsel } from '../spor/forhold/visning.ts';
export { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
export { foresporslerVedSvaret } from '../spor/frist/visning.ts';
export { enighetenErBetinget } from './gjeldende.ts';
export {
  oversiktenISvaret,
  tilstandenIVederlaget,
  varslerUtenforKravet,
  type VarselUtenforKravet,
} from '../spor/vederlag/visning.ts';
export { forserbareDager };
export { betingelsenVedVisning, forholdetVedVisning } from './slikdenvises.ts';
export { datoVedFristkrav } from '../spor/frist/visning.ts';
export { varsleneForVederlagskravet };

export type Statuskode =
  | 'kan_ikke_utledes'
  | 'avsluttet_avslaatt'
  | 'avsluttet_trukket'
  | 'alle_krav_avgjort';

const STATUSTEKST: Record<Statuskode, string> = {
  kan_ikke_utledes: 'Kan ikke utledes',
  avsluttet_avslaatt: 'Avsluttet: avslått',
  avsluttet_trukket: 'Avsluttet: trukket',
  // OV-U99 punkt 6: sier hva som har skjedd, med predikatet i OV-U3 (svar S1 15.11 i #2017).
  alle_krav_avgjort:
    'Partene er enige om hvert krav som er sendt i løsningen, eller kravet er trukket',
};

/** Om hendelsen er sendt fra løsningen eller er et dokument en part har lagt til (OV-U150). */
export type Kilde = 'sendt_herfra' | 'dokument';

export type { Leveringskvittering };
export interface Visning {
  /** MM-U22: saken har ingen samlet status utenom de fire tilfellene, og da er den `null`. */
  status: { kode: Statuskode; tekst: string } | null;
  spor: Record<
    Spor,
    {
      foresporsler?: ReturnType<typeof foresporsleneIVisningen>;
      etiketter: string[];
      betegnelse: Betegnelse | null;
      /** OV-U62: dokumentene fra begge parter, vist ved kravet. */
      dokumenter: DokumentVedKravet[];
      /** HF-U29 punkt 8: det gjeldende svaret senker det byggherren har godkjent, eller `null`. */
      senkning: Senkning | null;
      /** OV-U110: enighetene om svar som ikke er det gjeldende, vist ved hvert av dem. */
      enigheterOmEldreSvar: EnighetOmEldreSvar[];
    }
  >;
  /** OV-U4, OV-U16: dokumentene som ikke er rettet, også når saken ikke er forstått. */
  dokumentene: DokumentISaken[];
  /**
   * `kilde` er `null` for en hendelse kjernen ikke har tolket (MM-U2). Hendelsen
   * som oppretter saken, er sendt herfra (svar 1A 30.10 i #1045). `rettet` er
   * dokumentet rettet etter OV-U17 eller OV-U18 (arbeidsvalget 30.10 i #1045, svar 2A).
   */
  journal: {
    hendelse: string;
    type: string;
    tolket: boolean;
    kilde: Kilde | null;
    rettet: boolean;
  }[];
  /**
   * Hendelsene med hver kilde som ikke er rettet. Rettingen etter OV-U18 står ikke der, som et rettet
   * dokument (svar 2B 30.10 i #1045). Vurderingen bygger bare på det som er sendt herfra. Ordlyden står i
   * visningen (arbeidsvalget 26.10 i #1045, punkt 2).
   */
  vurderingsgrunnlag: Record<Kilde, string[]>;
  merknader: string[];
}

/** HF-U31, HF-U32 og OV-U155: senkningen gjelder leddets vilkår eller vilkåret for dagene. */
export type Senket = {
  gjelder: string;
  foer: number | null;
  naa: number | null;
} & (
  | { ved: Fristrad['alternativer'][number]['ved'] }
  | Pick<Vederlagsledd, 'foererFram' | 'foererIkkeFram'>
);

/**
 * HF-U29 punkt 8: det nye svaret senker beløp eller dager byggherren har godkjent. Visningen viser
 * det tidligere svaret og bestemmelsen med frist, uten å trekke konklusjonen (VS-U2, VS-U97).
 * Bare et nytt svar på samme kravversjon sammenliknes (HF-U30).
 */
export interface Senkning {
  /** Svaret det nye svaret erstatter (HF-U29 punkt 2). */
  tidligereSvar: string;
  senket: Senket[];
  /** Kravpostene der byggherren ikke lenger godtar justeringen av enhetsprisene (HF-U33). */
  justeringIkkeGodtatt: string[];
  /** Punkt 33.7 annet ledd for fristen, punkt 34.3.3 annet ledd for en post med enhetspriser. */
  bestemmelse: '33.7' | '34.3.3' | null;
}

/**
 * OV-U110: en registrert enighet om et svar som ikke er byggherrens gjeldende svar. Løsningen
 * avgjør ikke om den står (MM-U50 punkt 8).
 */
export interface EnighetOmEldreSvar {
  svar: string;
  /** Aksepten, eller svaret ved sammenfall. */
  holder: string;
  kilde: 'aksept' | 'sammenfall';
  /** HF-U23 punkt 7: totalentreprenøren godtok svaret etter akseptfristen. */
  akseptertEtterFristen: boolean;
  /**
   * HF-U29 punkt 8: om byggherrens gjeldende svar stemmer med enigheten (`stemmer`) eller avviker
   * fra den (`avviker`). `null` når det gjeldende svaret gjelder en annen kravversjon, eller sporet
   * venter på svar.
   */
  gjeldendeSvar: 'stemmer' | 'avviker' | null;
}

/** OV-U62: et dokument ved kravet, med det hver part har sagt, og beskrivelsen. */
export type DokumentVedKravet = Pick<DokumentISaken, 'id' | 'innhold' | 'beskrivelse'>;

/**
 * MM-U30: betegnelsene for et spor, i rekkefølgen de velges. Hvert spor har høyst én:
 * den første som foreligger. Betegnelsen sier hvilket utsagn eller hvilken relasjon som
 * foreligger; byggherrens resultat og enighetens virkning står i linja under (MM-U22).
 */
export const BETEGNELSER = [
  'trukket',
  'falt_bort',
  'spesifisert_krav_etterspurt',
  'venter_paa_svar',
  'paalegg_frafalt',
  'enige',
  'byggherren_har_svart',
  'varslet',
  'ingen_varsel_eller_krav',
] as const;

export type Betegnelse = (typeof BETEGNELSER)[number];

const sendt = (u: Utledning, spor: Spor): boolean => harInnhold(slikDenVises(u).spor[spor]);

/** OV-U125: vederlaget eller fristen har verken krav med virkning eller varsel (`harVarsel`). */
export const ingenVarselEllerKrav = (u: Utledning, spor: Spor): boolean =>
  erKravspor(spor) && !sendt(u, spor);

/** Kravet falt bort med innsigelsen etter punkt 32.2, og saken er åpen (VS-U146 punkt 12 og 20). */
export const faltBortIAapenSak = (u: Utledning, spor: Spor): boolean =>
  erKravspor(spor) && !avsluttetAvTe(u) && kravetFaltMedInnsigelsen(u, spor);

const FORELIGGER: Record<Betegnelse, (u: Utledning, spor: Spor) => boolean> = {
  // Et trukket forhold gir «Trukket» bare der krav eller varsel er sendt (GR-U25).
  trukket: (u, spor) => erTrukket(u, spor) && sendt(u, spor),
  // K-19 i målbildet for kjernen. Enigheten eller svaret om kravet sier ikke lenger noe.
  falt_bort: faltBortIAapenSak,
  // Mens saken ikke er avsluttet og ikke inngår i en endringsordre (MM-U31).
  spesifisert_krav_etterspurt: (u, spor) => visningI(spor).kravetErEtterspurt(u),
  venter_paa_svar: venterPaaSvar,
  paalegg_frafalt: (u, spor) => visningI(spor).paaleggFrafalt(u),
  // KA-U92: avslaget på forholdet kan være godtatt etter en ny versjon av påberopelsen.
  enige: (u, spor) => enighetenVises(u, spor) !== null || (spor === 'forhold' && u.forholdAvvist),
  // MM-U30, OV-U99 punkt 6: byggherren har et gjeldende svar, også i en avsluttet sak (MM-U31; svar
  // S2 15.11 i #2017).
  byggherren_har_svart: (u, spor) => slikDenVises(u).spor[spor].gjeldendeSvar !== null,
  // MM-U30: totalentreprenøren har varslet og ikke krevd (svar S4 16.11 i #2017).
  varslet: (u, spor) =>
    harVarsel(slikDenVises(u), spor) && slikDenVises(u).spor[spor].krav.length === 0,
  // OV-U125, GR-U27, D-6 i BF-51.
  ingen_varsel_eller_krav: (u, spor) => ingenVarselEllerKrav(u, spor) && !avsluttetAvTe(u),
};

/**
 * Trekket av kravet i sporet, eller av påberopelsen som bærer det, når det ikke er sendt noe nytt.
 * Et krav som er trukket for seg, falt bort da, også når påberopelsen er trukket etterpå (OV-U144).
 */
export function trekketISporet(u: Utledning, spor: Spor): Avslutning | null {
  if (!visesSomBortfalt(u, spor)) return null;
  return (
    [bortfalletISporet(u, spor), bortfalletISporet(u, 'forhold')].find((a) => a?.art === 'trekk') ??
    null
  );
}

/** Kravet i sporet, eller påberopelsen som bærer det, er trukket, og det er ikke sendt noe nytt. */
export const erTrukket = (u: Utledning, spor: Spor): boolean => trekketISporet(u, spor) !== null;

/** Om saken var lukket før dokumentet i journalen (`sakenErAapen`, MM-U50, GR-U27). */
export function varLukketFoer(
  u: Utledning,
  dokumentId: string,
  regler: Regelsett = GJELDENDE_REGLER
): boolean {
  const foer = sakenFoerBrevet(u, dokumentId, regler);
  return foer !== null && !sakenErAapen(foer);
}

/**
 * VS-U178. Brevene i saken, i journalrekkefølge.
 */
export {
  tidligereSvar,
  harHattInnsigelse,
  type TidligereSvar,
  utenforInnsigelsen,
} from './innsigelser.ts';

/**
 * Standpunktene som gjelder andre varsler eller datoer enn da svaret ble sendt (VS-U146 punkt 11–12).
 * Ett standpunkt gjelder alle varslene etter samme bestemmelse på posten.
 */
export function endredeVarselstandpunkter(u: Utledning, spor: Spor, dokument: string) {
  const svar = u.spor[spor].svar.find((s) => s.dokument === dokument);
  if (!svar) return [];
  if (spor === 'forhold')
    return u.svar[svar.id]?.varselendringer.length
      ? [{ hjemmel: '32.2' as const, post: null }]
      : [];
  const krav = u.spor[spor].gjeldendeKrav;
  if (!krav) return [];
  const poster = spor === 'vederlag' ? kravposterI(krav) : [];
  const vedSvaret = u.varsleneVedSvaret[svar.id] ?? [];
  const protester = tidligereSvar(u).filter(
    (x) => x.svar.id === svar.id && x.standpunkt.art === 'rettidighet' && !x.standpunkt.iTide
  );
  return svar.standpunkter.flatMap((x) => {
    if (x.art !== 'rettidighet' || !x.iTide) return [];
    const hjemmel = x.hjemmel;
    if (spor === 'frist' && hjemmel !== '33.4') return [];
    const post = hjemmel === '34.1.2' || hjemmel === '33.4' ? null : x.gjelder;
    const foer = vedSvaret
      .filter((v) => v.hjemmel === hjemmel && v.post === post && v.varsel !== post)
      .map((v) => ({ id: v.varselId ?? v.varsel, henvisning: { dato: v.sendt } }));
    if (
      post &&
      protester.some(
        (p) =>
          p.standpunkt.hjemmel === hjemmel &&
          p.standpunkt.gjelder !== post &&
          p.varsler.some((v) => foer.some((f) => f.id === (v.varselId ?? v.varsel)))
      )
    )
      return [{ hjemmel, post }];
    const naa =
      hjemmel === '33.4'
        ? varsleneForFristkravet(u, krav)
        : hjemmel === '34.1.2'
          ? varsleneForVederlagskravet(u, krav).map((v) => ({
              id: varselIdEtter3412(v),
              henvisning: { dato: v.dato },
            }))
          : (poster.find((p) => p.id === post)?.varsler?.filter((v) => v.hjemmel === hjemmel) ??
            []);
    return varselendringene(foer, naa).length ? [{ hjemmel, post }] : [];
  });
}

/**
 * Svaret i vederlaget gjelder andre varsler enn en av kravpostene `poster` bygger på når varselet `fra`
 * byttes til `til` (VS-U146 punkt 11). `til` er punktene varslene står i, som i valget i det korte brevet.
 */
export function gjelderAndreVarslerEtterByttet(
  u: Utledning,
  svar: Svar,
  { fra, til, poster }: { fra: string; til: readonly string[]; poster: readonly string[] }
): boolean {
  const krav = u.spor.vederlag.gjeldendeKrav;
  const vedSvaret = u.varsleneVedSvaret[svar.id] ?? [];
  const punkt = (id: string) => ({ id, henvisning: { dato: null } });
  return (krav ? kravposterI(krav) : []).some((post) => {
    const varslene = post.varsler ?? [];
    const byttet = varslene.find((v) => v.id === fra);
    if (!byttet || !poster.includes(post.id)) return false;
    const foer = vedSvaret.filter((v) => v.post === post.id && v.hjemmel === byttet.hjemmel);
    const staar = varslene.filter((v) => v !== byttet && v.hjemmel === byttet.hjemmel);
    return (
      varselendringene(
        foer.map((v) => punkt(v.element ?? v.varsel)),
        [...staar.map((v) => v.henvisning.element ?? v.id), ...til].map(punkt)
      ).length > 0
    );
  });
}

/**
 * Kravet i sporet står: saken er forstått, kravet er ikke falt bort
 * (svar 2 fra oppdragsgiver 20.10 i #1029, OV-U144), og saken inngår ikke i en sendt endringsordre
 * (MM-U38). Nøkkeltallene i sakslisten teller bare et krav som står (#1068).
 */
export const kravetStaar = (u: Utledning, spor: Kravspor): boolean =>
  u.forstaatt && u.spor[spor].gjeldendeKrav !== null && u.inngaarIEndringsordre === null;

/**
 * Et varsel uten krav i sporet står: saken er forstått og ikke avsluttet av TE, sporet har et
 * varsel og ikke noe krav, heller ikke et trukket, og saken inngår ikke i en sendt endringsordre.
 * Nøkkeltallene i sakslisten teller det for seg (MM-U38).
 */
export const varseletStaar = (u: Utledning, spor: Kravspor): boolean =>
  u.forstaatt &&
  u.spor[spor].gjeldendeKrav === null &&
  !kravetErTrukketForSeg(u, spor) &&
  harVarsel(u, spor) &&
  sakenErAapen(u);

/** U-3 i BF-51 (OV-U3): TEs neste krav i sporet er det første, fordi sporet ikke har noe krav. */
export const nesteKravErDetFoerste = (u: Utledning, spor: Kravspor): boolean =>
  u.spor[spor].krav.length === 0;

/** Et varsel i sporet med brevet og dagen det ble sendt (`varsleneISporet`). */
export interface VarselISporet {
  id: string;
  hjemmel: Varselhjemmel;
  dokument: string;
  /** Dagen varselet ble sendt (`datoenDetBleSendt`). */
  sendt: string;
}

/**
 * U-3 i BF-51 (OV-U3): varslene i sporet, i
 * rekkefølgen brevene står i journalen. Varslene etter § 34.3.3 og § 34.4 er med i vederlaget.
 */
export function varsleneISporet(u: Utledning, spor: Kravspor): VarselISporet[] {
  const s = slikDenVises(u).spor[spor];
  // OV-U144 punkt 4: et krav som står, kan vise til et varsel som falt bort etter at det ble sendt.
  const henviste = s.krav
    .flatMap((k) => vederlagsvarsleneI({ krav: [k], utsagn: [] }))
    .map((v) => v.id);
  const varsler = [
    ...varsleneI(s),
    ...u.bortfalt[spor].kravpostvarsler.filter(
      (v) => henviste.includes(v.id) && !s.kravpostvarsler.includes(v)
    ),
  ];
  return [...dokumenterI(u.journal)].flatMap((d) =>
    varsler
      .filter((v) => v.dokument === d.id)
      .map((v) => ({
        id: v.id,
        hjemmel: v.hjemmel,
        dokument: v.dokument,
        sendt: registrertDato(d),
      }))
  );
}

/** Hvordan varselet er gitt: i et eget brev, med kravet (VS-U48), eller i et dokument kravet viser til (VS-U146 punkt 10). */
export type VarseletErGitt = 'sendt' | 'kravet' | 'dokument';

/** Et varsel om vederlagsjustering i saken, med brevet og datoen (G-1 i BF-52, G-10 i BF-51). */
export interface VarseletIVederlaget {
  /** Varselet, eller kravversjonen som er varselet etter § 34.1.2. */
  id: string;
  hjemmel: '34.1.2' | '34.1.3' | Kravpostvarselhjemmel;
  /** Brevet varselet står i. */
  dokument: string;
  gitt: VarseletErGitt;
  /** Dagen brevet ble sendt. */
  sendt: string;
  /** VS-U87 punkt 27: arbeidet, slik TE skrev det i varselet eller i kravposten. */
  arbeid?: string;
  /** Kravposten kravet er varselet for (VS-U87 punkt 22). */
  kravpost?: string;
}

/** BF-52 U-3: hvert gitt varsel én gang, med den sist oppgitte datoen (VS-U146 punkt 8–11). */
export function varsleneIVederlaget(saken: Utledning): VarseletIVederlaget[] {
  const u = slikDenVises(saken);
  const krav = alleKravene(saken, 'vederlag');
  const brevene = [...dokumenterI(u.journal)];
  const oppslag = varseloppslag(brevene);
  const poster = krav.flatMap((k) =>
    kravposterI(k).map((p) => ({ post: p, varsler: oppslag.historikkForPost(p, k.dokument) }))
  );
  const egne = varsleneISporet(saken, 'vederlag').flatMap((v): VarseletIVederlaget[] => {
    if (!iVederlaget(v.hjemmel)) return [];
    const varselet = varseletMedId(saken, 'vederlag', v.id);
    const arbeid =
      varselet?.arbeid ||
      varselet?.gjelder ||
      poster.find((p) => p.varsler.some((x) => x.id === v.id))?.post.beskrivelse;
    return [
      {
        id: v.id,
        hjemmel: v.hjemmel,
        dokument: v.dokument,
        gitt: 'sendt',
        sendt: v.sendt,
        ...(arbeid ? { arbeid } : {}),
      },
    ];
  });
  const sett = new Set(egne.map((v) => v.id));
  const kravbrev = new Map(krav.map((k) => [k.dokument, k]));
  // Siste krav i hver rekke har med henvisningene fram til neste trekk eller bortfall.
  const etter3412 = krav.flatMap((k, i) =>
    nesteIRekken(saken, krav, i) ? [] : varsleneForVederlagskravet(saken, k)
  );
  const varsler = [...egne];
  for (const v of etter3412) {
    const iKrav = kravbrev.get(v.dokument);
    if (iKrav && varselEtter3412KrevesIkke(u) && !egetVarselEtter3412(iKrav)) continue;
    const id = iKrav ? v.id : varselIdEtter3412(v);
    if (sett.has(id)) continue;
    sett.add(id);
    varsler.push({
      id,
      hjemmel: '34.1.2',
      dokument: v.dokument,
      gitt: v.kilde === 'dokument' ? 'dokument' : iKrav ? 'kravet' : 'sendt',
      sendt: v.dato,
    });
  }
  for (const { post, varsler: henvisninger } of poster) {
    for (const v of henvisninger) {
      if (sett.has(v.id)) continue;
      sett.add(v.id);
      const dokument = stedetForVarselet(v);
      varsler.push({
        id: v.id,
        hjemmel: v.hjemmel,
        dokument,
        gitt: 'dokument' in v.henvisning ? 'dokument' : kravbrev.has(dokument) ? 'kravet' : 'sendt',
        sendt: v.henvisning.dato,
        arbeid: v.gjelder ?? post.beskrivelse,
        kravpost: post.id,
      });
    }
  }
  const plass = new Map(brevene.map((d, i) => [d.id, i]));
  const iJournalen = (v: VarseletIVederlaget) => plass.get(v.dokument) ?? -1;
  return varsler.sort((a, b) => a.sendt.localeCompare(b.sendt) || iJournalen(a) - iJournalen(b));
}

const iVederlaget = (h: Varselhjemmel): h is VarseletIVederlaget['hjemmel'] =>
  VARSELSPOR[h] === 'vederlag';

/**
 * Akseptfristen i byggherrens gjeldende svar i sporet, med brevet, så lenge TE kan godta svaret
 * (`svarIkkeGodtatt`, MM-U24): det er ikke godtatt, og kravet står (HF-U23 punkt 4, 6 og 9, GR-U8).
 * Ellers `null`.
 */
export function akseptfristen(u: Utledning, spor: Kravspor): { brev: string; dato: string } | null {
  const s = u.spor[spor].gjeldendeSvar;
  return s?.akseptfrist && svarIkkeGodtatt(u, spor)
    ? { brev: s.dokument, dato: s.akseptfrist }
    : null;
}

export const forseringKanVelges = (u: Utledning): boolean => forserbareDager(u).length > 0;

/** MM-U30: sporets betegnelse, eller `null` når ingen av dem foreligger. */
export function betegnelse(u: Utledning, spor: Spor): Betegnelse | null {
  if (!u.forstaatt) return null;
  return BETEGNELSER.find((b) => FORELIGGER[b](u, spor)) ?? null;
}

/** Betegnelsene saken har i de fire tilfellene i MM-U22; ellers har den ingen. */
export const SAKSBETEGNELSER = [
  'ikke_forstaatt',
  'avslaget_paa_forholdet_godtatt',
  'paaberopelsen_trukket',
  'kravene_avgjort',
] as const;

export type Saksbetegnelse = (typeof SAKSBETEGNELSER)[number];

/** Betegnelsen i MM-U22, som sakslisten og statusen i visningen leser (#1050). */
export function saksbetegnelse(u: Utledning): Saksbetegnelse | null {
  if (!u.forstaatt) return 'ikke_forstaatt';
  if (paaberopelsenErTrukket(u)) return 'paaberopelsen_trukket';
  if (avsluttetAvTe(u)) return 'avslaget_paa_forholdet_godtatt';
  if (kraveneErAvgjort(u)) return 'kravene_avgjort';
  return null;
}

/** Hvordan totalentreprenøren avsluttet saken, og dagen brevet ble sendt (VS-U146 punkt 20). */
export interface Saksavslutning {
  betegnelse: 'paaberopelsen_trukket' | 'avslaget_paa_forholdet_godtatt';
  dato: string;
}

/** `null` når saken ikke er avsluttet av totalentreprenøren, og når den ikke er forstått. */
export function saksavslutningen(u: Utledning): Saksavslutning | null {
  const betegnelse = saksbetegnelse(u);
  const { forhold } = u.spor;
  let brev: string | undefined;
  if (betegnelse === 'paaberopelsen_trukket') brev = bortfalletISporet(u, 'forhold')?.dokument;
  else if (betegnelse === 'avslaget_paa_forholdet_godtatt')
    brev = forhold.sisteSvar ? enighetenOm(forhold, forhold.sisteSvar)?.holder : undefined;
  else return null;
  const d = brev === undefined ? undefined : dokumentet(u, brev);
  if (!d) throw new Error(`Brevet som avsluttet saken, finnes ikke: ${String(brev)}`);
  return { betegnelse, dato: registrertDato(d) };
}

const STATUS_FOR: Record<Saksbetegnelse, Statuskode> = {
  ikke_forstaatt: 'kan_ikke_utledes',
  avslaget_paa_forholdet_godtatt: 'avsluttet_avslaatt',
  paaberopelsen_trukket: 'avsluttet_trukket',
  kravene_avgjort: 'alle_krav_avgjort',
};

function dokumentet(u: Utledning, id: string): Dokument | undefined {
  for (const d of dokumenterI(u.journal)) if (d.id === id) return d;
  return undefined;
}

/**
 * HF-U23 punkt 7 og designdelen: TE har godtatt svaret etter akseptfristen. Etiketten står ved
 * den registrerte enigheten, og løsningen avgjør ikke virkningen (punkt 5 og 8).
 */
function akseptertEtterFristen(u: Utledning, enighet: Enighet | null): boolean {
  if (enighet?.grunnlag.kilde !== 'aksept') return false;
  const frist = u.svar[enighet.grunnlag.svar]?.svar.akseptfrist ?? null;
  const aksept = dokumentet(u, enighet.holder);
  const sendt = aksept ? datoenDetBleSendt(u, { id: enighet.holder, dokument: aksept.id }) : null;
  return sendt !== null && etterAkseptfristen(frist, sendt);
}

/** Standpunktene i svaret uten ID-ene, så to svar kan sammenliknes. */
const innholdet = (s: Svar): string =>
  JSON.stringify(s.standpunkter.map((p) => JSON.stringify({ ...p, id: null })).sort());

/**
 * OV-U110, HF-U29 punkt 8: enighetene om svar som ikke er det gjeldende, og om det gjeldende svaret
 * på samme kravversjon har de samme standpunktene som svaret enigheten gjelder.
 */
function enigheterOmEldreSvar(u: Utledning, spor: Spor): EnighetOmEldreSvar[] {
  const g = slikDenVises(u).spor[spor].gjeldendeSvar;
  return slikDenVises(u).spor[spor].enigheterOmEldreSvar.map((e) => {
    const eldre = u.svar[e.grunnlag.svar].svar;
    const sammenliknes = g !== null && g.gjelder === eldre.gjelder;
    return {
      svar: e.grunnlag.svar,
      holder: e.holder,
      kilde: e.grunnlag.kilde,
      akseptertEtterFristen: akseptertEtterFristen(u, e),
      gjeldendeSvar: !sammenliknes
        ? null
        : innholdet(eldre) === innholdet(g)
          ? 'stemmer'
          : 'avviker',
    };
  });
}

function etiketter(u: Utledning, spor: Spor, regler: Regelsett): string[] {
  const s = slikDenVises(u).spor[spor];
  const ut: string[] = [];
  if (FORELIGGER.trukket(u, spor)) ut.push('trukket');
  if (venterPaaSvar(u, spor)) ut.push('venter_paa_svar');
  const virkning = enighetenVises(u, spor);
  const svaretsEtiketter = visningI(spor).svaretsEtiketter;
  if (svaretsEtiketter) ut.push(...svaretsEtiketter(u, virkning));
  else {
    if (virkning === 'betinget') ut.push('enige_betinget');
    if (faltBortIAapenSak(u, spor)) ut.push('falt_bort');
    else if (virkning === 'uten_virkning') ut.push('enighet_uten_virkning');
    if (s.gjeldendeKrav && s.subsidiaer.length) ut.push('subsidiaert');
  }
  if (akseptertEtterFristen(u, s.enighet)) ut.push('aksept_etter_akseptfristen');
  const varsel = visningI(spor).varseletikett(u, regler);
  if (varsel) ut.push(varsel);
  return ut;
}

/** Det som er sporets eget i visningen. */
export interface Sporsvisning {
  /** Etiketten for varselet i sporet, eller `null`. */
  varseletikett(u: Utledning, regler: Regelsett): string | null;
  /** Byggherren har frafalt pålegget i sporet (betegnelsen `paalegg_frafalt`). */
  paaleggFrafalt(u: Utledning): boolean;
  /**
   * Etikettene for svaret og enigheten i sporet med enighetens virkning
   * (`enighetensVirkning`). Uten dem får sporet etikettene for et spor med krav.
   */
  svaretsEtiketter?(u: Utledning, virkning: ReturnType<typeof enighetenVises>): string[];
  /** Byggherren har etterspurt et spesifisert krav i sporet som ikke er besvart. */
  kravetErEtterspurt(u: Utledning): boolean;
  /** Det sporet gir senkningen etter HF-U29 punkt 8. Forholdet har ingen. */
  senkning?: Sporssenkning;
}

/** Det som er sporets eget i senkningen etter HF-U29 punkt 8. */
export interface Sporssenkning {
  /**
   * Det byggherren godkjente for hver post eller frist i svaret, i brevets rekkefølge. `null` der
   * svaret ikke tar stilling til et beløp i leddet (KA-U72).
   */
  godkjenteTall(svar: Svar): ReadonlyMap<string, readonly (number | null)[]>;
  /**
   * Kravpostene der `tidligere` godtar justeringen etter § 34.3.2 prinsipalt, og `ny` ikke gjør
   * det, eller bare subsidiært (HF-U32, HF-U33).
   */
  justeringIkkeGodtatt?(ny: Svar, tidligere: Svar): string[];
  /** Bestemmelsen visningen viser når postene eller fristene `gjelder` er senket i svaret på `krav`. */
  bestemmelse(gjelder: readonly string[], krav: Krav): Senkning['bestemmelse'];
}

/**
 * HF-U29 punkt 8 for det gjeldende svaret i sporet, med HF-U30–HF-U33:
 * Sammenlikn leddene i hver kravpost og alternativene i fristen med forrige svar på samme
 * kravversjon. Ved ulikt antall sammenliknes første og siste. Manglende beløp regnes
 * som 0. Resultatet er `null` når ingenting er senket.
 */
export function senkningen(u: Utledning, spor: Spor): Senkning | null {
  const sporet = visningI(spor).senkning;
  const ny = slikDenVises(u).spor[spor].gjeldendeSvar;
  if (!sporet || !ny?.erstatter) return null;
  const tidligere = slikDenVises(u).spor[spor].svar.find((x) => x.id === ny.erstatter);
  const krav = slikDenVises(u).spor[spor].krav.find((k) => k.id === ny.gjelder);
  if (!tidligere || !krav || tidligere.gjelder !== ny.gjelder) return null;
  const [foer, naa] = [sporet.godkjenteTall(tidligere), sporet.godkjenteTall(ny)];
  const senket: Senket[] = [];
  const poster =
    spor === 'vederlag' ? new Map(svarenePaaKravpostene(ny).map((p) => [p.gjelder, p.ledd])) : null;
  const frister = spor === 'frist' ? utregningIFristen(ny.utregning).frister : [];
  for (const [gjelder, gamle] of foer) {
    const nye = naa.get(gjelder) ?? [];
    const sammenliknet: [number, number | null, number | null][] =
      gamle.length === nye.length
        ? gamle.map((a, i) => [i, a, nye[i] ?? null])
        : [[0, gamle[0] ?? null, nye[0] ?? null]];
    if (gamle.length !== nye.length && Math.max(gamle.length, nye.length) > 1)
      sammenliknet.push([Math.max(nye.length - 1, 0), gamle.at(-1) ?? null, nye.at(-1) ?? null]);
    for (const [plass, foer, naa] of sammenliknet)
      if ((naa ?? 0) < (foer ?? 0)) {
        if (poster) {
          const { foererFram, foererIkkeFram } = poster.get(gjelder)![plass]!;
          senket.push({ gjelder, foererFram, foererIkkeFram, foer, naa });
        } else {
          const { ved } = frister.find((f) => f.gjelder === gjelder)!.alternativer[plass]!;
          senket.push({ gjelder, ved, foer, naa });
        }
      }
  }
  const justeringIkkeGodtatt = sporet.justeringIkkeGodtatt?.(ny, tidligere) ?? [];
  if (!senket.length && !justeringIkkeGodtatt.length) return null;
  return {
    tidligereSvar: tidligere.id,
    senket,
    justeringIkkeGodtatt,
    bestemmelse: sporet.bestemmelse(
      [...new Set([...senket.map((s) => s.gjelder), ...justeringIkkeGodtatt])],
      krav
    ),
  };
}

/** Visningen i hvert spor. */
const VISNING: Record<Spor, Sporsvisning> = {
  forhold: VISNING_I_FORHOLDET,
  vederlag: VISNING_I_VEDERLAGET,
  frist: VISNING_I_FRISTEN,
};

/** Visningen i sporet (`iSporet`). */
const visningI = (spor: Spor): Sporsvisning => iSporet(VISNING, spor);

/**
 * OV-U62, OV-U4: når kravet venter på svar, dokumentene der en part har sagt noe om sporet eller hele
 * saken, uansett når det ble sagt.
 */
function dokumenteneVedKravet(u: Utledning, spor: Spor): DokumentVedKravet[] {
  if (!venterPaaSvar(u, spor)) return [];
  return gjeldendeDokumenter(u)
    .filter((d) => d.innhold.some((p) => p.spor === undefined || p.spor === spor))
    .map(({ id, innhold, beskrivelse }) => ({ id, innhold, beskrivelse }));
}

/** Sporet punktet gjelder. Det som gjelder hele saken, hører til forholdet. */
export const sporetTilPunktet = (p: Dokumentpunkt): Spor =>
  p.spor ?? (p.hjemmel ? VARSELSPOR[p.hjemmel] : 'forhold');

/** Det dokumentene har om sporet: et varsel eller et krav fra totalentreprenøren, og et svar fra byggherren. */
export interface IDokument {
  varsel: boolean;
  krav: boolean;
  svar: boolean;
}

const INGENTING_I_DOKUMENT: IDokument = { varsel: false, krav: false, svar: false };

/**
 * OV-U150 punkt 4. Et rettet dokument teller ikke, og heller ikke et svar på et eldre krav enn det siste,
 * som kan være trukket.
 */
export function iDokument(u: Utledning, spor: Spor): IDokument {
  const eldre = new Set(
    alleKravene(u, spor)
      .slice(0, -1)
      .map((k) => k.dokument)
  );
  const punktene = gjeldendeDokumenter(u)
    .flatMap((d) => d.innhold)
    .filter((p) => sporetTilPunktet(p) === spor);
  const har = (avsender: Part, art: Dokumentpunkt['art']) =>
    punktene.some(
      (p) =>
        p.avsender === avsender &&
        p.art === art &&
        !(art === 'svar' && p.svarer_paa && eldre.has(p.svarer_paa.hendelse))
    );
  return { varsel: har('TE', 'varsel'), krav: har('TE', 'krav'), svar: har('BH', 'svar') };
}

export const harVarselEllerKrav = ({ varsel, krav }: IDokument): boolean => varsel || krav;

/** Kilden til hver journalpost, og om dokumentet er rettet. */
function kilder(u: Utledning): Visning['journal'] {
  const ikkeTolket = new Set(u.begrensninger.map((b) => b.hendelse));
  const rettet = new Set(u.dokumentene.flatMap((d) => (d.rettetAv === null ? [] : [d.id])));
  return u.journal.map((h) => {
    const tolket = h.art !== 'ukjent' && !ikkeTolket.has(h.id);
    const erDokument = h.art === 'lagt_til' || h.art === 'ikke_i_saken';
    return {
      hendelse: h.id,
      type: h.type,
      tolket,
      kilde: !tolket ? null : erDokument ? 'dokument' : 'sendt_herfra',
      rettet: rettet.has(h.id),
    };
  });
}

export function visning(
  u: Utledning,
  regler: Regelsett,
  kvitteringer: readonly Leveringskvittering[] = []
): Visning {
  const sak = saksbetegnelse(u);
  const kode = sak && STATUS_FOR[sak];
  const journal = kilder(u);
  const ikkeISaken = new Set(u.journal.flatMap((h) => (h.art === 'ikke_i_saken' ? [h.id] : [])));
  const medKilden = (kilde: Kilde) =>
    journal.flatMap((j) =>
      j.kilde === kilde && !j.rettet && !ikkeISaken.has(j.hendelse) ? [j.hendelse] : []
    );
  return {
    status: kode && { kode, tekst: STATUSTEKST[kode] },
    spor: Object.fromEntries(
      SPOR.map((s) => [
        s,
        {
          etiketter: u.forstaatt ? etiketter(u, s, regler) : [],
          betegnelse: betegnelse(u, s),
          ...(s === 'frist'
            ? { foresporsler: u.forstaatt ? foresporsleneIVisningen(u, kvitteringer) : [] }
            : {}),
          dokumenter: u.forstaatt ? dokumenteneVedKravet(u, s) : [],
          senkning: u.forstaatt ? senkningen(u, s) : null,
          enigheterOmEldreSvar: u.forstaatt ? enigheterOmEldreSvar(u, s) : [],
        },
      ])
    ) as Visning['spor'],
    dokumentene: gjeldendeDokumenter(u),
    journal,
    vurderingsgrunnlag: {
      sendt_herfra: medKilden('sendt_herfra'),
      dokument: medKilden('dokument'),
    },
    // MM-U2: mens saken stopper, må et varsel med frist sendes utenfor løsningen.
    merknader: u.forstaatt ? [] : ['varsel_med_frist_utenfor_appen'],
  };
}

// ---------- Brevtråden (#2560) ----------

/**
 * Det brevets del i sporet står for nå (system.md, «Brevtråden, versjon 2»): gjeldende kravversjon,
 * gjeldende svar, et varsel som står alene, eller brevene med en enighet som er virksom (GR-U7):
 * kravet og svaret ved sammenfall (GR-U10), og svaret og aksepten (KA-U1, #2582).
 */
export type Brevtilstand = 'gjeldende_krav' | 'gjeldende_svar' | 'gjeldende_varsel' | 'enige';

/** Brevets del i ett spor: tilstanden og hvordan brevet henger sammen med de andre. */
export interface BrevetISporet {
  spor: Spor;
  /** Det brevet har i sporet: et svar, ellers et krav, ellers en aksept, ellers et varsel. */
  art: 'krav' | 'svar' | 'aksept' | 'varsel';
  tilstand: Brevtilstand | null;
  /** Brevet med kravversjonen eller varselet svaret i brevet gjelder. */
  svarPaa: string | null;
  /** Brevet med svaret på kravversjonen i brevet som ikke er erstattet. */
  besvartI: string | null;
  /** Brevet med neste kravversjon, eller med svaret som erstatter svaret i brevet. */
  oppdatertI: string | null;
  /** Brevet med svaret aksepten i brevet gjelder (KA-U1). */
  godtar: string | null;
  /** Brevet med totalentreprenørens aksept av svaret i brevet (KA-U1). */
  godtattI: string | null;
  /** Kravet i brevet er sporets gjeldende krav, og sporets betegnelse er `venter_paa_svar` (MM-U30). */
  venterPaaSvar: boolean;
  /**
   * Svaret i brevet godkjenner hele kravet, eller kravet i brevet er godkjent av svaret i
   * `besvartI` (sammenfall i beslutningsgrunnlaget, GR-U10). Det brevet sa da det ble sendt
   * (MM-U50), uavhengig av om enigheten er virksom nå.
   */
  sammenfall: boolean;
}

/**
 * Brevenes del i hvert spor, per dokument, i rekkefølgen `SPOR` (MM-U10): et brev med krav, svar
 * eller varsel i flere spor har én del per spor. Tilstanden er `null` når saken ikke er forstått
 * (MM-U2), når TE har avsluttet saken, og når kravet er falt bort. En virksom enighet ved aksept gjør
 * svaret og aksepten enige, og kravet har da ingen tilstand (#2582). En betinget enighet gir den
 * aktive tonen, og en enighet uten virkning ingen tilstand. Et nytt krav etter enigheten gjør
 * brevene med den til eldre brev (KA-U52).
 * Kravet venter på svar når sporets betegnelse sier det, så datolinja og betegnelsen sier det
 * samme (MM-U30, #3084).
 */
export function brevtraaden(u: Utledning): Map<string, BrevetISporet[]> {
  const ut = new Map<string, BrevetISporet[]>();
  // Varslene, aksepten, kravene og svarene leses i den rekkefølgen, så `art` blir det siste.
  const delen = (dokument: string, spor: Spor, art?: BrevetISporet['art']): BrevetISporet => {
    const deler = ut.get(dokument) ?? [];
    ut.set(dokument, deler);
    let d = deler.find((x) => x.spor === spor);
    if (!d) {
      d = {
        spor,
        art: art ?? 'krav',
        tilstand: null,
        svarPaa: null,
        besvartI: null,
        oppdatertI: null,
        godtar: null,
        godtattI: null,
        venterPaaSvar: false,
        sammenfall: false,
      };
      deler.push(d);
    }
    if (art) d.art = art;
    return d;
  };
  const aapen = u.forstaatt && !avsluttetAvTe(u);
  // Først det som er falt bort, uten tilstand, og så det som står.
  const sporene = [u.bortfalt, u.spor].flatMap((x) => SPOR.map((n) => [n, x[n]] as const));
  for (const [spor, s] of sporene) {
    const falt = s === u.bortfalt[spor];
    const kravdokument = new Map(alleKravene(u, spor).map((k) => [k.id, k.dokument]));
    const varsler = varsleneI(s);
    const varseldokument = new Map(varsler.map((v) => [v.id, v.dokument]));
    for (const v of varsler) {
      const d = delen(v.dokument, spor, 'varsel');
      if (aapen && !falt && s.krav.length === 0) d.tilstand = 'gjeldende_varsel';
    }
    for (const e of [s.enighet, ...s.enigheterOmEldreSvar]) {
      if (e?.grunnlag.kilde !== 'aksept') continue;
      const svaret = u.svar[e.grunnlag.svar]?.svar.dokument;
      const aksepten = e.holder;
      delen(aksepten, spor, 'aksept').godtar = svaret ?? null;
      if (svaret !== undefined && svaret !== aksepten) delen(svaret, spor).godtattI = aksepten;
    }
    s.krav.forEach((k, i) => {
      const d = delen(k.dokument, spor, 'krav');
      const neste = nesteIRekken(u, s.krav, i);
      if (neste && neste.dokument !== k.dokument) d.oppdatertI = neste.dokument;
      const svaret = [...s.svar].reverse().find((x) => x.gjelder === k.id);
      if (svaret) {
        d.besvartI = svaret.dokument;
        d.sammenfall = svaret.beslutningsgrunnlag.sammenfall;
      }
    });
    const svarene = [...s.svar, ...s.svarPaaVarsler];
    for (const x of svarene) {
      const d = delen(x.dokument, spor, 'svar');
      d.svarPaa = kravdokument.get(x.gjelder) ?? varseldokument.get(x.gjelder) ?? null;
      d.sammenfall = x.beslutningsgrunnlag.sammenfall;
      const erstattet = svarene.find((y) => y.erstatter === x.id);
      if (erstattet && erstattet.dokument !== x.dokument) d.oppdatertI = erstattet.dokument;
    }
    if (!aapen || falt) continue;
    const virkning = enighetensVirkning(u, spor);
    const enige = virkning === 'virksom' ? (s.enighet?.grunnlag.kilde ?? null) : null;
    if (s.gjeldendeKrav && enige !== 'aksept')
      delen(s.gjeldendeKrav.dokument, spor).tilstand = enige ? 'enige' : 'gjeldende_krav';
    if (s.gjeldendeKrav)
      delen(s.gjeldendeKrav.dokument, spor).venterPaaSvar =
        betegnelse(u, spor) === 'venter_paa_svar';
    if (s.gjeldendeSvar)
      delen(s.gjeldendeSvar.dokument, spor).tilstand = enige ? 'enige' : 'gjeldende_svar';
    if (enige === 'aksept' && s.enighet) delen(s.enighet.holder, spor).tilstand = 'enige';
  }
  for (const deler of ut.values())
    deler.sort((a, b) => SPOR.indexOf(a.spor) - SPOR.indexOf(b.spor));
  return ut;
}

// ---------- Linja i sakslisten (#1022) ----------

/** Enighetens virkning slik sakslisten gir den videre (`enighetensVirkning`). */
export type Enighetsvirkning = NonNullable<ReturnType<typeof enighetenVises>>;

/**
 * En registrert enighet i sporet, med virkningen. `virkning` er `null` når enigheten gjelder et
 * eldre svar (OV-U110): løsningen avgjør ikke om den står (MM-U50 punkt 8).
 */
export interface EnighetIRapporten {
  enighet: Enighet;
  virkning: Enighetsvirkning | null;
  /** Svaret enigheten gjelder, og kravversjonen det svarte på. */
  svar: Svar;
  kravet: Krav;
}

/** De registrerte enighetene i sporet, om det gjeldende svaret først (D-8 i BF-53). */
export function enighetene(u: Utledning, spor: Spor): EnighetIRapporten[] {
  const s = slikDenVises(u).spor[spor];
  const { enighet, enigheterOmEldreSvar: eldre } = s;
  const svaretOgKravet = (e: Enighet) => {
    const { svar } = u.svar[e.grunnlag.svar];
    return { svar, kravet: s.krav.find((k) => k.id === svar.gjelder)! };
  };
  const gjeldende = enighet ? svaretOgKravet(enighet) : null;
  const poster =
    gjeldende && spor === 'vederlag'
      ? kravposterI(gjeldende.kravet)
          .filter((p) => !venterPaaTilbud(gjeldende.svar, p.id))
          .map((p) => p.id)
      : undefined;
  return [
    ...(enighet && gjeldende && (poster === undefined || poster.length)
      ? [{ enighet, virkning: enighetenVises(u, spor, poster), ...gjeldende }]
      : []),
    ...eldre.map((e) => ({ enighet: e, virkning: null, ...svaretOgKravet(e) })),
  ];
}

export interface Foreligger {
  /** Sporets betegnelse fra den faste lista (`betegnelse`, MM-U30). */
  betegnelse: Betegnelse | null;
  /** Kravet venter på byggherrens svar (`venterPaaSvar`, MM-U29 (opphevet av MM-U40)). */
  venter_paa_svar: boolean;
  /** Byggherrens gjeldende svar står, og TE kan fortsatt godta det (`svarIkkeGodtatt`, MM-U29 (opphevet av MM-U40)). */
  svar_ikke_godtatt: boolean;
  i_dokument: IDokument;
}

/**
 * Kravet står (`kravetStaar`). Nøkkeltallene i Varden leser flagget (#1068, #1861).
 */
interface Staaende {
  kravet_staar: boolean;
  /** Et varsel uten krav står (`varseletStaar`, MM-U38). */
  varselet_staar: boolean;
  /**
   * Sporet har et varsel løsningen kjenner (OV-U5), uavhengig av betegnelsen, som kan være
   * en annen når et varsel foreligger (MM-U30). Lista viser «Varslet» av flagget (MM-U37).
   */
  har_varsel: boolean;
}

export interface Forholdslinje extends Foreligger, ForholdetISakslisten {}
export interface Vederlagslinje extends Foreligger, Staaende, VederlagetISakslisten {}
export interface Fristlinje extends Foreligger, Staaende, FristenISakslisten {}

/**
 * Én linje i sakslisten fra `GET /api/projects/<p>/saker`. Feltnavnene er kontrakter (B-17);
 * betydningen står i domenetabellen, raden «Linja i sakslisten». Saken har ingen samlet status,
 * bare en betegnelse i de fire tilfellene i MM-U22. Serveren fyller feltene i `LagretISakslinjen`
 * fra lagringen og resten med `sakslinjen`.
 */
export interface Sakslinje {
  sak_id: string;
  sakstype: string;
  sakstittel: string | null;
  opprettet: string;
  /**
   * Sakens kode, `koe` eller `eo`, og løpenummeret for koden i prosjektet (LV-U44, LV-U46).
   * Begge er `null` til sakens første brev fra løsningen er sendt (LV-U47). Visningen setter
   * sammen «KOE-17».
   */
  kode: Sakskode['kode'] | null;
  loepenummer: number | null;
  /** Tidsstempelet på den siste hendelsen i journalen, ikke brevets dato. */
  siste_hendelse: string;
  /**
   * Sakens siste brev, med avsenderen og brevets dato (ÅÅÅÅ-MM-DD). `null`
   * når saken ikke har noe brev, og når kjernen ikke forstår saken (MM-U2): da kan ikke
   * lista vite om det ukjente er et brev.
   */
  siste_brev: { avsender: Part; dato: string } | null;
  hovedkategori: string | null;
  /** Forholdet TE påberoper, med kjernens kode, så lista kan vise henvisningen (arbeidsvalg 03.11 i #1450). */
  underkategori: string | null;
  forstaatt: boolean;
  saksbetegnelse: Saksbetegnelse | null;
  /** TE har avsluttet saken (`avsluttetAvTe`, MM-U38). */
  avsluttet_av_te: boolean;
  forhold: Forholdslinje;
  vederlag: Vederlagslinje;
  frist: Fristlinje;
}

/** Feltene i linja som serveren leser fra lagringen, ikke av utledningen. */
export type LagretISakslinjen =
  | 'sak_id'
  | 'sakstype'
  | 'opprettet'
  | 'kode'
  | 'loepenummer'
  | 'siste_hendelse';

const INGENTING: Foreligger = {
  betegnelse: null,
  venter_paa_svar: false,
  svar_ikke_godtatt: false,
  i_dokument: INGENTING_I_DOKUMENT,
};

function foreligger(u: Utledning, spor: Spor): Foreligger {
  return {
    // MM-U78: Kravet faller bort med forholdet, også når saken er avsluttet.
    betegnelse:
      erKravspor(spor) && bortfalletISporet(u, spor)?.spor === 'forhold'
        ? 'falt_bort'
        : betegnelse(u, spor),
    venter_paa_svar: venterPaaSvar(u, spor),
    svar_ikke_godtatt: svarIkkeGodtatt(u, spor),
    i_dokument: iDokument(u, spor),
  };
}

const staaende = (u: Utledning, spor: Kravspor): Staaende => ({
  kravet_staar: kravetStaar(u, spor),
  varselet_staar: varseletStaar(u, spor),
  har_varsel: harVarsel(slikDenVises(u), spor),
});

/** Det siste brevet i saken, med dagen det ble sendt. */
function sisteBrev(u: Utledning): Sakslinje['siste_brev'] {
  const brev = [...dokumenterI(u.journal)].at(-1);
  return brev ? { avsender: brev.avsender, dato: registrertDato(brev) } : null;
}

/**
 * Linja for saken uten feltene fra lagringen. En sak kjernen ikke forstår (MM-U2), har bare
 * betegnelsen og ingen krav, svar eller enighet, som visningen av saken.
 */
export function sakslinjen(u: Utledning): Omit<Sakslinje, LagretISakslinjen> {
  const felles = {
    sakstittel: sakstittelen(u.journal),
    forstaatt: u.forstaatt,
    saksbetegnelse: saksbetegnelse(u),
    avsluttet_av_te: avsluttetAvTe(u),
  };
  if (!u.forstaatt) {
    const ingenKrav = {
      kravet_staar: false,
      varselet_staar: false,
      har_varsel: false,
      krav: null,
      svar: null,
      enighet: null,
    };
    return {
      ...felles,
      siste_brev: null,
      hovedkategori: null,
      underkategori: null,
      forhold: { ...INGENTING, svar: null },
      vederlag: { ...INGENTING, ...ingenKrav },
      frist: { ...INGENTING, ...ingenKrav },
    };
  }
  const paaberopt = innholdIForholdet(slikDenVises(u).spor.forhold.gjeldendeKrav);
  return {
    ...felles,
    siste_brev: sisteBrev(u),
    hovedkategori: paaberopt.hovedkategori,
    underkategori: typeof paaberopt.underkategori === 'string' ? paaberopt.underkategori : null,
    forhold: { ...foreligger(u, 'forhold'), ...forholdetISakslisten(u) },
    vederlag: {
      ...foreligger(u, 'vederlag'),
      ...staaende(u, 'vederlag'),
      ...vederlagetISakslisten(u),
    },
    frist: { ...foreligger(u, 'frist'), ...staaende(u, 'frist'), ...fristenISakslisten(u) },
  };
}
