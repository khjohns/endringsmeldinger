/**
 * Kommandoene i vederlaget (#1783): standpunktene i svaret, slik brevet lagrer dem
 * (`STANDPUNKTER_I_VEDERLAGET`), og lagene i et vederlagssvar byggherren ennå fyller ut
 * (#1400), så skjemaet kan vise hvilke innsigelser et subsidiært spørsmål bygger på, uten å
 * avgjøre det selv. Lagene regnes som brevet ville regnet dem med standpunktene som er
 * besvart (OV-U32, OV-U33, arbeidsvalget S1-A og S2-A i #1400, 30.10).
 */

import { alleKravene, varseletMedId, varsleneI } from '../../utledning/bortfallet.ts';
import { HJEMMEL } from '../../format/format.ts';
import {
  kravpostvurderinger,
  svaretFraVurderingene,
  vederlagsposter,
  type Kravpostvurdering,
} from './frysing.ts';
import { kategori } from '../forhold/format.ts';
import {
  klarOverUtgiftene,
  norskDato,
  varselnoekkelen,
  type VarseletISvaret,
} from '../../frosset/brevdeler.ts';
import {
  beloepetStilles,
  kontroller as kontrollerVederlaget,
  kontrollerInnsigelsenSomStaar,
  kontrollerOppgjoersformen,
  kontrollerSvaretPaaVarselet,
  kontrollerVarseletForKravposten,
  kontrollerVarseletForVederlag,
  stilteSpoersmaal,
  stiltIKravposten,
  ubesvartIKravposten,
  type UbesvartIVederlaget,
  type Vederlagssvar,
} from '../../regler/vederlag.ts';
import type { Svarvurdering } from '../../frosset/byggeklosser.ts';
import type { InnsigelseFoer } from '../../frosset/standpunkt.ts';
import {
  beloepeneILagene,
  denAndreRegelen,
  erInnsigelseIVederlaget,
  erKravetSelv,
  innsigelsenIVederlaget,
  rammerKravposten,
  justerteEnhetspriser,
  innholdIVederlaget,
  kravposterI,
  varselhjemmel,
  varslenePostenTrenger,
  vederlagsinnhold,
  type Vederlagsvarsel,
} from './format.ts';
import { erKalenderdato, feilI, objekt } from '../../format/skjema.ts';
import { brukteBetegnelser, motForrigeVersjon, nesteBetegnelse } from '../poster/utledning.ts';
import {
  kravposteneStrider,
  kravpostvarsleneISaken,
  varseletForKravposten,
  varsleneOmVederlaget,
  sisteKunnskapsdato,
  byggherrenHarBedtOmTilbud,
  sisteUtgaveAvKravposten,
} from './utledning.ts';
import { beloep, BroekdelAvOere, heleOere, tilTall } from '../../regler/beloep.ts';
import type { Subsidiaergrunn } from '../../regler/forhold.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import { dokumenterI, registrertDato, standpunkterISvaret } from '../../format/leser.ts';
import { brevene, muligeVarsler, type MuligVarsel } from '../forhold/utledning.ts';
import {
  avvis,
  erKravpostvarselhjemmel,
  erVederlagsvarselhjemmel,
  etterBeregningsregel,
  type Avvisning,
  type Krav,
  type Kravpost,
  type Kravpostvarsel,
  type Kravpostvarselhjemmel,
  type Standpunkt,
  type Svar,
  type VarselOmVederlaget,
  type Vederlagsvarselhjemmel,
} from '../../typer.ts';
import { varselEtter3412KrevesIkke } from '../../utledning/gjeldende.ts';
import {
  beloepetSomStaar,
  erFradrag,
  somStaar,
  utsagnetKravpostenBestrider,
} from '../../utledning/oppgjoeret.ts';
import type { Utledning } from '../../utledning/typer.ts';
import {
  hindrerSvarForSeg,
  kravetByggerPaaVarselet,
  trukneKravSomVarsler,
  varsleneEtter3412,
  varsleneEtterHjemmelen,
  varseletFoerBrevet,
  varseletForNyttSvar,
} from '../../utledning/varslene.ts';
import { datoenDetBleSendt } from '../../utledning/dagene.ts';
import { varseletIDokumentet } from '../../utledning/dokumentene.ts';
import { harHattInnsigelseMotVarselet, innsigelseneFoer } from '../../utledning/innsigelser.ts';
import type {
  Innhold,
  Kommando,
  Kravform,
  Kravpostvarselvalg,
  Svarutkast,
  Tidligerevalg,
  Vederlagsvarselvalg,
} from '../../kommandoer/kommando.ts';
import type { Sporsnyttelast } from '../../kommandoer/nyttelast.ts';
import type { Sporsskriving } from '../../kommandoer/skriving.ts';
import type { Utkastlag } from '../poster/kommando.ts';
import {
  avvisteFelt,
  avvisteVurderinger,
  forutsetningene,
  kravetUtkastetGjelder,
  lageneIUtkastet,
  utenom,
} from '../../kommandoer/utkastlag.ts';
import type { Sporsforutsetninger } from '../../kommandoer/forutsetninger.ts';
import type { Sporsenighetsvei } from '../../kommandoer/handlinger.ts';
import type { Sporsstandpunkter, Svaretsvarsel } from '../../kommandoer/standpunkter.ts';

type Data = Record<string, unknown>;

/** Standpunktene i vederlaget, i rekkefølgen brevet setter dem (`standpunkter`). */
export const STANDPUNKTER_I_VEDERLAGET: Sporsstandpunkter = (v, krav, p, nyId) => {
  const ut: Data[] = [];
  const frafalt = innsigelseneFoer(p, 'vederlag', krav.id);
  const hovedkravet =
    v.hovedkrav_varslet_i_tide ??
    (varselEtter3412KrevesIkke(p) && frafalt.some((x) => x.hjemmel === '34.1.2') ? true : null);
  // VS-U20, OV-U5, HF-U1: varselet før svaret, som i fristen.
  if (typeof hovedkravet === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder: varseletForNyttSvar(p, '34.1.2'),
      hjemmel: HJEMMEL.vederlag,
      i_tide: hovedkravet,
      ...(v.mener_om_varselet === undefined ? {} : { mener: v.mener_om_varselet }),
    });
  // OV-U26, OV-U28, KA-U57, OV-U152: standpunktene for hver kravpost for seg, med beløpet sist.
  for (const post of vederlagsposter(v, krav)) {
    ut.push(...kravpoststandpunkter(post.gjelder, medFrafallet(post, krav, frafalt), krav, nyId));
    // KA-U72: uten aksept av tilbudet står standpunktet til beløpet uten beløp.
    ut.push({
      id: nyId(),
      art: 'beloep',
      ...(post.godkjent === null ? {} : { beloep: post.godkjent }),
      ...(post.svar.blir_null === true ? { blir_null: true } : {}),
      ...(post.svar.hvis_for_sent == null
        ? {}
        : {
            hvis_for_sent:
              post.svar.hvis_for_sent === 'gjelder_ikke'
                ? 'gjelder_ikke'
                : tilTall(beloep(post.svar.hvis_for_sent as number)!),
          }),
      ...(typeof post.svar.staar_igjen === 'string' ? { staar_igjen: post.svar.staar_igjen } : {}),
      gjelder: post.gjelder,
    });
  }
  return ut;
};

/**
 * Svaret på kravposten, der en innsigelse fra det forrige svaret er frafalt når svaret ikke har den (VS-U146
 * punkt 12). Et varsel kravposten trenger, må byggherren selv svare på.
 */
function medFrafallet(
  { gjelder, svar }: { gjelder: string; svar: Kravpostvurdering },
  krav: Krav,
  tidligere: readonly InnsigelseFoer[]
): Kravpostvurdering {
  const trenger = varslenePostenTrenger(kravposterI(krav).find((p) => p.id === gjelder)!);
  const frafalt = (hjemmel: '34.1.3' | '34.3.3') =>
    !trenger.includes(hjemmel) &&
    tidligere.some((x) => x.gjelder === gjelder && x.hjemmel === hjemmel);
  return {
    ...svar,
    saerskilt_varslet_i_tide: svar.saerskilt_varslet_i_tide ?? (frafalt('34.1.3') || undefined),
    varslet_i_tide: svar.varslet_i_tide ?? (frafalt('34.3.3') || undefined),
  };
}

/** Varslene innsigelsen gjelder. En tom liste sier at varselet mangler, og står i `mener`. */
const motVarslene = (varsler: unknown): Data =>
  Array.isArray(varsler) && varsler.length ? { mot_varslene: varsler } : {};

/**
 * Standpunktene for én kravpost foran beløpet: varselet etter § 34.1.3 med beløpet etter
 * begrensningen, som er det byggherren oppgir (VS-U5), oppgjørsformen med kravet om tilbud (KA-U69,
 * KA-U71), varselet etter § 34.3.3 eller § 34.4 (KA-U64) og justeringen (KA-U68).
 */
function kravpoststandpunkter(
  gjelder: string,
  svar: Kravpostvurdering,
  krav: Krav,
  nyId: () => string
): Data[] {
  const kravpost = kravposterI(krav).find((p) => p.id === gjelder)!;
  const ut: Data[] = [];
  if (typeof svar.saerskilt_varslet_i_tide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder,
      hjemmel: '34.1.3',
      i_tide: svar.saerskilt_varslet_i_tide,
      ...(svar.saerskilt_mener_om_varselet === undefined
        ? {}
        : { mener: svar.saerskilt_mener_om_varselet }),
      ...motVarslene(svar.saerskilt_mot_varslene),
      // OV-U106: uten fast sum er begrensningen uten beløp.
      ...(svar.saerskilt_varslet_i_tide || svar.begrenset_beloep == null
        ? {}
        : { begrenset_beloep: tilTall(beloep(svar.begrenset_beloep as number)!) }),
    });
  ut.push(...oppgjoersformstandpunkt(kravpost, svar, nyId));
  const hjemmel =
    varselhjemmel(kravpost) ?? (kravpost.oppgjoersform === 'enhetspriser' ? '34.3.3' : null);
  if (hjemmel === '34.4' && typeof svar.varslet_i_tide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'merknad',
      gjelder,
      ...(svar.varslet_i_tide ? {} : { mener: svar.mener_om_varselet ?? 'for_sent' }),
      ...motVarslene(svar.mot_varslene),
    });
  else if (hjemmel && typeof svar.varslet_i_tide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder,
      hjemmel,
      i_tide: svar.varslet_i_tide,
      ...(svar.mener_om_varselet === undefined ? {} : { mener: svar.mener_om_varselet }),
      ...motVarslene(svar.mot_varslene),
    });
  if (typeof svar.godtar_justering === 'boolean')
    ut.push({
      id: nyId(),
      art: 'justering',
      gjelder,
      hjemmel: '34.3.2',
      godtar: svar.godtar_justering,
    });
  return ut;
}

