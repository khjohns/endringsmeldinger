/**
 * Kommandoene i vederlaget (#1783): standpunktene i svaret, slik brevet lagrer dem
 * (`STANDPUNKTER_I_VEDERLAGET`), og lagene i et vederlagssvar byggherren ennå fyller ut
 * (#1400), så skjemaet kan vise hvilke innsigelser et subsidiært spørsmål bygger på, uten å
 * avgjøre det selv. Lagene regnes som brevet ville regnet dem med standpunktene som er
 * besvart (OV-U32, OV-U33, arbeidsvalget S1-A og S2-A i #1400, 30.10).
 */

import { alleKraveneMedEldre, beggeDelene, varseletMedId } from '../../utledning/bortfallet.ts';
import { liste } from '../../frosset/ordlyd.ts';
import { kroner } from '../../frosset/tekst.ts';
import { HJEMMEL } from '../../format/format.ts';
import {
  kravpostvurderinger,
  kontrollerProduktivitetsposten,
  PRODUKTIVITETSFELT,
  produktivitetsvurdering,
  svaretFraVurderingene,
  vederlagsposter,
  type Kravpostvurdering,
} from './frysing.ts';
import { kategori } from '../forhold/format.ts';
import { klarOverUtgiftene, omtalen } from '../../frosset/brevdeler.ts';
import {
  innholdetIDokumentet,
  brevetMedVarseletStaarISaken,
  brevLagtTil,
  innholdetIVedleggene,
  sammeDokument,
  vedleggsnoekkel,
} from '../../kommandoer/vedlegg.ts';
import {
  kontroller as kontrollerVederlaget,
  kontrollerInnsigelsenForAnnenKravpost,
  kontrollerInnsigelsenSomStaar,
  kontrollerVarseletForKravet,
  kontrollerOppgivelsenEtter344,
  kontrollerOppgjoersformen,
  kontrollerSvaretPaaVarselet,
  kontrollerVarseletForVederlag,
  paakrevd as kreverSvar,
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
  harProduktivitetspost,
  produktivitetspostI,
  innsigelsenIVederlaget,
  rammerKravposten,
  justerteEnhetspriser,
  kravposterI,
  krevdRigg,
  kunnskapsdatoIKravet,
  OPPGJOERSHJEMMEL,
  varselhjemmel,
  varseletPostenViserTil,
  vederlagsinnhold,
} from './format.ts';
import { erKalenderdato, erObjekt, feilI, objekt } from '../../format/skjema.ts';
import { UgyldigVurdering } from '../../regler/feil.ts';
import { brukteBetegnelser, motForrigeVersjon, nesteBetegnelse } from '../poster/utledning.ts';
import {
  kravposteneStrider,
  saerskiltStrider,
  eldreKravFoer,
  kravEtterDatoen,
  varslerSendtTilOgMed,
  kravpostvarseletStrider,
  glemtVarselStrider,
  kravpostvarslene,
  varseletForKravposten,
  kravetVilleVaertVarselet,
  sisteKunnskapsdato,
  byggherrenHarBedtOmTilbud,
  sisteUtgaveAvKravposten,
  sisteUtgaveAvSaerskilt,
} from './utledning.ts';
import { beloep, BroekdelAvOere, heleOere, tilTall } from '../../regler/beloep.ts';
import type { Subsidiaergrunn } from '../../regler/forhold.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import { kalenderdag, standpunkterISvaret } from '../../format/leser.ts';
import {
  avvis,
  erKravpostvarselhjemmel,
  erVederlagsvarselhjemmel,
  etterBeregningsregel,
  type Avvisning,
  type Dokument,
  type Hjemmel,
  type Journalrad,
  type Krav,
  type Kravpost,
  type Kravpostvarselet,
  type Kravpostvarselhjemmel,
  type Standpunkt,
  type Svar,
  type Vederlagsvarselhjemmel,
} from '../../typer.ts';
import { datoenSomGjelder } from '../../utledning/dagene.ts';
import {
  kravversjoneneKravetProevesMot,
  kravversjonenPaaDagen,
  varselEtter3412KrevesIkke,
} from '../../utledning/gjeldende.ts';
import {
  beloepetSomStaar,
  erFradrag,
  somStaar,
  utsagnetKravpostenBestrider,
} from '../../utledning/oppgjoeret.ts';
import type { Utledning } from '../../utledning/typer.ts';
import { varseletFoerBrevet, varseletForNyttSvar } from '../../utledning/varslene.ts';
import {
  innsigelseneFoer,
  innsigelserAaSvarePaa,
  uavklarteInnsigelser,
  svarenePaaKravFoer,
  varseletGjelderOgsaa3412,
} from '../../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen, type SakenPaaDagen } from '../../utledning/rettingen.ts';
import { dokumenterI, foerDagen } from '../../format/leser.ts';
import type {
  Dokumentvarsel,
  Innhold,
  Kommando,
  Kravform,
  Svarutkast,
  Varselposten,
  VarseletFoerKravet,
} from '../../kommandoer/kommando.ts';
import type { Sporsnyttelast } from '../../kommandoer/nyttelast.ts';
import type {
  Kontekst,
  LestSak,
  Sakssperre,
  Skrivesteg,
  Sporsskriving,
  Utfall,
  Vedleggsoppslag,
} from '../../kommandoer/skriving.ts';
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
  // VS-U20, OV-U5, HF-U1: varselet før svaret, som i fristen.
  if (typeof v.hovedkrav_varslet_i_tide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder: varseletForNyttSvar(p, '34.1.2'),
      hjemmel: HJEMMEL.vederlag,
      i_tide: v.hovedkrav_varslet_i_tide,
    });
  // OV-U26, OV-U28, KA-U57: oppgjørsformen og beløpet for kravposten, begrensningen etter
  // § 34.1.3 og posten etter annet ledd, hver for seg. Beløpet etter begrensningen er det
  // byggherren oppgir (VS-U5).
  for (const post of vederlagsposter(v, krav)) {
    if ('gjelder' in post) ut.push(...kravpoststandpunkter(post.gjelder, post.svar, krav, nyId));
    if ('saerskilt' in post && typeof v.produktivitet_varslet_i_tide === 'boolean')
      ut.push({
        id: nyId(),
        art: 'rettidighet',
        gjelder: varseletForNyttSvar(p, '34.1.3'),
        hjemmel: '34.1.3',
        i_tide: v.produktivitet_varslet_i_tide,
        // OV-U106: uten fast sum er begrensningen uten beløp.
        ...(v.produktivitet_varslet_i_tide || v.produktivitet_begrenset_beloep == null
          ? {}
          : { begrenset_beloep: tilTall(beloep(v.produktivitet_begrenset_beloep as number)!) }),
      });
    if ('saerskilt' in post)
      ut.push(...oppgjoersformstandpunkt({ saerskilt: post.saerskilt }, post.svar, krav, nyId));
    // KA-U72: uten aksept av tilbudet står standpunktet til beløpet uten beløp.
    ut.push({
      id: nyId(),
      art: 'beloep',
      ...(post.godkjent === null ? {} : { beloep: post.godkjent }),
      ...(('gjelder' in post ? post.svar.blir_null : v.produktivitet_blir_null) === true
        ? { blir_null: true }
        : {}),
      ...('gjelder' in post ? { gjelder: post.gjelder } : { saerskilt: post.saerskilt }),
    });
  }
  return ut;
};

/**
 * Standpunktene for én kravpost foran beløpet: oppgjørsformen med kravet om tilbud (KA-U69,
 * KA-U71), varselet etter § 34.3.3 eller § 34.4 (KA-U64) og justeringen (KA-U68).
 */
