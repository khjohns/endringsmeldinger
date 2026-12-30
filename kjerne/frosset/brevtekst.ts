/**
 * Brevteksten i et brev appen sender (LV-U2, LV-U3, #369): ett avsnitt for hvert
 * krav, svar og utsagn parten sier i brevet, og ett for
 * vedleggene, med den låste delen appen lager av valgene og partens utdypning hver
 * for seg (B-13 om begrunnelsestekst). Ordlyden er LV-U4, GR-U14 og GR-U16, og
 * hva teksten omfatter, A2–A5 i paragrafmatrisen. Teksten lages når brevet
 * skrives, fryses i dokumentet og lages ikke på nytt (MM-U9). Ingen regel leser
 * den.
 *
 * Teksten sier det parten sa, også et standpunkt appen regner som uten virkning.
 * Appens vurdering står ikke der: at et standpunkt er uten virkning, om § 32.2
 * gjaldt, eller sammenfallet (LV-U3, HF-U2, MM-U12 (opphevet av MM-U50)). «Prinsipalt» og
 * «subsidiært» er slik brevet ordner standpunktene (HF-U2). Appen tolker ikke
 * utdypningen (KA-U16, KA-U19).
 */

import { svareneTil } from '../utledning/foresporsler.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { beloepsendringen, dagendringen, type Beloepsendringen } from './oppgjoerstekst.ts';
import type { Dagene } from '../utledning/oppgjoeret.ts';
import { kroner, partensTekst, type Partstekst } from './tekst.ts';
import { betegnelsen } from '../spor/frist/format.ts';
import { deleneIBlanketten, tabelltekst } from '../format/blanketten.ts';
import {
  ENDRINGSORDREPUNKTENE,
  FORBEHOLDET,
  harUtsagnstittel,
  laastMedOppbygning,
  sakensKode,
} from '../format/brevet.ts';
import {
  BLANKETTENS_ORDLYD,
  BREVTEKSTENS_ORDLYD as ORD,
  ENDRINGSORDRENS_ORD,
  liste,
  liten,
  medHardeMellomrom,
  stor,
  SVARET_GJELDER,
  TITLENES_ORDLYD,
  UTSAGNSTITTEL,
} from './ordlyd.ts';
import { registrertDato } from '../format/leser.ts';
import { etterAkseptfristen } from '../regler/akseptfrist.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { iSporet } from './byggeklosser.ts';
import { type Fastholdelse, lagBlankett, type Partsforbehold } from './blankett.ts';
import { iBrevetsRekkefoelge, svaretGjelder } from './brevtittel.ts';
import {
  erSvarPaaVarselet,
  erVarselet,
  Journalen,
  KanIkkeUttrykkes,
  norskDato,
  omtalen,
  svaretPaaForholdet,
  utelates,
  varseletIEtAnnetBrev,
  varselnoekkelen,
  type Kravsporsbrevtekst,
  type Saken,
  type Sporsbrevtekst,
  type Tekst,
  type Utdypning,
  type Utdypninger,
  klarOverUtgiftene,
  UtdypningUtenPunkt,
} from './brevdeler.ts';
import {
  avslaget,
  BREVTEKSTEN_I_FORHOLDET,
  endringsordrenISaken,
  innsigelsenI,
  navnetPaaForholdet,
  varselendringstekst,
} from '../spor/forhold/tekst.ts';
import {
  BREVTEKSTEN_I_VEDERLAGET,
  enigIOppgjoeret,
  godtakelsenIVederlaget,
  henvisningstekst,
  stedetForVarsel,
} from '../spor/vederlag/tekst.ts';
import {
  BREVTEKSTEN_I_FRISTEN,
  fristhenvisningstekst,
  godtakelsenIFristen,
} from '../spor/frist/tekst.ts';
import {
  erFristvarsler,
  erVarselhjemmel,
  VARSELSPOR,
  erKravspor,
  type Sakskode,
} from '../typer.ts';
import type {
  Avsnitt,
  Blankettledd,
  Blankettramme,
  Dokument,
  Domenehendelse,
  Hjemmel,
  Forholdsutfall,
  Kravspor,
  Krav,
  Spor,
  Standpunkt,
  Svar,
  Utsagn,
  Endringsordrepost,
  Kravet,
  Varselhjemmel,
} from '../typer.ts';
import { DATOEN_GJELDER, datoenIPaaberopelsen, innholdIForholdet } from '../spor/forhold/format.ts';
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
  const avsnitt = ordinaertBrev(t, utdypninger);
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