/**
 * Standpunktet til oppgjørsformen for kravposten `post` (KA-U57 (d), KA-U69, KA-U71, OV-U106), eller ingen når svaret ikke har det.
 */
function oppgjoersformstandpunkt(
  post: Kravpost,
  svar: Kravpostvurdering,
  nyId: () => string
): Data[] {
  if (!post.oppgjoersform || typeof svar.aksepterer !== 'boolean') return [];
  return [
    {
      id: nyId(),
      art: 'oppgjoersform',
      gjelder: post.id,
      kravets_form: justerteEnhetspriser(post) ? 'justerte_enhetspriser' : post.oppgjoersform,
      godkjenner: svar.aksepterer
        ? justerteEnhetspriser(post) && svar.godtar_justering !== false
          ? 'justerte_enhetspriser'
          : post.oppgjoersform
        : svar.oensket_justert === true
          ? 'justerte_enhetspriser'
          : (svar.oensket_oppgjoersform ?? 'oppgjoersform_avslaatt'),
      ...(svar.hvis_kravets_form === true
        ? {
            hvis_kravets_oppgjoersform:
              svar.godtar_justering === true ? 'justerte_enhetspriser' : 'enhetspriser',
          }
        : {}),
      ...(svar.krever_tilbud === true ? { krever_tilbud: true } : {}),
    },
  ];
}

/** OV-U58: beløpene i kravet, også anslag og overslag, i hele øre. Formatet har allerede kontrollert at de er tall. */
function oerefeil(innhold: Innhold): string[] {
  const poster = (innhold.kravposter ?? []) as Record<string, unknown>[];
  const beloepene: [string, unknown][] = [
    ...poster.flatMap((p, i) =>
      (['beloep', 'anslag', 'kostnadsoverslag'] as const).map((f): [string, unknown] => [
        `$.innhold.kravposter[${i}].${f}`,
        p[f],
      ])
    ),
  ];
  return beloepene.flatMap(([sti, verdi]) => {
    if (typeof verdi !== 'number') return [];
    try {
      heleOere(verdi);
      return [];
    } catch (e) {
      if (!(e instanceof BroekdelAvOere)) throw e;
      return [
        `${sti}: ${verdi} har brøkdeler av øre; beløpet oppgis i kroner med høyst to desimaler`,
      ];
    }
  });
}

/** Feilene i innholdet i vederlagskravet (`formfeil`). */
function kravfeil(innhold: unknown): string[] {
  const { properties, required } = vederlagsinnhold(false);
  const feil = feilI(innhold, objekt(properties, required), '$.innhold');
  if (feil.length) return feil;
  feil.push(...oerefeil(innhold as Innhold));
  const datoene = [
    ...varselvalgeneI(innhold as Innhold).flatMap((v) => [
      ...('dato' in v ? [v.dato] : []),
      ...(v.klar_over_utgiftene === undefined ? [] : [v.klar_over_utgiftene]),
    ]),
    ...viserTilI(innhold as Innhold).flatMap((v) => ('dato' in v ? [v.dato] : [])),
  ];
  for (const dato of datoene)
    if (!erKalenderdato(dato))
      feil.push(`$.innhold: ${JSON.stringify(dato)} er ikke en dato på formen ÅÅÅÅ-MM-DD`);
  return feil;
}

/** Varslene kravpostene i kommandoen bygger på. */
export const varselvalgeneI = (innhold: Innhold): Kravpostvarselvalg[] =>
  ((innhold.kravposter ?? []) as { varsler?: Kravpostvarselvalg[] }[]).flatMap(
    (p) => p.varsler ?? []
  );

/** Varslene etter § 34.1.2 kravet i kommandoen viser til. */
const viserTilI = (innhold: Innhold): Vederlagsvarselvalg[] =>
  (innhold.viser_til ?? []) as Vederlagsvarselvalg[];

/** Formen på vederlagskravet (`formfeil`). */
export const KRAVFORM_I_VEDERLAGET = {
  feil: kravfeil,
} satisfies Kravform;

/**
 * Formen på og beløpet i kravpostene mot et bestridt fradrag, i et krav som sendes fra løsningen
 * (EO-U58).
 */
function kravetMotFradraget(
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning
): Avvisning | null {
  const staar = somStaar(u.bestridelsen?.utsagn ?? []);
  if (!staar.some(erFradrag)) return null;
  for (const [i, p] of kravposterI({ innhold: k.innhold }).entries()) {
    const foer = sisteUtgaveAvKravposten(u, p.id);
    const posten = foer ? `kravposten ${foer.betegnelse}` : `kravpost nr. ${i + 1}`;
    // OV-U115 punkt 19 og EO-U67: et fradrag i den særskilte vederlagsjusteringen har alltid et beløp.
    const hinder =
      p.saerskilt || beloepetSomStaar(staar) !== null
        ? motFradragMedBeloep(p, foer, posten)
        : motFradragUtenBeloep(p, posten, u);
    if (hinder) return hinder;
  }
  return null;
}

/** Beregningsregelen posten hadde sist, i meldingen. */
const regelenPostenHadde = (p: Pick<Kravpost, 'oppgjoersform' | 'justert'>): string =>
  p.oppgjoersform === 'regningsarbeid'
    ? 'regningsarbeid'
    : justerteEnhetspriser(p)
      ? 'justerte enhetspriser'
      : 'enhetspriser uten justering';

/**
 * EO-U58: posten har fast sum. EO-U68, EO-U70: en post etter enhetspriser eller på regningsarbeid
 * kan stå uendret.
 */
function motFradragMedBeloep(
  p: Pick<Kravpost, 'oppgjoersform' | 'justert'>,
  foer: Pick<Kravpost, 'oppgjoersform' | 'justert'> | undefined,
  posten: string
): Avvisning | null {
  if (!etterBeregningsregel(p)) return null;
  const sto = foer && etterBeregningsregel(foer) ? foer : null;
  if (
    sto &&
    p.oppgjoersform === sto.oppgjoersform &&
    justerteEnhetspriser(p) === justerteEnhetspriser(sto)
  )
    return null;
  const kanStaa = sto ? ` Posten kan også stå uendret, med ${regelenPostenHadde(sto)}.` : '';
  return avvis(
    'KRAV_MOT_FRADRAGET_UTEN_BELOEP',
    `KOE-en bestrider et fradrag med beløp, så ${posten} må ha fast sum. Oppgi beløpet totalentreprenøren krever i tillegg.${kanStaa}`
  );
}

/**
 * EO-U58: kravposten har ikke fast sum. EO-U65, EO-U69: den kan ha det når byggherren har bedt om
 * tilbud for den.
 */
function motFradragUtenBeloep(p: Kravpost, posten: string, u: Utledning): Avvisning | null {
  if (etterBeregningsregel(p) || byggherrenHarBedtOmTilbud(u, p.id)) return null;
  const videre = 'Ber byggherren om et tilbud for kravposten, kan den sendes med fast sum.';
  return avvis(
    'KRAV_MOT_FRADRAGET_MED_BELOEP',
    `KOE-en bestrider et fradrag uten beløp, så ${posten} kan ikke ha fast sum. Send den etter enhetspriser eller regningsarbeid. ${videre}`
  );
}

/**
 * KA-U56 og KA-U75: kravpostene mot de tidligere kravversjonene.
 */
function kravpostsperre(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  if (k.spor !== 'vederlag') return null;
  const tidligere = u.spor.vederlag.krav;
  const strid = kravposteneStrider(k.innhold, tidligere, false, u.bortfalt.vederlag.krav);
  return strid ? avvis('KRAVPOSTENE', `Kravversjonen ${strid}.`) : null;
}

/** VS-U146 punkt 16: det som hindrer et svar på et varsel for seg. */
export function hindrerSvaretPaaVarselet(
  u: Utledning,
  gjelder: string,
  hva: 'Svaret' | 'Revisjonen'
): Avvisning | null {
  const eldre = trukneKravSomVarsler(u).find((k) => k.id === gjelder);
  const varselet =
    varseletMedId(u, 'vederlag', gjelder) ??
    (eldre
      ? {
          id: gjelder,
          art: 'varsel' as const,
          hjemmel: '34.1.2' as const,
          dokument: eldre.dokument,
        }
      : undefined);
  if (!varselet && staarIEtDokument(u, gjelder)) return varseletIDokument(u, gjelder, hva);
  if (!varselet || !erVederlagsvarselhjemmel(varselet.hjemmel))
    return avvis('INGEN_VARSEL', `${hva} må gjelde et varsel fra totalentreprenøren.`);
  return hindrerSvarForSeg(u, 'vederlag', varselet, hva);
}

/** Varselet med ID-en står i et dokument, og ikke i et brev. */
export const staarIEtDokument = (u: Utledning, id: string): boolean =>
  u.dokumentene.some((d) => d.innhold.some((p) => p.art === 'varsel' && p.varsel_id === id)) ||
  brukteVarsler(u).some((v) => v.id === id && 'dokument' in v.henvisning);

/** OV-U150 punkt 6, VS-U146 punkt 16. */
function varseletIDokument(u: Utledning, id: string, hva: 'Svaret' | 'Revisjonen'): Avvisning {
  const krav = u.spor.vederlag.gjeldendeKrav;
  const bygger =
    krav &&
    (kravposterI(krav).some((p) => p.varsler?.some((v) => v.id === id)) || harVistTil(u, id));
  return bygger
    ? kravetByggerPaaVarselet(hva)
    : avvis(
        'INGEN_VARSEL',
        `${hva} kan ikke gjelde varselet for seg, fordi det står i et dokument. Byggherren svarer på det i et innlegg, eller i svaret på et krav som bygger på det.`
      );
}

/** VS-U96 punkt 38: en kravpost i kravversjonen der kravet selv er varselet. */
export interface VarseletIKravposten {
  id: string;
  hjemmel: Kravpostvarselhjemmel;
}

/**
 * VS-U96 punkt 38 og 22: kravpostene i kravversjonen `gjelder` der et krav er varselet etter
 * § 34.3.3 første ledd eller § 34.4, fordi posten ikke viser til et varsel i saken. Kravet kan være
 * kravversjonen selv, den første versjonen med posten eller et eldre krav (VS-U113).
 */