function kravpoststandpunkter(
  gjelder: string,
  svar: Kravpostvurdering,
  krav: Krav,
  nyId: () => string
): Data[] {
  const kravpost = kravposterI(krav).find((p) => p.id === gjelder)!;
  const ut: Data[] = oppgjoersformstandpunkt({ gjelder }, svar, krav, nyId);
  const hjemmel = varselhjemmel(kravpost);
  if (hjemmel && typeof svar.varslet_i_tide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder,
      hjemmel,
      i_tide: svar.varslet_i_tide,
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
 * Standpunktet til oppgjørsformen for kravposten `gjelder` eller den særskilte posten (KA-U57 (d),
 * KA-U69, KA-U71, OV-U106), eller ingen når svaret ikke har det.
 */
function oppgjoersformstandpunkt(
  posten: { gjelder: string } | { saerskilt: 'produktivitet' },
  svar: Kravpostvurdering,
  krav: Krav,
  nyId: () => string
): Data[] {
  const post =
    'gjelder' in posten
      ? kravposterI(krav).find((p) => p.id === posten.gjelder)!
      : produktivitetspostI(krav)!;
  if (typeof svar.aksepterer !== 'boolean') return [];
  return [
    {
      id: nyId(),
      art: 'oppgjoersform',
      ...posten,
      hjemmel: OPPGJOERSHJEMMEL[post.oppgjoersform],
      aksepterer: svar.aksepterer,
      ...(svar.oensket_oppgjoersform != null
        ? { oensket_oppgjoersform: svar.oensket_oppgjoersform }
        : {}),
      ...(svar.krever_tilbud === true ? { krever_tilbud: true } : {}),
    },
  ];
}

/** OV-U58: beløpene i kravet, også anslag og overslag, i hele øre. Formatet har allerede kontrollert at de er tall. */
function oerefeil(innhold: Innhold): string[] {
  const saerskilt = (innhold.saerskilt ?? {}) as Record<string, Record<string, unknown>>;
  const poster = (innhold.kravposter ?? []) as Record<string, unknown>[];
  const beloepene: [string, unknown][] = [
    ...poster.flatMap((p, i) =>
      (['beloep', 'anslag', 'kostnadsoverslag'] as const).map((f): [string, unknown] => [
        `$.innhold.kravposter[${i}].${f}`,
        p[f],
      ])
    ),
    ...(['beloep', 'anslag', 'kostnadsoverslag'] as const).map((f): [string, unknown] => [
      `$.innhold.saerskilt.produktivitet.${f}`,
      saerskilt.produktivitet?.[f],
    ]),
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

/** Kravet har posten for rigg og drift i forlenget byggetid, som formatet ikke har ennå (#1775). */
const harRiggOgDrift = (innhold: unknown): boolean => {
  const saerskilt: unknown = erObjekt(innhold) ? (innhold as Innhold).saerskilt : undefined;
  return erObjekt(saerskilt) && Object.hasOwn(saerskilt, 'rigg_og_drift');
};

/**
 * Feltene i den særskilte vederlagsjusteringen som ikke er bygget ennå (#1294): justerte
 * enhetspriser og varselet etter § 34.3.3 eller § 34.4 for posten (OV-U106).
 */
function ikkeByggetISaerskilt(innhold: unknown): string[] {
  const saerskilt: unknown = erObjekt(innhold) ? (innhold as Innhold).saerskilt : undefined;
  const post: unknown = erObjekt(saerskilt)
    ? (saerskilt as Record<string, unknown>).produktivitet
    : undefined;
  if (!erObjekt(post)) return [];
  const sti = '$.innhold.saerskilt.produktivitet';
  return [
    ...(Object.hasOwn(post, 'justert')
      ? [
          `${sti}.justert: justerte enhetspriser for den særskilte vederlagsjusteringen er ikke bygget ennå`,
        ]
      : []),
    ...(Object.hasOwn(post, 'varsel')
      ? [
          `${sti}.varsel: varselet etter punkt 34.3.3 eller 34.4 for den særskilte vederlagsjusteringen er ikke bygget ennå`,
        ]
      : []),
  ];
}

/** Feilene i innholdet i vederlagskravet (`formfeil`). */
function kravfeil(innhold: unknown): string[] {
  const { properties, required, anyOf } = vederlagsinnhold(false);
  const rigg = harRiggOgDrift(innhold);
  const ikkeBygget = ikkeByggetISaerskilt(innhold);
  const feil = rigg
    ? [
        '$.innhold.saerskilt.rigg_og_drift: posten for rigg og drift i forlenget byggetid er ikke bygget ennå, så kravet kan ikke sendes med den',
      ]
    : ikkeBygget.length
      ? ikkeBygget
      : feilI(innhold, objekt(properties, required, anyOf), '$.innhold');
  if (!feil.length) feil.push(...oerefeil(innhold as Innhold));
  // VS-U86 punkt 12: datoen i posten er en kalenderdag.
  const dato = feil.length ? undefined : kunnskapsdatoIKravet({ innhold: innhold as Innhold });
  if (dato !== undefined && !erKalenderdato(dato))
    feil.push(
      `$.innhold.saerskilt.produktivitet.klar_over_utgiftene: ${JSON.stringify(dato)} er ikke en dato på formen ÅÅÅÅ-MM-DD`
    );
  return feil;
}

/** Dokumentene kravskjemaet legger til som varsel for en kravpost (VS-U51, VS-U53, `vedleggI`). */
const vedleggIKravpostene = (innhold: Innhold): string[] =>
  posteneI(innhold).flatMap((p) => dokumentvarselet(p)?.dokumentasjon ?? []);

/** Formen på vederlagskravet (`formfeil`, `vedleggI`). */
export const KRAVFORM_I_VEDERLAGET = {
  feil: kravfeil,
  vedleggIInnholdet: vedleggIKravpostene,
  varselVedKravet: false,
  varsleneFoerKravet: (varsler, innhold) =>
    varsler.flatMap((v, i) =>
      v.hjemmel === '34.1.3' && !produktivitetspostI({ innhold })
        ? [
            `$.varsler[${i}].hjemmel: kravet har ikke den særskilte vederlagsjusteringen varselet etter punkt 34.1.3 gjelder`,
          ]
        : []
    ),
} satisfies Kravform;

/**
 * Formen på og beløpet i kravpostene mot et bestridt fradrag, i et krav som sendes fra løsningen
 * (EO-U58). EO-U66: et krav lagt til prøves ikke mot regelen.
 */
function kravetMotFradraget(
  k: Extract<Kommando, { type: 'krav' }>,
  { saken: u, dag }: SakenPaaDagen
): Avvisning | null {
  const staar = somStaar(u.bestridelsen?.utsagn ?? []);
  if (!staar.some(erFradrag) || dag !== null) return null;
  // OV-U115 punkt 19: reglene for kravpostene gjelder den særskilte vederlagsjusteringen. Et
  // fradrag i den har alltid et beløp (EO-U67).
  const saerskilt = produktivitetspostI({ innhold: k.innhold });
  if (saerskilt)
    return motFradragMedBeloep(
      saerskilt,
      sisteUtgaveAvSaerskilt(u),
      'kravet om særskilt vederlagsjustering'
    );
  for (const [i, p] of kravposterI({ innhold: k.innhold }).entries()) {
    const foer = sisteUtgaveAvKravposten(u, p.id);
    const posten = foer ? `kravposten ${foer.betegnelse}` : `kravpost nr. ${i + 1}`;
    const hinder =
      beloepetSomStaar(staar) !== null
        ? motFradragMedBeloep(p, foer, posten)
        : motFradragUtenBeloep(p, foer, posten, u);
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
 * tilbud for den. EO-U68: en fast sum kan stå eller settes ned.
 */
function motFradragUtenBeloep(
  p: Kravpost,
  foer: Kravpost | undefined,
  posten: string,
  u: Utledning
): Avvisning | null {
  if (etterBeregningsregel(p) || byggherrenHarBedtOmTilbud(u, p.id)) return null;
  const videre = 'Ber byggherren om et tilbud for kravposten, kan den sendes med fast sum.';
  if (foer?.beloep === undefined)
    return avvis(
      'KRAV_MOT_FRADRAGET_MED_BELOEP',
      `KOE-en bestrider et fradrag uten beløp, så ${posten} kan ikke ha fast sum. Send den etter enhetspriser eller regningsarbeid. ${videre}`
    );
  if (p.beloep! <= foer.beloep) return null;
  return avvis(
    'KRAV_MOT_FRADRAGET_OEKT',
    `KOE-en bestrider et fradrag uten beløp, så beløpet i ${posten} kan stå på ${kroner(foer.beloep)} eller settes ned, men ikke økes. Krever totalentreprenøren mer, sendes kravposten etter enhetspriser eller regningsarbeid. ${videre}`
  );
}

/**
 * KA-U56 og KA-U75: kravpostene mot de tidligere kravversjonene, KA-U83: den særskilte
 * vederlagsjusteringen mot forrige versjon, og VS-U50: varselet for posten. Et krav lagt til
 * prøves mot kravversjonene sendt før det (OV-U118), mot varslene sendt samme dag eller før det
 * (VS-U114), og mot kravene utenfor rekken sendt før dagen `dag` (`eldreKravFoer`, A1 i #2509).
 */
function kravpostsperre(
  k: Extract<Kommando, { type: 'krav' }>,
  p: SakenPaaDagen,
  dag: string
): Avvisning | null {
  if (k.spor !== 'vederlag') return null;
  const { saken: u, dag: sendt } = p;
  const { tidligere, andre } = kravversjoneneKravetProevesMot(u, 'vederlag', sendt);
  const strid =
    kravposteneStrider(k.innhold, tidligere, false, andre) ??
    saerskiltStrider({ innhold: k.innhold }, tidligere);
  if (strid) return avvis('KRAVPOSTENE', `Kravversjonen ${strid}.`);
  const eldre = eldreKravFoer(p, dag);
  const varselet =
    kravpostvarseletStrider(
      { innhold: k.innhold },
      tidligere,
      varslerSendtTilOgMed(u, u.spor.vederlag.kravpostvarsler, sendt),
      eldre
    ) ?? glemtVarselStrider(p, { innhold: k.innhold }, [...eldre, ...tidligere]);
  return varselet ? avvis('KRAVPOSTVARSELET', `I kravversjonen ${varselet}.`) : null;
}

const VARSLINGSPLIKTEN_GJELDER_IKKE = avvis(
  'VARSLINGSPLIKT_GJELDER_IKKE',
  'Punkt 34.1.2 gjelder bare svikt og andre forhold, ikke forholdet som er påberopt, så byggherren tar ikke stilling til om varselet kom i tide.'
);

/**
 * VS-U96 punkt 33: det som hindrer byggherrens svar på varselet `gjelder` som står alene, eller et
 * nytt svar som erstatter det forrige (`hva`). Et svar lagt til prøves mot byggherrens svar på
 * kravene sendt til og med dagen det ble sendt (OV-U98).
 */
export function hindrerSvaretPaaVarselet(
  p: SakenPaaDagen,
  gjelder: string,
  hva: 'Svaret' | 'Revisjonen'
): Avvisning | null {
  const u = p.saken;
  const varselet = varseletSvaretGjelder(u, gjelder);
  if (!varselet)
    return avvis(
      'INGEN_VARSEL',
      `${hva} må gjelde et varsel etter punkt 33.4, 34.1.2, 34.1.3, 34.3.3 eller 34.4 fra totalentreprenøren.`
    );
  // VS-U87 punkt 32, OV-U89 punkt 13: der saken gjelder en endring, krever § 34.1.2 ikke varsel.
  if (varselet.hjemmel === '34.1.2' && varselEtter3412KrevesIkke(p))
    return VARSLINGSPLIKTEN_GJELDER_IKKE;
  const iKjeden = hindrerSvaretIKjeden(u, gjelder, hva);
  if (iKjeden) return iKjeden;
  // VS-U96 punkt 33: byggherrens svar med virkning på kravversjonene med det varselet gjelder.
  // Varselet for en kravpost er det som gjaldt da svaret ble gitt, så tidsrommet ikke åpnes igjen når
  // en dato rettes (VS-U137 punkt 13).
  const besvartIKravet = besvarteVederlagskrav(p).some(
    ({ krav, svar }) =>
      varselet.hjemmel === '34.1.2' ||
      (varselet.hjemmel === '34.1.3'
        ? harProduktivitetspost(krav)
        : u.varsleneVedSvaret[svar].some((v) => v.post !== null && v.varsel === gjelder))
  );
  if (!besvartIKravet) return null;
  const ikke = `${hva} kan ikke gjelde varselet, fordi byggherren har svart på`;
  return avvis(
    'KRAVET_ER_BESVART',
    varselet.hjemmel === '34.1.2'
      ? `${ikke} vederlagskravet. Byggherren tar stilling til varselet i svaret på vederlagskravet.`
      : varselet.hjemmel === '34.1.3'
        ? `${ikke} en kravversjon med den særskilte vederlagsjusteringen. Byggherren tar stilling til varselet i svaret på vederlagskravet.`
        : `${ikke} en kravversjon med en kravpost som gjelder det. Byggherren tar stilling til varselet i svaret på kravposten.`
  );
}

/** VS-U96 punkt 38: en kravpost i kravversjonen der kravet selv er varselet. */
export interface VarseletIKravposten {
  id: string;
  hjemmel: Kravpostvarselhjemmel;
}

/**
 * Det som hindrer svaret på varselet `gjelder` eller revisjonen av det i kjeden av svar på varselet
 * (`hva`): byggherren har svart (VS-U96 punkt 33).
 */
function hindrerSvaretIKjeden(
  u: Utledning,
  gjelder: string,
  hva: 'Svaret' | 'Revisjonen'
): Avvisning | null {
  const sporet = u.spor.vederlag;
  // VS-U96 punkt 33 og 38: svarene bare på varselet i kravet er én kjede (`svarkjeden`).
  const bare = sporet.krav.some((k) => k.id === gjelder);
  const forrige = sporet.svarPaaVarsler.some((x) =>
    bare ? x.bareVarselet : x.gjelder === gjelder
  );
  if (hva === 'Svaret' && forrige)
    return avvis('ALLEREDE_SVART', 'Du har allerede svart på varselet. Send et nytt svar.');
  if (hva === 'Revisjonen' && !forrige)
    return avvis('INGEN_SVAR', 'Det finnes ikke noe svar på varselet å erstatte.');
  return null;
}

/**
 * VS-U96 punkt 33, OV-U98: vederlagskravene byggherren har svart på med virkning, med svarene sendt
 * til og med dagen (`svarenePaaKravFoer`), med ID-en til svaret. Et krav står én gang per svar.
 */
function besvarteVederlagskrav(p: SakenPaaDagen): { krav: Krav; svar: string }[] {
  const kravene = new Map(
    [...dokumenterI(p.saken.journal)].flatMap((d) => d.krav.map((k) => [k.id, k] as const))
  );
  return svarenePaaKravFoer(p, 'vederlag').flatMap(({ s }) => {
    const k = kravene.get(s.gjelder);
    return k?.spor === 'vederlag' ? [{ krav: k, svar: s.id }] : [];
  });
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
    const varselet = varseletForKravposten(sakenNaa(u), krav, p.id);
    return hjemmel && (varselet === undefined || !varseletMedId(u, 'vederlag', varselet))
      ? [{ id: p.id, hjemmel }]
      : [];
  });
}

/** VS-U138: et varsel for hele kravet eller den særskilte posten, der et vederlagskrav er varselet. */
export interface VarseletIKravet {
  hjemmel: '34.1.2' | '34.1.3';
  /** Kravet som er varselet: kravversjonen selv, en tidligere versjon eller et eldre krav. */
  varsel: string;
}

/**
 * VS-U138: varslene etter § 34.1.2 og § 34.1.3 kravversjonen `gjelder` bygger på, når et krav er det
 * første varselet etter bestemmelsen (`varseletFoerBrevet`).
 */
export function varsleneKravetErSelv(p: SakenPaaDagen, gjelder: string): VarseletIKravet[] {
  const krav = p.saken.spor.vederlag.krav.find((k) => k.id === gjelder);
  if (!krav) return [];
  return (['34.1.2', '34.1.3'] as const).flatMap((hjemmel) => {
    // VS-U96 punkt 32, OV-U24.
    if (hjemmel === '34.1.2' ? varselEtter3412KrevesIkke(p) : !harProduktivitetspost(krav))
      return [];
    const varsel = varseletFoerBrevet(p, hjemmel);
    return varsel === undefined || varseletMedId(p.saken, 'vederlag', varsel)
      ? []
      : [{ hjemmel, varsel }];
  });
}

/**
 * VS-U96 punkt 33: varslene i `varslene` der byggherren ikke har svart på det varselet gjelder:
 * vederlagskravet, eller den særskilte vederlagsjusteringen for § 34.1.3.
 */
export function ubesvarteKravvarsler(
  p: SakenPaaDagen,
  varslene: readonly VarseletIKravet[]
): VarseletIKravet[] {
  const besvart = besvarteVederlagskrav(p);
  return varslene.filter(
    ({ hjemmel }) =>
      !besvart.some(({ krav }) => hjemmel === '34.1.2' || harProduktivitetspost(krav))
  );
}

/**
 * VS-U96 punkt 33: postene i `poster` byggherren ikke har svart på i en kravversjon med posten og
 * samme varselhjemmel, med svarene sendt til og med dagen (OV-U98).
 */
export function ubesvartePoster(
  p: SakenPaaDagen,
  poster: readonly VarseletIKravposten[]
): VarseletIKravposten[] {
  const besvart = new Set(
    besvarteVederlagskrav(p).flatMap(({ krav }) =>
      kravposterI(krav).map((p) => `${p.id} ${varselhjemmel(p)}`)
    )
  );
  return poster.filter((p) => !besvart.has(`${p.id} ${p.hjemmel}`));
}

/**
 * VS-U96 punkt 38 og 33, VS-U138: det som hindrer byggherrens svar bare på varselet i vederlagskravet
 * `gjelder`, eller et nytt svar som erstatter det forrige (`hva`).
 */
export function hindrerSvaretBarePaaVarselet(
  p: SakenPaaDagen,
  gjelder: string,
  hva: 'Svaret' | 'Revisjonen'
): Avvisning | null {
  const u = p.saken;
  const poster = kravposteneSomVarsler(u, gjelder);
  const varslene = varsleneKravetErSelv(p, gjelder);
  if (!poster.length && !varslene.length)
    return avvis(
      'INGEN_VARSEL',
      `${hva} kan ikke gjelde bare varselet, fordi kravet ikke selv er varselet etter punkt 34.1.2, 34.1.3, 34.3.3 eller 34.4.`
    );
  return (
    hindrerSvaretIKjeden(u, gjelder, hva) ??
    (ubesvartePoster(p, poster).length || ubesvarteKravvarsler(p, varslene).length
      ? null
      : avvis(
          'KRAVET_ER_BESVART',
          poster.length
            ? `${hva} kan ikke gjelde varselet, fordi byggherren har svart på en kravversjon med kravpostene kravet er varselet for. Byggherren tar stilling til varselet i svaret på kravposten.`
            : `${hva} kan ikke gjelde varselet, fordi byggherren har svart på vederlagskravet. Byggherren tar stilling til varselet i svaret på vederlagskravet.`
        ))
  );
}

/**
 * VS-U96 punkt 38: vurderingene i svaret bare på varselet i vederlagskravet, én per kravpost i
 * `poster`, med standpunktene etter VS-U96 punkt 30 og 31 (`kontrollerSvaretPaaVarselet`).
 */
export function vurderingeneISvaretBarePaaVarselet(
  s: Svarutkast,
  maal: VarsleneIVederlagskravet,
  krav: Krav,
  p: SakenPaaDagen
): Avvisning | null {
  return avvisteVurderinger(feilIVurderingeneBarePaaVarselet(s, maal, krav, p));
}

/** Feltet standpunktet til varselet for hele kravet eller den særskilte posten står i. */
export const VARSELSFELTET = {
  '34.1.2': 'hovedkrav_varslet_i_tide',
  '34.1.3': 'produktivitet_varslet_i_tide',
} as const satisfies Record<VarseletIKravet['hjemmel'], string>;

/** Varslene et svar bare på varselet i vederlagskravet kan ta stilling til (VS-U96 punkt 38, VS-U138). */
export interface VarsleneIVederlagskravet {
  poster: readonly VarseletIKravposten[];
  varslene: readonly VarseletIKravet[];
}

/**
 * Feltfeilene i vurderingene i svaret bare på varselet i vederlagskravet, for varselet for hele
 * kravet, for den særskilte posten og for hver kravpost for seg, lest av de samme kontrollene som sendingen. Felles for sendingen
 * (`vurderingeneISvaretBarePaaVarselet`) og utkastflaten (`lagForSvaretBarePaaVarslene`, #2840).
 * Feilene for en kravpost står på `<betegnelse>.<felt>`, og for de andre varslene på feltet i
 * `VARSELSFELTET`, også med `varselet.` foran. Er postene i svaret ikke
 * postene i `poster`, står feilen på `kravposter`, og postene kontrolleres ikke.
 */
export function feilIVurderingeneBarePaaVarselet(
  s: Svarutkast,
  { poster, varslene }: VarsleneIVederlagskravet,
  krav: Krav,
  p: SakenPaaDagen
): Record<string, string> {
  const sendt = p.dag;
  const staar = innsigelseneFoer(p, 'vederlag', krav.id);
  const uavklart = uavklarteInnsigelser(p, 'vederlag', krav.id);
  const v = s.vurderinger as Data;
  const ukjent = Object.keys(v).filter(
    (f) => f !== 'kravposter' && !Object.values<string>(VARSELSFELTET).includes(f)
  );
  if (ukjent.length)
    return Object.fromEntries(
      ukjent.map((f) => [f, 'kjernen leser ikke feltet i svaret bare på varselet'])
    );
  const feil: Record<string, string> = {};
  for (const hjemmel of ['34.1.2', '34.1.3'] as const) {
    const kanBesvares = varslene.some((x) => x.hjemmel === hjemmel);
    const felt = VARSELSFELTET[hjemmel];
    Object.assign(
      feil,
      avvisteFelt(() => kontrollerVarseletForKravet(v, hjemmel, felt, kanBesvares)),
      sendt === null && kanBesvares
        ? avvisteFelt(() =>
            kontrollerInnsigelsenSomStaar(
              'varselet',
              v,
              staar.some((x) => x.hjemmel === hjemmel),
              felt
            )
          )
        : {}
    );
  }
  let svarene: ReturnType<typeof postsvarene> = [];
  const iPostene = avvisteFelt(() => (svarene = postsvarene(v, poster, krav)));
  if (Object.keys(iPostene).length) return { ...feil, ...iPostene };
  for (const { post, svar } of svarene) {
    const gjelderPosten = (x: InnsigelseFoer) =>
      x.gjelder === post.id && x.hjemmel === post.hjemmel;
    const innsigelsenStaar = staar.some(gjelderPosten);
    const kanSiITide = innsigelsenStaar || uavklart.some(gjelderPosten);
    Object.assign(
      feil,
      avvisteFelt(() =>
        kontrollerSvaretPaaVarselet(post.hjemmel, svar, kanSiITide, post.betegnelse)
      ),
      sendt === null
        ? avvisteFelt(() => kontrollerInnsigelsenSomStaar(post.betegnelse, svar, innsigelsenStaar))
        : {}
    );
  }
  return feil;
}

/**
 * Svaret på hver kravpost i svaret bare på varselet, i rekkefølgen i kravet. Hver post i svaret
 * er en av `poster`, én gang. Svaret kan være uten poster når det tar stilling til et av de andre
 * varslene (VS-U138).
 */
function postsvarene(
  v: Data,
  poster: readonly VarseletIKravposten[],
  krav: Krav
): { post: VarseletIKravposten & { betegnelse: string }; svar: Data }[] {
  const iSvaret = v.kravposter ?? [];
  const andre = Object.values(VARSELSFELTET).some((f) => v[f] !== undefined);
  if (!Array.isArray(iSvaret) || (!iSvaret.length && !andre) || iSvaret.some((p) => !erObjekt(p)))
    throw new UgyldigVurdering({
      kravposter: 'mangler: svaret bare på varselet har standpunktet til minst ett varsel',
    });
  const svarene = new Map<string, Data>();
  for (const p of iSvaret as Data[]) {
    const post = poster.find((x) => x.id === p.gjelder);
    if (!post)
      throw new UgyldigVurdering({
        kravposter: `kravet er ikke selv varselet for kravposten «${String(p.gjelder)}»`,
      });
    if (svarene.has(post.id))
      throw new UgyldigVurdering({
        kravposter: `kravposten «${post.id}» er besvart mer enn én gang`,
      });
    // Svaret på posten uten `gjelder`, som svaret på et varsel som står alene.
    svarene.set(post.id, Object.fromEntries(Object.entries(p).filter(([f]) => f !== 'gjelder')));
  }
  return kravposterI(krav).flatMap((k) => {
    const post = poster.find((x) => x.id === k.id);
    const svar = svarene.get(k.id);
    return post && svar ? [{ post: { ...post, betegnelse: k.betegnelse }, svar }] : [];
  });
}

/**
 * VS-U96 punkt 38: standpunktene i svaret bare på varselet i vederlagskravet, i rekkefølgen
 * kravpostene står i kravet. Hvert gjelder kravposten, som i svaret på kravet. Standpunktene til
 * varslene etter § 34.1.2 og § 34.1.3 gjelder kravet som er varselet (VS-U138).
 */
export function standpunkterBarePaaVarselet(
  v: Svarvurdering,
  { poster, varslene }: VarsleneIVederlagskravet,
  krav: Krav,
  nyId: () => string
): Data[] {
  const tilVarselet = (hjemmel: VarseletIKravet['hjemmel']) => {
    const varselet = varslene.find((x) => x.hjemmel === hjemmel);
    return varselet ? standpunktTilVarselet(v, varselet, nyId) : [];
  };
  return [
    ...tilVarselet('34.1.2'),
    ...postsvarene(v as Data, poster, krav).flatMap(({ post, svar }) =>
      standpunkterPaaVarselet(svar, { id: post.id, hjemmel: post.hjemmel }, nyId)
    ),
    ...tilVarselet('34.1.3'),
  ];
}

function standpunktTilVarselet(
  v: Svarvurdering,
  { hjemmel, varsel }: VarseletIKravet,
  nyId: () => string
): Data[] {
  const iTide = v[VARSELSFELTET[hjemmel]];
  return typeof iTide === 'boolean'
    ? [{ id: nyId(), art: 'rettidighet', gjelder: varsel, hjemmel, i_tide: iTide }]
    : [];
}

/**
 * VS-U79, VS-U87 punkt 30–32: varselet i vederlaget som står alene, et svar med `gjelder` gjelder,
 * eller `null` når svaret gjelder et krav. Kommandoene slår det opp her.
 */
export function varseletSvaretGjelder(
  u: Utledning,
  gjelder: string
): Svaretsvarsel<Vederlagsvarselhjemmel> | null {
  const { kravpostvarsler, varsler } = u.spor.vederlag;
  const v = [...kravpostvarsler, varsler['34.1.2'], varsler['34.1.3']].find(
    (x) => x?.id === gjelder
  );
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
  const ut = standpunktTilVarselet(v, { hjemmel: '34.1.2', varsel: varselet.id }, nyId);
  if (typeof iTide === 'boolean')
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder: varselet.id,
      hjemmel: varselet.hjemmel,
      i_tide: iTide,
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
  p: SakenPaaDagen
): Record<string, string> {
  const tidligere = innsigelseneFoer(p, 'vederlag', varselet.id);
  const staar = tidligere.some((x) => x.gjelder === varselet.id && x.hjemmel === varselet.hjemmel);
  const gjelderOgsaa3412 = varseletGjelderOgsaa3412(p, varselet.id, varselet.hjemmel);
  const v = s.vurderinger as Data;
  return {
    ...avvisteFelt(() =>
      kontrollerSvaretPaaVarselet(varselet.hjemmel, v, staar, 'varselet', gjelderOgsaa3412)
    ),
    ...(p.dag === null
      ? avvisteFelt(() => kontrollerInnsigelsenSomStaar('varselet', v, staar))
      : {}),
    ...(p.dag === null && gjelderOgsaa3412
      ? avvisteFelt(() =>
          kontrollerInnsigelsenSomStaar(
            'varselet',
            v,
            tidligere.some((x) => x.gjelder === varselet.id && x.hjemmel === '34.1.2'),
            'hovedkrav_varslet_i_tide'
          )
        )
      : {}),
  };
}

export function vurderingeneISvaretPaaVarselet(
  s: Svarutkast,
  varselet: Svaretsvarsel<Vederlagsvarselhjemmel>,
  p: SakenPaaDagen
): Avvisning | null {
  return avvisteVurderinger(feilIVurderingenePaaVarselet(s, varselet, p));
}

/**
 * VS-U63: kravpostene der byggherrens innsigelse mot varselet etter § 34.4 står, også fra et svar
 * sendt samme dag (OV-U123, som VS-U96 punkt 7 viser til).
 */
const etter344 = (innsigelsene: readonly InnsigelseFoer[]): Set<string> =>
  new Set(innsigelsene.flatMap((x) => (x.hjemmel === '34.4' ? [x.gjelder] : [])));

/**
 * VS-U63, VS-U137 punkt 12: kravpostene svaret kan si «i tide» for etter § 34.4, fordi innsigelsen står, eller
 * fordi byggherren må ta stilling til om den også gjelder kravposten.
 */
const kanSvareITide = (p: SakenPaaDagen, krav: Krav): Set<string> =>
  etter344(innsigelserAaSvarePaa(p, 'vederlag', krav.id));

/**
 * Det i svaret som strider mot byggherrens tidligere svar i vederlaget (`svarsperre`): en
 * oppgivelse etter § 34.4 uten en innsigelse å gi opp (VS-U63), og et svar fra løsningen som ikke
 * sier noe om varselet der innsigelsen står (VS-U80), eller der byggherren må ta stilling til om den
 * også gjelder kravposten (VS-U137 punkt 10).
 */
function oppgivelseUtenInnsigelse(s: Svarutkast, krav: Krav, p: SakenPaaDagen): Avvisning | null {
  const sendt = p.dag;
  const innsigelsene = innsigelseneFoer(p, 'vederlag', krav.id);
  const uavklarte = uavklarteInnsigelser(p, 'vederlag', krav.id);
  const iTide = kanSvareITide(p, krav);
  const noeklene = (liste: readonly InnsigelseFoer[]) =>
    new Set(liste.map((x) => `${x.hjemmel} ${x.gjelder}`));
  const forSent = noeklene(innsigelsene);
  const uavklart = noeklene(uavklarte);
  const feil = avvisteFelt(() => {
    for (const { post, svar } of kravpostvurderinger(s.vurderinger, krav)) {
      kontrollerOppgivelsenEtter344(post.betegnelse, svar, post, iTide.has(post.id));
      const hjemmel = varselhjemmel(post);
      if (sendt !== null || !hjemmel) continue;
      const noekkel = `${hjemmel} ${post.id}`;
      kontrollerInnsigelsenSomStaar(post.betegnelse, svar, forSent.has(noekkel));
      kontrollerInnsigelsenForAnnenKravpost(post.betegnelse, svar, uavklart.has(noekkel));
    }
  });
  return avvisteVurderinger(feil);
}

/**
 * VS-U85: har TE oppgitt kunnskapsdatoen etter § 34.1.3 i løsningen, endres den bare i det egne
 * utsagnet etter VS-U86 punkt 14. Et varsel lagt til kan ha datoen det oppga (`varsel`).
 */
function kunnskapsdatoenErOppgitt(u: Utledning, hva: string): Avvisning | null {
  const siste = sisteKunnskapsdato(u);
  return siste
    ? avvis(
        'DATOEN_KAN_IKKE_ENDRES',
        `${hva} kan ikke oppgi datoen totalentreprenøren ble klar over at utgiftene ville påløpe, fordi totalentreprenøren alt har oppgitt ${klarOverUtgiftene(siste.dato)}. Datoen endres i et eget brev.`
      )
    : null;
}

/**
 * VS-U86 punkt 9 og 12, D-2 i BF-48: datoen står i vederlagskravet bare når kravet er det første
 * varselet løsningen kjenner om posten etter § 34.1.3 annet ledd (`kravetErDetFoersteVarselet`), og
 * datoen ikke er oppgitt før. Ellers oppgis den i det egne utsagnet.
 */
function kunnskapsdatoISperren(
  k: Extract<Kommando, { type: 'krav' }>,
  { saken: u, dag: sendt }: SakenPaaDagen
) {
  if (k.spor !== 'vederlag' || kunnskapsdatoIKravet(k) === undefined) return null;
  return (
    kunnskapsdatoenErOppgitt(u, 'Vederlagskravet') ??
    (kravetErDetFoersteVarselet(u, sendt)
      ? null
      : avvis(
          'KRAVET_ER_IKKE_VARSELET',
          'Vederlagskravet er ikke det første varselet om den særskilte vederlagsjusteringen etter punkt 34.1.3, så datoen totalentreprenøren ble klar over at utgiftene ville påløpe, oppgis ikke i kravet. Den oppgis i et eget brev.'
        ))
  );
}

/**
 * VS-U86 punkt 9: vederlagskravet sendt dagen `sendt` er det første varselet etter § 34.1.3, ved
 * siden av varselet saken har (`varseletFoerBrevet`). Et krav sendt fra løsningen har `sendt` lik
 * `null`.
 */
export function kravetErDetFoersteVarselet(u: Utledning, sendt: string | null): boolean {
  const varselet = varseletFoerBrevet(sakenNaa(u), '34.1.3');
  return varselet === undefined || foerDagen(sendt, datoenForVarselet(u, varselet));
}

/** Dagen varselet etter § 34.1.3 med id-en `varselet` ble sendt: det registrerte eller et krav. */
function datoenForVarselet(u: Utledning, varselet: string): string | null {
  const kandidater = [
    ...beggeDelene(u, 'vederlag').map((s) => s.varsler['34.1.3']),
    ...alleKraveneMedEldre(u, 'vederlag'),
  ];
  const funnet = kandidater.find((x) => x?.id === varselet);
  return funnet ? datoenSomGjelder(u, funnet) : null;
}

/**
 * Det første varselet etter § 34.1.3 det egne utsagnet kan vise til. Er kravet falt bort, er det
 * varselet før det, fordi brevet også godtas i en avsluttet sak (VS-U84, OV-U144).
 */
export const varseletForKunnskapsdatoen = (u: Utledning): string | undefined =>
  varseletFoerBrevet(sakenNaa(u), '34.1.3') ??
  varseletFoerBrevet(sakenNaa({ ...u, spor: u.bortfalt }), '34.1.3');

/**
 * VS-U86 punkt 14 (VS-U82, VS-U84): det egne utsagnet viser til varselet etter § 34.1.3 saken har,
 * det registrerte eller kravet som er det første varselet løsningen kjenner (VS-U85). Sperrene for
 * saken gjelder ikke (VS-U84).
 */
export function kunnskapsdatoen(gjelder: string, u: Utledning): Avvisning | null {
  const varselet = varseletForKunnskapsdatoen(u);
  if (varselet === undefined)
    return avvis(
      'INGEN_VARSEL',
      'Totalentreprenøren har ikke varslet særskilt justering etter punkt 34.1.3, så det er ikke noe varsel å oppgi datoen for.'
    );
  return varselet === gjelder
    ? null
    : avvis(
        'UGYLDIG_HENVISNING',
        'Brevet må vise til det første varselet om særskilt justering etter punkt 34.1.3.'
      );
}

/** D-6 i BF-48: utsagnet oppgir en annen dato enn TEs siste opplysning. */
export function kontrollerKunnskapsdatoen(
  k: Extract<Kommando, { type: 'kunnskapsdato' }>,
  u: Utledning
): Avvisning | null {
  return sisteKunnskapsdato(u)?.dato === k.klar_over_utgiftene
    ? avvis(
        'DATOEN_ER_UENDRET',
        `Totalentreprenøren har alt oppgitt ${klarOverUtgiftene(k.klar_over_utgiftene)}. Brevet må oppgi en annen dato.`
      )
    : null;
}

/** Nyttelastkontrollen i vederlaget (`nyttelastkontroll`). */
export const NYTTELAST_I_VEDERLAGET = {
  begrunnelse: () => null,
  svarsperre: oppgivelseUtenInnsigelse,
  kravsperre: (k, p, dag) =>
    kravetMotFradraget(k, p) ?? kravpostsperre(k, p, dag) ?? kunnskapsdatoISperren(k, p),
  utdypning: () => null,
  oppgittDatoIKravet: () => null,
} satisfies Sporsnyttelast;

/**
 * Kravpostene slik de lagres: en ny kravpost får `id` fra serveren og neste betegnelse i
 * sporet, og en kravpost fra en tidligere versjon beholder sin, også etter et trekk (KA-U53, KA-U75,
 * arbeidsvalget 07.11 i domenetabellen).
 */
function medKravposter(
  innhold: Record<string, unknown>,
  u: Utledning,
  nyId: () => string
): Record<string, unknown> {
  if (!innhold.kravposter) return innhold;
  // OV-U119.
  const tidligere = alleKraveneMedEldre(u, 'vederlag');
  const betegnelsen = new Map(
    tidligere.flatMap((k) => kravposterI(k)).map((p) => [p.id, p.betegnelse])
  );
  const brukte = brukteBetegnelser(tidligere.map(kravposterI));
  const kravposter = (innhold.kravposter as Record<string, unknown>[]).map((p) => {
    // EO-U75: med ett bestridt utsagn i gruppen gjelder kravposten det.
    const bestrider = utsagnetKravpostenBestrider(
      u.bestridelsen?.utsagn ?? [],
      p.bestrider as string | undefined
    );
    const mot = bestrider === undefined ? {} : { bestrider };
    if (typeof p.id === 'string') return { ...p, betegnelse: betegnelsen.get(p.id)!, ...mot };
    const betegnelse = nesteBetegnelse(brukte);
    brukte.add(betegnelse);
    return { id: nyId(), betegnelse, ...p, ...mot };
  });
  return { ...innhold, kravposter };
}

/** Skrivingen i vederlaget (`skriv`). */
/** Dokumentet TE legger til i kravskjemaet som varselet for kravposten `p`, eller `undefined`. */
function dokumentvarselet(p: { varsel?: unknown }): Dokumentvarsel | undefined {
  const v = p.varsel as { art?: unknown; varsel?: unknown } | undefined;
  return v?.art === 'gitt' && typeof v.varsel === 'object' && v.varsel !== null
    ? (v.varsel as Dokumentvarsel)
    : undefined;
}

type Vederlagskrav = Extract<Kommando, { type: 'krav' }>;

/** Kravpostene i kommandoen, før formen er kontrollert. */
const posteneI = (innhold: Innhold) => (innhold.kravposter ?? []) as Data[];

/**
 * Et varsel TE oppgir i kravet at er gitt før, med dokumentet: varselet etter § 34.1.2 eller
 * § 34.1.3, eller varselet for kravposten med indeksen `post`.
 */
type OppgittVarsel = { dokument: Dokumentvarsel } & (
  | { post: number }
  | Omit<VarseletFoerKravet, 'dokument'>
);

/** Varslene i kravet med et dokument, i rekkefølgen utsagnene får i registreringen. */
const oppgitteVarsler = (k: Vederlagskrav): OppgittVarsel[] => [
  ...(k.varsler ?? []),
  ...posteneI(k.innhold).flatMap((p, post) => {
    const dokument = dokumentvarselet(p);
    return dokument ? [{ post, dokument }] : [];
  }),
];

/** «etter punkt 34.1.2 og 34.1.3 og for kravpost nr. 1», til meldingene. */
const varslenesNavn = (hjemler: readonly string[], poster: readonly number[]): string =>
  [
    ...(hjemler.length ? [`etter punkt ${liste([...hjemler])}`] : []),
    ...(poster.length ? [`for kravpost nr. ${liste(poster.map((i) => String(i + 1)))}`] : []),
  ].join(' og ');

const navnetPaa = (varsler: readonly OppgittVarsel[]): string =>
  varslenesNavn(
    varsler.flatMap((v) => ('post' in v ? [] : [v.hjemmel])),
    varsler.flatMap((v) => ('post' in v ? [v.post] : []))
  );

/**
 * Vederlagskravet som flere rader, eller `null`. Et dokument TE oppgir i kravskjemaet som et varsel
 * gitt før, skrives som et registrert varsel før kravet, og en kravpost viser til det (VS-U51,
 * VS-U53, VS-U54, D-9 i BF-51). Hele handlingen prøves før den første raden gis, så en avvisning av
 * kravet kommer før noe skrives.
 */
function medDokumentvarslene(k: Vederlagskrav, skriving: Skrivesteg): Utfall | null {
  const varsler = oppgitteVarsler(k);
  if (!varsler.length) return null;
  // VS-U51, VS-U53, D-11 i BF-51: et dokument står i saken som ett brev. Varslene i det oppgir det
  // likt, og en opplasting hører til ett dokument. Samme fil lastet opp på nytt kan ligge ved et
  // annet brev (`sammeDokument`, #2100).
  const dokumentene = new Map<string, string>();
  const opplastingene = new Map<string, string>();
  for (const { dokument: varselet } of varsler) {
    const { sendt, korrespondansetype, sendemaate, beskrivelse } = varselet;
    const noekkel = dokumentnoekkel(varselet, skriving.oppslag);
    const like = JSON.stringify([
      noekkel,
      sendt,
      korrespondansetype,
      sendemaate,
      beskrivelse,
      varselet.samme_korrespondanse,
    ]);
    const ider = varselet.dokumentasjon.map(vedleggsnoekkel);
    for (const [kart, noekler] of [
      [dokumentene, [noekkel]],
      [opplastingene, ider],
    ] as const) {
      if (noekler.some((n) => (kart.get(n) ?? like) !== like))
        return {
          godtatt: false,
          feil: 'UGYLDIG_FORM',
          avvisning: {
            regel: 'UGYLDIG_FORM',
            melding:
              'Kravet oppgir samme dokument for flere varsler med ulik dato, type, sendemåte, beskrivelse, henvisning til korrespondanse motparten har lagt til, eller andre vedlegg. Et dokument oppgis likt for hvert varsel det gjelder.',
          },
        };
      for (const n of noekler) kart.set(n, like);
    }
  }
  return skriving.proevd((kx, jx) => medVarslene(k, [], kx, jx, skriving));
}

/**
 * Innholdet i vedleggene i dokumentet, som skiller ett dokument fra et annet. Samme fil
 * lastet opp på nytt er samme dokument, og hele dokumentet sammenliknes, som `sammeDokument`
 * (#2126, #2100).
 */
const dokumentnoekkel = (d: Dokumentvarsel, oppslag: Vedleggsoppslag): string =>
  JSON.stringify([...innholdetIVedleggene(d.dokumentasjon, oppslag)].sort());

/**
 * Det første dokumentet i kravskjemaet som registrert varsel, og kravet med resten som
 * `neste`; uten flere dokumenter kravet, med dokumentene ved (VS-U51, VS-U53, VS-U125). Gjelder
 * dokumentet flere varsler, er det ett brev med alle, og hver kravpost viser til sitt (VS-U87 punkt
 * 23 og 27, G-3 i BF-37, D-11 i BF-51).
 */
function medVarslene(
  k: Vederlagskrav,
  vedKravet: string[],
  kontekst: Kontekst,
  journal: Journalrad[],
  skriving: Skrivesteg
): Utfall {
  const oppgitte = oppgitteVarsler(k);
  const [foerste] = oppgitte;
  if (!foerste) return skriving.skriv(k, kontekst, journal, vedKravet);
  const dokumentet = foerste.dokument;
  const noekkel = dokumentnoekkel(dokumentet, skriving.oppslag);
  const gruppen = oppgitte.filter((v) => dokumentnoekkel(v.dokument, skriving.oppslag) === noekkel);
  const varsler: Varselposten[] = [];
  const poster = posteneI(k.innhold);
  for (const v of gruppen) {
    if (!('post' in v)) {
      varsler.push({
        hjemmel: v.hjemmel,
        ...(v.klar_over_utgiftene === undefined
          ? {}
          : { klar_over_utgiftene: v.klar_over_utgiftene }),
      });
      continue;
    }
    const hjemmel = varselhjemmel(poster[v.post] as unknown as Omit<Kravpost, 'varsel'>);
    if (hjemmel === null)
      return {
        godtatt: false,
        feil: 'REGELBRUDD',
        avvisning: avvis(
          'KRAVPOSTVARSELET',
          `Kravpost nr. ${v.post + 1} har et varsel, men oppgjørsformen krever ikke varsel etter punkt 34.3.3 eller 34.4.`
        ),
      };
    varsler.push({ hjemmel });
  }
  const kommando = { type: 'varsel', varsler, ...dokumentet };
  const varselet =
    skriving.formen(kommando) ?? skriving.skriv(kommando as Kommando, kontekst, journal, []);
  if (!varselet.godtatt)
    return {
      ...varselet,
      avvisning: {
        ...varselet.avvisning,
        melding: `Varselet ${navnetPaa(gruppen)}: ${varselet.avvisning.melding}`,
      },
    };
  const hinder = dokumentetISaken(gruppen, skriving);
  if (hinder) return { godtatt: false, feil: 'REGELBRUDD', avvisning: hinder };
  const [rad] = varselet.hendelser;
  const utsagn = (rad!.data.utsagn as { id: string }[]).map((x) => x.id);
  const forPosten = new Map(
    gruppen.flatMap((v, n) => ('post' in v ? [[v.post, utsagn[n]!] as const] : []))
  );
  const neste: Vederlagskrav = {
    ...k,
    varsler: k.varsler?.filter((v) => !gruppen.includes(v)),
    innhold: {
      ...k.innhold,
      ...(poster.length
        ? {
            kravposter: poster.map((p, j) =>
              forPosten.has(j) ? { ...p, varsel: { art: 'gitt', varsel: forPosten.get(j) } } : p
            ),
          }
        : {}),
    },
  };
  return {
    godtatt: true,
    hendelser: [rad!],
    neste: (kx, jx) =>
      medVarslene(neste, [...vedKravet, ...dokumentet.dokumentasjon], kx, jx, skriving),
  };
}

/**
 * Det som hindrer at dokumentet varslene i `gruppen` står i, registreres nå, eller `null`. Hver
 * korrespondanse registreres én gang (OV-U80), og varselet velges for registreringen som finnes
 * (OV-U84), som i fristen (#2082). Et vedlegg ved et varsel for en kravpost i saken avvises også når
 * dokumentet er et annet (VS-U55, #1993, #2144). To dokumenter i samme krav er alt skilt fra
 * hverandre (`medDokumentvarslene`), så saken er den før handlingen.
 */
function dokumentetISaken(
  gruppen: readonly OppgittVarsel[],
  skriving: Skrivesteg
): Avvisning | null {
  const dokumentet = gruppen[0]!.dokument;
  const innholdet = innholdetIVedleggene(dokumentet.dokumentasjon, skriving.oppslag);
  const saken = skriving.sakenFoer();
  const iVarslene = vedleggIVarslene(saken);
  const vedEtVarsel =
    dokumentet.dokumentasjon.some((id) => iVarslene.has(vedleggsnoekkel(id))) ||
    varseldokumentene(saken).some(({ dokument }) => sammeDokument(dokument, innholdet))
      ? vedleggVedEtVarsel(`i varselet ${navnetPaa(gruppen)}`)
      : null;
  // En kravpost kan vise til varselet for en kravpost som står i saken.
  if (vedEtVarsel && gruppen.every((v) => 'post' in v)) return vedEtVarsel;
  const brevet = brevLagtTil(saken.u).find((d) => sammeDokument(d, innholdet));
  return brevet ? brevetMedVarseletStaarISaken(brevet, navnetPaa(gruppen)) : vedEtVarsel;
}

/**
 * Varselet for hver kravpost i vederlagskravet som trenger et, til brevteksten (A6). Et krav
 * utenfor rekken kan være varselet (OV-U120). Brevet sendes fra løsningen, så saken leses nå, og de
 * eldre kravene er de som er sendt før dagen `dag` brevet sendes (OV-U104).
 */
const kravpostvarslerIBrevet = (
  k: Krav,
  u: Utledning,
  dag: string
): Record<string, Kravpostvarselet> =>
  kravpostvarslene(
    k,
    kravEtterDatoen(sakenNaa(u), u.spor.vederlag.krav),
    eldreKravFoer(sakenNaa(u), dag)
  );

/**
 * Et vedlegg ved et krav sendt fra løsningen som alt ligger ved et varsel for en kravpost i saken
 * (VS-U73, VS-U75), eller ved et varsel kravskjemaet la til i samme handling, som ligger ved kravet
 * (VS-U51, VS-U125, arbeidsvalget 24.11 i #2144).
 */
function vedleggetErEtVarsel(k: Vederlagskrav, sak: Sakssperre): Avvisning | null {
  // VS-U73. Et krav lagt til har datoen det ble sendt (`erRegistrering`).
  if (k.sendt !== undefined) return null;
  // #2100: samme fil lastet opp på nytt er samme vedlegg, som i fristen.
  const vedlagte = innholdetIVedleggene(k.dokumentasjon ?? [], sak.oppslag);
  const iSaken = new Set(sak.foer.lest.map((h) => h.id));
  const nye = sak.lest.filter((h) => h.art === 'dokument').filter((h) => !iSaken.has(h.id));
  const varselet = [...varseldokumentene(sak.foer), ...nye].find(({ dokument }) =>
    [...innholdetIDokumentet(dokument)].some((x) => vedlagte.has(x))
  );
  if (!varselet) return null;
  if (iSaken.has(varselet.id)) return vedleggVedEtVarsel('ved kravet', varselet.dokument);
  const { utsagn } = varselet.dokument;
  const ider = new Set(utsagn.map((x) => x.id));
  const poster = posteneI(k.innhold).flatMap((p, i) =>
    ider.has(varseletPostenViserTil(p as unknown as Kravpost) ?? '') ? [i] : []
  );
  const hjemler = utsagn.flatMap((x) =>
    x.art === 'varsel' && !erKravpostvarselhjemmel(x.hjemmel) ? [x.hjemmel] : []
  );
  return avvis(
    'KRAVPOSTVARSELET',
    `Et vedlegg ved kravet ligger alt ved varselet ${varslenesNavn(hjemler, poster)} i dette kravet. Varselet legges ved kravet, så vedlegget står der én gang.`
  );
}

/** Hva som hindrer, med varselet vedlegget ligger ved når det er kjent. */
function vedleggVedEtVarsel(hvor: string, varselet?: Dokument) {
  const omtale = varselet ? omtalen(varselet) : null;
  return avvis(
    'KRAVPOSTVARSELET',
    `Et vedlegg ${hvor} ligger alt ved varselet for en kravpost ${omtale ? `i ${omtale}` : 'i saken'}. Kravposten viser til varselet, og begrunnelsen kan vise til vedlegget der.`
  );
}

/**
 * VS-U87 punkt 23, fjerde og sjette setning, og arbeidsvalg 4 26.11 i #2408: kravposten som mangler
 * valget av varsel. Kravpostene som viser til et varsel, leses i alle kravversjonene i sporet, og
 * saken leses før handlingen, så et dokument kravskjemaet legger til, teller ikke (VS-U51).
 */
function varselvalgetMangler(
  k: Extract<Kommando, { type: 'krav' }>,
  { foer: { u }, dag }: Sakssperre
): Avvisning | null {
  const sporet = u.spor.vederlag;
  const brukt = new Set(
    [...sporet.krav, ...sporet.kravUtenforRekken]
      .flatMap(kravposterI)
      .map(varseletPostenViserTil)
      .filter((v) => v !== undefined)
  );
  const sendt = k.sendt === undefined ? null : kalenderdag(k.sendt);
  const paaDagen = sakenPaaDagen(u, sendt);
  const ubrukte = varslerSendtTilOgMed(u, sporet.kravpostvarsler, sendt).filter(
    (v) => !brukt.has(v.id)
  );
  if (!ubrukte.length) return null;
  const { tidligere } = kravversjoneneKravetProevesMot(u, 'vederlag', sendt);
  const eldre = eldreKravFoer(paaDagen, dag);
  for (const [i, p] of kravposterI({ innhold: k.innhold }).entries()) {
    const hjemmel = varselhjemmel(p);
    if (
      p.varsel !== undefined ||
      !kravetVilleVaertVarselet(p, tidligere, eldre) ||
      !ubrukte.some((v) => v.hjemmel === hjemmel)
    )
      continue;
    const posten = p.betegnelse ? `Kravposten ${p.betegnelse}` : `Kravpost nr. ${i + 1}`;
    return avvis(
      'VARSELVALGET_MANGLER',
      `${posten} sier ikke hvilket varsel den gjelder. Saken har et varsel etter punkt ${hjemmel} som ingen kravpost viser til. Velg varselet posten gjelder, eller at kravet er varselet for posten.`
    );
  }
  return null;
}

/** Dokumentene med et varsel for en kravpost i saken (VS-U55). */
function varseldokumentene({ lest, u }: LestSak): { id: string; dokument: Dokument }[] {
  const varslene = new Set(u.spor.vederlag.kravpostvarsler.map((v) => v.dokument));
  return lest.flatMap((h) =>
    h.art === 'dokument' && varslene.has(h.id) ? [{ id: h.id, dokument: h.dokument }] : []
  );
}

/** Opplastingene ved varslene for en kravpost i saken (VS-U55). */
const vedleggIVarslene = (sak: LestSak): Set<string> =>
  new Set(
    varseldokumentene(sak).flatMap(({ dokument }) =>
      dokument.dokumentasjon.map((v) => vedleggsnoekkel(v.vedlegg_id))
    )
  );

/**
 * VS-U113, BL-14: for hver kravpost svaret kan gjelde varselet for, betegnelsen og det varselet ble
 * gitt i (`varseletForKravposten`): kravversjonen selv, den første versjonen med posten, et eldre
 * krav eller et eget varsel. Et svar på kravet har ikke med en post uten et registrert varsel. Svaret
 * sendes fra løsningen, så saken leses nå (A2 i #2509).
 */
function varselForKravposteneISvaret(
  s: Svar,
  u: Utledning
): Record<string, { betegnelse: string; krav: string }> {
  const krav = u.spor.vederlag.krav.find((k) => k.id === s.gjelder);
  if (!krav) return {};
  const naa = sakenNaa(u);
  if (!s.bareVarselet)
    return Object.fromEntries(
      kravposterI(krav).flatMap((p) => {
        const varselet = varseletForKravposten(naa, krav, p.id);
        return varselet === undefined ? [] : [[p.id, { betegnelse: p.betegnelse, krav: varselet }]];
      })
    );
  const poster = new Map(kravposterI(krav).map((p) => [p.id, p]));
  return Object.fromEntries(
    kravposteneSomVarsler(u, krav.id).map((p) => [
      p.id,
      {
        betegnelse: poster.get(p.id)!.betegnelse,
        krav: varseletForKravposten(naa, krav, p.id) ?? krav.id,
      },
    ])
  );
}

export const SKRIVING_I_VEDERLAGET = {
  kravinnhold: (innhold, u, { nyId }) => medKravposter(innhold, u, nyId),
  saksperre: (k, sak) => vedleggetErEtVarsel(k, sak) ?? varselvalgetMangler(k, sak),
  handlingen: medDokumentvarslene,
  postvarsler: kravpostvarslerIBrevet,
  varseletISvaret: varselForKravposteneISvaret,
} satisfies Sporsskriving;

/**
 * Det som hindrer byggherrens svar med standpunktene i dag, eller `null` når svaret kan gis.
 * Svaret på rigg og drift er ikke bygget; posten går i en egen bestilling (arbeidsvalg 5 i
 * spørsmålsfila 10.11 for #1663).
 */
export function hindrerSvarPaaKravet(krav: Krav): string | null {
  return krevdRigg(krav) !== null ? 'Kravet har rigg og drift i forlenget byggetid' : null;
}

/**
 * KA-U59: byggherren svarer per kravpost. Til svaret på rigg og drift er bygget, tilbys svaret
 * og revisjonen av det ikke for et krav med posten (arbeidsvalg 5 i spørsmålsfila 10.11 for #1663).
 */
function svarPerKravpost(krav: Krav): Avvisning | null {
  const hinder = hindrerSvarPaaKravet(krav);
  return hinder
    ? avvis('SVAR_PER_KRAVPOST', `${hinder}, og svaret på den er ikke bygget ennå.`)
    : null;
}

/** Forutsetningene i vederlaget (`forutsetninger`). */
export const FORUTSETNINGER_I_VEDERLAGET = {
  svaret: (p) => svarPerKravpost(p.saken.spor.vederlag.gjeldendeKrav!),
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
  | { oppgjoersform: string };

/** Standpunktet gjelder den særskilte posten etter § 34.1.3 annet ledd (OV-U106). */
const iDenSaerskiltePosten = (t: Standpunkt): boolean =>
  (t.art === 'beloep' || t.art === 'oppgjoersform') && !!t.saerskilt;

/**
 * Forutsetningen innsigelsen svaret leses med gir standpunktene etter laget sitt: etter § 34.1.2 alle,
 * og etter § 34.1.3 bare den særskilte posten (VS-U119, VS-U120, som `rammerIVederlaget`).
 */
function lestMedIVederlaget(hjemmel: Hjemmel, lag: number) {
  if (hjemmel !== '34.1.2' && hjemmel !== '34.1.3')
    throw new Error(`Vederlagssvaret leses ikke med innsigelsen etter § ${hjemmel}.`);
  return {
    lag,
    forutsetning: { innsigelse: hjemmel } satisfies Forutsetning,
    ...(hjemmel === '34.1.3'
      ? {
          rammer: iDenSaerskiltePosten,
        }
      : {}),
  };
}

/**
 * Det standpunktet `s` i et tidligere lag rammer standpunktet `t` med i skjemaet (OV-U22, VS-U5,
 * `rammerKravposten`). Beregningsregelen og varselet etter § 34.3.3 står foran beløpet i
 * kravposten, ikke som vilkår for det (VS-U4, VS-U56).
 */
function rammerIVederlaget(s: Standpunkt, t: Standpunkt): Forutsetning | null {
  const i = innsigelsenIVederlaget(s);
  if (i === null) return null;
  const f: Forutsetning = 'oppgjoersform' in i ? i : { innsigelse: i.innsigelse };
  if ('innsigelse' in i && i.innsigelse !== '34.3.3')
    return i.innsigelse === '34.1.2' || iDenSaerskiltePosten(t) ? f : null;
  const post = t.art === 'beloep' || !('gjelder' in t) ? undefined : t.gjelder;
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
  | 'varslet_i_tide'
  | 'godtar_justering'
  | 'produktivitet_vurdering'
  | 'produktivitet_godkjent_beloep'
  | 'produktivitet_varslet_i_tide'
  | 'produktivitet_begrenset_beloep'
  | 'produktivitet_aksepterer'
  | 'produktivitet_oensket_oppgjoersform'
  | 'produktivitet_krever_tilbud';

/**
 * Lagene i et svarutkast på vederlaget, med den særskilte posten etter § 34.1.3 annet ledd.
 * Spørsmålene om en kravpost har `gjelder`; de om posten etter annet ledd har feltet for den.
 */
export type LagIVederlaget = Utkastlag<
  Forutsetning,
  Vederlagsspoersmaal,
  { saerskilt?: 'produktivitet' }
>;

const iKravpost = (
  x: UbesvartIVederlaget
): x is Extract<UbesvartIVederlaget, { post: { gjelder: string } }> =>
  x.post !== null && 'gjelder' in x.post;
const iSaerskilt = (
  x: UbesvartIVederlaget
): x is Extract<UbesvartIVederlaget, { post: { saerskilt: string } }> =>
  x.post !== null && 'saerskilt' in x.post;

/**
 * Spørsmålene regelen stiller i utkastet (`stilteSpoersmaal` og `stiltIKravposten`, #2279), og de
 * som er påkrevd og ubesvart (`ubesvarteSpoersmaal` og `ubesvartIKravposten`, #2025): varselet
 * etter § 34.1.2 først, så postene i kravets rekkefølge og posten etter § 34.1.3 annet ledd. For
 * kravpostene i `uavklart` er svaret om varselet påkrevd (VS-U137 punkt 10).
 */
function spoersmaaleneIVederlaget(
  svaret: Vederlagssvar,
  v: Svarvurdering,
  krav: Krav,
  regler: Regelsett,
  uavklart: readonly InnsigelseFoer[]
): Pick<LagIVederlaget, 'stilt' | 'ubesvart'> {
  const stilte = stilteSpoersmaal(svaret, regler);
  const stilt: LagIVederlaget['stilt'] = [];
  const ubesvart: LagIVederlaget['ubesvart'] = [];
  const still = (spoersmaal: LagIVederlaget['stilt'][number], besvart: boolean) => {
    stilt.push(spoersmaal);
    if (!besvart) ubesvart.push(spoersmaal);
  };
  for (const x of stilte)
    if (x.post === null)
      still({ spoersmaal: 'hovedkrav_varslet_i_tide' }, x.besvart || !kreverSvar(svaret, x));
  for (const { post, svar } of kravpostvurderinger(v, krav)) {
    for (const x of stilte)
      if (iKravpost(x) && x.post.gjelder === post.id)
        still({ spoersmaal: x.felt, gjelder: post.id }, x.besvart);
    const paakrevd: string[] = ubesvartIKravposten(svar, post);
    if (typeof svar.varslet_i_tide !== 'boolean' && uavklart.some((x) => x.gjelder === post.id))
      paakrevd.push('varslet_i_tide');
    for (const felt of stiltIKravposten(svar, post))
      if (felt !== 'aksepterer')
        still({ spoersmaal: felt, gjelder: post.id }, !paakrevd.some((x) => x === felt));
  }
  for (const x of stilte)
    if (iSaerskilt(x) && x.post.saerskilt === 'produktivitet')
      still({ spoersmaal: PRODUKTIVITETSFELT[x.felt] }, x.besvart || !kreverSvar(svaret, x));
  // OV-U106: oppgjørsformen for den særskilte posten, uten varselet og justeringen (#1294).
  const saerskilt = produktivitetspostI(krav);
  if (saerskilt) {
    const svar = produktivitetsvurdering(v);
    const paakrevd = ubesvartIKravposten(svar, saerskilt);
    for (const felt of stiltIKravposten(svar, saerskilt))
      if (felt === 'oensket_oppgjoersform' || felt === 'krever_tilbud')
        still({ spoersmaal: PRODUKTIVITETSFELT[felt] }, !paakrevd.some((x) => x === felt));
  }
  return { stilt, ubesvart };
}

/** Feltene for en kravpost kontrollene av vederlaget fører feil for, med kravposten i nøkkelen. */
const KRAVPOSTFELT = [
  'vurdering',
  'godkjent_beloep',
  'aksepterer',
  'oensket_oppgjoersform',
  'krever_tilbud',
  'varslet_i_tide',
  'godtar_justering',
] as const;

/**
 * Svarene i utkastet kjernen avviser når svaret sendes (#2156, #2171), lest av de samme
 * kontrollene som utregningen gjør (`regnUtVederlag`): varselet etter § 34.1.2 der
 * varslingsplikten ikke gjelder kategorien, posten etter § 34.1.3 annet ledd når kravet ikke har
 * den, standpunktet til oppgjørsformen for hver kravpost (`kontrollerOppgjoersformen`), og
 * beløpet for hver post (`kontroller` i regelsettet). Feltene følger nøklene kontrollene fører,
 * også de de i dag bare fører som ubesvarte; de ubesvarte tar kalleren ut. Tilbakeholdelsen og
 * rigg og drift (`utenforOmfanget`) er ikke spørsmål i utkastet og står ikke her.
 */
function ugyldigIVederlaget(
  svaret: Vederlagssvar,
  v: Svarvurdering,
  krav: Krav,
  hovedkategori: string | null,
  iOppgjoersformen: Map<string, Record<string, string>>,
  regler: Regelsett
): LagIVederlaget['ugyldig'] {
  const feil = {
    ...avvisteFelt(() => kontrollerVarseletForVederlag(v, hovedkategori, regler)),
    ...avvisteFelt(() => kontrollerProduktivitetsposten(v, krav)),
    ...avvisteFelt(() => kontrollerVederlaget(svaret, regler)),
    ...avvisteFelt(() => {
      const post = produktivitetspostI(krav);
      if (post) kontrollerOppgjoersformen('produktivitet', produktivitetsvurdering(v), post);
    }),
  };
  return [
    ...(feil.varslet_i_tide || feil.hovedkrav_varslet_i_tide
      ? [{ spoersmaal: 'hovedkrav_varslet_i_tide' as const }]
      : []),
    ...kravposterI(krav).flatMap((post) => {
      const iPosten = { ...feil, ...iOppgjoersformen.get(post.id) };
      return KRAVPOSTFELT.filter((felt) => iPosten[`${post.id}.${felt}`]).map((spoersmaal) => ({
        spoersmaal,
        gjelder: post.id,
      }));
    }),
    ...Object.entries(PRODUKTIVITETSFELT).flatMap(([felt, spoersmaal]) =>
      feil[`produktivitet.${felt}`] || feil[spoersmaal] ? [{ spoersmaal }] : []
    ),
  ];
}

/**
 * Feilene `kontrollerOppgjoersformen` og `kontrollerOppgivelsenEtter344` fører for svaret på hver
 * kravpost, etter kravpostens `id` (#2171, VS-U63).
 */
const feilIOppgjoersformen = (v: Svarvurdering, krav: Krav, p: SakenPaaDagen) => {
  const iTide = kanSvareITide(p, krav);
  const saerskilt = produktivitetspostI(krav);
  return new Map([
    ...kravpostvurderinger(v, krav).map(
      ({ post, svar }) =>
        [
          post.id,
          {
            ...avvisteFelt(() => kontrollerOppgjoersformen(post.id, svar, post)),
            ...avvisteFelt(() =>
              kontrollerOppgivelsenEtter344(post.id, svar, post, iTide.has(post.id))
            ),
          },
        ] as const
    ),
    // OV-U106: den særskilte posten, uten varselet og justeringen (#1294).
    ...(saerskilt
      ? [
          [
            SAERSKILT,
            avvisteFelt(() =>
              kontrollerOppgjoersformen(SAERSKILT, produktivitetsvurdering(v), saerskilt)
            ),
          ] as const,
        ]
      : []),
  ]);
};

/** Nøkkelen for den særskilte posten i feilene `feilIOppgjoersformen` fører (OV-U106). */
const SAERSKILT = 'produktivitet';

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
  const iPosten = iOppgjoersformen.get(SAERSKILT) ?? {};
  return {
    ...v,
    ...Object.fromEntries(
      Object.entries(PRODUKTIVITETSFELT)
        .filter(([felt]) => iPosten[`${SAERSKILT}.${felt}`])
        .map(([, ut]) => [ut, undefined])
    ),
    kravposter: kravpostvurderinger(v, krav).map(({ post, svar }) => {
      const feil = iOppgjoersformen.get(post.id) ?? {};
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
  p: SakenPaaDagen,
  regler: Regelsett
): LagIVederlaget {
  const krav = kravetUtkastetGjelder(p, utkast);
  const iOppgjoersformen = feilIOppgjoersformen(utkast.vurderinger, krav, p);
  const v = utenAvvisteSvar(utkast.vurderinger, krav, iOppgjoersformen);
  const svarene = kravpostvurderinger(v, krav);
  const saerskilt = produktivitetspostI(krav);
  // OV-U106: den særskilte posten fylles ut som en kravpost.
  const utfylt = (fyll: (svar: Kravpostvurdering, post: Postform) => Kravpostvurdering) => ({
    ...v,
    kravposter: svarene.map(({ post, svar }) => ({ ...fyll(svar, post), gjelder: post.id })),
    ...(saerskilt ? iFelteneForPosten(fyll(produktivitetsvurdering(v), saerskilt)) : {}),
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
              post.oppgjoersform === 'tilbud'
                ? 'regningsarbeid'
                : denAndreRegelen(post.oppgjoersform),
          }
        : svar;
  const lagI = (fylt: Svarvurdering) => lagIUtfyllingen(fylt, utkast, krav, p, regler);
  const beloepet = lagI(utfylt(regelGodtatt));
  const formene = lagI(
    utfylt((_, post) =>
      post.oppgjoersform === 'tilbud'
        ? { aksepterer: true }
        : {
            aksepterer: false,
            oensket_oppgjoersform: denAndreRegelen(post.oppgjoersform),
          }
    )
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
                  godtar_justering: fylt.godtar_justering ?? false,
                }
              : fylt;
          })
        )
      : beloepet
  ).filter(({ s }) => s.art !== 'oppgjoersform' && iKravposten(s));
  const iPosten = (liste: typeof formene, gjelder: string) =>
    liste.filter(({ s }) => 'gjelder' in s && s.gjelder === gjelder).map(({ lag }) => lag);
  const iDenSaerskilte = (navn: string) =>
    formene.filter(({ s }) => 'saerskilt' in s && s.saerskilt === navn).map(({ lag }) => lag);
  const { hovedkategori } = kategori(kravversjonenPaaDagen(p, 'forhold'));
  const besvart = utkast.vurderinger;
  // VS-U119: et svar lagt til (`p.dag`) kan la være å si noe om varselet for hele kravet.
  const svaret = svaretFraVurderingene(
    besvart,
    krav,
    hovedkategori,
    innsigelseneFoer(p, 'vederlag', krav.id),
    p.dag !== null
  ).svar;
  const { stilt, ubesvart } = spoersmaaleneIVederlaget(
    svaret,
    besvart,
    krav,
    regler,
    p.dag === null ? uavklarteInnsigelser(p, 'vederlag', krav.id) : []
  );
  return {
    stilt,
    ubesvart,
    ugyldig: utenom(
      ugyldigIVederlaget(svaret, besvart, krav, hovedkategori, iOppgjoersformen, regler),
      ubesvart
    ),
    valgfri: [],
    standpunkter: beloepet.flatMap(({ s, lag }) => {
      if (iKravposten(s)) return [];
      if (s.art === 'beloep' && s.saerskilt) return [...iDenSaerskilte(s.saerskilt), lag];
      if (s.art !== 'beloep' || s.gjelder === undefined) return [lag];
      // Brevets rekkefølge: oppgjørsformen, varselet og justeringen foran beløpet i kravposten.
      return [...iPosten(formene, s.gjelder), ...iPosten(varslene, s.gjelder), lag];
    }),
  };
}

/** Det utfyllingene i `lagIVederlaget` leser av en kravpost eller den særskilte posten. */
type Postform = Pick<Kravpost, 'oppgjoersform' | 'justert'>;

/** Svaret på oppgjørsformen for den særskilte posten i feltene i kommandoen (OV-U106). */
const iFelteneForPosten = (svar: Kravpostvurdering): Partial<Svarvurdering> => ({
  [PRODUKTIVITETSFELT.aksepterer]: svar.aksepterer,
  [PRODUKTIVITETSFELT.oensket_oppgjoersform]: svar.oensket_oppgjoersform,
  [PRODUKTIVITETSFELT.krever_tilbud]: svar.krever_tilbud,
});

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
  p: SakenPaaDagen,
  regler: Regelsett
): { s: Standpunkt; lag: LagIVederlaget['standpunkter'][number] }[] {
  const utenBeloep: Svarvurdering = {
    ...v,
    kravposter: kravpostvurderinger(v, krav).map(({ post, svar }) => ({
      gjelder: post.id,
      aksepterer: svar.aksepterer,
      oensket_oppgjoersform: svar.oensket_oppgjoersform,
      krever_tilbud: svar.krever_tilbud,
      varslet_i_tide: svar.varslet_i_tide,
      godtar_justering: svar.godtar_justering,
    })),
    produktivitet_vurdering: undefined,
    produktivitet_godkjent_beloep: undefined,
    // OV-U106: uten fast sum står begrensningen uten beløp.
    produktivitet_begrenset_beloep:
      v.produktivitet_varslet_i_tide === false &&
      produktivitetspostI(krav)?.oppgjoersform === 'tilbud' &&
      v.produktivitet_aksepterer !== false
        ? 0
        : undefined,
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
  const { grunner, virkning, lag, etikett, iBrevet, lestMed } = lageneIUtkastet(
    svar,
    krav,
    p,
    regler
  );
  const svaretPaaKravpostene = new Map(
    kravpostvurderinger(utkast.vurderinger, krav).map(({ post, svar }) => [post.id, svar])
  );
  const forutsetninger = forutsetningene<Forutsetning>(
    svar.standpunkter,
    lag,
    grunner.map((grunn) => ({ grunn })),
    rammerIVederlaget,
    lestMed.map((x) => lestMedIVederlaget(x.hjemmel as Hjemmel, x.lag))
  );
  return svar.standpunkter.map((s, i) => {
    const lagt = {
      art: s.art,
      ...(s.art === 'rettidighet' ? { hjemmel: s.hjemmel } : {}),
      ...(s.art === 'rettidighet' && erKravpostvarselhjemmel(s.hjemmel)
        ? { gjelder: s.gjelder }
        : {}),
      ...((s.art === 'beloep' || s.art === 'oppgjoersform') && s.saerskilt
        ? { saerskilt: s.saerskilt }
        : {}),
      ...((s.art === 'beloep' || s.art === 'oppgjoersform' || s.art === 'justering') &&
      s.gjelder !== undefined
        ? { gjelder: s.gjelder }
        : {}),
      besvart: besvart(svaretPaaKravpostene, utkast.vurderinger, krav, s),
      virkning: virkning[i]!,
      iBrevet: iBrevet[i]!,
      etikett: etikett[i]!,
      forutsetninger: forutsetninger[i]!,
    };
    return { s, lag: lagt };
  });
}

/** Vurderingen av beløpet for hver særskilt post i utkastet. */
const VURDERINGEN_AV_SAERSKILT = {
  produktivitet: 'produktivitet_vurdering',
} as const satisfies Record<
  NonNullable<Extract<Standpunkt, { art: 'beloep' }>['saerskilt']>,
  keyof Svarvurdering
>;

/**
 * Om spørsmålet standpunktet svarer på, er besvart i vurderingene `v` i utkastet, med svaret på
 * hver kravpost i `svaret` (#1925).
 */
function besvart(
  svaret: ReadonlyMap<string, Kravpostvurdering>,
  v: Svarvurdering,
  krav: Krav,
  s: Standpunkt
): boolean {
  if ((s.art === 'beloep' || s.art === 'oppgjoersform') && s.saerskilt) {
    const post = produktivitetspostI(krav)!;
    const svar = produktivitetsvurdering(v);
    // OV-U115 punkt 5 og KA-U72: uten fast sum har posten ikke et beløp å besvare.
    if (s.art === 'beloep')
      return (
        etterBeregningsregel(post) ||
        svar.aksepterer === false ||
        typeof v[VURDERINGEN_AV_SAERSKILT[s.saerskilt]] === 'string'
      );
    return (
      typeof svar.aksepterer === 'boolean' &&
      !ubesvartIKravposten(svar, post).includes('oensket_oppgjoersform')
    );
  }
  const gjelder = 'gjelder' in s ? s.gjelder : undefined;
  if (s.art === 'beloep' && utenFastBeloepIKravposten(krav, gjelder)) return true;
  const svar = gjelder === undefined ? undefined : svaret.get(gjelder);
  if (s.art === 'beloep') return typeof svar?.vurdering === 'string';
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
  const kravposter = kravposterI(besvart).flatMap((p) =>
    godkjent.has(p.id) ? [{ ...p, beloep: godkjent.get(p.id)! }] : []
  );
  const { trekker, uendret } = motForrigeVersjon(kravposter, kravposterI(gjeldende));
  const beloep = godkjent.get('produktivitet');
  const foer = produktivitetspostI(gjeldende);
  const trekkerSaerskilt = foer !== undefined && beloep === undefined;
  if (uendret && !trekkerSaerskilt && foer?.beloep === beloep) return null;
  return {
    ...(kravposter.length ? { kravposter } : {}),
    ...(beloep ? { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep } } } : {}),
    ...(trekker.length ? { trekker } : {}),
    ...(trekkerSaerskilt ? { trekker_saerskilt: ['produktivitet'] } : {}),
  };
};

/** KA-U92: `Sporsenighetsvei` i vederlaget. */
export const ENIGHETSVEI_I_VEDERLAGET: Sporsenighetsvei = {
  tallene: beloepeneILagene,
  // KA-U64: varselet etter punkt 34.4 har ingen virkning på beløpet, men byggherren sier at det kom
  // for sent.
  innsigelse: (s) => erInnsigelseIVederlaget(s) || (s.art === 'rettidighet' && !s.iTide),
  kravet: godkjentVederlagskrav,
};
