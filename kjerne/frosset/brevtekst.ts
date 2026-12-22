/**
 * Brevteksten i et brev appen sender (LV-U2, LV-U3, #369): ett avsnitt for hvert
 * krav, svar, utsagn og hver opplysning parten sier i brevet, og ett for
 * vedleggene, med den låste delen appen lager av valgene og partens utdypning hver
 * for seg (B-13 om begrunnelsestekst). Ordlyden er LV-U4, GR-U14 og GR-U16, og
 * hva teksten omfatter, A2–A5 i paragrafmatrisen. Teksten lages når brevet
 * skrives, fryses i dokumentet og lages ikke på nytt (MM-U9). Ingen regel leser
 * den. Et registrert brev får ingen tekst (MM-U17 (opphevet av MM-U50)).
 *
 * Teksten sier det parten sa, også et standpunkt appen regner som uten virkning.
 * Appens vurdering står ikke der: at et standpunkt er uten virkning, om § 32.2
 * gjaldt, eller sammenfallet (LV-U3, HF-U2, MM-U12 (opphevet av MM-U50)). «Prinsipalt» og
 * «subsidiært» er slik brevet ordner standpunktene (HF-U2). Appen tolker ikke
 * utdypningen (KA-U16, KA-U19).
 */

import type { Oere } from '../regler/beloep.ts';
import { kroner, partensTekst, type Partstekst } from './tekst.ts';
import { betegnelsen } from '../spor/frist/format.ts';
import { deleneIBlanketten, tabelltekst } from '../format/blanketten.ts';
import {
  ENDRINGSORDREPUNKTENE,
  FORBEHOLDET,
  FORESPOERSELEN,
  harUtsagnstittel,
  laastMedOppbygning,
  OVERSIKTEN,
  sakensKode,
  tekstenIDelen,
  VARSELPUNKTET,
} from '../format/brevet.ts';
import {
  BLANKETTENS_ORDLYD,
  BREVTEKSTENS_ORDLYD as ORD,
  ENDRINGSORDRENS_ORD,
  kronerAvOere,
  etikett,
  INNSIGELSEN_MOT,
  liste,
  liten,
  medHardeMellomrom,
  OMTALEN,
  stor,
  SVARET_GJELDER,
  TITLENES_ORDLYD,
  UTSAGNSTITTEL,
  vilkaaretILagslinjen,
} from './ordlyd.ts';
import { dagenSendt, erRegistrert, registrertDato } from '../format/leser.ts';
import { etterAkseptfristen } from '../regler/akseptfrist.ts';
import { varslerOgsaaEtter3412 } from '../regler/vederlag.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { hjemmelenGjelder, iSporet, laget } from './byggeklosser.ts';
import { type Fastholdelse, lagBlankett, type Partsforbehold } from './blankett.ts';
import { iBrevetsRekkefoelge, svaretGjelder } from './brevtittel.ts';
import type { Subsidiaergrunn } from '../regler/forhold.ts';
import {
  erDato,
  erSvarPaaVarselet,
  erVarselet,
  innsigelsenFoer,
  Journalen,
  KanIkkeUttrykkes,
  kravpostenI,
  norskDato,
  omtalen,
  forholdetErUbesvart,
  svaretPaaForholdet,
  utelates,
  type Kravsporsbrevtekst,
  type Saken,
  type Sporsbrevtekst,
  type StandpunktIArt,
  type Standpunktstekster,
  type Tekst,
  type Brevpunkt,
  type Lagbeloep,
  type Oversikten,
  type Tema,
  type Utdypning,
  type Utdypninger,
  type PostenISvaret,
  type Vilkaar,
  helt,
  klarOverUtgiftene,
  kunnskapsdatoTekst,
  UtdypningUtenPunkt,
} from './brevdeler.ts';
import {
  avslaget,
  BREVTEKSTEN_I_FORHOLDET,
  navnetPaaForholdet,
  paaberopelsenAvForholdet,
  STANDPUNKTENE_I_FORHOLDET,
} from '../spor/forhold/tekst.ts';
import { BREVTEKSTEN_I_VEDERLAGET, STANDPUNKTENE_I_VEDERLAGET } from '../spor/vederlag/tekst.ts';
import { justeringstekst } from '../spor/vederlag/ordlyd.ts';
import { BREVTEKSTEN_I_FRISTEN, STANDPUNKTENE_I_FRISTEN } from '../spor/frist/tekst.ts';
import { FORHOLDET, INNLEDNINGEN, UTEN_BEGRUNNELSE_I_SVARET, AKSEPTFRISTEN } from './tekst.ts';
import {
  erKravpostvarselhjemmel,
  erSvarbarVarselhjemmel,
  erVarselhjemmel,
  VARSELSPOR,
  erKravspor,
  type Sakskode,
} from '../typer.ts';
import type {
  Avsnitt,
  Avsnittsdel,
  Avsnittsoppbygning,
  Blankettledd,
  Blankettramme,
  Dokument,
  Domenehendelse,
  Hjemmel,
  Kravspor,
  Krav,
  Opplysning,
  Part,
  Spor,
  Standpunkt,
  Svar,
  Utsagn,
  Endringsordrepost,
  Kravet,
  Kravvarselhjemmel,
  Varselhjemmel,
} from '../typer.ts';
import { DATOEN_GJELDER, innholdIForholdet } from '../spor/forhold/format.ts';
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';

/**
 * Brevteksten for dokumentet `nytt`, som parten sender i appen nå. `foer` er
 * journalen før brevet. `utdypninger` er partens utdypning per element og per punkt, uten
 * tolkning (KA-U19). Kaster `KanIkkeUttrykkes` når et element ikke kan uttrykkes,
 * og `BrevetAvvises` når brevet ikke kan sendes fra appen slik saken står.
 */
export function lagBrevtekst(
  nytt: Dokument,
  foer: Domenehendelse[],
  saken: Saken,
  regler: Regelsett,
  utdypninger: Utdypninger = new Map()
): Avsnitt[] {
  if (erRegistrert(nytt.opplysninger))
    throw new KanIkkeUttrykkes('et registrert brev har ingen brevtekst (MM-U50)');
  const j = new Journalen(foer, nytt);
  const t: Tekst = {
    j,
    saken,
    nytt,
    sak: ORD.sak(sakensKode(saken.sakskode), saken.tittel),
  };

  const blankett = iBlankettform(t, regler, utdypninger);
  // Vedleggene står etter underskriften i en blankett (BL-16).
  if (blankett) return blankett;
  const avsnitt = ordinaertBrev(t, regler, utdypninger);
  // A4: vedleggene står i teksten med filnavnet, så det som fryses, er teksten og
  // vedleggene (LV-U2, arbeidsvalg 10 i #790).
  if (nytt.dokumentasjon.length)
    avsnitt.push({
      gjelder: nytt.id,
      laast: medHardeMellomrom(ORD.vedlegg(nytt.dokumentasjon.map((v) => v.filnavn))),
    });
  return avsnitt;
}

/** Partens forbehold til kravet svaret `s` gjelder, og tekstene for de andre punktene (LV-U81, KA-U87). */
function forbeholdetISvaret({ utdypning, utdypninger, forbehold }: Utdypning = {}): {
  tekst: string | undefined;
  perPunkt: Record<string, string>;
} {
  const { [FORBEHOLDET]: iPunktet, ...perPunkt } = utdypninger ?? {};
  if (utdypning && iPunktet)
    throw new UtdypningUtenPunkt(
      'Utdypningen for hele kravet og utdypningen for punktet «Forbehold» er to tekster for samme punkt.'
    );
  if (forbehold && (utdypning || iPunktet))
    throw new UtdypningUtenPunkt(
      'Forbeholdet og utdypningen for punktet «Forbehold» er to tekster for samme punkt.'
    );
  return { tekst: utdypning || iPunktet || forbehold, perPunkt };
}

/** Brevet i blankettform (#3161), eller `null` når et element i det har bare den ordinære formen. */
function iBlankettform(t: Tekst, regler: Regelsett, utdypninger: Utdypninger): Avsnitt[] | null {
  const { nytt, j } = t;
  const forbeholdene: Partsforbehold[] = [];
  const iPunktene = new Map(utdypninger);
  for (const k of nytt.krav) {
    const { forbehold, ...resten } = utdypninger.get(k.id) ?? {};
    if (forbehold) forbeholdene.push({ gjelder: k.id, tekst: forbehold });
    iPunktene.set(k.id, resten);
  }
  for (const s of iBrevetsRekkefoelge(nytt.svar)) {
    const { tekst, perPunkt } = forbeholdetISvaret(utdypninger.get(s.id));
    if (tekst)
      forbeholdene.push({
        gjelder: s.id,
        tekst,
        ...(nytt.svar.length > 1 ? { ledetekst: forbeholdetFor(s, j) } : {}),
      });
    iPunktene.set(s.id, { utdypninger: perPunkt });
  }
  const fastholdt = nytt.utsagn.some((u) => u.art === 'foresporsel')
    ? innsigelseneIForesporselen(t)
    : [];
  return lagBlankett(
    t,
    regler,
    { utdypninger: iPunktene, forbeholdene, fastholdt },
    (spor) => brevtekstI(spor).blankett
  );
}