export function kravposteneSomVarsler(u: Utledning, gjelder: string): VarseletIKravposten[] {
  const sporet = u.spor.vederlag;
  const krav = sporet.krav.find((k) => k.id === gjelder);
  if (!krav) return [];
  return kravposterI(krav).flatMap((p): VarseletIKravposten[] => {
    const hjemmel = varselhjemmel(p);
    const varselet = hjemmel && varseletForKravposten(p, hjemmel);
    return hjemmel &&
      (!varselet ||
        (!('dokument' in varselet.henvisning) && !varseletMedId(u, 'vederlag', varselet.id)))
      ? [{ id: p.id, hjemmel }]
      : [];
  });
}

/**
 * VS-U79, VS-U87 punkt 30–32: varselet i vederlaget som står alene, et svar med `gjelder` gjelder,
 * eller `null` når svaret gjelder et krav. Kommandoene slår det opp her.
 */
export function varseletSvaretGjelder(
  u: Utledning,
  gjelder: string
): Svaretsvarsel<Vederlagsvarselhjemmel> | null {
  const v = varseletMedId(u, 'vederlag', gjelder);
  if (!v && trukneKravSomVarsler(u).some((k) => k.id === gjelder))
    return { id: gjelder, hjemmel: '34.1.2' };
  return v && erVederlagsvarselhjemmel(v.hjemmel) ? { id: v.id, hjemmel: v.hjemmel } : null;
}

/**
 * VS-U79, VS-U77 punkt 30 og 31: standpunktene i svaret på varselet `varselet` som står alene, i
 * rekkefølgen brevet setter dem. Begge gjelder varselet.
 */
export function standpunkterPaaVarselet(
  v: Svarvurdering,
  varselet: Svaretsvarsel<Vederlagsvarselhjemmel>,
  nyId: () => string
): Data[] {
  const iTide = (v as Data).varslet_i_tide;
  const godtar = (v as Data).godtar_justering;
  const mener = (v as Data).mener_om_varselet;
  const ut: Data[] = [];
  if (typeof iTide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder: varselet.id,
      hjemmel: varselet.hjemmel,
      i_tide: iTide,
      ...(mener === undefined ? {} : { mener }),
    });
  if (typeof godtar === 'boolean')
    ut.push({
      id: nyId(),
      art: 'justering',
      gjelder: varselet.id,
      hjemmel: '34.3.2',
      godtar,
    });
  return ut;
}

/**
 * Vurderingene i svaret på varselet `varselet` (`kontrollerSvaretPaaVarselet`). En innsigelse
 * etter § 34.4 står når byggherrens siste standpunkt til varselet før svaret gjorde den gjeldende.
 * Svarene fra samme dag leses med, som i frysingen: det eneste svaret på varselet fra den dagen er
 * svaret et nytt svar erstatter (VS-U77 punkt 33), og et svar på en kravpost som viser til varselet,
 * hindrer svaret (`hindrerSvaretPaaVarselet`).
 */
/**
 * Feltfeilene i vurderingene i svaret på varselet eller et nytt svar på det, lest av de samme
 * kontrollene som sendingen. Felles for sendingen (`vurderingeneISvaretPaaVarselet`) og
 * utkastflaten (`lagForVarselsvaret`), så regelen har ett hjem (#2821).
 */
export function feilIVurderingenePaaVarselet(
  s: Svarutkast,
  varselet: Svaretsvarsel<Vederlagsvarselhjemmel>,
  p: Utledning
): Record<string, string> {
  const harHatt = harHattInnsigelseMotVarselet(p, 'vederlag', varselet.id, varselet.hjemmel);
  const staar = innsigelseneFoer(p, 'vederlag', varselet.id).some(
    (i) => i.gjelder === varselet.id && i.hjemmel === varselet.hjemmel
  );
  const v = s.vurderinger as Data;
  return {
    ...avvisteFelt(() => kontrollerSvaretPaaVarselet(varselet.hjemmel, v, harHatt)),
    ...avvisteFelt(() => kontrollerInnsigelsenSomStaar('varselet', v, staar)),
  };
}

export function vurderingeneISvaretPaaVarselet(
  s: Svarutkast,
  varselet: Svaretsvarsel<Vederlagsvarselhjemmel>,
  p: Utledning
): Avvisning | null {
  return avvisteVurderinger(feilIVurderingenePaaVarselet(s, varselet, p));
}

/** Varslene etter § 34.1.3 i saken, i egne brev og i kravene, også dem som er falt bort (VS-U84). */
export const varsleneMedKunnskapsdato = (u: Utledning): string[] => [
  ...new Set([
    ...[u.spor, u.bortfalt].flatMap(({ vederlag }) =>
      varsleneEtterHjemmelen(vederlag, '34.1.3').map((v) => v.id)
    ),
    ...kravpostvarsleneISaken(u).flatMap((v) => (v.hjemmel === '34.1.3' ? [v.id] : [])),
  ]),
];

/** Utsagnet om kunnskapsdatoen gjelder et varsel etter § 34.1.3 (VS-U146 punkt 17). Sperrene for saken gjelder ikke (VS-U84). */
export function kunnskapsdatoen(gjelder: string, u: Utledning): Avvisning | null {
  const varslene = varsleneMedKunnskapsdato(u);
  if (!varslene.length)
    return avvis(
      'INGEN_VARSEL',
      'Totalentreprenøren har ikke varslet særskilt justering etter punkt 34.1.3, så det er ikke noe varsel å oppgi datoen for.'
    );
  return varslene.includes(gjelder)
    ? null
    : avvis(
        'UGYLDIG_HENVISNING',
        'Brevet må vise til et varsel om særskilt justering etter punkt 34.1.3.'
      );
}

/** D-6 i BF-48: utsagnet oppgir en annen dato enn TEs siste opplysning om varselet. */
export function kontrollerKunnskapsdatoen(
  k: Extract<Kommando, { type: 'kunnskapsdato' }>,
  u: Utledning
): Avvisning | null {
  return sisteKunnskapsdato(u, k.gjelder)?.dato === k.klar_over_utgiftene
    ? avvis(
        'DATOEN_ER_UENDRET',
        `Totalentreprenøren har alt oppgitt ${klarOverUtgiftene(k.klar_over_utgiftene)}. Brevet må oppgi en annen dato.`
      )
    : null;
}

// ---------- Varslene kravet bygger på (VS-U146 punkt 8 til 10, VS-U164) ----------

type Brevet = { id: string; dato: string };
type Hjemmelen = Vederlagsvarsel['hjemmel'];
type Lest<H extends Hjemmelen> = Pick<
  Kravpostvarsel,
  'id' | 'henvisning' | 'gjelder' | 'utgifter'
> & {
  hjemmel: H;
};

const detVarseletGjelder = (v: Vederlagsvarsel): string | undefined =>
  v.hjemmel === '34.1.2' ? undefined : v.gjelder;

type Utgiftene = Pick<Kravpostvarsel, 'gjelder' | 'utgifter'>;

const omUtgiftene = (v: Vederlagsvarsel): Utgiftene => (v.hjemmel === '34.1.2' ? {} : v);

/** Viser totalentreprenøren til brevet eller dokumentet for noe annet, er det et varsel for seg (VS-U146 punkt 8, FM-18). */
const gjelderDetSamme = (valg: Utgiftene, varslet: Utgiftene): boolean =>
  (['gjelder', 'utgifter'] as const).every(
    (f) => valg[f] === undefined || varslet[f] === undefined || valg[f] === varslet[f]
  );

/** Et krav bruker alt varselet `valg` viser til, for noe annet. */
const bruktForNoeAnnet = (
  valg: { varsel: string } & Utgiftene,
  hjemmel: Hjemmelen,
  brukte: readonly Vederlagsvarsel[]
): boolean =>
  brukte.some(
    (v) => v.id === valg.varsel && v.hjemmel === hjemmel && !gjelderDetSamme(valg, omUtgiftene(v))
  );

/** ID-ene i en kontroll som ikke skriver noe. */
function midlertidigeIder(): () => string {
  let n = 0;
  return () => `ny-${n++}`;
}

/** Varslene vederlagskravene i saken har vist til før. Et varsel beholder ID-en og datoen i alle versjonene. */
export const brukteVarsler = (u: Utledning): Vederlagsvarsel[] => [
  ...kravpostvarsleneISaken(u),
  ...varsleneOmVederlaget(u),
];

const IKKE_ET_VARSEL = avvis(
  'UKJENT_VARSEL',
  'Kravet viser til noe som ikke er et varsel eller et krav fra totalentreprenøren i et tidligere brev i saken.'
);
const IKKE_I_DOKUMENTET = avvis(
  'UKJENT_VARSEL',
  'Kravet viser til noe som ikke er et varsel fra totalentreprenøren i et dokument i saken.'
);

/**
 * Varselet totalentreprenøren viser til etter `hjemmel`, eller avvisningen (VS-U146 punkt 9 og 10). `brukte` er varslene kravene
 * har vist til før. Etter en annen bestemmelse enn varselet ble gitt etter, er det et varsel for seg (punkt 8).
 */
export function valgtVederlagsvarsel<H extends Hjemmelen>(
  valg: Tidligerevalg & Utgiftene,
  hjemmel: H,
  brukte: readonly Vederlagsvarsel[],
  u: Utledning,
  nyId: () => string
): Lest<H> | Avvisning {
  const dokumentet =
    'dokument' in valg ? u.dokumentene.find((d) => d.id === valg.dokument) : undefined;
  const brukt = brukte.find(
    (v): v is Extract<Vederlagsvarsel, { hjemmel: H }> =>
      v.hjemmel === hjemmel &&
      (v.id === valg.varsel || v.henvisning.element === valg.varsel) &&
      gjelderDetSamme(valg, omUtgiftene(v))
  );
  if (brukt) {
    if ('dokument' in valg) {
      const { henvisning } = brukt;
      if (!('dokument' in henvisning) || !varseletIDokumentet(brukt, dokumentet))
        return IKKE_I_DOKUMENTET;
      if (valg.dato !== henvisning.dato)
        return avvis(
          'VARSELDATOEN_KAN_IKKE_ENDRES',
          `Kravet bygger alt på varselet med datoen ${norskDato(henvisning.dato)}, og et nytt krav kan ikke endre den.`
        );
    }
    return brukt as unknown as Lest<H>;
  }
  if (!('dokument' in valg)) return varseletIBrevet(valg, hjemmel, brukte, u, nyId);
  const punktet = dokumentet?.innhold.find((p) => p.varsel_id === valg.varsel);
  if (punktet?.avsender !== 'TE') return IKKE_I_DOKUMENTET;
  if (dokumentet!.rettetAv !== null)
    return avvis('REGISTRERINGEN_ER_RETTET', 'Dokumentet er rettet. Vis til det siste.');
  const samme =
    punktet.hjemmel === hjemmel &&
    gjelderDetSamme(valg, punktet) &&
    !bruktForNoeAnnet(valg, hjemmel, brukte);
  return {
    id: samme ? valg.varsel : nyId(),
    hjemmel,
    henvisning: {
      dokument: valg.dokument,
      ...(samme ? {} : { element: valg.varsel }),
      dato: valg.dato,
    },
    ...(samme && punktet.utgifter ? { utgifter: punktet.utgifter } : {}),
    ...((valg.gjelder ?? (samme ? punktet.gjelder : undefined))
      ? { gjelder: valg.gjelder ?? punktet.gjelder }
      : {}),
  };
}