/** Brevteksten i den ordinære formen, uten vedleggene: ett avsnitt for hvert element. */
function ordinaertBrev(t: Tekst, utdypninger: Utdypninger): Avsnitt[] {
  const { nytt } = t;
  if (nytt.krav.length || nytt.svar.length)
    throw new KanIkkeUttrykkes('et krav eller svar står bare i et brev i blankettform');
  const avsnittet = (gjelder: string, laast: string): Avsnitt => {
    const { utdypning, utdypninger: perPunkt, forbehold } = utdypninger.get(gjelder) ?? {};
    if (perPunkt && Object.keys(perPunkt).length)
      throw new UtdypningUtenPunkt(
        'Utdypningen per punkt gjelder et element i brevet uten punkter.'
      );
    if (forbehold)
      throw new UtdypningUtenPunkt('Forbeholdet gjelder et element i brevet uten punkter.');
    return { gjelder, laast: medHardeMellomrom(laast), ...(utdypning ? { utdypning } : {}) };
  };
  return nytt.utsagn.map((u) => avsnittet(u.id, utsagnstekst(u, t)));
}

/** VS-U113: kravpostene svaret bare på varselet tar stilling til, med kravet varselet ble gitt i. */
const varseleneISvaret = (s: Svar, saken: Saken) => [
  ...new Map(
    s.standpunkter.flatMap((p) => {
      // VS-U110: svaret kan ha bare standpunktet til justeringen for posten.
      if (p.art !== 'rettidighet' && p.art !== 'justering') return [];
      const v = saken.varseletISvaret[p.gjelder];
      return v && v.sendt === undefined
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
function innsigelseneIForesporselen(t: Tekst): Fastholdelse[] {
  const { j, nytt } = t;
  let preklusjonen: { gjelder: string; svar: string; id: string } | null = null;
  // VS-U96 punkt 34: påberopelsen etter § 33.4 i svaret på varselet som står alene, med brevet den
  // først ble gjort gjeldende i (punkt 6).
  let etter334: { gjelder: string; dokument: string; id: string } | null = null;
  for (const d of j.dokumenter) {
    if (d.avsender !== nytt.avsender || d.id === nytt.id) continue;
    for (const svar of d.svar) {
      for (const p of svar.standpunkter) {
        if (p.art !== 'rettidighet') continue;
        if (svar.spor === 'forhold' && p.hjemmel === '32.2')
          preklusjonen = p.iTide ? null : { gjelder: p.gjelder, svar: svar.id, id: p.id };
        if (svar.spor === 'frist' && p.hjemmel === '33.4' && erSvarPaaVarselet(svar, j))
          etter334 = p.iTide
            ? null
            : (etter334 ?? { gjelder: p.gjelder, dokument: d.id, id: p.id });
      }
    }
  }
  const ut: Fastholdelse[] = [];
  if (preklusjonen)
    ut.push({
      standpunkt: preklusjonen.id,
      varsel: { id: preklusjonen.gjelder, hjemmel: '32.2', svar: preklusjonen.svar },
    });

  const g = svaretPaaForholdet(t);
  if (g && grunnerFraForholdet(g).includes('avslaatt')) {
    ut.push({
      standpunkt: g.id,
      avslaget: avslaget(g, j),
    });
  }
  if (etter334)
    ut.push({
      standpunkt: etter334.id,
      varsel: { id: etter334.gjelder, hjemmel: '33.4' },
    });
  return ut;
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

/** Varselet et standpunkt om rettidighet i svaret gjelder (LV-U34). */
function varseletISvaret(hjemmel: Hjemmel): string {
  const spor = hjemmel === '33.6.2' ? 'frist' : VARSELSPOR[hjemmel];
  const omtale = brevtekstI(spor).varseletISvaret[hjemmel];
  if (!omtale) throw new KanIkkeUttrykkes(`rettidigheten etter § ${hjemmel} har ingen brevtekst`);
  return omtale;
}

/**
 * VS-U108 for et svar som ikke er skrevet ennå: om standpunktet om rettidighet `p` i et svar i sporet
 * `spor` står i brevet, med innsigelsene fra svarene før (`Saken.innsigelseneFoer`, #2736). `utelates`
 * leser bare innsigelsene i saken og sporet til svaret med `p`.
 */
export function rettidighetenStaarIBrevet(
  p: Extract<Standpunkt, { art: 'rettidighet' | 'spesifisering' }>,
  spor: Spor,
  innsigelseneFoer: Saken['innsigelseneFoer']
): boolean {
  return !utelates(p, {
    saken: { innsigelseneFoer } as Saken,
    nytt: { svar: [{ spor, standpunkter: [p] }] } as unknown as Dokument,
  });
}

/** VS-U96 punkt 27: beskrivelsen skiller svarene på varsler etter samme bestemmelse i brevet (#2451). */
function forbeholdetFor(s: Svar, j: Journalen): string {
  const e = j.element(s.gjelder);
  return e.art === 'utsagn' && e.utsagn.art === 'varsel'
    ? ORD.forbeholdFor(svaretGjelder(s).del, e.utsagn.hjemmel, e.utsagn.arbeid)
    : ORD.forbeholdFor(svaretGjelder(s).del, undefined, undefined);
}

/** Virkningen av å godta svaret på forholdet eller trekke påberopelsen (FM-77, VS-U146 punkt 12 og 20). */
function detDenFoererTil(utfall: Forholdsutfall, j: Journalen, svar?: Svar): string[] {
  const kravene = (utfall.faller_bort ?? []).map((id) => {
    const { spor, dokument } = j.krav(id);
    if (!erKravspor(spor))
      throw new KanIkkeUttrykkes(`${id} er ikke et krav om vederlag eller frist`);
    return ORD.aksept.kravet(brevtekstI(spor).kravetOm, j.brevet(dokument));
  });
  const avsluttet = 'saken' in utfall;
  const innsigelse = svar && innsigelsenI(svar);
  return [
    ...(svar && innsigelse?.mener
      ? [
          ORD.aksept.innsigelsen(
            innsigelse.hjemmel,
            innsigelse.mener,
            (innsigelse.foerstGitt ?? []).map((v) => ({
              sted: v.varsel ? stedetForVarsel(v.varsel, j) : undefined,
              dato: v.hendelse !== svar.dokument ? norskDato(v.dato) : undefined,
            }))
          ),
        ]
      : []),
    ...(kravene.length ? [ORD.aksept.fallerBort(kravene)] : []),
    avsluttet ? ORD.aksept.avsluttet : ORD.aksept.aapen,
  ];
}

/** LV-U4 punkt 3 og 6–13, og VS-U15 og KA-U22 ordrett, og innlegget etter MM-U47 punkt 2. */
function utsagnstekst(u: Utsagn, t: Tekst): string {
  const { j, saken, nytt, sak } = t;
  switch (u.art) {
    case 'aksept': {
      const svar = j.svar(u.gjelder);
      const godtar = ORD.aksept.godtar(
        brevtekstI(svar.spor).svaretGjelder(j.krav(svar.gjelder)),
        j.brevet(svar.dokument)
      );
      // GR-U7: enigheten gjelder beløpet eller dagene, ikke standpunktet til forholdet.
      const aksept =
        !erKravspor(svar.spor) ||
        !saken.subsidiaer[svar.spor].length ||
        (svar.spor === 'vederlag' && !svaretPaaForholdet(t))
          ? godtar
          : ORD.aksept.ikkeForholdet(
              godtar,
              svar.spor === 'vederlag' && u.utfall && 'poster' in u.utfall
                ? enigIOppgjoeret(u.utfall)
                : brevtekstI(svar.spor).enigI
            );
      // HF-U23 punkt 7: brevet sier bare at aksepten er sendt etter fristen (punkt 5).
      const medFristen = etterAkseptfristen(svar.akseptfrist, registrertDato(nytt))
        ? ORD.aksept.etterFristen(aksept, norskDato(svar.akseptfrist!))
        : aksept;
      if (
        u.utfall &&
        'poster' in u.utfall &&
        (svar.spor === 'vederlag' ||
          (svar.spor === 'frist' && u.utfall.poster.some((p) => p.innsigelser?.length)))
      ) {
        // GR-U7 og VS-U168. Vilkåret står også etter avslag og innsigelse mot varselet.
        const betinget = u.utfall.betinget;
        return [
          betinget ? `${medFristen} ${ORD.aksept.forutsetterForholdet}` : medFristen,
          ...(svar.spor === 'frist'
            ? godtakelsenIFristen(svar, u.utfall, j)
            : godtakelsenIVederlaget(svar, u.utfall, j)),
        ].join('\n');
      }
      return u.utfall && ('forholdet' in u.utfall || 'saken' in u.utfall)
        ? [medFristen, ...detDenFoererTil(u.utfall, j, svar)].join(' ')
        : medFristen;
    }
    case 'trekk': {
      const krav = j.krav(u.gjelder);
      // KA-U22, ordrett med saken satt inn. Har byggherren gitt endringsordren i saken, sier brevet ikke
      // hva trekket betyr for den (VS-U146 punkt 19).
      if (!erKravspor(krav.spor)) {
        const trekk = endringsordrenISaken(j)
          ? ORD.trekk.bareForholdet(sak)
          : ORD.trekk.forholdet(sak);
        return u.utfall && 'saken' in u.utfall
          ? [trekk, ...detDenFoererTil(u.utfall, j)].join(' ')
          : trekk;
      }
      const sporet = brevtekstI(krav.spor);
      const verdi = sporet.trukket(krav);
      return ORD.trekk.kravet(sporet.kravetOm, sak, j.brevet(krav.dokument), verdi);
    }
    case 'korrigering': {
      // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59), med partene skrevet fullt
      // ut (`docs/sprak.md`) og henvisningen etter LV-U44.
      const e = j.element(u.gjelder);
      const [dokument, tidligere] =
        e.art === 'krav'
          ? [e.krav.dokument, datoenIPaaberopelsen(innholdIForholdet(e.krav))]
          : e.art === 'utsagn' && e.utsagn.art === 'korrigering'
            ? [e.dokument, e.utsagn]
            : [null, null];
      if (dokument === null || tidligere === null)
        throw new KanIkkeUttrykkes(`${u.gjelder} har ingen opplysning om datoen`);
      return ORD.korrigering(
        DATOEN_GJELDER[u.felt],
        norskDato(u.dato),
        j.brevet(dokument),
        tidligere.felt === u.felt
          ? norskDato(tidligere.dato)
          : ORD.gjaldtNoeAnnet(DATOEN_GJELDER[tidligere.felt], norskDato(tidligere.dato))
      );
    }
    case 'kunnskapsdato': {
      // VS-U86 punkt 14, U-5 i BF-48, som brevet etter punkt 10 i MM-U59.
      const tidligere = saken.kunnskapsdatoer[u.gjelder];
      return [
        ORD.kunnskapsdato.oppgirNaa(klarOverUtgiftene(u.klar_over_utgiftene)),
        ORD.kunnskapsdato.gjelder(varseletISvaret('34.1.3'), stedetForVarsel(u.gjelder, j)),
        ...(tidligere
          ? [ORD.kunnskapsdato.tidligere(j.brevet(tidligere.dokument), norskDato(tidligere.dato))]
          : []),
      ].join(' ');
    }
    case 'bytte_av_varsel':
    case 'retting_av_varseldato':
      return varselendringstekst(u, t);
    case 'viser_til_varsel':
      return erFristvarsler(u.til)
        ? fristhenvisningstekst(u.gjelder, u.til, j)
        : henvisningstekst(u, j);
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
    case 'varsel':
    case 'foresporsel':
    case 'foresporselssvar':
      throw new KanIkkeUttrykkes(`${u.art} står bare i et brev i blankettform`);
    case 'henvisning_til_svar':
      throw new KanIkkeUttrykkes('Henvisningen finnes bare i eldre brev.');
  }
}

// ---------- Brevhodet (LV-U23, LV-U27) ----------

/** Utsagnene som svarer på, godtar eller bestrider det de `gjelder` (LV-U49). */
const SVARER_GODTAR_BESTRIDER = new Set<Utsagn['art']>([
  'aksept',
  // LV-U27: innlegget som viser til motpartens brev (skissen for BF-03, U-4).
  'innlegg',
]);

/**
 * Deres ref. i hodet på brevet `nytt`: merkingen på hvert av motpartens brev som utsagnene i
 * brevet svarer på, godtar eller bestrider, slik de uttrykkelig viser til dem (LV-U49, HF-U1),
 * i rekkefølgen etter brevnummeret (U-2 i BF-07). En ny kravversjon viser til byggherrens siste
 * svar på kravversjonen den erstatter, slik journalen står når den sendes, lest av `erstatter`
 * og `gjelder` og ikke av rekkefølgen (LV-U50, LV-U51). Et eget brev står ikke, og heller ikke
 * motpartens brev uten merking (LV-U27: «når de finnes»).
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
        .flatMap((p) => detRettidighetenGjelder(p, saken, j))
        // BL-14: varselet har egen linje når det står i et annet brev enn kravet.
        .map((h) => ({
          ...h,
          bareIRef: !s.bareVarselet && j.dokumentMed(h.id) === j.dokumentMed(s.gjelder),
        }))
    ),
    // VS-U113 og BL-14: brevet varselet for kravposten ble gitt i, som svaret bare på varselet nevner,
    // og som svaret på kravet nevner når varselet bestrides.
    ...nytt.svar.flatMap((s) =>
      s.bareVarselet
        ? varseleneISvaret(s, saken).map((v) => ({ id: v.krav, varsel: v.hjemmel }))
        : s.standpunkter.flatMap((p) => {
            const varselet = varseletIEtAnnetBrev(p, s, t);
            return varselet && p.art === 'rettidighet' && p.hjemmel !== '34.1.3'
              ? [{ id: varselet, varsel: p.hjemmel }]
              : [];
          })
    ),
    ...nytt.utsagn.flatMap((x) =>
      x.art === 'foresporselssvar'
        ? x.svarer_paa.map((h) => id(h.element))
        : SVARER_GODTAR_BESTRIDER.has(x.art) && x.art !== 'varsel' && 'gjelder' in x
          ? [x.gjelder].flat().map(id)
          : []
    ),
    ...nytt.krav.flatMap((k) => (k.erstatter ? sisteSvarPaa(k.erstatter, j).map(id) : [])),
    // LV-U49: kravet som svarer på forespørselen etter § 33.6.2, svarer på byggherrens brev.
    ...nytt.krav.flatMap((k) =>
      k.spor === 'frist' ? innholdIFristen(k).svarer_paa.map((h) => id(h.element)) : []
    ),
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
        brev.merking !== null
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
 * til noe brev (LV-U88 punkt 9).
 */
function staarIBrevet(p: Standpunkt, s: Svar, t: Pick<Tekst, 'j' | 'saken' | 'nytt'>): boolean {
  if (p.art !== 'rettidighet' || erVarselet(s.gjelder, t.j)) return true;
  return !utelates(p, t);
}

/** Varselet standpunktet gjelder, står i et dokument og ikke i et brev (VS-U146 punkt 10). */
const varseletIEtDokument = (p: Standpunkt, { varseletISvaret }: Saken): boolean =>
  p.art === 'rettidighet' &&
  varseletISvaret[varselnoekkelen(p.gjelder, p.hjemmel)]?.sendt !== undefined;

/**
 * Det et standpunkt om rettidighet gjelder: varselet, kravversjonen eller TEs svar på
 * forespørselen etter § 33.6.2, også når svaret er en begrunnelse i et eget brev (LV-U49, D-1 og
 * U-6 i BF-07, arbeidsvalgene A i #1497), også det første grunnlagskravet etter § 32.2
 * (VS-U86 punkt 10). Forespørselen, som brevteksten nevner for § 33.6.2, er byggherrens eget brev og holdes ute av
 * filteret på avsender i `lagDeresRef`.
 */
const detRettidighetenGjelder = (p: Standpunkt, saken: Saken, j: Journalen): Henvisning[] =>
  p.art === 'rettidighet' && p.hjemmel === '33.6.2'
    ? [...svareneTil(j.foresporsler, p.foresporsler!)].flatMap((id) =>
        id ? [{ id, varsel: p.hjemmel }] : []
      )
    : varseletIEtDokument(p, saken)
      ? []
      : p.art === 'rettidighet'
        ? [
            {
              // Etter § 34.1.3 gjelder standpunktet kravposten, og varselet er i `varseletISvaret` (OV-U152).
              id:
                (p.hjemmel === '34.1.3' &&
                  saken.varseletISvaret[varselnoekkelen(p.gjelder, p.hjemmel)]?.krav) ||
                p.gjelder,
              varsel: p.hjemmel,
            },
          ]
        : p.art === 'ikke_svar'
          ? [...svareneTil(j.foresporsler, p.foresporsler)].flatMap((id) => (id ? [{ id }] : []))
          : [];

/**
 * LV-U51: svaret på kravversjonen som ingen senere revisjon erstatter, eller ingen. Et svar bare på
 * varselet er ikke et svar på kravet (VS-U96 punkt 39, LV-U88 punkt 9).
 */
function sisteSvarPaa(krav: string, j: Journalen): string[] {
  const svar = j.dokumenter.flatMap((d) =>
    d.svar.filter((s) => s.gjelder === krav && !erSvarPaaVarselet(s, j))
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
 * Det en post erstatter, omtalt, med sakene som bestrider det, og det postene blir: beløpet når det
 * regnes (EO-U57, EO-U60), eller dagene per frist.
 */
export interface Erstatningen {
  utsagn: string[];
  saker: string[];
  /** Utsagnene, omtalt, når flere poster erstatter dem, og beløpet eller dagene er summen. */
  samletFor?: string[];
  beloepet?: Beloepsendringen;
  dager?: Dagene[];
}

/** Virkningen av postene og avslagene på det som er bestridt, etter ID-en til hver av dem. */
export interface Oppgjoersomtaler {
  erstatning: ReadonlyMap<string, Erstatningen>;
  /** Postene som står etter et avslag (EO-U73 ledd 1). */
  staar: ReadonlyMap<string, string[]>;
}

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
  omtaler: Oppgjoersomtaler = { erstatning: new Map(), staar: new Map() }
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
    ordene: Record<'kravpost' | 'frist', (...x: string[]) => string>,
    gjelder: string,
    saerskilt?: 'produktivitet'
  ) => {
    const { k, sak } = kravet(gjelder, saerskilt);
    return k.spor === 'frist' ? ordene.frist(sak) : ordene.kravpost(k.betegnelse ?? '', sak);
  };
  const p = ord.poster;
  // EO-U49 punkt 39 og 40, EO-U73 ledd 2: det posten erstatter, og det den blir.
  const erstatterLinjer = (id: string): string[] => {
    const e = omtaler.erstatning.get(id);
    if (!e) return [];
    return [
      ord.erstatter.linje(e.utsagn, e.saker),
      ...(e.beloepet ? [beloepsendringen(e.beloepet, null, e.samletFor)] : []),
      ...(e.dager ?? []).map((d) => dagendringen(d, null, e.samletFor)),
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
      return [...foerst, ...kravlinjer, ...gjengitt, ...erstatterLinjer(x.id)];
    });
    // Punkt 21: en post som gjengir en enighet, er ikke et tilbud.
    const gjengitt = iSporet.filter((x) => x.spor === 'frist' && x.gjengir).length;
    const tilbud =
      gjengitt === iSporet.length ? [] : [gjengitt ? p.tilbudUtenomGjengivelsen : p.tilbud];
    const avslagene = avslaatt.flatMap((a) => {
      const staar = omtaler.staar.get(a.id) ?? [];
      return [
        linjen(p.avslag, a.gjelder, a.saerskilt),
        ...(staar.length ? [ord.avslagetEndrerIkke(staar)] : []),
      ];
    });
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