/** Brevteksten i den ordinære formen, uten vedleggene. */
function ordinaertBrev(t: Tekst, regler: Regelsett, utdypninger: Utdypninger): Avsnitt[] {
  const { j, nytt } = t;
  const avsnitt: Avsnitt[] = [];
  const legg = (gjelder: string, laast: string) => {
    const { utdypning, utdypninger: perPunkt, forbehold } = utdypninger.get(gjelder) ?? {};
    if (perPunkt && Object.keys(perPunkt).length)
      throw new UtdypningUtenPunkt(
        'Utdypningen per punkt gjelder et element i brevet uten punkter.'
      );
    if (forbehold)
      throw new UtdypningUtenPunkt('Forbeholdet gjelder et element i brevet uten punkter.');
    avsnitt.push({
      gjelder,
      laast: medHardeMellomrom(laast),
      ...(utdypning ? { utdypning } : {}),
    });
  };
  // LV-U34, LV-U80: punktene er nummerert gjennom hele brevet.
  let nummer = 0;
  // LV-U98 punkt 3: svaret på kravet viser til punktet med avslaget av forholdet i samme brev.
  const nummerI = new Map<string, number>();
  // LV-U70 og LV-U71: ett avsnitt per punkt, med partens utdypning for punktet under det.
  // Utdypningen for hele elementet står i punktet `egen`, sist. Forbeholdet i et krav står
  // etter den (KA-U82, LV-U74).
  const leggPunkter = (
    gjelder: string,
    brevpunkter: Brevpunkt[],
    egen?: { punkt: string; overskrift: string },
    utenBegrunnelse: readonly string[] = [],
    oppgitt: Utdypning = utdypninger.get(gjelder) ?? {}
  ) => {
    if (!brevpunkter.some((p) => p.punkt !== undefined))
      return legg(gjelder, brevpunkter.flatMap((p) => p.avsnitt.map(tekstenIPunktet)).join('\n\n'));
    const { utdypning, utdypninger: perPunktet, forbehold } = oppgitt;
    const perPunkt: Record<string, string> = { ...perPunktet };
    if (utdypning) {
      if (!egen)
        throw new KanIkkeUttrykkes(`elementet ${gjelder} har ikke noe punkt for utdypningen`);
      if (perPunkt[egen.punkt])
        throw new UtdypningUtenPunkt(
          `Utdypningen for hele kravet og utdypningen for punktet «${egen.overskrift}» er to tekster for samme punkt.`
        );
      perPunkt[egen.punkt] = utdypning;
    }
    if (forbehold) {
      if (perPunkt[FORBEHOLDET])
        throw new UtdypningUtenPunkt(
          'Forbeholdet og utdypningen for punktet «Forbehold» er to tekster for samme punkt.'
        );
      perPunkt[FORBEHOLDET] = forbehold;
    }
    for (const p of brevpunkter)
      if (p.punkt !== undefined && utenBegrunnelse.includes(p.punkt) && perPunkt[p.punkt])
        throw new UtdypningUtenPunkt(
          p.punkt === AKSEPTFRISTEN
            ? 'Linjen med akseptfristen har ingen utdypning.'
            : `Punktet «${p.punkt === INNLEDNINGEN ? 'Innledningen' : p.overskrift}» i brevet har ingen begrunnelse.`
        );
    const punktene: Brevpunkt[] = [
      ...brevpunkter.filter((p) => p.punkt !== AKSEPTFRISTEN),
      ...[egen, forbehold ? FORBEHOLDSPUNKTET : undefined]
        .filter(
          (e): e is { punkt: string; overskrift: string } =>
            e !== undefined && !!perPunkt[e.punkt] && !brevpunkter.some((p) => p.punkt === e.punkt)
        )
        .map((e) => ({ punkt: e.punkt, overskrift: e.overskrift, avsnitt: [] as string[] })),
      ...brevpunkter.filter((p) => p.punkt === AKSEPTFRISTEN),
    ];
    for (const { punkt, overskrift: o, avsnitt: a, oversikt, unummerert } of punktene) {
      if (punkt === undefined)
        throw new KanIkkeUttrykkes(`et punkt i brevteksten for ${gjelder} har ikke noe navn`);
      const overskrift =
        o === null ? undefined : medHardeMellomrom(unummerert ? o : `${++nummer}. ${o}`);
      if (o !== null && !unummerert) nummerI.set(`${gjelder} ${punkt}`, nummer);
      const tekst = perPunkt[punkt];
      delete perPunkt[punkt];
      const oppbygning = oppbygningenIPunktet(a, oversikt?.rader);
      avsnitt.push({
        gjelder,
        punkt,
        ...(overskrift ? { overskrift } : {}),
        laast: oppbygning
          ? laastMedOppbygning({ overskrift, oppbygning })!
          : [...(overskrift ? [overskrift] : []), ...a.map(tekstenIPunktet)].join('\n\n'),
        ...(oppbygning ? { oppbygning } : {}),
        ...(tekst ? { utdypning: tekst } : {}),
        ...(oversikt ? { poster: oversikt.poster } : {}),
      });
    }
    const ukjent = Object.keys(perPunkt);
    if (ukjent.length)
      throw new UtdypningUtenPunkt(
        `Brevet har ikke ${ukjent.length > 1 ? 'punktene' : 'punktet'} utdypningen gjelder (${liste(ukjent.map((p) => `«${p}»`))}).`
      );
  };

  // LV-U34: «NS 8407» står bare første gang i brevet, også i kravene (#2857).
  const ns = { nevnt: false };
  for (const k of nytt.krav) {
    // LV-U4 punkt 2–3 og GR-U16. Kravet i sporet står i `BREVTEKST`. Innledningen tar ingen
    // begrunnelse (LV-U95), og heller ikke tabellen over beløpene (LV-U97 punkt 6).
    const tekst = brevtekstI(k.spor);
    const punktene = tekst.krav(k, t, regler).map((p) => ({
      ...p,
      avsnitt: p.beholdNs
        ? p.avsnitt
        : p.avsnitt.map((a) => (typeof a === 'string' ? utenGjentattNs(a, ns) : a)),
    }));
    leggPunkter(k.id, punktene, tekst.utdypningensPunkt, [INNLEDNINGEN, OVERSIKTEN]);
  }
  // LV-U34, LV-U72: svaret på forholdet står først, så lagene i de andre svarene bygger på det.
  const svarene = iBrevetsRekkefoelge(nytt.svar);
  const flere = svarene.length > 1;
  // LV-U82, OV-U32, OV-U33: avslaget av forholdet får «Prinsipalt» når et standpunkt i brevet står subsidiært til det.
  const forholdssvaret = svarene.find((s) => s.spor === 'forhold');
  const subsidiaertTilForholdet =
    !!forholdssvaret &&
    grunnerFraForholdet(forholdssvaret, forholdssvaret.beslutningsgrunnlag).length > 0 &&
    svarene.some(
      (s) =>
        erKravspor(s.spor) &&
        // V13 i brevform C: med lagene i teksten sier svaret på kravet selv at det er subsidiært.
        !lagITeksten(s, j) &&
        s.beslutningsgrunnlag.virkninger.some((v) => laget(v.virkning) !== null)
    );
  // «12 A» i #2337: punktet «Forholdet» fra et tidligere brev står bare i den første delen.
  let forholdetStaar = false;
  const forbeholdene: Forbeholdet[] = [];
  let omForholdet: OmForholdet | null = null;
  for (const s of svarene) {
    const { tekst, perPunkt } = forbeholdetISvaret(utdypninger.get(s.id));
    if (tekst) forbeholdene.push({ s, tekst });
    const setninger = forbeholdetForForholdet(s, t).join(' ');
    if (setninger) {
      if (omForholdet && omForholdet.setninger !== setninger)
        throw new KanIkkeUttrykkes('svarene i brevet har ulike forbehold om forholdet');
      omForholdet ??= { s, setninger };
    }
    const gjelder = svaretGjelder(s);
    const punktene = svarpunkter(s, t, regler, {
      ns,
      del: flere ? ORD.svardelen(gjelder.overskrift ?? gjelder.del) : null,
      subsidiaertTilForholdet,
      forholdetStaar,
      nummeretIForholdet: (punkt) =>
        forholdssvaret ? nummerI.get(`${forholdssvaret.id} ${punkt}`) : undefined,
    });
    forholdetStaar ||= punktene.some((p) => p.punkt === FORHOLDET);
    leggPunkter(s.id, punktene, undefined, UTEN_BEGRUNNELSE_I_SVARET, { utdypninger: perPunkt });
  }
  // U-6 i BF-37: ett nummerert punkt per varsel når brevet har flere.
  const flereVarsler = bareVarsler(nytt) && nytt.utsagn.length > 1;
  for (const u of nytt.utsagn)
    // GR-U34 punkt 6: henvisningen står i punktet «Forbehold» (`forbeholdetForForholdet`).
    if (u.art === 'henvisning_til_svar') continue;
    else if (flereVarsler && u.art === 'varsel')
      leggPunkter(u.id, [
        {
          punkt: VARSELPUNKTET,
          overskrift: ORD.varselnavn[uttrykkbar(u.hjemmel)],
          avsnitt: [utsagnstekst(u, t, regler)],
        },
      ]);
    else if (u.art === 'foresporsel') {
      // U-3 i BF-47: forespørselen og forbeholdet etter LV-U76 og LV-U77 i hvert sitt punkt.
      const forbeholdet = forbeholdetIForesporselen(t);
      leggPunkter(u.id, [
        {
          punkt: FORESPOERSELEN,
          overskrift: ORD.foresporselen.punkt,
          avsnitt: [utsagnstekst(u, t, regler)],
        },
        ...(forbeholdet.length
          ? [{ punkt: FORBEHOLDET, overskrift: ORD.forbehold, avsnitt: [forbeholdet.join(' ')] }]
          : []),
      ]);
    } else legg(u.id, utsagnstekst(u, t, regler));
  for (const o of nytt.opplysninger) legg(o.id, opplysningstekst(o, nytt.avsender, j));
  // LV-U81, GR-U34, 4 A i #2337. Linjen med vedleggene står etter, som i hvert brev (A4).
  // GR-U34 punkt 6 og LV-U3: henvisningen er et eget utsagn med sitt eget avsnitt i punktet.
  const henvisning = nytt.utsagn.find((u) => u.art === 'henvisning_til_svar');
  if (omForholdet && !forbeholdene.length && !henvisning) forbeholdene.push({ s: omForholdet.s });
  if (forbeholdene.length || henvisning) {
    const overskrift = medHardeMellomrom(`${++nummer}. ${FORBEHOLDSPUNKTET.overskrift}`);
    if (henvisning)
      avsnitt.push({
        gjelder: henvisning.id,
        punkt: FORBEHOLDET,
        overskrift,
        laast: [overskrift, omForholdet!.setninger].map(medHardeMellomrom).join('\n\n'),
      });
    forbeholdene.forEach(({ s, tekst }, i) => {
      const foerst =
        i === 0 && !henvisning ? [overskrift, ...(omForholdet ? [omForholdet.setninger] : [])] : [];
      // Med henvisningen foran har byggherrens forbehold alltid ledeteksten, så avsnittet har låst tekst.
      const ledetekst = tekst && (flere || henvisning) ? [forbeholdetFor(s, j)] : [];
      avsnitt.push({
        gjelder: s.id,
        punkt: FORBEHOLDET,
        ...(i === 0 && !henvisning ? { overskrift } : {}),
        laast: [...foerst, ...ledetekst].map(medHardeMellomrom).join('\n\n'),
        ...(tekst ? { utdypning: tekst } : {}),
      });
    });
  }
  return avsnitt;
}

function tekstenIPunktet(del: string | Avsnittsdel): string {
  return medHardeMellomrom(typeof del === 'string' ? del : tekstenIDelen(del));
}

function oppbygningenIPunktet(
  avsnitt: Brevpunkt['avsnitt'],
  rader: Oversikten['rader'] | undefined
): Avsnittsoppbygning | undefined {
  if (rader) return { art: 'tabell', rader: rader.map((rad) => rad.map(medHardeMellomrom)) };
  if (avsnitt.every((del) => typeof del === 'string')) return undefined;
  return {
    art: 'avsnitt',
    deler: avsnitt.map((del): Avsnittsdel => {
      if (typeof del === 'string') return { art: 'tekst', tekst: medHardeMellomrom(del) };
      if (del.art === 'tekst') return { ...del, tekst: medHardeMellomrom(del.tekst) };
      return del.fortsettelse ? { ...del, fortsettelse: medHardeMellomrom(del.fortsettelse) } : del;
    }),
  };
}

/** Teksten i punktet «Forbehold» for svaret `s` (LV-U81, KA-U87, GR-U34): byggherrens forbehold, eller ingen. */
interface Forbeholdet {
  s: Svar;
  tekst?: string;
}

/** Forbeholdet om forholdet etter GR-U34, med svaret det står for (LV-U81). */
interface OmForholdet {
  s: Svar;
  setninger: string;
}

/** Punktet for utdypningen for hele svaret, under den faste teksten etter GR-U34 (KA-U87 punkt 1). */
const FORBEHOLDSPUNKTET = { punkt: FORBEHOLDET, overskrift: ORD.forbehold } as const;

/**
 * Det svaret `s` i brevet gjelder, slik overskriften og forbeholdet nevner det (LV-U80, LV-U81),
 * og om avslaget av forholdet får «Prinsipalt» (LV-U82). «NS 8407» står bare første gang (LV-U34).
 */
interface Svardelen {
  ns: { nevnt: boolean };
  /** Overskriften på svaret når brevet svarer på flere krav, ellers `null` (LV-U80, LV-U34). */
  del: string | null;
  subsidiaertTilForholdet: boolean;
  /** Punktet «Forholdet» står alt i en tidligere del av brevet («12 A» i #2337). */
  forholdetStaar: boolean;
  /** Nummeret til punktet `punkt` i svaret på forholdet i samme brev (LV-U98 punkt 3). */
  nummeretIForholdet: (punkt: string) => number | undefined;
}

/**
 * Lagene står i teksten i svaret på kravet (LV-U98 punkt 4, V13 i brevform C). Svaret på et varsel
 * har lagslinjer (arbeidsvalget 07.12 i #2737).
 */
const lagITeksten = (s: Svar, j: Journalen) =>
  erSvarPaaVarselet(s, j) ? undefined : brevtekstI(s.spor).lagITeksten;

/** Et standpunkt i et punkt i svaret, med laget, posten og innsigelsen det er (LV-U78, LV-U34, OV-U32, LV-U79). */
interface Svarledd {
  punkt: string;
  plass: number | null;
  post?: PostenISvaret;
  vilkaar: Vilkaar | null;
  tekst: string;
}

/**
 * Byggherrens svar i punkter (LV-U34, LV-U72, LV-U78): innledningen, punktene i sporet med en
 * lagslinje ved hvert standpunkt med etikett, og tabellen etter OV-U73. Begrunnelsen står som
 * utdypningen under punktet (KA-U46, designdelen). Punktet har et fast navn etter temaet, og
 * kravposten sin betegnelse (KA-U53), fordi skjemaet ikke kjenner standpunktenes id før brevet
 * skrives. Forbeholdet står sist i brevet (LV-U81, `lagBrevtekst`).
 */