/** Varselutsagnet, kravet eller varselet et krav selv er, med ID-en `id` i et brev fra totalentreprenøren. */
function varseletIBrevet<H extends Hjemmelen>(
  valg: { varsel: string } & Utgiftene,
  hjemmel: H,
  brukte: readonly Vederlagsvarsel[],
  u: Utledning,
  nyId: () => string
): Lest<H> | Avvisning {
  const id = valg.varsel;
  for (const d of brevene(u)) {
    if (d.avsender !== 'TE') continue;
    const sted = { hendelse: d.id, dato: registrertDato(d) };
    const x = d.utsagn.find((v) => v.art === 'varsel' && v.id === id);
    const gjelder = x?.art === 'varsel' ? (x.gjelder ?? x.arbeid) : undefined;
    if (
      x?.art === 'varsel' &&
      x.hjemmel === hjemmel &&
      gjelderDetSamme(valg, { gjelder, utgifter: x.utgifter }) &&
      !bruktForNoeAnnet(valg, hjemmel, brukte)
    )
      return {
        id,
        hjemmel,
        henvisning: sted,
        ...(gjelder ? { gjelder } : {}),
        ...(x.utgifter ? { utgifter: x.utgifter } : {}),
      };
    const krav = d.krav.find(
      (k) => k.id === id || k.varsler?.some((v) => v.id === id && erKravetSelv(v, d.id))
    );
    const iVederlaget = brukte.some((v) => v.id === id && erKravetSelv(v, d.id));
    const element = x?.id ?? krav?.id ?? (iVederlaget ? d.krav[0]?.id : undefined);
    if (element === undefined) continue;
    const eget = brukte.filter(
      (v) => v.hjemmel === hjemmel && erKravetSelv(v, d.id) && gjelderDetSamme(valg, omUtgiftene(v))
    );
    return krav && eget.length === 1
      ? (eget[0] as unknown as Lest<H>)
      : {
          id: nyId(),
          hjemmel,
          henvisning: { ...sted, element },
          ...(valg.gjelder ? { gjelder: valg.gjelder } : {}),
        };
  }
  return IKKE_ET_VARSEL;
}

/** Er kravet selv varselet, er det det samme når det gjelder det samme etter bestemmelsen (VS-U146 punkt 8). */
const sammeVarsel = (
  varslene: readonly Vederlagsvarsel[],
  v: Vederlagsvarsel,
  dokument?: string
) => {
  const kravet = (x: Vederlagsvarsel) =>
    dokument !== undefined && erKravetSelv(x, dokument)
      ? JSON.stringify([x.hjemmel, detVarseletGjelder(x)])
      : null;
  return varslene.some((x) => x.id === v.id || (kravet(v) !== null && kravet(x) === kravet(v)));
};
const TO_GANGER = avvis('SAMME_VARSEL', 'Kravet viser til det samme varselet to ganger.');

/** Bestemmelsene saken alt har et varsel etter, også i et dokument, så kravposten må velge (VS-U146 punkt 9 og 10). */
const bestemmelseneMedVarsel = (u: Utledning): ReadonlySet<string> =>
  new Set([
    ...[...varsleneI(u.spor.vederlag), ...brukteVarsler(u)].map((v) => v.hjemmel),
    ...u.dokumentene
      .filter((d) => d.rettetAv === null)
      .flatMap((d) => d.innhold)
      .flatMap((p) => (p.avsender === 'TE' && p.varsel_id && p.hjemmel ? [p.hjemmel] : [])),
  ]);

/** Utgiftene varselet etter punkt 34.1.3 gjelder: dem kravposten omfatter (FM-18). */
function utgifteneForVarselet(
  { hjemmel, utgifter: oppgitt }: Pick<Kravpostvarsel, 'hjemmel' | 'utgifter'>,
  saerskilt: Kravpost['saerskilt']
): Pick<Kravpostvarsel, 'utgifter'> | Avvisning {
  if (hjemmel !== '34.1.3')
    return oppgitt === undefined
      ? {}
      : avvis('FEIL_VARSELTYPE', 'Bare varselet etter punkt 34.1.3 angir typen utgifter.');
  if (saerskilt && oppgitt && oppgitt !== saerskilt)
    return avvis(
      'VARSELET_GJELDER_ANDRE_UTGIFTER',
      'Kravposten viser til et varsel om andre utgifter.'
    );
  const utgifter = oppgitt ?? saerskilt;
  return utgifter ? { utgifter } : {};
}

/**
 * Varslene hver kravpost bygger på, og varslene etter § 34.1.2 kravet viser til, eller avvisningen. Har saken alt et varsel etter en
 * bestemmelse kravposten trenger et etter, velger totalentreprenøren mellom det og kravet selv (VS-U146 punkt 9).
 */
function varsleneIKravet(
  innhold: Innhold,
  u: Utledning,
  brevet: Brevet,
  nyId: () => string
): { postene: Kravpostvarsel[][]; viserTil: VarselOmVederlaget[] } | Avvisning {
  const brukte = brukteVarsler(u);
  const maaVelges = bestemmelseneMedVarsel(u);
  const lest = <H extends Hjemmelen>(valg: Vederlagsvarselvalg & Utgiftene, hjemmel: H) =>
    'kravet' in valg
      ? { id: nyId(), hjemmel, henvisning: { hendelse: brevet.id, dato: brevet.dato } }
      : valgtVederlagsvarsel(valg, hjemmel, brukte, u, nyId);
  const datoer = new Map<string, string>();
  const postene: Kravpostvarsel[][] = [];
  for (const [i, p] of (innhold.kravposter as Kravpostutkast[]).entries()) {
    const posten = `Kravpost nr. ${i + 1}`;
    const valgene = [...(p.varsler ?? [])];
    for (const hjemmel of varslenePostenTrenger(p)) {
      if (valgene.some((v) => v.hjemmel === hjemmel)) continue;
      if (maaVelges.has(hjemmel))
        return avvis(
          'VARSELVALGET_MANGLER',
          `${posten} sier ikke hvilket varsel etter punkt ${hjemmel} den bygger på. Saken har et slikt varsel. Velg varselet, eller at kravet selv er varselet.`
        );
      valgene.push({ hjemmel, kravet: true });
    }
    const varslene: Kravpostvarsel[] = [];
    for (const valg of valgene) {
      const utgiftene = utgifteneForVarselet(valg, p.saerskilt);
      if ('regel' in utgiftene) return utgiftene;
      const v: Kravpostvarsel | Avvisning = lest({ ...valg, ...utgiftene }, valg.hjemmel);
      if ('regel' in v) return v;
      const dato = valg.klar_over_utgiftene;
      const foer = sisteKunnskapsdato(u, v.id)?.dato ?? datoer.get(v.id);
      if (dato !== undefined && foer !== undefined && dato !== foer)
        return avvis(
          'DATOEN_KAN_IKKE_ENDRES',
          `Vederlagskravet kan ikke endre datoen for varselet. Totalentreprenøren har alt oppgitt ${klarOverUtgiftene(foer)}. Datoen endres i et eget brev.`
        );
      if (dato !== undefined) datoer.set(v.id, dato);
      const nytt: Kravpostvarsel = {
        id: v.id,
        hjemmel: v.hjemmel,
        henvisning: v.henvisning,
        ...(v.utgifter ? { utgifter: v.utgifter } : {}),
        ...utgiftene,
        ...((v.gjelder ?? valg.gjelder) ? { gjelder: v.gjelder ?? valg.gjelder } : {}),
        ...(dato === undefined ? {} : { klar_over_utgiftene: dato }),
      };
      if (sammeVarsel(varslene, nytt, brevet.id)) return TO_GANGER;
      varslene.push(nytt);
      if (!('kravet' in valg)) brukte.push(nytt);
    }
    postene.push(varslene);
  }
  const viserTil: VarselOmVederlaget[] = [];
  for (const valg of viserTilI(innhold)) {
    const v = lest(valg, '34.1.2');
    if ('regel' in v) return v;
    if (sammeVarsel(viserTil, v, brevet.id)) return TO_GANGER;
    viserTil.push(utenDetVarseletGjelder(v));
  }
  return { postene, viserTil };
}

type Kravpostutkast = Pick<Kravpost, 'oppgjoersform' | 'justert' | 'saerskilt'> & {
  varsler?: Kravpostvarselvalg[];
};

/** Henvisningen etter § 34.1.2 slik den lagres (`VarselOmVederlaget`), også når dokumentet sier hva varselet gjelder. */
const utenDetVarseletGjelder = ({ id, hjemmel, henvisning }: VarselOmVederlaget) => ({
  id,
  hjemmel,
  henvisning,
});

/**
 * Et krav eller et kort brev som ikke er falt bort, viser til varselet `id` etter § 34.1.2, så det gjeldende kravet
 * bygger på det (VS-U163 punkt 2, VS-U164), som i `varseletEtter3412`.
 */
const harVistTil = (u: Utledning, id: string): boolean =>
  brevene(u).some((d) =>
    [
      ...d.krav.flatMap((k) =>
        k.spor === 'vederlag' && !u.bortfall[k.id] ? (innholdIVederlaget(k).viser_til ?? []) : []
      ),
      ...d.utsagn.flatMap((x) => (x.art === 'viser_til_varsel' && !u.bortfall[x.id] ? x.til : [])),
    ].some((v) => v.id === id)
  );