function svarpunkter(s: Svar, t: Tekst, regler: Regelsett, nr: Svardelen): Brevpunkt[] {
  const { j } = t;
  // VS-U79: svaret på et varsel som står alene har `gjelder` lik varselet.
  if (j.element(s.gjelder).art === 'utsagn') return svarpunkterPaaVarselet(s, t, nr);
  const krav = j.krav(s.gjelder);
  const sporet = brevtekstI(s.spor);
  const iTeksten = lagITeksten(s, j);
  // LV-U98 punkt 4, MM-U2: med lagene i teksten sier brevet ikke hvilken innsigelse fra et tidligere
  // svar laget forutsetter. Et svar på kravet fra løsningen som ikke sier noe om varselet der
  // innsigelsen står, avvises (VS-U80), og et brev lagt til har ingen brevtekst. Svaret bare på
  // varselet har lagslinjene som før.
  if (iTeksten && s.beslutningsgrunnlag.innsigelser_lest_med.length)
    throw new KanIkkeUttrykkes(
      'svaret leses med en innsigelse fra et tidligere svar, som brevet ikke nevner'
    );
  const fra = forholdetsLag(s, t, nr, iTeksten);
  const ledd: Svarledd[] = [...fra.ledd];
  const beloepene: Lagbeloep[] = [];
  /** Beløpene i tabellen, som også er standpunkter lagsetningen gjelder (LV-U85 punkt 2). */
  const iTabellen: Pick<Svarledd, 'plass' | 'post'>[] = [];
  const plassen = plassenI(s, fra.forskyvning);
  for (const p of s.standpunkter) {
    const plass = plassen(p.id);
    // LV-U97 punkt 3: beløpet står i tabellen, ikke i en setning. KA-U72: et beløp uten
    // `godkjent` (tilbudet er ikke akseptert) står ikke i brevet.
    if (p.art === 'beloep') {
      if (p.godkjent !== undefined) {
        beloepene.push({ post: punktetFor(p, sporet, krav), plass });
        iTabellen.push({ plass, post: sporet.posten?.(p) });
      }
      continue;
    }
    // V14 i brevform C: «videre» og «uansett» når en innsigelse foran gjør standpunktet subsidiært.
    const videre = iTeksten ? plass !== null && plass > 1 : null;
    const tekst =
      p.art === 'rettidighet'
        ? rettidighetstekst(p, krav, j, sporet, t, videre)
        : standpunkttekst(p, s, krav, j);
    if (tekst === null) continue;
    const punkt = punktetFor(p, sporet, krav);
    const post = sporet.posten?.(p);
    ledd.push({
      punkt,
      plass,
      post,
      vilkaar: sporet.vilkaaret(p, krav),
      tekst: stor(tekst),
    });
    // LV-U78, LV-U34, OV-U32: beløpet etter begrensningen etter § 34.1.3 står i samme avsnitt som innsigelsen.
    if (p.art === 'rettidighet' && p.hjemmel === '34.1.3' && !p.iTide) {
      // OV-U106: uten fast sum er begrensningen uten beløp, og innsigelsen sier alt. LV-U97
      // punkt 3: beløpet etter begrensningen står i tabellen.
      if (p.begrenset !== undefined) beloepene.push({ post: 'produktivitet', plass });
      // Designdelen i VS-U86, U-9 i BF-48: TEs siste opplysning om kunnskapsdatoen før svaret,
      // etter beløpet, så «etter dette» viser til innsigelsen (LV-U78).
      const kunnskapsdato = t.saken.sisteKunnskapsdato;
      if (kunnskapsdato)
        ledd.push({
          punkt: 'produktivitet',
          plass,
          post,
          vilkaar: null,
          tekst: kunnskapsdatoTekst(kunnskapsdato.dato),
        });
    }
  }
  // OV-U73: tabellen har lagene i sporet, og overskriften laget i svaret. LV-U85, designdelen:
  // laget har ingen etikett når svaret har bare ett lag.
  const iSporet = (plass: number | null) => (plass === null ? null : plass - fra.forskyvning);
  const ettLag = ![...ledd, ...beloepene].some((l) => l.plass !== null && l.plass > 1);
  // VS-U96 punkt 38: svaret bare på varselet har ingen utregning og ingen tabell.
  const oversikten = s.bareVarselet
    ? null
    : (sporet.oversikt?.(
        krav,
        beloepene.map((b) => ({ ...b, plass: iSporet(b.plass) })),
        s.utregning,
        s.standpunkter,
        (lag) => (ettLag ? null : etikett(lag + fra.forskyvning)),
        (standpunkt) => iSporet(plassen(standpunkt))
      ) ?? null);
  return punkteneISvaret(s, nr, {
    ledd,
    fra,
    temaene: sporet.temaer(krav, t, regler),
    utenLagFoerst: sporet.punkteneUtenLagFoerst === true,
    innledning: innledningen(s, krav, t),
    oversikten,
    lagITeksten: iTeksten
      ? {
          postnavn: (post) =>
            post === undefined
              ? null
              : post === null
                ? iTeksten.saerskiltPost
                : kravpostenI(krav, post).betegnelse,
          iTabellen,
        }
      : null,
  });
}

/** Plassen standpunktet har i svaret: laget i sporet, etter lagene forholdet opptar (OV-U32). */
function plassenI(s: Svar, forskyvning: number): (standpunkt: string) => number | null {
  const virkning = new Map(s.beslutningsgrunnlag.virkninger.map((v) => [v.standpunkt, v.virkning]));
  return (standpunkt) => {
    const lag = laget(virkning.get(standpunkt)!);
    return lag === null ? null : lag + forskyvning;
  };
}

/**
 * Punktene i byggherrens svar etter LV-U34, LV-U72 og LV-U78, med standpunktene `ledd` i
 * temaene: innledningen, ett punkt per tema med en lagslinje ved hvert standpunkt med etikett,
 * tabellen etter OV-U73 og akseptfristen sist.
 */
function punkteneISvaret(
  s: Svar,
  nr: Svardelen,
  {
    ledd,
    fra,
    temaene,
    utenLagFoerst = false,
    innledning,
    oversikten,
    lagITeksten = null,
  }: {
    ledd: Svarledd[];
    fra: ReturnType<typeof forholdetsLag>;
    temaene: Tema[];
    utenLagFoerst?: boolean;
    innledning: string;
    oversikten: Oversikten | null;
    /** Lagene står i teksten (V13 i brevform C): navnet på posten, eller `null` for hele kravet. */
    lagITeksten?: {
      postnavn: (post: PostenISvaret) => string | null;
      iTabellen: Pick<Svarledd, 'plass' | 'post'>[];
    } | null;
  }
): Brevpunkt[] {
  const ordnet =
    ledd.some((l) => l.plass !== null && l.plass > 1) ||
    (s.spor === 'forhold' && nr.subsidiaertTilForholdet);

  // MM-U2: et standpunkt uten et tema i svaret avvises, i stedet for å falle ut av brevet.
  const utenTema = ledd.find((l) => !temaene.some((tema) => tema.punkt === l.punkt));
  if (utenTema)
    throw new KanIkkeUttrykkes(
      `standpunktet i punktet ${utenTema.punkt} har ikke noe tema i svaret`
    );
  const iBrevet = temaene.filter((tema) => ledd.some((l) => l.punkt === tema.punkt));
  const punkter: Tema[] = utenLagFoerst ? medPunkteneUtenLagFoerst(iBrevet, ledd) : iBrevet;
  if (oversikten) punkter.push({ punkt: OVERSIKTEN, overskrift: ORD.oversikt });

  // LV-U79, LV-U34: lagslinjen nevner innsigelsene i det nærmeste laget foran som rammer standpunktet.
  const vilkaarI = (lag: number): Vilkaar[] => [
    ...(fra.vilkaar.get(lag) ?? []),
    ...ledd.flatMap((l) => (l.vilkaar && l.plass === lag ? [l.vilkaar] : [])),
  ];
  const lagslinje = (plass: number, post: PostenISvaret): Avsnittsdel => {
    const linje = { art: 'lagslinje', etikett: stor(etikett(plass)) } as const;
    for (let lag = plass - 1; lag >= 1; lag--) {
      const [foerste, ...resten] = new Set(
        vilkaarI(lag).flatMap((v) => (v.rammer(post) ? [v.navn] : []))
      );
      if (foerste !== undefined)
        return {
          ...linje,
          fortsettelse: `, ${vilkaaretILagslinjen([foerste, ...resten], plass > 2)}`,
        };
    }
    return linje;
  };

  // LV-U98 punkt 4, LV-U85 punkt 2: setningen etter innsigelsen om standpunktene den gjør
  // subsidiære, med posten når innsigelsen ikke rammer hele kravet (OV-U117).
  const iSporet = ledd.filter((l) => l.punkt !== FORHOLDET);
  const alle = [...iSporet, ...(lagITeksten?.iTabellen ?? [])];
  const lagsetning = (innsigelsen: Svarledd): string | null => {
    const { vilkaar: v, plass: fra } = innsigelsen;
    if (!v || fra === null || innsigelsen.punkt === FORHOLDET || !lagITeksten) return null;
    const l = alle.filter((x) => x.plass !== null && x.plass > fra && v.rammer(x.post));
    if (!l.length) return null;
    const poster = [...new Set(l.map((x) => lagITeksten.postnavn(x.post)))];
    const til =
      alle.every((x) => v.rammer(x.post)) || poster.includes(null)
        ? null
        : liste(poster.filter((x): x is string => x !== null));
    const lag = Math.min(...l.map((x) => x.plass!));
    return ORD.lagsetning(til, til === null || l.length > 1, lag, true);
  };

  const brevpunkter: Brevpunkt[] = [
    {
      punkt: INNLEDNINGEN,
      overskrift: nr.del,
      unummerert: true,
      avsnitt: [innledning, ...(fra.innledning ? [fra.innledning] : [])].map((a) =>
        utenGjentattNs(a, nr.ns)
      ),
    },
  ];
  for (const p of punkter) {
    const avsnitt: Brevpunkt['avsnitt'] = [];
    if (p.punkt !== OVERSIKTEN) {
      // OV-U32: et upåvirket standpunkt står uten etikett, så det står foran lagene i punktet.
      const iPunktet = ledd
        .filter((l) => l.punkt === p.punkt)
        .sort((a, b) => (a.plass ?? 0) - (b.plass ?? 0));
      let forrige: number | null | undefined;
      // V13: lagsetningen står etter det siste standpunktet i laget i punktet.
      let venter: string[] = [];
      const etter = () => {
        if (venter.length) avsnitt.push([avsnitt.pop(), ...venter].join(' '));
        venter = [];
      };
      for (const l of iPunktet) {
        const tekst = utenGjentattNs(l.tekst, nr.ns);
        if (!lagITeksten && ordnet && l.plass !== null && l.plass !== forrige)
          avsnitt.push(lagslinje(l.plass, l.post), tekst);
        else if (forrige !== undefined && l.plass === forrige)
          avsnitt.push(`${avsnitt.pop()} ${tekst}`);
        else {
          etter();
          avsnitt.push(tekst);
        }
        const setningen = lagsetning(l);
        if (setningen) venter.push(setningen);
        forrige = l.plass;
      }
      etter();
    }
    brevpunkter.push({
      punkt: p.punkt,
      overskrift: p.overskrift,
      avsnitt,
      ...(p.punkt === OVERSIKTEN && oversikten ? { oversikt: oversikten } : {}),
    });
  }
  brevpunkter.push(...akseptfristpunktet(s));
  return brevpunkter;
}

/**
 * Forholdets punkt, så punktene der hvert standpunkt er uten lag, og så de andre, hver gruppe i
 * temaenes rekkefølge (LV-U89, LV-U85 punkt 1 og 2).
 */
function medPunkteneUtenLagFoerst(punkter: Tema[], ledd: Svarledd[]): Tema[] {
  const utenLag = (tema: Tema) =>
    tema.punkt !== FORHOLDET && ledd.every((l) => l.punkt !== tema.punkt || l.plass === null);
  return [
    ...punkter.filter((tema) => tema.punkt === FORHOLDET),
    ...punkter.filter(utenLag),
    ...punkter.filter((tema) => tema.punkt !== FORHOLDET && !utenLag(tema)),
  ];
}

/** Temaene i svaret på et varsel som står alene (VS-U96 punkt 30–32). */
const TEMAENE_I_SVARET_PAA_VARSELET: Tema[] = (
  [FORHOLDET, '34.1.2', '34.1.3', '34.3.3', '34.4', '33.4', 'justering'] as const
).map((punkt) => ({ punkt, overskrift: ORD.temaetIVarselsvaret[punkt] }));

/**
 * Byggherrens svar på et varsel som står alene (VS-U96 punkt 30–32, VS-U79), i
 * punkter som svaret på kravet (LV-U34). Innsigelsen etter § 34.3.3 står prinsipalt og justeringen
 * subsidiært, med lagene i beslutningsgrunnlaget (VS-U4), etter lagene svaret på forholdet opptar
 * (OV-U32). Svaret har ingen kravposter, beløp eller tabell.
 */