/** Varslene det korte brevet viser til, eller avvisningen (VS-U163 punkt 2, VS-U164, VS-U146 punkt 17). */
function varsleneIHenvisningen(
  k: Extract<Kommando, { type: 'viser_til_varsel' }>,
  u: Utledning,
  nyId: () => string
): VarselOmVederlaget[] | Avvisning {
  const krav = u.spor.vederlag.gjeldendeKrav!;
  const sendt = datoenDetBleSendt(u, krav);
  const til: VarselOmVederlaget[] = [];
  for (const valg of k.til) {
    const v = valgtVederlagsvarsel(valg, '34.1.2', brukteVarsler(u), u, nyId);
    if ('regel' in v) return v;
    const staar = harVistTil(u, v.id);
    const eget = varseletMedId(u, 'vederlag', v.id);
    const iKravet = v.henvisning.element === krav.id && varseletFoerBrevet(u, '34.1.2') === krav.id;
    if (staar || iKravet || (eget && !etterKravet(u, eget, krav)) || sammeVarsel(til, v))
      return avvis('SAMME_VARSEL', 'Kravet bygger alt på dette varselet.');
    if (v.henvisning.dato > sendt)
      return avvis(
        'VARSEL_ETTER_KRAVET',
        `Varselet kan ikke være sendt ${norskDato(v.henvisning.dato)}, etter kravet som bygger på det, ${norskDato(sendt)}.`
      );
    til.push(utenDetVarseletGjelder(v));
  }
  return til;
}

/** Varselet ble sendt etter kravet, så kravet bygger ikke på det (VS-U163 punkt 2). */
const etterKravet = (u: Utledning, v: { dokument: string }, krav: Krav): boolean => {
  const rekken = u.journal.map((h) => h.id);
  return rekken.indexOf(v.dokument) > rekken.indexOf(krav.dokument);
};

export function kontrollerHenvisningen(
  k: Extract<Kommando, { type: 'viser_til_varsel' }>,
  u: Utledning
): Avvisning | null {
  const til = varsleneIHenvisningen(k, u, midlertidigeIder());
  return 'regel' in til ? til : null;
}

/** Utsagnet i det korte brevet, uten ID-en. Kommandoen er kontrollert. */
export function henvisningen(
  k: Extract<Kommando, { type: 'viser_til_varsel' }>,
  u: Utledning,
  nyId: () => string
): Data {
  const til = varsleneIHenvisningen(k, u, nyId);
  if ('regel' in til) throw new Error(til.melding);
  return { art: k.type, gjelder: u.spor.vederlag.gjeldendeKrav!.id, til };
}

/** Et varsel totalentreprenøren kan velge i vederlaget (VS-U146 punkt 9 og 10, VS-U164). */
export interface ValgbartIVederlaget extends Omit<MuligVarsel, 'valg'> {
  /** Valget slik kommandoen tar det, uten hjemmelen. */
  valg: Tidligerevalg & { gjelder?: string };
  /**
   * Det i det gjeldende kravet som bygger på varselet: kravpostene, og for et varsel etter § 34.1.2
   * kravet selv når totalentreprenøren har vist til varselet.
   */
  bruktAv: string[];
  /** Varselet er etter § 34.1.2, og et nytt krav bygger på det også uten å vise til det (`varsleneEtter3412`). */
  byggerPaaUansett: boolean;
  /** Totalentreprenørens siste opplysning om når de ble klar over utgiftene. Et krav kan ikke endre den. */
  klarOverUtgiftene: string | null;
}

/**
 * Varslene totalentreprenøren kan velge etter `hjemmel`, det som ble sendt først, først: dem kravene har vist
 * til før, og ellers varslene og kravene i saken. Et vederlagskrav som alt er varselet etter bestemmelsen, står som
 * varselet. Lista har bare det `valgtVederlagsvarsel` tar imot. For et varsel i et dokument kan
 * totalentreprenøren oppgi en annen dato til et krav har vist til det. `utgifter` er dem en særskilt kravpost omfatter, og et
 * varsel om andre utgifter er da ikke det samme (FM-18).
 */
export function varsleneSomKanVelgesEtter(
  u: Utledning,
  hjemmel: Hjemmelen,
  utgifter?: Kravpost['saerskilt']
): ValgbartIVederlaget[] {
  const alle = brukteVarsler(u);
  const mulige = muligeVarsler(u);
  const krav = u.spor.vederlag.gjeldendeKrav;
  const uansett = new Set(
    hjemmel === '34.1.2'
      ? varsleneEtter3412([...dokumenterI(u.journal)], (id) => !u.bortfall[id]).map((v) => v.id)
      : []
  );
  const valgbart = (
    valg: ValgbartIVederlaget['valg'],
    fra: MuligVarsel | undefined
  ): ValgbartIVederlaget[] => {
    const v = valgtVederlagsvarsel({ ...valg, utgifter }, hjemmel, alle, u, midlertidigeIder());
    if ('regel' in v) return [];
    const { henvisning: h } = v;
    const varsel = h.element ?? v.id;
    return [
      {
        valg: { ...valg, varsel },
        sted: 'dokument' in h ? { dokument: h.dokument } : { hendelse: h.hendelse },
        dato: h.dato,
        art: fra?.art ?? 'varsel',
        hjemmel: fra ? fra.hjemmel : hjemmel,
        spor: fra?.spor ?? 'vederlag',
        gjelder: v.gjelder ?? fra?.gjelder ?? null,
        bruktAv: krav ? byggerPaa(u, krav, v.id) : [],
        byggerPaaUansett: uansett.has(varsel),
        klarOverUtgiftene: sisteKunnskapsdato(u, v.id)?.dato ?? null,
      },
    ];
  };
  const brukte = [
    ...new Map(
      alle
        .filter((v) => v.hjemmel === hjemmel && gjelderDetSamme({ utgifter }, omUtgiftene(v)))
        .map((v) => [v.id, v])
    ).values(),
  ];
  const stedene = new Set(brukte.map((v) => v.henvisning.element ?? v.id));
  const kravetErVarselet = ({ sted, art, spor }: MuligVarsel): boolean =>
    art === 'krav' &&
    spor === 'vederlag' &&
    'hendelse' in sted &&
    brukte.some((v) => erKravetSelv(v, sted.hendelse));
  const lest = mulige.flatMap((m) => valgbart(m.valg, m).map((v) => ({ m, v })));
  return [
    ...brukte.flatMap((v) => {
      const { henvisning: h } = v;
      const gjelder = detVarseletGjelder(v);
      const varsel = h.element ?? v.id;
      return valgbart(
        {
          ...('dokument' in h ? { varsel, dokument: h.dokument, dato: h.dato } : { varsel }),
          ...(gjelder === undefined ? {} : { gjelder }),
        },
        lest.find((x) => x.v.valg.varsel === varsel)?.m ??
          mulige.find((m) => m.valg.varsel === varsel)
      );
    }),
    ...lest.flatMap(({ m, v }) => (stedene.has(v.valg.varsel) || kravetErVarselet(m) ? [] : [v])),
  ].sort((a, b) => a.dato.localeCompare(b.dato));
}

/** Kravpostene i `krav` som bygger på varselet `id`, eller kravet når det viser til varselet etter § 34.1.2. */
const byggerPaa = (u: Utledning, krav: Krav, id: string): string[] => [
  ...(harVistTil(u, id) ? [krav.id] : []),
  ...kravposterI(krav).flatMap((p) => (p.varsler?.some((v) => v.id === id) ? [p.id] : [])),
];

/** Varselvalget for en kravpost etter én bestemmelse (`varselvalgetForKravposten`). */
export interface VarselvalgForKravposten {
  hjemmel: Kravpostvarsel['hjemmel'];
  /** Kommandoen avviser kravposten uten et valg. Ellers er kravet selv varselet når valget mangler. */
  maaVelges: boolean;
  /** Varslene som kan velges. Kravet selv (`{ kravet: true }`) kan alltid velges i tillegg. */
  varslene: ValgbartIVederlaget[];
}

/** Bestemmelsene kravposten i skjemaet trenger et varsel etter, med valget for hver (VS-U146 punkt 9). */
export function varselvalgetForKravposten(
  u: Utledning,
  post: Pick<Kravpost, 'oppgjoersform' | 'justert' | 'saerskilt'>
): VarselvalgForKravposten[] {
  const maaVelges = bestemmelseneMedVarsel(u);
  return varslenePostenTrenger(post).map((hjemmel) => ({
    hjemmel,
    maaVelges: maaVelges.has(hjemmel),
    varslene: varsleneSomKanVelgesEtter(
      u,
      hjemmel,
      hjemmel === '34.1.3' ? post.saerskilt : undefined
    ),
  }));
}

/** Varslene det korte brevet kan vise til i dag, hvert for seg (VS-U163 punkt 2, VS-U164). */
export const varsleneHenvisningenKanVelge = (u: Utledning): ValgbartIVederlaget[] =>
  u.spor.vederlag.gjeldendeKrav
    ? varsleneSomKanVelgesEtter(u, '34.1.2').filter(
        ({ valg }) => kontrollerHenvisningen({ type: 'viser_til_varsel', til: [valg] }, u) === null
      )
    : [];

/** Nyttelastkontrollen i vederlaget (`nyttelastkontroll`). */
export const NYTTELAST_I_VEDERLAGET = {
  begrunnelse: () => null,
  svarsperre: () => null,
  kravsperre: (k, u) => kravetMotFradraget(k, u) ?? kravpostsperre(k, u),
  utdypning: () => null,
  varselsperre(k, u) {
    const nyId = midlertidigeIder();
    const varslene = varsleneIKravet(k.innhold, u, { id: nyId(), dato: '' }, nyId);
    return 'regel' in varslene ? varslene : null;
  },
  oppgitteDatoerIKravet: (k) =>
    [...varselvalgeneI(k.innhold), ...viserTilI(k.innhold)].flatMap((v) =>
      'dato' in v
        ? [{ dato: v.dato, gjelder: 'varselet i dokumentet ble sendt', av: 'Totalentreprenøren' }]
        : []
    ),
} satisfies Sporsnyttelast;

/**
 * Kravpostene slik de lagres: en ny kravpost får `id` fra serveren og neste betegnelse i
 * sporet, og en kravpost fra en tidligere versjon beholder sin, også etter et trekk (KA-U53, KA-U75,
 * arbeidsvalget 07.11 i domenetabellen).
 */