function svarpunkterPaaVarselet(s: Svar, t: Tekst, nr: Svardelen): Brevpunkt[] {
  const { j } = t;
  const hjemmel = varselhjemmel(s.gjelder, j);
  if (!erSvarbarVarselhjemmel(hjemmel))
    throw new KanIkkeUttrykkes(
      `svaret gjelder et varsel etter § ${hjemmel}, som ikke besvares alene`
    );
  const fra = forholdetsLag(s, t, nr);
  const plassen = plassenI(s, fra.forskyvning);
  const ledd: Svarledd[] = [
    ...fra.ledd,
    ...s.standpunkter.flatMap((p): Svarledd[] => {
      if (p.art === 'rettidighet') {
        const tekst = erKravpostvarselhjemmel(p.hjemmel)
          ? varseltekstPaaVarselet(p, t)
          : rettidighetIVarselet(p, s, t);
        return tekst === null
          ? []
          : [
              {
                punkt: p.hjemmel,
                plass: plassen(p.id),
                vilkaar: p.iTide ? null : helt(INNSIGELSEN_MOT.varselet(p.hjemmel)),
                tekst: stor(tekst),
              },
            ];
      }
      if (p.art === 'justering')
        return [
          {
            punkt: 'justering',
            plass: plassen(p.id),
            vilkaar: null,
            tekst: stor(justeringstekst(p.godtar, null)),
          },
        ];
      throw new KanIkkeUttrykkes(`standpunktet ${p.art} har ikke noe punkt i svaret på varselet`);
    }),
  ];
  return punkteneISvaret(s, nr, {
    ledd,
    fra,
    temaene: TEMAENE_I_SVARET_PAA_VARSELET,
    innledning: `${ORD.svarerPaa(beskriv(s.gjelder, j))}${forrigeSvar(s, j)}`,
    oversikten: null,
  });
}

/**
 * VS-U96 punkt 32 og 33: standpunktet i svaret på varselet etter § 33.4, § 34.1.2 eller § 34.1.3
 * som står alene. Svaret erstatter det forrige svaret på varselet. Innsigelsen fra et tidligere svar
 * bevares med brevet den først ble gjort gjeldende i (`innsigelsenFoer`), og svaret gjentar den
 * eller gir den opp uttrykkelig (punkt 6 og 10). Ordlyden følger `rettidighetstekst` for svaret på
 * kravet. «I tide» uten påberopelse før står ikke i brevet, og gir `null` (VS-U108, VS-U110).
 */
function rettidighetIVarselet(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  s: Svar,
  t: Pick<Tekst, 'j' | 'saken' | 'nytt'>
): string | null {
  const dokument = innsigelsenFoer(p, t);
  const foerst = dokument && t.j.brevet(dokument);
  if (p.iTide) return foerst ? ORD.girOpp(foerst, ORD.varselet) : null;
  return forSentMedFoelgen(
    brevtekstI(s.spor),
    ORD.varselet,
    p.hjemmel,
    foerst ? ORD.jfInnsigelsen(foerst) : ''
  );
}

/**
 * «Byggherren gjør gjeldende at `om` kom for sent», med henvisningen `jf` og følgen sporet gir for
 * bestemmelsen (`Sporsbrevtekst.foelgenAvSentVarsel`, #1905 punkt 7).
 */
function forSentMedFoelgen(
  sporet: Sporsbrevtekst,
  om: string,
  hjemmel: Hjemmel,
  jf: string,
  kom = ORD.komForSent,
  iTeksten?: HjemmelenSist
): string {
  const foelgen = sporet.foelgenAvSentVarsel?.[hjemmel]?.(ORD.derfor(iTeksten?.videre ?? false));
  return ORD.forSent(om, kom, jf, foelgen, iTeksten?.hjemmel, iTeksten?.videre);
}

/**
 * Standpunktet om rettidighet i svaret på kravet med lagene i teksten (V8 og V13 i brevform C):
 * hjemmelen i parentes sist, og «videre» når standpunktet er subsidiært.
 */
interface HjemmelenSist {
  hjemmel: string;
  videre: boolean;
}

/**
 * HF-U23 punkt 2, LV-U2, LV-U3: brevet meddeler akseptfristen med datoen, sist i svaret og uten
 * å si hva den betyr (punkt 5). Ordlyden er arbeidsvalget 14.11 i #502. Punktet «Forbehold» står
 * etter, sist i brevet (LV-U81, ordvalg 6 i #2337).
 */
const akseptfristpunktet = (s: Svar): Brevpunkt[] =>
  s.akseptfrist === null
    ? []
    : [
        {
          punkt: AKSEPTFRISTEN,
          overskrift: null,
          avsnitt: [ORD.akseptfrist(norskDato(s.akseptfrist))],
        },
      ];

/**
 * LV-U34: «NS 8407» står bare første gang i brevet, i svarene og i kravene (#2857). En henvisning
 * til et punkt med bare ett nummer har alltid «NS 8407» foran (LV-U40).
 */
function utenGjentattNs(tekst: string, ns: { nevnt: boolean }): string {
  // Et navn i «» er partens eget og står som det er (#2857).
  return tekst
    .split(/(«[^»]*»)/)
    .map((del) =>
      del.startsWith('«')
        ? del
        : del.replace(/NS 8407 punkt (\d+(?:\.\d+)*)/g, (hele, punkt: string) => {
            if (!ns.nevnt || !punkt.includes('.')) {
              ns.nevnt = true;
              return hele;
            }
            return `punkt ${punkt}`;
          })
    )
    .join('');
}

/** Innledningen i svaret (LV-U34, LV-U41), med setningene om byggherrens forrige svar (LV-U73). */
function innledningen(s: Svar, krav: Krav, { j, saken }: Tekst): string {
  const sporet = brevtekstI(s.spor);
  const varslene = s.bareVarselet ? varseleneISvaret(s, saken) : [];
  // VS-U96 punkt 39: brevet sier at byggherren ikke har tatt stilling til kravet. VS-U113: og
  // brevet varselet for kravposten ble gitt i, når det er et annet. Ordlyden er design.
  const innledning = !s.bareVarselet
    ? sporet.innledning(krav, { j })
    : varslene.every((v) => v.krav === krav.id)
      ? ORD.bareVarselet(sporet.kravetOm!, j.brevet(krav.dokument))
      : ORD.bareVarseletGittI(
          varslene.map((v) => [
            v.betegnelse,
            v.krav === krav.id ? null : j.brevet(j.dokumentMed(v.krav)!.id),
          ]),
          sporet.kravetOm!,
          j.brevet(krav.dokument)
        );
  return `${innledning}${forrigeSvar(s, j)}`;
}

/** VS-U113: kravpostene svaret bare på varselet tar stilling til, med kravet varselet ble gitt i. */
const varseleneISvaret = (s: Svar, saken: Saken) => [
  ...new Map(
    s.standpunkter.flatMap((p) => {
      // VS-U110: svaret kan ha bare standpunktet til justeringen for posten.
      if (p.art !== 'rettidighet' && p.art !== 'justering') return [];
      const v = saken.varseletISvaret[p.gjelder];
      return v
        ? [
            [
              p.gjelder,
              { ...v, hjemmel: p.art === 'rettidighet' ? p.hjemmel : ('34.3.3' as const) },
            ] as const,
          ]
        : [];
    })
  ).values(),
];

/** LV-U73: setningene om byggherrens forrige svar, med mellomrom foran, eller ingenting. */
const forrigeSvar = (s: Svar, j: Journalen): string =>
  s.erstatter ? ORD.forrigeSvar(j.brevet(j.svar(s.erstatter).dokument)) : '';

/** Punktet standpunktet står i (LV-U34): punktet i sporet, eller bestemmelsen for rettidigheten. */
function punktetFor(p: Standpunkt, sporet: Sporsbrevtekst, krav: Krav): string {
  const punkt = sporet.punktet(p, krav);
  if (punkt !== undefined) return punkt;
  if (p.art === 'rettidighet') return p.hjemmel;
  throw new KanIkkeUttrykkes(`standpunktet ${p.art} har ikke noe punkt i svaret`);
}

/** Navnet på innsigelsen fra svaret på forholdet i lagslinjen (LV-U79, LV-U34). */
const GRUNNEN_I_LAGSLINJEN: Record<Subsidiaergrunn, string> = {
  prekludert: INNSIGELSEN_MOT.varselet('32.2'),
  avslaatt: INNSIGELSEN_MOT.forholdet,
};

/**
 * OV-U32 og LV-U34: et avslått eller prekludert forhold står først, og lagene i sporet flyttes
 * ned med antallet lag det opptar, ett for preklusjonen etter § 32.2 og ett for avslaget. Står
 * svaret på forholdet i samme brev, nevner lagslinjene innsigelsene i det (`vilkaar`, LV-U79).
 * Står det i et tidligere brev, har svaret et eget punkt «Forholdet» med det byggherren sa der,
 * med mindre punktet alt står i brevet (`staar`, «12 A» i #2337). Med lagene i teksten sier svaret
 * at det ikke er grunnlag for kravet når forholdet er avslått, og at standpunktene er subsidiære
 * (LV-U98 punkt 3 og 4), i punktet «Forholdet» eller, med svaret i samme brev, under innledningen.
 */
function forholdetsLag(
  s: Svar,
  { j, saken, nytt }: Pick<Tekst, 'j' | 'saken' | 'nytt'>,
  {
    forholdetStaar: staar,
    nummeretIForholdet,
  }: Pick<Svardelen, 'forholdetStaar' | 'nummeretIForholdet'>,
  lagITeksten?: { ikkeGrunnlag: string }
): {
  forskyvning: number;
  ledd: Svarledd[];
  vilkaar: Map<number, Vilkaar[]>;
  innledning: string | null;
} {
  const ingen = { forskyvning: 0, ledd: [], vilkaar: new Map(), innledning: null };
  if (!erKravspor(s.spor)) return ingen;
  const g = svaretPaaForholdet({ j, saken, nytt });
  if (!g) return ingen;
  const grunner = grunnerFraForholdet(g, g.beslutningsgrunnlag);
  const setningen = (grunn: Subsidiaergrunn, brevet: string) =>
    ORD.forholdetIEtTidligereBrev[grunn === 'prekludert' ? 'prekludert' : avslaget(g, j)](brevet);
  // LV-U98 punkt 3 og 4: følgen av avslaget, og at standpunktene nedenfor er subsidiære.
  const foelgen = (iTeksten: { ikkeGrunnlag: string }) => [
    ...(grunner.includes('avslaatt') ? [iTeksten.ikkeGrunnlag] : []),
    ORD.lagsetning(null, true, grunner.length + 1, false),
  ];
  if (nytt.id === g.dokument || staar) {
    const punktet = (grunn: Subsidiaergrunn) => {
      const standpunktet = g.standpunkter.find((p) =>
        grunn === 'prekludert'
          ? p.art === 'rettidighet' && p.hjemmel === '32.2'
          : p.art === 'forhold'
      );
      const nummer =
        standpunktet &&
        nummeretIForholdet(punktetFor(standpunktet, brevtekstI('forhold'), j.krav(g.gjelder)));
      if (nummer === undefined)
        throw new KanIkkeUttrykkes(`svaret på forholdet i brevet har ikke punktet for ${grunn}`);
      return ORD.punktetOvenfor(nummer);
    };
    return {
      forskyvning: grunner.length,
      ledd: [],
      vilkaar: new Map(grunner.map((grunn, i) => [i + 1, [helt(GRUNNEN_I_LAGSLINJEN[grunn])]])),
      innledning:
        lagITeksten && grunner.length && nytt.id === g.dokument
          ? [
              ...grunner.map((grunn) => setningen(grunn, punktet(grunn))),
              ...foelgen(lagITeksten),
            ].join(' ')
          : null,
    };
  }
  const brevet = j.brevet(g.dokument);
  if (lagITeksten && grunner.length)
    return {
      forskyvning: grunner.length,
      ledd: [
        {
          punkt: FORHOLDET,
          plass: 1,
          vilkaar: null,
          tekst: [
            ...grunner.map((grunn) => setningen(grunn, brevet)),
            ...foelgen(lagITeksten),
          ].join(' '),
        },
      ],
      vilkaar: new Map(),
      innledning: null,
    };
  const ledd: Svarledd[] = grunner.map((grunn, i) => ({
    punkt: FORHOLDET,
    plass: i + 1,
    vilkaar: helt(GRUNNEN_I_LAGSLINJEN[grunn]),
    tekst: setningen(grunn, brevet),
  }));
  return { forskyvning: grunner.length, ledd, vilkaar: new Map(), innledning: null };
}

/** En innsigelse forespørselen fastholder, med ordene i den ordinære formen. */
type Fastholdt = Fastholdelse & { hva: string };