function medKravposter(
  innhold: Record<string, unknown>,
  u: Utledning,
  nyId: () => string,
  brevet: Brevet
): Record<string, unknown> {
  if (!innhold.kravposter) return innhold;
  const varslene = varsleneIKravet(innhold, u, brevet, nyId);
  if ('regel' in varslene) throw new Error(varslene.melding);
  const { postene, viserTil } = varslene;
  // OV-U119.
  const tidligere = alleKravene(u, 'vederlag');
  const betegnelsen = new Map(
    tidligere.flatMap((k) => kravposterI(k)).map((p) => [p.id, p.betegnelse])
  );
  const brukte = brukteBetegnelser(tidligere.map(kravposterI));
  const kravposter = (innhold.kravposter as Record<string, unknown>[]).map((utkast, i) => {
    const p = { ...utkast };
    delete p.varsler;
    const varsler = postene[i]!.length ? { varsler: postene[i] } : {};
    // EO-U75: med ett bestridt utsagn i gruppen gjelder kravposten det.
    const bestrider = utsagnetKravpostenBestrider(
      u.bestridelsen?.utsagn ?? [],
      p.bestrider as string | undefined,
      p.saerskilt as Kravpost['saerskilt']
    );
    const mot = bestrider === undefined ? {} : { bestrider };
    if (typeof p.id === 'string')
      return { ...p, betegnelse: betegnelsen.get(p.id)!, ...mot, ...varsler };
    const betegnelse = nesteBetegnelse(brukte);
    brukte.add(betegnelse);
    return { id: nyId(), betegnelse, ...p, ...mot, ...varsler };
  });
  return { ...innhold, kravposter, ...(viserTil.length ? { viser_til: viserTil } : {}) };
}

/**
 * VS-U113, BL-14: for hver kravpost svaret kan gjelde varselet for, betegnelsen og stedet varselet står. Et svar på kravet har
 * ikke med en post uten et varsel.
 */
function varselForKravposteneISvaret(s: Svar, u: Utledning): Record<string, VarseletISvaret> {
  const krav =
    u.spor.vederlag.gjeldendeKrav?.id === s.gjelder
      ? u.spor.vederlag.gjeldendeKrav
      : alleKravene(u, 'vederlag').find((k) => k.id === s.gjelder);
  if (!krav) return {};
  const poster = kravposterI(krav);
  const omtalen = ({ betegnelse }: Kravpost, v: Kravpostvarsel | undefined): VarseletISvaret => {
    const h = v?.henvisning;
    if (!v || !h) return { betegnelse, krav: krav.id };
    if ('dokument' in h) return { betegnelse, krav: h.dokument, sendt: h.dato };
    const kravet = alleKravene(u, 'vederlag').find((k) => k.dokument === h.hendelse);
    const eget = varseletMedId(u, 'vederlag', v.id);
    return { betegnelse, krav: h.element ?? kravet?.id ?? eget?.id ?? h.hendelse };
  };
  const etter3412 = s.standpunkter.flatMap((x) => {
    const v =
      x.art === 'rettidighet' && x.hjemmel === '34.1.2'
        ? varsleneOmVederlaget(u).find((o) => o.id === x.gjelder)?.henvisning
        : undefined;
    return v && 'dokument' in v && x.art === 'rettidighet'
      ? [[x.gjelder, { betegnelse: '', krav: v.dokument, sendt: v.dato }] as const]
      : [];
  });
  return Object.fromEntries([
    ...etter3412,
    ...poster.flatMap((p) =>
      varslenePostenTrenger(p).flatMap((hjemmel) => {
        const mot = s.standpunkter.flatMap((x) =>
          x.art === 'rettidighet' && x.gjelder === p.id && x.hjemmel === hjemmel
            ? (x.motVarslene ?? [])
            : []
        );
        const v = varseletForKravposten(
          mot.length ? { varsler: p.varsler?.filter((x) => mot.includes(x.id)) } : p,
          hjemmel
        );
        return v ? [[varselnoekkelen(p.id, hjemmel), omtalen(p, v)] as const] : [];
      })
    ),
  ]);
}

export const SKRIVING_I_VEDERLAGET = {
  kravinnhold: (innhold, u, { nyId }, brevet) => medKravposter(innhold, u, nyId, brevet),
  svaret: (svar) => {
    const standpunkter = svar.standpunkter as Data[];
    if (!standpunkter.some((s) => s.art === 'beloep')) return svar;
    const innhold = { ...svar };
    delete innhold.utregning;
    delete innhold.beslutningsgrunnlag;
    const {
      regelversjon,
      godkjenner_hele_kravet: godkjennerHeleKravet,
      maa_godtas_paa_nytt: maaGodtas,
    } = svar.beslutningsgrunnlag as Data;
    return {
      ...innhold,
      regelversjon,
      godkjenner_hele_kravet: godkjennerHeleKravet,
      ...(maaGodtas ? { maa_godtas_paa_nytt: maaGodtas } : {}),
    };
  },
  varseletISvaret: varselForKravposteneISvaret,
} satisfies Sporsskriving;

/** Forutsetningene i vederlaget (`forutsetninger`). */
export const FORUTSETNINGER_I_VEDERLAGET = {
  svaret: () => null,
  kravet: 'kravet om vederlagsjustering',
  trekket: () => null,
  aksepten: () => null,
  foresporsel: null,
} satisfies Sporsforutsetninger;

/**
 * Det i et foregående lag som rammer standpunktet (OV-U32). `oppgjoersform` er TEs beregningsregel for
 * kravposten, når byggherren ikke godtar den (arbeidsvalg 1 punkt 4 i spørsmålsfila 09.11 for
 * #1663, VS-U56).
 */
export type Forutsetning =
  | { grunn: Subsidiaergrunn }
  | { innsigelse: '34.1.2' | '34.1.3' | '34.3.3' }
  | { oppgjoersform: string }
  | { justering: string };

/**
 * Det standpunktet `s` i et tidligere lag rammer standpunktet `t` med i skjemaet (OV-U22, VS-U5,
 * `rammerKravposten`). Beregningsregelen og varselet etter § 34.3.3 står foran beløpet i
 * kravposten, ikke som vilkår for det (VS-U4, VS-U56).
 */
function rammerIVederlaget(s: Standpunkt, t: Standpunkt): Forutsetning | null {
  const i = innsigelsenIVederlaget(s);
  if (i === null) return null;
  const f: Forutsetning = 'innsigelse' in i ? { innsigelse: i.innsigelse } : i;
  if ('innsigelse' in i && i.innsigelse === '34.1.2') return f;
  const begrensningen = 'innsigelse' in i && i.innsigelse === '34.1.3';
  const post = (t.art === 'beloep' && !begrensningen) || !('gjelder' in t) ? undefined : t.gjelder;
  return post !== undefined && rammerKravposten(i, post) ? f : null;
}

/** Spørsmålene i vederlaget regelen krever svar på, med feltet i vurderingene. */
export type Vederlagsspoersmaal =
  | 'hovedkrav_varslet_i_tide'
  | 'vurdering'
  | 'godkjent_beloep'
  | 'aksepterer'
  | 'oensket_oppgjoersform'
  | 'krever_tilbud'
  | 'hvis_kravets_form'
  | 'staar_igjen'
  | 'varslet_i_tide'
  | 'godtar_justering'
  | 'saerskilt_varslet_i_tide'
  | 'begrenset_beloep'
  | (typeof VALGFRIE_SVAR)[number]['felt'];

/** Lagene i et svarutkast på vederlaget. Spørsmålene om en kravpost har `gjelder`. */
export type LagIVederlaget = Utkastlag<Forutsetning, Vederlagsspoersmaal>;

const iKravpost = (
  x: UbesvartIVederlaget
): x is Extract<UbesvartIVederlaget, { post: { gjelder: string } }> =>
  x.post !== null && 'gjelder' in x.post;
/**
 * Svarene på en kravpost som aldri er påkrevd, med en verdi kontrollene godtar når spørsmålet stilles
 * (VS-U146 punkt 13 til 15, VS-U164, VS-U165, VS-U167).
 */
const VALGFRIE_SVAR = [
  { felt: 'oensket_justert', verdi: () => true },
  { felt: 'saerskilt_varslet_i_tide', verdi: () => true },
  { felt: 'saerskilt_mener_om_varselet', verdi: () => 'for_sent' },
  { felt: 'saerskilt_mot_varslene', verdi: (p: Kravpost) => varsleneMedHjemmel(p, '34.1.3') },
  { felt: 'varslet_i_tide', verdi: () => true },
  { felt: 'mener_om_varselet', verdi: () => 'for_sent' },
  {
    felt: 'mot_varslene',
    verdi: (p: Kravpost) =>
      varsleneMedHjemmel(p, p.oppgjoersform === 'regningsarbeid' ? '34.4' : '34.3.3'),
  },
  { felt: 'hvis_for_sent', verdi: () => 'gjelder_ikke' },
  { felt: 'staar_igjen', verdi: () => 'Det som står igjen' },
] as const;

/** Varslene etter `hjemmel` kravposten bygger på. */
const varsleneMedHjemmel = (p: Kravpost, hjemmel: Kravpostvarsel['hjemmel']): string[] =>
  (p.varsler ?? []).flatMap((v) => (v.hjemmel === hjemmel ? [v.id] : []));

/** Kravet og svaret med bare én kravpost, så et svar på den kan prøves alene. */
interface PostenAlene {
  post: Kravpost;
  krav: Krav;
  hovedkategori: string | null;
  regler: Regelsett;
  /** Utkastet med `endring` i svaret på kravposten. */
  med(endring: Kravpostvurdering): Svarvurdering;
}

function postenAlene(
  post: Kravpost,
  v: Svarvurdering,
  krav: Krav,
  hovedkategori: string | null,
  regler: Regelsett
): PostenAlene {
  const svaret = ((v.kravposter ?? []) as readonly Kravpostvurdering[]).find(
    (p) => p.gjelder === post.id
  );
  return {
    post,
    krav: { ...krav, innhold: { ...krav.innhold, kravposter: [post] } },
    hovedkategori,
    regler,
    med: (endring) => ({ ...v, kravposter: [{ ...svaret, gjelder: post.id, ...endring }] }),
  };
}

/** Kontrollene godtar et svar på det valgfrie spørsmålet `felt` for kravposten, gitt resten av utkastet. */
function kanBesvares(
  { felt, verdi }: (typeof VALGFRIE_SVAR)[number],
  { post, krav, hovedkategori, regler, med }: PostenAlene
): boolean {
  const svaret = verdi(post);
  if (Array.isArray(svaret) && !svaret.length) return false;
  const v = med({ [felt]: svaret });
  // De samme kontrollene som sendingen (`regnUtVederlag`).
  const feil = {
    ...avvisteFelt(() =>
      kontrollerVederlaget(svaretFraVurderingene(v, krav, hovedkategori).svar, regler)
    ),
    ...feilIOppgjoersformen(v, krav).get(post.id),
  };
  return (
    !feil[`${post.id}.${felt}`] &&
    !(felt === 'oensket_justert' && feil[`${post.id}.oensket_oppgjoersform`])
  );
}

/** Regelen krever svar på spørsmålet `felt` om oppgjørsformen for kravposten, gitt resten av utkastet. */
const erPaakrevd = (felt: string, { post, krav, med }: PostenAlene): boolean =>
  ubesvartIKravposten(kravpostvurderinger(med({ [felt]: undefined }), krav)[0]!.svar, post).some(
    (x) => x === felt
  );

/**
 * Spørsmålene regelen stiller i utkastet, varselet etter § 34.1.2 først og så postene i kravets rekkefølge:
 * - de regelen krever svar på (`stilteSpoersmaal` og `stiltIKravposten`, #2279), og `ubesvart` er de av dem
 *   som mangler (#2025);
 * - innsigelsene og svarene som følger av dem, når kontrollene godtar et svar (`kanBesvares`).
 * `valgfri` er de stilte svaret kan sendes uten (VS-U167).
 */
function spoersmaaleneIVederlaget(
  svaret: Vederlagssvar,
  v: Svarvurdering,
  krav: Krav,
  hovedkategori: string | null,
  regler: Regelsett
): Required<Pick<LagIVederlaget, 'stilt' | 'ubesvart' | 'valgfri'>> {
  const stilte = stilteSpoersmaal(svaret, regler);
  const stilt: LagIVederlaget['stilt'] = [];
  const ubesvart: LagIVederlaget['ubesvart'] = [];
  const valgfri: LagIVederlaget['stilt'] = [];
  const still = (
    spoersmaal: LagIVederlaget['stilt'][number],
    { besvart, paakrevd }: { besvart: boolean; paakrevd: boolean }
  ) => {
    stilt.push(spoersmaal);
    if (!paakrevd) valgfri.push(spoersmaal);
    else if (!besvart) ubesvart.push(spoersmaal);
  };
  const hovedvarselet = stilte.find((x) => x.post === null);
  still(
    { spoersmaal: 'hovedkrav_varslet_i_tide' },
    { besvart: hovedvarselet?.besvart ?? true, paakrevd: hovedvarselet !== undefined }
  );
  if (!avvisteFelt(() => kontrollerVarseletForVederlag({ ...v, ...MENER })).mener_om_varselet)
    still({ spoersmaal: 'mener_om_varselet' }, { besvart: true, paakrevd: false });
  for (const { post, svar } of kravpostvurderinger(v, krav)) {
    const gjelder = post.id;
    const alene = postenAlene(post, v, krav, hovedkategori, regler);
    const iPosten = new Set<string>();
    for (const x of stilte)
      if (iKravpost(x) && x.post.gjelder === gjelder) {
        iPosten.add(x.felt);
        still({ spoersmaal: x.felt, gjelder }, { besvart: x.besvart, paakrevd: true });
      }
    const mangler: string[] = ubesvartIKravposten(svar, post);
    for (const felt of stiltIKravposten(svar, post)) {
      if (iPosten.has(felt)) continue;
      iPosten.add(felt);
      const paakrevd = erPaakrevd(felt, alene);
      still({ spoersmaal: felt, gjelder }, { besvart: !mangler.includes(felt), paakrevd });
    }
    for (const x of VALGFRIE_SVAR)
      if (!iPosten.has(x.felt) && kanBesvares(x, alene))
        still({ spoersmaal: x.felt, gjelder }, { besvart: true, paakrevd: false });
  }
  return { stilt, ubesvart, valgfri };
}

const MENER = { mener_om_varselet: 'for_sent' } as const;

/** Feltene for en kravpost kontrollene av vederlaget fører feil for, med kravposten i nøkkelen. */
const KRAVPOSTFELT = [
  'vurdering',
  'godkjent_beloep',
  'aksepterer',
  'oensket_oppgjoersform',
  'oensket_justert',
  'krever_tilbud',
  'hvis_kravets_form',
  'varslet_i_tide',
  'mener_om_varselet',
  'mot_varslene',
  'godtar_justering',
  'saerskilt_varslet_i_tide',
  'saerskilt_mener_om_varselet',
  'saerskilt_mot_varslene',
  'begrenset_beloep',
  'hvis_for_sent',
  'staar_igjen',
] as const;

/**
 * Svarene i utkastet kjernen avviser når svaret sendes (#2156, #2171), lest av de samme
 * kontrollene som utregningen gjør (`regnUtVederlag`): varselet etter § 34.1.2 der
 * varslingsplikten ikke gjelder kategorien, standpunktet til oppgjørsformen for hver kravpost (`kontrollerOppgjoersformen`), og
 * beløpet for hver post (`kontroller` i regelsettet). Feltene følger nøklene kontrollene fører,
 * også de de i dag bare fører som ubesvarte; de ubesvarte tar kalleren ut. Tilbakeholdelsen og
 * rigg og drift (`utenforOmfanget`) er ikke spørsmål i utkastet og står ikke her.
 */
function ugyldigIVederlaget(
  svaret: Vederlagssvar,
  v: Svarvurdering,
  krav: Krav,
  iOppgjoersformen: Map<string, Record<string, string>>,
  regler: Regelsett
): LagIVederlaget['ugyldig'] {
  const feil = {
    ...avvisteFelt(() => kontrollerVarseletForVederlag(v)),
    ...avvisteFelt(() => kontrollerVederlaget(svaret, regler)),
  };
  return [
    ...(feil.varslet_i_tide || feil.hovedkrav_varslet_i_tide
      ? [{ spoersmaal: 'hovedkrav_varslet_i_tide' as const }]
      : []),
    ...(feil.mener_om_varselet ? [{ spoersmaal: 'mener_om_varselet' as const }] : []),
    ...kravposterI(krav).flatMap((post) => {
      const iPosten = { ...feil, ...iOppgjoersformen.get(post.id) };
      return KRAVPOSTFELT.filter((felt) => iPosten[`${post.id}.${felt}`]).map((spoersmaal) => ({
        spoersmaal,
        gjelder: post.id,
      }));
    }),
  ];
}

/** Feilene i oppgjørsformen og varselet for hver kravpost, etter kravpostens `id` (#2171). */
const feilIOppgjoersformen = (v: Svarvurdering, krav: Krav) =>
  new Map(
    kravpostvurderinger(v, krav).map(
      ({ post, svar }) =>
        [
          post.id,
          {
            ...avvisteFelt(() => kontrollerOppgjoersformen(post.id, svar, post)),
            ...avvisteFelt(() => kontrollerVarseletForKravposten(post.id, svar, post)),
          },
        ] as const
    )
  );

/**
 * Vurderingene uten svarene på kravpostene `kontrollerOppgjoersformen` avviser, så lagene for
 * resten av utkastet kan regnes mens `ugyldig` sier hvilke svar kjernen ikke godtar (#2171).
 */
function utenAvvisteSvar(
  v: Svarvurdering,
  krav: Krav,
  iOppgjoersformen: Map<string, Record<string, string>>
): Svarvurdering {
  if (![...iOppgjoersformen.values()].some((f) => Object.keys(f).length)) return v;
  return {
    ...v,
    kravposter: kravpostvurderinger(v, krav).map(({ post, svar }) => {
      const avvist = iOppgjoersformen.get(post.id) ?? {};
      // Justeringen er en del av oppgjørsformen byggherren mener.
      const feil = avvist[`${post.id}.oensket_oppgjoersform`]
        ? { ...avvist, [`${post.id}.oensket_justert`]: 'følger oppgjørsformen' }
        : avvist;
      return Object.fromEntries(
        Object.entries({ ...svar, gjelder: post.id }).filter(
          ([felt]) => !feil[`${post.id}.${felt}`]
        )
      );
    }),
  };
}

/**
 * Lagene i et svarutkast på vederlag, også før alle spørsmålene er besvart (OV-U33, #1925). Hvert
 * standpunkt står i laget én av tre utfyllinger av de ubesvarte spørsmålene gir det:
 * - beløpet og varselet etter § 34.1.2 og § 34.1.3: en ubesvart beregningsregel regnes som
 *   godtatt (#1756 punkt 1), et ubesvart varsel gir ikke noe standpunkt (S1-A), og en
 *   oppgjørsform byggherren mener som ikke er valgt, fylles ut med en regel byggherren kan mene
 *   (#2140);
 * - oppgjørsformen: hver beregningsregel som ikke godtatt, med den andre regelen, og fast sum som
 *   godtatt, uansett svaret (OV-U33, LV-U31, VS-U4);
 * - varselet etter § 34.3.3 og justeringen: som beløpet, og en ubesvart innsigelse mot dem som
 *   gjort gjeldende (VS-U4, VS-U56).
 * For oppgjørsformen, varselet og justeringen er `virkning` og `etikett` derfor laget i
 * utfyllingen, ikke i svaret slik det er besvart. `besvart` er `false` for et ubesvart spørsmål om
 * beløpet, oppgjørsformen, varselet etter § 34.3.3 eller § 34.4 og justeringen.
 * Lagene fra forholdet leses som frysingen leser dem når brevet ikke selv har et svar på
 * forholdet (`lageneIUtkastet`). Beløpene påvirker ikke lagene og tas ut før standpunktene
 * bygges. Svarene på en kravpost `kontrollerOppgjoersformen` avviser, står i `ugyldig` og
 * tas ut før lagene regnes. Kaster `UgyldigVurdering` for svar på kravpostene som
 * `kravpostvurderinger` avviser.
 */