/**
 * LV-U76 og LV-U77: innsigelsene byggherren fastholder i forespørselen etter § 33.6.2, i
 * rekkefølgen etter OV-U32: preklusjonen etter § 32.2, avslaget av forholdet og påberopelsen etter
 * § 33.4 (LV-U84 punkt 18). Bare en
 * påberopelse i et svar er en innsigelse forespørselen fastholder (LV-U84 punkt 18, VS-U89).
 * Preklusjonen er byggherrens siste standpunkt etter § 32.2 i et svar på forholdet, også på en
 * tidligere påberopelsesversjon, fordi varselet er det samme i hver versjon (arbeidsvalget 15.10 i
 * #500). Den viser til varselet (VS-U86 punkt 10) og til brevet der byggherren gjorde den
 * gjeldende (LV-U4 punkt 5). En innsigelse byggherren har gitt opp, er ikke med. Et ubesvart
 * forhold er GR-U34, og avslaget leses bare av svaret på gjeldende versjon. Påberopelsen etter
 * § 33.4 står sist, og bare i svaret på varselet som står alene, fordi forespørselen ikke sendes
 * etter et krav med dager (VS-U19, VS-U96 punkt 34).
 */
function innsigelseneIForesporselen(t: Tekst): Fastholdt[] {
  const { j, nytt, saken } = t;
  let preklusjonen: { gjelder: string; dokument: string; id: string } | null = null;
  // VS-U96 punkt 34: påberopelsen etter § 33.4 i svaret på varselet som står alene, med brevet den
  // først ble gjort gjeldende i (punkt 6).
  let etter334: { gjelder: string; dokument: string; id: string } | null = null;
  for (const d of j.dokumenter) {
    if (d.avsender !== nytt.avsender || d.id === nytt.id) continue;
    for (const svar of d.svar) {
      if (saken.utenVirkning.includes(svar.id)) continue;
      for (const p of svar.standpunkter) {
        if (p.art !== 'rettidighet') continue;
        if (svar.spor === 'forhold' && p.hjemmel === '32.2')
          preklusjonen = p.iTide ? null : { gjelder: p.gjelder, dokument: d.id, id: p.id };
        if (svar.spor === 'frist' && p.hjemmel === '33.4' && erSvarPaaVarselet(svar, j))
          etter334 = p.iTide
            ? null
            : (etter334 ?? { gjelder: p.gjelder, dokument: d.id, id: p.id });
      }
    }
  }
  const ut: Fastholdt[] = [];
  if (preklusjonen)
    ut.push({
      hva: ORD.foresporselen.sentVarsel(
        varseletISvaret('32.2'),
        j.brevet(j.dokumentetTil(preklusjonen.gjelder)),
        j.brevet(preklusjonen.dokument)
      ),
      standpunkt: preklusjonen.id,
      varsel: { id: preklusjonen.gjelder, hjemmel: '32.2' },
    });

  const g = svaretPaaForholdet(t);
  if (g && grunnerFraForholdet(g, g.beslutningsgrunnlag).includes('avslaatt')) {
    // MM-U50, LV-U41: det byggherren sa i svaret, med de samme ordene som i svarene (`forholdetsLag`).
    ut.push({
      hva: ORD.foresporselen.jfSvaret(
        ORD.foresporselen.avslaget[avslaget(g, j)],
        j.brevet(g.dokument)
      ),
      standpunkt: g.id,
      avslaget: avslaget(g, j),
    });
  }
  if (etter334)
    ut.push({
      hva: ORD.foresporselen.sentVarsel(
        varseletISvaret('33.4'),
        j.brevet(j.dokumentetTil(etter334.gjelder)),
        j.brevet(etter334.dokument)
      ),
      standpunkt: etter334.id,
      varsel: { id: etter334.gjelder, hjemmel: '33.4' },
    });
  return ut;
}

/** Forbeholdet i forespørselen etter § 33.6.2 (LV-U76, LV-U77), eller tomt uten innsigelser. */
function forbeholdetIForesporselen(t: Tekst): string[] {
  const innsigelser = innsigelseneIForesporselen(t).map((i) => i.hva);
  if (!innsigelser.length) return [];
  return [
    ...innsigelser.map((hva, i) => ORD.foresporselen.fastholder(i + 1, hva)),
    ORD.foresporselen.sendesForTilfellet(innsigelser.length > 1),
  ];
}

/**
 * LV-U49: varslene forbeholdet i en forespørsel etter § 33.6.2 i `nytt` sier kom for sent, som
 * brevet bestrider. `lagDeresRef` tar brevene de står i.
 */
export function forbeholdetBestrider(
  nytt: Dokument,
  foer: Domenehendelse[],
  saken: Saken
): string[] {
  if (!nytt.utsagn.some((u) => u.art === 'foresporsel')) return [];
  const t: Tekst = { j: new Journalen(foer, nytt), saken, nytt, sak: '' };
  return innsigelseneIForesporselen(t).flatMap((i) => (i.varsel ? [i.varsel.id] : []));
}

/**
 * GR-U34 punkt 3–5 med GR-U33 og GR-U43: forbeholdet når byggherren svarer på vederlaget uten å ha svart
 * på gjeldende versjon av forholdet, i brevet eller før det, og forholdet ikke er avklart ved
 * frafall (GR-U23). Det står under «Forbehold» sist i svaret og er ikke et lag.
 */
function forbeholdetForForholdet(s: Svar, { j, saken, nytt }: Tekst): string[] {
  const henvisning = nytt.utsagn.find((u) => u.art === 'henvisning_til_svar');
  if (!forholdetErUbesvart(s, { saken, nytt })) {
    if (henvisning)
      throw new KanIkkeUttrykkes('henvisningen står i et brev der forholdet er besvart');
    return [];
  }
  if (!s.paaberopelse) throw new KanIkkeUttrykkes(`${s.id} viser ikke til påberopelsen`);
  if (!henvisning) return [...ORD.forbeholdetForForholdet];
  const paaberopelse = j.krav(s.paaberopelse);
  const omtalt = [paaberopelsenAvForholdet(paaberopelse), j.brevet(paaberopelse.dokument)] as const;
  // GR-U34 punkt 6–7: henvisningen gjelder versjonen svaret gjelder.
  if (henvisning.gjelder !== paaberopelse.id)
    throw new KanIkkeUttrykkes('henvisningen gjelder en annen versjon av påberopelsen enn svaret');
  return ORD.henvisningTilSvaret(
    ...omtalt,
    'korrespondanse' in henvisning
      ? j.brevet(henvisning.korrespondanse)
      : OMTALEN.oppgitt(henvisning.dokumenttype, norskDato(henvisning.dato))
  );
}

/** Rettidigheten i sporet som ikke gjelder et varsel (`Sporsbrevtekst.rettidighetUtenVarsel`). */
const utenVarsel = (p: Extract<Standpunkt, { art: 'rettidighet' }>, sporet: Sporsbrevtekst) =>
  sporet.rettidighetUtenVarsel?.[p.hjemmel];

/** Varselet et standpunkt om rettidighet i svaret gjelder (LV-U34). */
function varseletISvaret(hjemmel: Hjemmel): string {
  const spor = hjemmel === '33.6.2' ? 'frist' : VARSELSPOR[hjemmel];
  const omtale = brevtekstI(spor).varseletISvaret[hjemmel];
  if (!omtale) throw new KanIkkeUttrykkes(`rettidigheten etter § ${hjemmel} har ingen brevtekst`);
  return omtale;
}

/**
 * Standpunktet om rettidighet i svaret (LV-U4 punkt 5, OV-U28,
 * KA-U64), med partene skrevet fullt ut (`docs/sprak.md`) og «punkt» (LV-U39), eller `null` når
 * standpunktet ikke står i brevet (VS-U108). Beløpet etter begrensningen etter § 34.1.3 står under
 * punktet for posten (LV-U34).
 */
function rettidighetstekst(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  krav: Krav,
  j: Journalen,
  sporet: Sporsbrevtekst,
  { saken, nytt }: Pick<Tekst, 'saken' | 'nytt'>,
  videre: boolean | null = null
): string | null {
  if (utelates(p, { saken, nytt })) return null;
  // V8 i brevform C: med lagene i teksten står hjemmelen sist i parentes.
  const sist = videre === null ? undefined : sporet.varseletOgHjemmelen?.[p.hjemmel];
  const iTeksten = sist && videre !== null ? { hjemmel: sist.hjemmel, videre } : undefined;
  if (erKravpostvarselhjemmel(p.hjemmel)) {
    const { betegnelse } = kravpostenI(krav, p.gjelder);
    return varseltekst(
      p,
      ORD.forPosten(sist?.varselet ?? varseletISvaret(p.hjemmel), betegnelse),
      betegnelse,
      { j, saken, nytt },
      iTeksten
    );
  }
  // Innsigelsen fra et tidligere svar i sporet, som svaret viser til (#1905 punkt 7).
  const foer = innsigelsenFoer(p, { saken, nytt });
  const brevet = foer ? j.brevet(foer) : null;
  const gjelder = utenVarsel(p, sporet)?.(p.gjelder, j) ?? p.gjelder;
  const annet = sporet.annetVarsel?.(p, j);
  const annetVarsel = annet ? omtalenAvVarselet(annet.hjemmel, annet.arbeid) : null;
  const dokumentet = j.dokumentetTil(gjelder);
  const omVarselet = ORD.omVarselet(
    sist?.varselet ?? varseletISvaret(p.hjemmel),
    annetVarsel,
    // V2 i brevform C: varselet i kravet innledningen viser til, står uten brevet.
    sist && dokumentet === krav.dokument ? ORD.iKravet : j.brevet(dokumentet)
  );
  if (!p.iTide)
    return forSentMedFoelgen(
      sporet,
      omVarselet,
      p.hjemmel,
      brevet ? ORD.jfInnsigelsen(brevet) : '',
      undefined,
      iTeksten
    );
  if (brevet) return ORD.girOpp(brevet, omVarselet, sist?.hjemmel);
  return ORD.gjoerIkkeGjeldende(omVarselet, sist?.hjemmel);
}

/**
 * VS-U108 for et svar som ikke er skrevet ennå: om standpunktet om rettidighet `p` i et svar i sporet
 * `spor` står i brevet, med innsigelsene fra svarene før (`Saken.innsigelseneFoer`, #2736). `utelates`
 * leser bare innsigelsene i saken og sporet til svaret med `p`.
 */
export function rettidighetenStaarIBrevet(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  spor: Spor,
  innsigelseneFoer: Saken['innsigelseneFoer']
): boolean {
  return !utelates(p, {
    saken: { innsigelseneFoer } as Saken,
    nytt: { svar: [{ spor, standpunkter: [p] }] } as unknown as Dokument,
  });
}

/**
 * Standpunktet til varselet etter § 34.3.3 første ledd eller § 34.4 i svaret på et varsel som står
 * alene, eller `null` når det er «i tide» uten påberopelse før (VS-U108, VS-U110).
 */
function varseltekstPaaVarselet(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  t: Pick<Tekst, 'j' | 'saken' | 'nytt'>
): string | null {
  if (p.iTide && p.hjemmel !== '34.4' && !innsigelsenFoer(p, t)) return null;
  return varseltekst(p, ORD.varselet, undefined, t);
}

/**
 * Standpunktet til varselet etter § 34.3.3 første ledd eller § 34.4 (VS-U77 punkt 30 og 31), i
 * svaret på kravposten eller på varselet. `om` er varselet slik brevet nevner det. Innsigelsen
 * fra et tidligere svar på varselet eller kravposten står for posten, og svaret gjentar den
 * eller gir den opp (VS-U77 punkt 9, 10, 33 og 34). Etter § 34.4 sier svaret at varselet «ikke ble
 * gitt eller kom for sent» når saken ikke har noe registrert varsel for posten
 * (`Saken.utenRegistrertVarsel`), ellers at det kom for sent (VS-U121). Oppgivelsen gjengir
 * innsigelsen med ordene i brevet den ble gjort gjeldende i (MM-U50). `betegnelse` er kravposten, og
 * `undefined` i svaret på varselet.
 */
function varseltekst(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  om: string,
  betegnelse: string | undefined,
  { j, saken, nytt }: Pick<Tekst, 'j' | 'saken' | 'nytt'>,
  iTeksten?: HjemmelenSist
): string {
  const foer = innsigelsenFoer(p, { saken, nytt });
  const brevet = foer && j.brevet(foer);
  const jf = brevet ? ORD.jfInnsigelsen(brevet) : '';
  // VS-U63: etter § 34.4 er «i tide» at byggherren gir opp innsigelsen (`kontrollerOppgivelsenEtter344`).
  const hjemmel = iTeksten?.hjemmel;
  const ordene = (ikkeGitt: boolean) => (ikkeGitt ? ORD.ikkeGittEllerForSent : ORD.komForSent);
  const forSent = ordene(p.hjemmel === '34.4' && saken.utenRegistrertVarsel.includes(p.gjelder));
  if (p.iTide && p.hjemmel === '34.4')
    return ORD.girOppOm(
      brevet,
      om,
      foer && betegnelse
        ? ordene(innsigelsenSierIkkeGitt(j.dokumentMed(foer)?.brevtekst, betegnelse))
        : forSent,
      hjemmel
    );
  if (p.iTide && brevet) return ORD.girOpp(brevet, om, hjemmel);
  if (p.iTide) return ORD.gjoerIkkeGjeldende(om, hjemmel);
  return forSentMedFoelgen(brevtekstI('vederlag'), om, p.hjemmel, jf, forSent, iTeksten);
}