export function lagIVederlaget(
  utkast: Svarutkast,
  p: Utledning,
  regler: Regelsett
): LagIVederlaget {
  const krav = kravetUtkastetGjelder(p, utkast);
  const iOppgjoersformen = feilIOppgjoersformen(utkast.vurderinger, krav);
  const v = utenAvvisteSvar(utkast.vurderinger, krav, iOppgjoersformen);
  const svarene = kravpostvurderinger(v, krav);
  const utfylt = (fyll: (svar: Kravpostvurdering, post: Postform) => Kravpostvurdering) => ({
    ...v,
    kravposter: svarene.map(({ post, svar }) => ({ ...fyll(svar, post), gjelder: post.id })),
  });
  // #2140: oppgjørsformen byggherren mener, når tilbudet eller regelen ikke godtas og den ikke er
  // valgt, fylles ut med en regel byggherren kan mene. Lagene leser ikke hvilken.
  const regelGodtatt = (svar: Kravpostvurdering, post: Postform) =>
    etterBeregningsregel(post) && typeof svar.aksepterer !== 'boolean'
      ? { ...svar, aksepterer: true }
      : ubesvartIKravposten(svar, post).includes('oensket_oppgjoersform')
        ? {
            ...svar,
            oensket_oppgjoersform:
              !post.oppgjoersform || post.oppgjoersform === 'tilbud'
                ? 'regningsarbeid'
                : denAndreRegelen(post.oppgjoersform),
          }
        : svar;
  const lagI = (fylt: Svarvurdering) => lagIUtfyllingen(fylt, utkast, krav, p, regler);
  const beloepet = lagI(utfylt(regelGodtatt));
  const formene = lagI(
    utfylt((svar, post) => ({
      saerskilt_varslet_i_tide: svar.saerskilt_varslet_i_tide,
      hvis_for_sent: svar.hvis_for_sent,
      ...(!post.oppgjoersform
        ? {}
        : typeof svar.aksepterer === 'boolean'
          ? regelGodtatt(svar, post)
          : post.oppgjoersform === 'tilbud'
            ? { aksepterer: true }
            : {
                aksepterer: false,
                oensket_oppgjoersform: denAndreRegelen(post.oppgjoersform),
              }),
    }))
  ).filter(({ s }) => s.art === 'oppgjoersform');
  // Uten justerte enhetspriser er utfyllingen for varselet den samme som for beløpet.
  const justeres = svarene.some(({ post }) => justerteEnhetspriser(post));
  const varslene = (
    justeres
      ? lagI(
          utfylt((svar, post) => {
            const fylt = regelGodtatt(svar, post);
            return justerteEnhetspriser(post)
              ? {
                  ...fylt,
                  varslet_i_tide: fylt.varslet_i_tide ?? false,
                  godtar_justering: fylt.godtar_justering ?? true,
                }
              : fylt;
          })
        )
      : beloepet
  ).filter(({ s }) => s.art !== 'oppgjoersform' && iKravposten(s));
  const iPosten = (liste: typeof formene, gjelder: string) =>
    liste.filter(({ s }) => 'gjelder' in s && s.gjelder === gjelder).map(({ lag }) => lag);
  const { hovedkategori } = kategori(p.spor.forhold.gjeldendeKrav);
  const besvart = utkast.vurderinger;
  const svaret = svaretFraVurderingene(besvart, krav, hovedkategori).svar;
  const { stilt, ubesvart, valgfri } = spoersmaaleneIVederlaget(
    svaret,
    besvart,
    krav,
    hovedkategori,
    regler
  );
  return {
    stilt,
    ubesvart,
    ugyldig: utenom(ugyldigIVederlaget(svaret, besvart, krav, iOppgjoersformen, regler), ubesvart),
    valgfri,
    standpunkter: beloepet.flatMap(({ s, lag }) => {
      if (iKravposten(s)) return [];
      if (s.art !== 'beloep') return [lag];
      // Brevets rekkefølge: varselet etter § 34.1.3, og så oppgjørsformen, varselet og justeringen foran beløpet i kravposten.
      return [...iPosten(formene, s.gjelder), ...iPosten(varslene, s.gjelder), lag];
    }),
  };
}

/** Det utfyllingene i `lagIVederlaget` leser av en kravpost. */
type Postform = Pick<Kravpost, 'oppgjoersform' | 'justert'>;

/** Standpunktene for en kravpost foran beløpet, som står i laget utfyllingen for dem gir. */
const iKravposten = (s: Standpunkt) =>
  s.art === 'oppgjoersform' ||
  s.art === 'justering' ||
  (s.art === 'rettidighet' && erKravpostvarselhjemmel(s.hjemmel));

/**
 * Lagene i svarutkastet med de utfylte vurderingene `v` (`lagIVederlaget`). Om et standpunkt er
 * besvart, leses av utkastet.
 */
function lagIUtfyllingen(
  v: Svarvurdering,
  utkast: Svarutkast,
  krav: Krav,
  p: Utledning,
  regler: Regelsett
): { s: Standpunkt; lag: LagIVederlaget['standpunkter'][number] }[] {
  const utenBeloep: Svarvurdering = {
    ...v,
    // Påvirker ikke lagene, og kan stå uten en innsigelse i et utkast (`ugyldig`).
    mener_om_varselet: undefined,
    kravposter: kravpostvurderinger(v, krav).map(({ post, svar }) => ({
      gjelder: post.id,
      aksepterer: svar.aksepterer,
      oensket_oppgjoersform: svar.oensket_oppgjoersform,
      oensket_justert: svar.oensket_justert,
      hvis_kravets_form: svar.hvis_kravets_form,
      staar_igjen: svar.staar_igjen,
      krever_tilbud: svar.krever_tilbud,
      varslet_i_tide: svar.varslet_i_tide,
      godtar_justering: svar.godtar_justering,
      saerskilt_varslet_i_tide: svar.saerskilt_varslet_i_tide,
      hvis_for_sent: svar.hvis_for_sent === 'gjelder_ikke' ? svar.hvis_for_sent : undefined,
      // OV-U106: uten fast sum står begrensningen uten beløp.
      begrenset_beloep:
        svar.saerskilt_varslet_i_tide === false &&
        (!post.oppgjoersform || post.oppgjoersform === 'tilbud') &&
        svar.aksepterer !== false
          ? 0
          : undefined,
    })),
  };
  let n = 0;
  const lagret = STANDPUNKTER_I_VEDERLAGET(utenBeloep, krav, p, () => `utkast-${n++}`);
  const svar = {
    spor: 'vederlag' as const,
    standpunkter: standpunkterISvaret('vederlag', {
      standpunkter: lagret,
      utregning: { godkjent_beloep: 0 },
    }),
    utregning: {},
  };
  const { grunner, virkning, lag, etikett, iBrevet } = lageneIUtkastet(svar, krav, p, regler);
  const svaretPaaKravpostene = new Map(
    kravpostvurderinger(utkast.vurderinger, krav).map(({ post, svar }) => [post.id, svar])
  );
  const forutsetninger = forutsetningene<Forutsetning>(
    svar.standpunkter,
    lag,
    grunner.map((grunn) => ({ grunn })),
    rammerIVederlaget
  );
  return svar.standpunkter.map((s, i) => {
    const lagt = {
      art: s.art,
      ...(s.art === 'rettidighet' ? { hjemmel: s.hjemmel } : {}),
      ...(s.art === 'beloep' ||
      s.art === 'oppgjoersform' ||
      s.art === 'justering' ||
      (s.art === 'rettidighet' && s.hjemmel !== '34.1.2')
        ? { gjelder: s.gjelder }
        : {}),
      besvart: besvart(svaretPaaKravpostene, krav, s),
      virkning: virkning[i]!,
      iBrevet: iBrevet[i]!,
      etikett: etikett[i]!,
      forutsetninger: forutsetninger[i]!,
    };
    return { s, lag: lagt };
  });
}

/**
 * Om spørsmålet standpunktet svarer på, er besvart i utkastet, med svaret på hver kravpost i
 * `svaret` (#1925).
 */
function besvart(
  svaret: ReadonlyMap<string, Kravpostvurdering>,
  krav: Krav,
  s: Standpunkt
): boolean {
  const gjelder = 'gjelder' in s ? s.gjelder : undefined;
  const svar = gjelder === undefined ? undefined : svaret.get(gjelder);
  // OV-U115 punkt 24: aksepterer ikke byggherren tilbudet, tar svaret ikke stilling til beløpet.
  if (s.art === 'beloep')
    return (
      !beloepetStilles(utenFastBeloepIKravposten(krav, gjelder), svar?.aksepterer) ||
      typeof svar?.vurdering === 'string'
    );
  if (s.art === 'oppgjoersform')
    return (
      typeof svar?.aksepterer === 'boolean' &&
      !ubesvartIKravposten(svar, kravposten(krav, gjelder)!).includes('oensket_oppgjoersform')
    );
  if (s.art === 'justering') return typeof svar?.godtar_justering === 'boolean';
  if (s.art === 'rettidighet' && erKravpostvarselhjemmel(s.hjemmel))
    return typeof svar?.varslet_i_tide === 'boolean';
  return true;
}

/** Kravposten `gjelder` i kravversjonen `krav`. */
const kravposten = (krav: Krav, gjelder: string | undefined): Kravpost | undefined =>
  kravposterI(krav).find((p) => p.id === gjelder);

/** En kravpost etter en beregningsregel har ikke et beløp å besvare (OV-U115 punkt 5). */
const utenFastBeloepIKravposten = (krav: Krav, gjelder: string | undefined): boolean => {
  if (gjelder === undefined) return false;
  const post = kravposten(krav, gjelder);
  return post === undefined || etterBeregningsregel(post);
};

/**
 * Vederlagskravet byggherren godkjente (`Sporsenighetsvei.kravet`). Postene byggherren satte til
 * 0 kr, og postene byggherren ikke har svart på, trekkes (GT-05). Kravposten er den fra versjonen
 * byggherren svarte på: beløpet er godkjent for den beskrivelsen og det bestridte utsagnet (KA-U16,
 * EO-U75). Datoen etter punkt 34.1.3 oppgis ikke på nytt (VS-U86 punkt 12).
 */
const godkjentVederlagskrav: Sporsenighetsvei['kravet'] = (godkjent, besvart, krav) => {
  const gjeldende = krav.at(-1)!;
  const somValg = (poster: readonly Kravpost[]) =>
    poster.map(({ varsler, ...p }) => ({
      ...p,
      ...(varsler ? { varsler: varsler.map(({ id, hjemmel }) => ({ hjemmel, varsel: id })) } : {}),
    }));
  const kravposter = somValg(
    kravposterI(besvart).flatMap((p) =>
      godkjent.has(p.id) ? [{ ...p, beloep: godkjent.get(p.id)! }] : []
    )
  );
  const { trekker, uendret } = motForrigeVersjon(kravposter, somValg(kravposterI(gjeldende)));
  if (uendret) return null;
  return { kravposter, ...(trekker.length ? { trekker } : {}) };
};

/** KA-U92: `Sporsenighetsvei` i vederlaget. */
export const ENIGHETSVEI_I_VEDERLAGET: Sporsenighetsvei = {
  tallene: beloepeneILagene,
  innsigelse: erInnsigelseIVederlaget,
  kravet: godkjentVederlagskrav,
};