/**
 * MM-U50: om innsigelsen mot varselet etter § 34.4 for kravposten `betegnelse` står med «ikke ble
 * gitt eller kom for sent», og ikke «kom for sent», i `brevtekst`, den frosne teksten i brevet med
 * innsigelsen. Leddet med varselet slik svaret nevner det, med og uten hjemmelen sist, skiller
 * innsigelsen fra en beskrivelse TE har skrevet. Et brev uten tekst fra løsningen er sendt utenfor
 * den, og ordene der er ikke kjent (VS-U121). Visningen leser ordene herfra.
 */
export function innsigelsenSierIkkeGitt(
  brevtekst: readonly Avsnitt[] | null | undefined,
  betegnelse: string
): boolean {
  // I en blankett sier innsigelsen at varselet ikke ble gitt før oppstart, som dekker begge (LV-U109).
  if (!brevtekst || brevtekst.some((a) => a.oppbygning?.art === 'blankett')) return true;
  const leddene = [
    varseletISvaret('34.4'),
    brevtekstI('vederlag').varseletOgHjemmelen?.['34.4']?.varselet,
  ].flatMap((v) =>
    v
      ? [
          medHardeMellomrom(
            `gjeldende at ${ORD.forPosten(v, betegnelse)} ${ORD.ikkeGittEllerForSent}`
          ),
        ]
      : []
  );
  return brevtekst.some((a) => leddene.some((l) => a.laast.includes(l)));
}

/**
 * Ett standpunkt som ikke er om rettidighet, som en setning med liten forbokstav (LV-U4 punkt 5,
 * LV-U5, GR-U14). Teksten står i sporet.
 */
function standpunkttekst(p: Standpunkt, s: Svar, krav: Krav, j: Journalen): string {
  if (!erArtISporene(p)) throw new KanIkkeUttrykkes(`standpunktet ${p.art} har ingen brevtekst`);
  return standpunktetISporet(p.art, p, krav, s, j);
}

/** VS-U96 punkt 27: beskrivelsen skiller svarene på varsler etter samme bestemmelse i brevet (#2451). */
function forbeholdetFor(s: Svar, j: Journalen): string {
  const e = j.element(s.gjelder);
  return e.art === 'utsagn' && e.utsagn.art === 'varsel'
    ? ORD.forbeholdFor(svaretGjelder(s).del, e.utsagn.hjemmel, e.utsagn.arbeid)
    : ORD.forbeholdFor(svaretGjelder(s).del, undefined, undefined);
}

/** Det svaret viser til, med brevet det står i (LV-U4 punkt 7). */
function beskriv(id: string, j: Journalen): string {
  const e = j.element(id);
  switch (e.art) {
    case 'krav':
      return ORD.beskrevet.kravet(brevtekstI(e.krav.spor).kravetOm, j.brevet(e.krav.dokument));
    case 'svar':
      return ORD.beskrevet.svaret(j.brevet(e.svar.dokument));
    case 'utsagn':
      // VS-U96 punkt 27, VS-U105: beskrivelsen skiller varslene etter samme bestemmelse i samme brev.
      if (e.utsagn.art === 'varsel')
        return ORD.beskrevet.varselet(
          uttrykkbar(e.utsagn.hjemmel),
          e.utsagn.arbeid,
          j.brevet(e.dokument)
        );
      if (e.utsagn.art === 'foresporselssvar')
        return ORD.beskrevet.foresporselssvaret(j.brevet(e.dokument));
      break;
  }
  throw new KanIkkeUttrykkes(`${id} har ingen brevtekst som det et utsagn viser til`);
}

/** Varselet eller kravet en retting gjelder (U-3 i BF-50), uten brevet det står i. */
function omtalenAvDetSomRettes(id: string, j: Journalen): string {
  const e = j.element(id);
  // VS-U96 punkt 27, VS-U105: beskrivelsen skiller varslene etter samme bestemmelse i samme brev.
  if (e.art === 'utsagn' && e.utsagn.art === 'varsel')
    return omtalenAvVarselet(e.utsagn.hjemmel, e.utsagn.arbeid);
  if (e.art === 'krav') return brevtekstI(e.krav.spor).svaretGjelder(e.krav);
  throw new KanIkkeUttrykkes(`${id} er ikke et varsel eller et krav`);
}

function omtalenAvVarselet(hjemmel: Varselhjemmel, arbeid?: string): string {
  return ORD.omArbeidet(varseletISvaret(hjemmel), hjemmel, arbeid);
}

/**
 * Det registrerte varselet etter § 32.2 har ingen brevtekst ennå: teksten når et svar viser
 * til det, venter på S-4 i #807, og fra løsningen er påberopelsen varselet (GR-U31).
 */
function uttrykkbar(hjemmel: Varselhjemmel): Kravvarselhjemmel {
  if (hjemmel === '32.2')
    throw new KanIkkeUttrykkes('varselet etter § 32.2 sendt utenfor løsningen har ingen brevtekst');
  return hjemmel;
}

/** Brevet har bare varsler, uten krav og svar (VS-U15, beslutningsdelen i VS-U87). */
const bareVarsler = (d: Pick<Dokument, 'utsagn' | 'krav' | 'svar'>) =>
  d.utsagn.length > 0 &&
  d.utsagn.every((x) => x.art === 'varsel') &&
  !d.krav.length &&
  !d.svar.length;

/** Hjemmelen for varselet en datoopplysning i et registrert brev gjelder (HF-U1). */
function varselhjemmel(id: string, j: Journalen): Varselhjemmel {
  const e = j.element(id);
  if (e.art === 'utsagn' && e.utsagn.art === 'varsel') return e.utsagn.hjemmel;
  throw new KanIkkeUttrykkes(`${id} er ikke et varsel`);
}

/** LV-U4 punkt 3 og 6–13, og VS-U15 og KA-U22 ordrett, og innlegget etter MM-U47 punkt 2. */
function utsagnstekst(u: Utsagn, t: Tekst, regler: Regelsett): string {
  const { j, saken, nytt, sak } = t;
  switch (u.art) {
    case 'varsel': {
      const hjemmel = uttrykkbar(u.hjemmel);
      // VS-U15, LV-U19: varslene står alene i brevet (beslutningsdelen i VS-U87). Ellers VS-U34.
      // U-3 i BF-48 og designdelen i VS-U86: datoen TE oppgir, står etter varselet. VS-U87 punkt
      // 27: arbeidet står i varselet.
      const datoen = u.klar_over_utgiftene ? [kunnskapsdatoTekst(u.klar_over_utgiftene)] : [];
      const ogsaa3412 =
        varslerOgsaaEtter3412(hjemmel) && hjemmelenGjelder('34.1.2', saken.paaberopelse, regler);
      if (bareVarsler(nytt))
        return [
          ORD.varsel(hjemmel, u.arbeid, sak),
          ...(ogsaa3412 ? [ORD.ogsaaEtter3412] : []),
          ...datoen,
        ].join(' ');
      throw new KanIkkeUttrykkes('et varsel i et brev fra løsningen står alene i brevet (VS-U15)');
    }
    case 'aksept': {
      const svar = j.svar(u.gjelder);
      const godtar = ORD.aksept.godtar(
        brevtekstI(svar.spor).svaretGjelder(j.krav(svar.gjelder)),
        j.brevet(svar.dokument)
      );
      // GR-U7: enigheten gjelder beløpet eller dagene, ikke standpunktet til forholdet.
      const aksept =
        !erKravspor(svar.spor) || !saken.subsidiaer[svar.spor].length
          ? godtar
          : ORD.aksept.ikkeForholdet(godtar, brevtekstI(svar.spor).enigI);
      // HF-U23 punkt 7: brevet sier bare at aksepten er sendt etter fristen (punkt 5).
      return etterAkseptfristen(svar.akseptfrist, registrertDato(nytt))
        ? ORD.aksept.etterFristen(aksept, norskDato(svar.akseptfrist!))
        : aksept;
    }
    case 'trekk': {
      const krav = j.krav(u.gjelder);
      // KA-U22, ordrett med saken satt inn.
      if (!erKravspor(krav.spor)) return ORD.trekk.forholdet(sak);
      const sporet = brevtekstI(krav.spor);
      const verdi = sporet.trukket(krav);
      return ORD.trekk.kravet(sporet.kravetOm, sak, j.brevet(krav.dokument), verdi);
    }
    case 'foresporsel':
      // LV-U18 setning 1, ordrett med saken satt inn. Forbeholdet står i eget punkt.
      return ORD.foresporsel(sak);
    case 'foresporselssvar':
      // LV-U18 setning 2. TEs begrunnelse følger som utdypningen.
      return ORD.foresporselssvar(j.brevet(j.dokumentetTil(u.gjelder)));
    case 'korrigering': {
      // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59), med partene skrevet fullt
      // ut (`docs/sprak.md`) og henvisningen etter LV-U44.
      const e = j.element(u.gjelder);
      const [dokument, tidligere] =
        e.art === 'krav'
          ? [e.krav.dokument, innholdIForholdet(e.krav).datoer[u.felt]]
          : e.art === 'utsagn' && e.utsagn.art === 'korrigering'
            ? [e.dokument, e.utsagn.dato]
            : [null, null];
      if (dokument === null || typeof tidligere !== 'string')
        throw new KanIkkeUttrykkes(`${u.gjelder} har ingen opplysning om datoen`);
      return ORD.korrigering(
        DATOEN_GJELDER[u.felt],
        norskDato(u.dato),
        j.brevet(dokument),
        norskDato(tidligere)
      );
    }
    case 'kunnskapsdato': {
      // VS-U86 punkt 14, U-5 i BF-48, som brevet etter punkt 10 i MM-U59.
      const tidligere = saken.sisteKunnskapsdato;
      return [
        ORD.kunnskapsdato.oppgirNaa(klarOverUtgiftene(u.klar_over_utgiftene)),
        ORD.kunnskapsdato.gjelder(varseletISvaret('34.1.3'), j.brevet(j.dokumentetTil(u.gjelder))),
        ...(tidligere
          ? [ORD.kunnskapsdato.tidligere(j.brevet(tidligere.dokument), norskDato(tidligere.dato))]
          : []),
      ].join(' ');
    }
    case 'retting': {
      // Punkt 8 i samlevedtaket for retting av sendt brev (MM-U59), U-3 og D-9 i BF-50: den nye
      // datoen, varselet eller kravet med henvisningen, og datoen som var oppgitt da rettingen ble
      // sendt, og datoen korrespondansen ble lagt til (MM-U50, LV-U92). Brevet sier ikke virkningen.
      // Ordlyden er design.
      const dokument = j.dokumentetTil(u.gjelder);
      const omtale = omtalenAvDetSomRettes(u.gjelder, j);
      const e = j.element(u.gjelder);
      const paaberopelse = e.art === 'krav' && e.krav.spor === 'forhold';
      const kort =
        ORD.retting.kort[paaberopelse ? 'paaberopelse' : e.art === 'krav' ? 'krav' : 'varsel'];
      const riktig = ORD.retting.riktig(kort, norskDato(u.dato));
      const rettet = saken.rettetDato[u.gjelder];
      if (rettet)
        return ORD.retting.rettetFoer(
          j.brevet(rettet.dokument),
          omtale,
          norskDato(rettet.dato),
          riktig
        );
      const iDokumentet = j.dokumentMed(u.gjelder)!;
      const sendt = dagenSendt({ id: u.gjelder, dokument }, iDokumentet);
      if (sendt === null) throw new KanIkkeUttrykkes(`datoen for ${u.gjelder} kan ikke leses`);
      if (j.erRegistrert(dokument))
        return ORD.retting.lagtTil(
          omtale,
          norskDato(iDokumentet.registrert),
          norskDato(sendt),
          paaberopelse,
          riktig
        );
      return ORD.retting.oppgitt(omtale, j.brevet(dokument), norskDato(sendt), riktig);
    }
    case 'bestridelse_av_utsagn':
      throw new KanIkkeUttrykkes('bestridelsen står bare i brevet med påberopelsen (EO-U54)');
    case 'endringsordre':
    case 'post':
    case 'avslag':
      // EO-U49 punkt 20: brevet med endringsordren har sin egen tekst (`endringsordretekst`).
      throw new KanIkkeUttrykkes('endringsordren står i sitt eget brev i EO-saken');
    case 'innlegg':
      // MM-U47 punkt 2 og LV-U53: henvisningen, og partens tekst følger som utdypningen.
      return ORD.innlegg(nytt.avsender, j.brevet(u.gjelder));
    case 'henvisning_til_svar':
      throw new KanIkkeUttrykkes('henvisningen står i punktet «Forbehold» (GR-U34 punkt 6)');
  }
}

/** Det en opplysning sier, som en leddsetning: «brevet ble sendt 2. oktober 2026» (LV-U4 punkt 10). */
function opplysningen(o: Opplysning, j: Journalen): string {
  switch (o.hva) {
    case 'sendt':
    case 'mottatt':
      return ORD.opplysning.sendtEllerMottatt(
        o.gjelder ? varselhjemmel(o.gjelder, j) : undefined,
        o.hva,
        norskDato(o.dato)
      );
    case 'endringsordre':
      return ORD.opplysning.endringsordre(
        o.brev === o.dokument ? null : j.brevet(o.brev),
        o.oppfylt
      );
  }
}

/** LV-U4 punkt 11. */
function opplysningstekst(o: Opplysning, avsender: Part, j: Journalen): string {
  if (erDato(o) || o.brev === o.dokument)
    throw new KanIkkeUttrykkes(`opplysningen ${o.hva} i et brev fra appen har ingen brevtekst`);
  return ORD.opplysning.opplyser(avsender, opplysningen(o, j));
}

// ---------- Brevhodet (LV-U23, LV-U27) ----------

/** Utsagnene som svarer på, godtar eller bestrider det de `gjelder` (LV-U49). */
const SVARER_GODTAR_BESTRIDER = new Set<Utsagn['art']>([
  'aksept',
  'foresporselssvar',
  // LV-U27: innlegget som viser til motpartens brev (skissen for BF-03, U-4).
  'innlegg',
]);

/**
 * Deres ref. i hodet på brevet `nytt`: merkingen på hvert av motpartens brev som utsagnene i
 * brevet svarer på, godtar eller bestrider, slik de uttrykkelig viser til dem (LV-U49, HF-U1),
 * i rekkefølgen etter brevnummeret (U-2 i BF-07). En ny kravversjon viser til byggherrens siste
 * svar på kravversjonen den erstatter, slik journalen står når den sendes, lest av `erstatter`
 * og `gjelder` og ikke av rekkefølgen (LV-U50, LV-U51). Et eget brev står ikke, og heller ikke
 * motpartens brev uten merking, som registrert korrespondanse (LV-U27: «når de finnes»).
 */
export const lagDeresRef = (
  nytt: Dokument,
  foer: Domenehendelse[],
  bestrider: string[],
  saken: Saken
): string[] =>
  brevetViserTil(nytt, new Journalen(foer, nytt), bestrider, saken).flatMap(({ brev }) =>
    brev.merking === null ? [] : [brev.merking]
  );

/** Et element i motpartens brev som `nytt` viser til. */
interface Henvisning {
  id: string;
  /** Bestemmelsen elementet er varsel etter, når `nytt` tar stilling til varselet. */
  varsel?: Hjemmel;
  /** Elementet står bare i Deres ref., ikke i hodet på en blankett. */
  bareIRef?: boolean;
}

/** Motpartens brev `nytt` viser til, etter reglene for `lagDeresRef`, og det i dem det gjelder. */
function brevetViserTil(
  nytt: Dokument,
  j: Journalen,
  bestrider: string[],
  saken: Saken
): { brev: Dokument; elementer: Henvisning[] }[] {
  const t = { j, saken, nytt };
  const id = (id: string): Henvisning => ({ id });
  const viserTil: Henvisning[] = [
    ...bestrider.map(id),
    // VS-U96 punkt 39: et svar bare på varselet er ikke et svar på kravet.
    ...nytt.svar.map((s) => ({ id: s.gjelder, bareIRef: s.bareVarselet })),
    ...nytt.svar.flatMap((s) =>
      s.standpunkter
        .filter((p) => staarIBrevet(p, s, t))
        .flatMap(detRettidighetenGjelder)
        // BL-14: varselet har egen linje når det står i et annet brev enn kravet.
        .map((h) => ({
          ...h,
          bareIRef: !s.bareVarselet && j.dokumentMed(h.id) === j.dokumentMed(s.gjelder),
        }))
    ),
    // VS-U113: brevet varselet for kravposten ble gitt i, som svaret bare på varselet nevner.
    ...nytt.svar.flatMap((s) =>
      s.bareVarselet
        ? varseleneISvaret(s, saken).map((v) => ({ id: v.krav, varsel: v.hjemmel }))
        : []
    ),
    ...nytt.utsagn.flatMap((x) =>
      SVARER_GODTAR_BESTRIDER.has(x.art) && 'gjelder' in x ? [x.gjelder].flat().map(id) : []
    ),
    ...nytt.krav.flatMap((k) => (k.erstatter ? sisteSvarPaa(k.erstatter, j).map(id) : [])),
    // LV-U49: kravet som svarer på forespørselen etter § 33.6.2, svarer på byggherrens brev.
    ...nytt.krav.flatMap((k) => (k.gjelder ? [id(k.gjelder)] : [])),
  ];
  const brevene = new Map<string, { brev: Dokument; elementer: Henvisning[] }>();
  for (const h of viserTil) {
    const d = j.dokumentMed(h.id);
    if (!d || d.id === nytt.id || d.avsender === nytt.avsender) continue;
    const foer = brevene.get(d.id);
    if (foer) foer.elementer.push(h);
    else brevene.set(d.id, { brev: d, elementer: [h] });
  }
  return [...brevene.values()].sort((a, b) => (a.brev.brevnummer ?? 0) - (b.brev.brevnummer ?? 0));
}

const varselet = (hjemmel: Varselhjemmel): string =>
  liten(TITLENES_ORDLYD.varsler([TITLENES_ORDLYD.VARSLET[hjemmel]]));

/** Typen av varselet, kravet, svaret eller utsagnet i `d`, slik hodet i en blankett nevner den. */
function typenAv({ id, varsel }: Henvisning, d: Dokument): string | null {
  const utsagn = d.utsagn.find((u) => u.id === id);
  if (utsagn?.art === 'varsel') return varselet(utsagn.hjemmel);
  if (varsel && varsel !== '32.2' && erVarselhjemmel(varsel)) return varselet(varsel);
  const krav = d.krav.find((k) => k.id === id);
  if (krav)
    return erKravspor(krav.spor)
      ? SVARET_GJELDER[krav.spor].tittel
      : BLANKETTENS_ORDLYD.hode.paaberopelse;
  const svar = d.svar.find((s) => s.id === id);
  if (svar) return BLANKETTENS_ORDLYD.hode.byggherrensSvar(svaretGjelder(svar).del);
  return utsagn && harUtsagnstittel(utsagn.art) ? liten(UTSAGNSTITTEL[utsagn.art]) : null;
}

/**
 * «Svarer på» i hodet på en blankett, eller «Gjelder» på en forespørsel (BL-14, BL-20): én linje
 * for hvert av motpartens brev i `lagDeresRef`, med typen, dokumentkoden og datoen. Et brev uten
 * dokumentkode omtales med parten, typen og datoen. Endringsordren en påberopelse bestrider, står i
 * en annen sak og har derfor ingen kilde.
 */
export function lagViserTil(
  nytt: Dokument,
  foer: Domenehendelse[],
  bestrider: string[],
  saken: Saken
): Blankettramme['viser_til'] {
  const ord = BLANKETTENS_ORDLYD.hode;
  const j = new Journalen(foer, nytt);
  const linjer = brevetViserTil(nytt, j, bestrider, saken).flatMap(
    ({ brev, elementer }): Blankettledd[][] => {
      const vist = elementer.filter((h) => !h.bareIRef);
      if (!vist.length) return [];
      const idene = [...new Set(vist.map((h) => h.id))];
      const rekkefoelgen = [...brev.krav, ...brev.svar, ...brev.utsagn].map((e) => e.id);
      const typene = vist
        .sort((a, b) => rekkefoelgen.indexOf(a.id) - rekkefoelgen.indexOf(b.id))
        .flatMap((h) => typenAv(h, brev) ?? []);
      const omtale =
        brev.merking !== null && !j.erRegistrert(brev.id)
          ? ord.merketBrev(brev.merking, norskDato(brev.registrert))
          : omtalen(brev) === null
            ? ord.umerketBrev(brev.avsender, norskDato(brev.registrert))
            : j.brevet(brev.id);
      const henvisningen: Blankettledd = {
        art: 'brevhenvisning',
        tekst: typene.length ? omtale : stor(omtale),
        kilde: {
          dokument: brev.id,
          ...(idene.length === 1 && idene[0] !== brev.id ? { element: idene[0] } : {}),
        },
      };
      if (!typene.length) return [[henvisningen]];
      return [
        [{ art: 'tekst', tekst: `${stor(liste([...new Set(typene)]))}${ord.i}` }, henvisningen],
      ];
    }
  );
  if (saken.bestridelsen)
    linjer.push([
      {
        art: 'tekst',
        tekst: `${stor(saken.bestridelsen.endringsordre)}${ord.i}${saken.bestridelsen.brevet}`,
      },
    ]);
  if (!linjer.length) return [];
  const foresporsel = nytt.utsagn.some((u) => u.art === 'foresporsel');
  return [{ etikett: foresporsel ? ord.gjelder : ord.svarerPaa, linjer }];
}

/**
 * VS-U108: et standpunkt om rettidighet i svaret på kravet som brevteksten utelater, viser ikke
 * til noe brev (LV-U88 punkt 9). Teksten avgjøres som i `svarpunkter`.
 */
function staarIBrevet(p: Standpunkt, s: Svar, t: Pick<Tekst, 'j' | 'saken' | 'nytt'>): boolean {
  if (p.art !== 'rettidighet' || erVarselet(s.gjelder, t.j)) return true;
  return !utelates(p, t);
}

/**
 * Det et standpunkt om rettidighet gjelder: varselet, kravversjonen eller TEs svar på
 * forespørselen etter § 33.6.2, også når svaret er en begrunnelse i et eget brev (LV-U49, D-1 og
 * U-6 i BF-07, arbeidsvalgene A i #1497), også det første grunnlagskravet etter § 32.2
 * (VS-U86 punkt 10). Forespørselen, som brevteksten nevner for § 33.6.2, er byggherrens eget brev og holdes ute av
 * filteret på avsender i `lagDeresRef`.
 */
const detRettidighetenGjelder = (p: Standpunkt): Henvisning[] =>
  p.art === 'rettidighet'
    ? [{ id: p.gjelder, varsel: p.hjemmel }]
    : p.art === 'ikke_svar'
      ? [{ id: p.gjelder }]
      : [];

/**
 * LV-U51: svaret på kravversjonen som ingen senere revisjon erstatter, eller ingen. Et svar bare på
 * varselet er ikke et svar på kravet (VS-U96 punkt 39, LV-U88 punkt 9).
 */
function sisteSvarPaa(krav: string, j: Journalen): string[] {
  const svar = j.dokumenter.flatMap((d) =>
    d.svar.filter((s) => s.gjelder === krav && !s.bareVarselet)
  );
  const erstattet = new Set(svar.map((s) => s.erstatter));
  return svar.filter((s) => !erstattet.has(s.id)).map((s) => s.id);
}

// ---------- Gjengivelsen (LV-U2) ----------

/** Delene i brevet i leserekkefølge, med cellene fra den frosne oppbygningen. */
/** En del av brevet i dokumentet: tekst, en tabell eller partens tekst under et punkt. */
export type Gjengivelsesdel = string | string[][] | Partstekst;

export function deleneTilGjengivelse(brevtekst: Avsnitt[]): Gjengivelsesdel[] {
  return brevtekst.flatMap((a): Gjengivelsesdel[] => {
    const parten = partensTekst(a);
    return [
      ...(a.oppbygning?.art === 'tabell'
        ? [...(a.overskrift === undefined ? [] : [a.overskrift]), a.oppbygning.rader]
        : a.oppbygning?.art === 'blankett'
          ? [
              ...(a.overskrift === undefined ? [] : [a.overskrift]),
              ...deleneIBlanketten(a.oppbygning),
            ]
          : [laastMedOppbygning(a) ?? a.laast]),
      ...(parten ? [parten] : a.utdypning ? [a.utdypning] : []),
    ];
  });
}

/** Teksten i avsnittene slik et dokument gjengir den. */
export function gjengi(brevtekst: Avsnitt[]): string {
  return deleneTilGjengivelse(brevtekst)
    .map((del) =>
      typeof del === 'string'
        ? del.replace(/\t/g, ' ')
        : Array.isArray(del)
          ? tabelltekst(del)
          : [del.ledetekst, del.partstekst].filter((t) => t !== null).join('\n')
    )
    .join('\n\n');
}

/** Teksten i avsnittene i leserekkefølgen. I en blankett står partens tekst mellom de låste ordene. */
const deler = (brevtekst: Avsnitt[]) =>
  brevtekst.flatMap((a) =>
    a.oppbygning?.art === 'blankett'
      ? [gjengi([a])]
      : a.utdypning
        ? [a.laast, a.utdypning]
        : [a.laast]
  );

const normalisert = (t: string) => t.replace(/\s+/g, ' ').trim();

/**
 * LV-U2: `gjengitt` er en tro gjengivelse av den frosne teksten når hvert låst
 * avsnitt og hver utdypning står ordrett, i samme rekkefølge. Mellomrom og
 * linjeskift kan være annerledes, slik en PDF bryter linjene.
 */
export function gjengirTro(gjengitt: string, brevtekst: Avsnitt[]): boolean {
  const tekst = normalisert(gjengitt);
  let fra = 0;
  for (const del of deler(brevtekst).map(normalisert)) {
    const plass = tekst.indexOf(del, fra);
    if (plass < 0) return false;
    fra = plass + del.length;
  }
  return true;
}

// ---------- Teksten i sporene (#1783) ----------

/** Teksten i sporet (`iSporet`). */
const brevtekstI = <S extends Spor>(spor: S) => iSporet(BREVTEKST, spor);

/** Teksten i hvert spor. */
const BREVTEKST: { forhold: Sporsbrevtekst } & Record<Kravspor, Kravsporsbrevtekst> = {
  forhold: BREVTEKSTEN_I_FORHOLDET,
  vederlag: BREVTEKSTEN_I_VEDERLAGET,
  frist: BREVTEKSTEN_I_FRISTEN,
};

/** Standpunktene i artene bare ett spor har, med teksten i sporet. */
type ArtISporene =
  | keyof typeof STANDPUNKTENE_I_VEDERLAGET
  | keyof typeof STANDPUNKTENE_I_FORHOLDET
  | keyof typeof STANDPUNKTENE_I_FRISTEN;
const I_SPORENE: Standpunktstekster<ArtISporene> = adskilte(
  adskilte(STANDPUNKTENE_I_FORHOLDET, STANDPUNKTENE_I_VEDERLAGET),
  STANDPUNKTENE_I_FRISTEN
);

/** Tekstene i sporene samlet, to om gangen. En art i begge gir typefeil, så den ene ikke skjuler den andre. */
function adskilte<A extends object, B extends object & Partial<Record<keyof A, never>>>(
  a: A,
  b: B
): A & B {
  return { ...a, ...b };
}

const erArtISporene = (p: Standpunkt): p is StandpunktIArt[ArtISporene] =>
  Object.hasOwn(I_SPORENE, p.art);

function standpunktetISporet<A extends ArtISporene>(
  art: A,
  p: StandpunktIArt[A],
  krav: Krav,
  s: Svar,
  j: Journalen
): string {
  return I_SPORENE[art](p, krav, s, j);
}

// ---------- Endringsordren i en EO-sak (EO-U49 punkt 19 og 20) ----------

/** En KOE-sak endringsordren omfatter, slik utstedelsen har lest den. */
export interface OmfattetSak {
  /** `null` når saken ikke har fått en kode, fordi den ikke har brev fra løsningen (LV-U47). */
  sakskode: Sakskode | null;
  tittel: string;
  /**
   * Brevet med den gjeldende påberopelsen, omtalt med merkingen og datoen etter `omtalen`, som
   * brevet viser til (LV-U44, LV-U53, MM-U50, LV-U92).
   */
  paaberopelsen: string;
  /** EO-U49 punkt 19: forholdet er ikke besvart eller er avslått. */
  enigIForholdet: boolean;
  /**
   * EO-U49 punkt 19 (EO-U47): påberopelsen når saken gjelder svikt eller et annet forhold som ikke
   * er en endring, og ellers `null`.
   */
  ikkeEnEndring: Krav | null;
  /** Kravene og kravpostene byggherren tar stilling til i saken (punkt 69), med betegnelsen. */
  kravene: readonly Kravet[];
  /** Brevet med enigheten om dagene i saken, omtalt, som en post kan gjengi (punkt 25). */
  enigheten: { holder: string; brevet: string } | null;
}

/**
 * Det en post eller et avslag erstatter, omtalt, med sakene som bestrider det, og tillegget i øre
 * når det regnes (EO-U57, EO-U60), etter ID-en til posten eller avslaget.
 */
export type Erstattet = ReadonlyMap<string, ErstattetUtsagn>;

/** Det én post eller ett avslag erstatter, i `Erstattet`. */
export type ErstattetUtsagn = {
  utsagn: string[];
  saker: string[];
  tillegg: Oere | null;
  gruppen?: string[];
  /** EO-U63: fradraget som erstatter, har samme beløp som det bestridte fradraget. */
  fradragetStaar?: true;
};

/** Tittelen på brevet med endringsordren, med sakens kode (EO-U49 punkt 1). */
export const endringsordretittel = (sakskode: Sakskode): string =>
  ENDRINGSORDRENS_ORD.tittel(sakensKode(sakskode));

/**
 * Brevteksten i endringsordren: pålegget med beskrivelsen, sakene som referanser og
 * konsekvensene (EO-U49 punkt 17, 19 og 20, BF-06).
 */
export function endringsordretekst(
  e: Extract<Utsagn, { art: 'endringsordre' }>,
  sakene: readonly OmfattetSak[],
  poster: readonly Endringsordrepost[],
  avslag: readonly Extract<Utsagn, { art: 'avslag' }>[],
  erstattet: Erstattet = new Map()
): Avsnitt[] {
  const [endringen, sakpunktet, konsekvensene, vederlagspunktet, fristpunktet] =
    ENDRINGSORDREPUNKTENE;
  const ord = ENDRINGSORDRENS_ORD;
  const punkt = (p: string, overskrift: string, tekst: string[], utdypning?: string): Avsnitt => ({
    gjelder: e.id,
    punkt: p,
    overskrift,
    laast: [overskrift, ...tekst].join('\n\n'),
    ...(utdypning === undefined ? {} : { utdypning }),
  });
  const avsnitt = [
    punkt(endringen, ord.endringen.overskrift, [ord.endringen.paalegg], e.beskrivelse),
  ];
  const omtalt = sakene.map((s) =>
    s.sakskode ? ORD.sak(sakensKode(s.sakskode), s.tittel) : ord.sakene.utenKode(s.tittel)
  );
  if (sakene.length) {
    const referanser = sakene.map((s, i) => ord.sakene.omfatter(omtalt[i], s.paaberopelsen));
    avsnitt.push(
      punkt(sakpunktet, ord.sakene.overskrift, [
        ...referanser,
        ...sakene.flatMap((s, i) =>
          s.enigIForholdet ? [ord.sakene.enigIForholdet(omtalt[i])] : []
        ),
        ...sakene.flatMap((s, i) =>
          s.ikkeEnEndring
            ? [
                ord.sakene.ikkeEnEndring(
                  omtalt[i],
                  navnetPaaForholdet(s.ikkeEnEndring),
                  (['vederlag', 'frist'] as const).filter((spor) =>
                    poster.some(
                      (p) =>
                        p.spor === spor &&
                        s.kravene.some((k) => k.spor === spor && p.gjelder.includes(k.gjelder))
                    )
                  )
                ),
              ]
            : []
        ),
      ])
    );
  }
  // Kravet eller kravposten med saken det står i, for linjene under postene og avslagene.
  const kravene = new Map(
    sakene.flatMap((s, i) =>
      s.kravene.map((k) => [
        `${k.gjelder}#${k.saerskilt ?? ''}`,
        { k, sak: omtalt[i], enigheten: s.enigheten },
      ])
    )
  );
  const kravet = (gjelder: string, saerskilt?: 'produktivitet') => {
    const funnet = kravene.get(`${gjelder}#${saerskilt ?? ''}`);
    if (!funnet)
      throw new KanIkkeUttrykkes(`${gjelder} er ikke et krav i sakene endringsordren omfatter`);
    return funnet;
  };
  const linjen = (
    ordene: Record<'kravpost' | 'produktivitet' | 'frist', (...x: string[]) => string>,
    gjelder: string,
    saerskilt?: 'produktivitet'
  ) => {
    const { k, sak } = kravet(gjelder, saerskilt);
    return k.spor === 'frist'
      ? ordene.frist(sak)
      : k.saerskilt
        ? ordene.produktivitet(sak)
        : ordene.kravpost(k.betegnelse ?? '', sak);
  };
  const p = ord.poster;
  // EO-U49 punkt 39 og 40, EO-U57: det utsagnet erstatter, og tillegget når det regnes.
  const erstatterLinjer = (id: string, hva: 'Posten' | 'Avslaget'): string[] => {
    const e = erstattet.get(id);
    if (!e) return [];
    return [
      ord.erstatter.linje(hva, e.utsagn, e.saker),
      ...(e.tillegg === null
        ? []
        : [
            e.gruppen
              ? ord.erstatter.tilleggForGruppen(e.gruppen, kronerAvOere(e.tillegg))
              : ord.erstatter.tillegg(kronerAvOere(e.tillegg)),
          ]),
      ...(e.fradragetStaar ? [ord.erstatter.fradragetStaar(e.utsagn)] : []),
    ];
  };
  for (const [spor, punktet] of [
    ['vederlag', vederlagspunktet],
    ['frist', fristpunktet],
  ] as const) {
    const iSporet = poster.filter((x) => x.spor === spor);
    const avslaatt = avslag.filter((a) => kravet(a.gjelder, a.saerskilt).k.spor === spor);
    if (!iSporet.length && !avslaatt.length) continue;
    const linjer = iSporet.flatMap((x, n) => {
      const navn = p.navn(spor, n + 1);
      const foerst: string[] = [];
      if (x.spor === 'vederlag') {
        const oppgjoer =
          x.oppgjoersform === 'enhetspriser' && x.justert
            ? p.oppgjoer.justert
            : p.oppgjoer[x.oppgjoersform];
        const b = x.beloep;
        foerst.push(
          x.fradrag || (b !== undefined && b < 0)
            ? p.fradrag(navn, b === undefined ? null : kroner(-b), oppgjoer)
            : b !== undefined
              ? p.beloep(navn, kroner(b), oppgjoer)
              : p.utenBeloep(navn, oppgjoer)
        );
        if (x.overslag !== undefined) foerst.push(p.overslag(kroner(x.overslag)));
      } else
        foerst.push(
          p.frist(
            navn,
            x.frister.map((f): [number, string] => [f.dager, betegnelsen(f)])
          )
        );
      if (x.omtale) foerst.push(p.omtale(x.omtale));
      const kravlinjer = x.gjelder.map((g) =>
        linjen(p.svarerPaa, g, x.spor === 'vederlag' ? x.saerskilt : undefined)
      );
      const gjengitt =
        x.spor === 'frist' && x.gjengir
          ? [p.gjengir(kravet(x.gjelder[0]).enigheten?.brevet ?? '')]
          : [];
      return [...foerst, ...kravlinjer, ...gjengitt, ...erstatterLinjer(x.id, 'Posten')];
    });
    // Punkt 21: en post som gjengir en enighet, er ikke et tilbud.
    const gjengitt = iSporet.filter((x) => x.spor === 'frist' && x.gjengir).length;
    const tilbud =
      gjengitt === iSporet.length ? [] : [gjengitt ? p.tilbudUtenomGjengivelsen : p.tilbud];
    const avslagene = avslaatt.flatMap((a) => [
      linjen(p.avslag, a.gjelder, a.saerskilt),
      ...erstatterLinjer(a.id, 'Avslaget'),
    ]);
    avsnitt.push(punkt(punktet, p.overskrift[spor], [...linjer, ...tilbud, ...avslagene]));
  }
  const k = e.konsekvenser;
  if (k) {
    const hva = (['sha', 'kvalitet', 'annet'] as const).filter((x) => k[x]);
    avsnitt.push(
      punkt(
        konsekvensene,
        ord.konsekvenser.overskrift,
        [hva.length ? ord.konsekvenser.har(hva) : ord.konsekvenser.ingen],
        k.beskrivelse
      )
    );
  }
  return avsnitt;
}
