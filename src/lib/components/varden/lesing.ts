import { OMTALEN } from '#kjerne/innganger/blankett.ts';
import {
  innsigelsenIFristen,
  svaretGjelderFristvarselet,
  utregningIFristen,
  vilkaarForFriststandpunkt,
} from '#kjerne/spor/frist/format.ts';
import { posteneUtenFastBeloep } from '#kjerne/spor/vederlag/tekst.ts';
import type { Innsigelsen } from './svarvilkaar';
import { kravetOgSvaretIFristen, type Dagene, type KravetOgSvaretIFristen } from './fristoversikt';
import { kravetOgSvaret, innsigelsenFor, type KravetOgSvaret } from './vederlagsoversikt';

/**
 * Det Varden viser av saken, lest av kjernens utledning (#1331): brevene med sporene de
 * hører til, datoene partene har oppgitt, og standpunktene i et svar med vilkårene kjernen
 * gir dem. Modulen avgjør ingenting selv. Hvilke handlinger som er mulige, hva et brev
 * sier og hva en aksept gir, kommer fra kjernen gjennom `lagKjernesak`.
 */

import { omtalen, omtalenAvDokumentet } from '#kjerne/frosset/brevdeler.ts';
import { haerdet, oppramset } from './tekster/format';
import { detGodtatte, type Lukning } from './tekster/felles';
import type { Traaddel } from './dokumentlista';
import { svaretGjelder } from '#kjerne/frosset/brevtittel.ts';
import {
  datoenIPaaberopelsen,
  innholdIForholdet,
  innsigelsenIForholdet,
  kategori,
} from '#kjerne/spor/forhold/format.ts';
import {
  FORHOLDSGRUPPER,
  forholdet,
  forholdsordene,
  type Forholdsordene,
} from '#kjerne/spor/forhold/tekst.ts';
import { avslaarForholdet, grunnerFraForholdet } from '#kjerne/spor/forhold/frysing.ts';
import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
import { dokumenterI, kalenderdag, manglerBrevhode } from '#kjerne/format/leser.ts';
import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import {
  standpunkteneMedVilkaar,
  erInnsigelseIVederlaget,
  stedetForVarselet,
  vederlagsvarsleneI,
  fasteBeloepIKravet,
  kravposterI,
  svarenePaaKravpostene,
  svaretGjelderEtVarsel,
  utregningIVederlaget,
} from '#kjerne/spor/vederlag/format.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type { TilbudtHandling } from '#kjerne/kommandoer/handlinger.ts';
import type {
  Avsnitt,
  Blankettramme,
  Brevhode,
  Rammetekst,
  Dokument,
  Dokumentpunkt,
  Journalrad,
  Korrespondansetype,
  Krav,
  LagtTil,
  MenerOmVarselet,
  Part,
  Sendemaate,
  Spor,
  Standpunkt,
  Svar,
  Utfall,
  Varselhjemmel,
  Vedlegg,
} from '#kjerne/typer.ts';
import { SPOR, VARSELSPOR, erSvarbarVarselhjemmel, erStandpunktTilVarsel } from '#kjerne/typer.ts';
import {
  avsluttetAvTe,
  sakenErAapen,
  varLukketFoer,
  elementenesSpor,
  type Kjernesakkontekst,
  sisteDatoopplysning,
  alleKravene,
  beggeDelene,
  nesteIRekken,
  slikDenVises,
  bortfalletISporet,
  trekketISporet,
  tidligereSvar,
  type TidligereSvar,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { KUNNSKAPSDATO } from './tekster/kunnskapsdato';
import {
  detVarseletGjelder,
  type Utgiftene,
  utgifteneIVarselet,
  varsleneMedKunnskapsdato,
} from '#lib/kjernesak/vederlagskrav.ts';
import { punktnavnForFristvarsel } from '#lib/kjernesak/kravene.ts';
import type { DokumentISaken, Utledning, Utsagn } from '#kjerne/utledning/typer.ts';
import type { Betegnelse, BrevetISporet, Visning } from '#kjerne/utledning/visning.ts';
import type { EndringsordrenISaken } from './endringsordresvaret';
import { partstekstene, standpunktstekstene } from './blanketten';
import type { GjeldendeFristdato } from '#lib/kjernesak/brevtekst.ts';
import type { Snippet } from 'svelte';

/**
 * Ett brev i saken. `nummer` er brevets nummer i saken, som brevteksten kaller «brev 5»
 * (LV-U44), og `null` for et registrert brev uten nummer (LV-U45).
 */
export interface Brevet {
  id: string;
  nummer: number | null;
  avsender: Part;
  /** Parten som la til brevet og oppga datoen, også når avsenderen er motparten (OV-U79). */
  lagtTilAv: Part;
  registrert: string;
  /**
   * Datoen avsenderen oppgir at et registrert brev ble sendt (OV-U85), og `null` for et brev
   * sendt herfra, der `registrert` er sendingen.
   */
  sendt: string | null;
  spor: Spor[];
  art: 'krav' | 'svar' | 'aksept' | 'trekk' | 'varsel' | 'innlegg' | 'registrert' | 'annet';
  /** Brevet innlegget viser til (MM-U47 punkt 2), og `null` for et brev som ikke er et innlegg. */
  viserTil: string | null;
  /** Kjernens kode for forholdet et krav i forholdssporet påberoper, ellers `null`. */
  forhold: string | null;
  /** Vår ref., merkingen som ble frosset med brevet (LV-U44, LV-U24), eller `null`. */
  merking: string | null;
  /** Deres ref. som ble frosset med brevet (LV-U27, LV-U49), tom når det ikke har noen. */
  deresRef: string[];
  /** Opplysningene som ble frosset med brevet (LV-U88). */
  brevhode?: Brevhode;
  /** Ordene rundt brevteksten, frosset med et brev i format 3 (LV-U100). */
  rammetekst?: Rammetekst;
  /** Ordene rundt brevteksten i et brev i blankettform, frosset i format 5 (#3160). */
  blankettramme?: Blankettramme;
  /**
   * Omtalen av brevet slik brevteksten gir den: «brev K201-KOE-017-03 av 2. oktober 2026», eller
   * «totalentreprenørens e-post av …» for registrert korrespondanse uten merking (LV-U45).
   * Har avsenderen oppgitt merkingen, bruker omtalen den (LV-U44, LV-U45).
   */
  omtale: string | null;
  /** Tittelen som ble frosset med brevet (MM-U3, MM-U50), eller `null` når brevet ikke har en. */
  brevtittel: string | null;
  traadtittel?: string;
  /** Teksten slik den ble frosset da brevet ble skrevet; `null` for et registrert brev (MM-U17, MM-U50). */
  avsnitt: Avsnitt[] | null;
  /** Beskrivelsen den som la brevet til, oppga (OV-U16, OV-U79), og `null` for et brev sendt herfra. */
  beskrivelse: string | null;
  /** Vedleggene brevet binder, med ID-en og filnavnet, i brevets rekkefølge (LV-U14). */
  vedlegg: Pick<Vedlegg, 'vedlegg_id' | 'filnavn'>[];
  /** Bestemmelsene for varslene i brevet, tom for et brev uten varsel (OV-U25, VS-U48, VS-U52). */
  varselhjemler: Varselhjemmel[];
  /**
   * Varselet hvert svar bare på et varsel gjelder, per spor. Tidslinjen bruker navnet i
   * bestemt form, som «varselet om fristforlengelse» (VS-U96 punkt 39, #2481).
   */
  svarPaaVarselet: Partial<Record<Spor, string>>;
  /** Typen og sendemåten for korrespondanse lagt til (OV-U79), og `null` for et brev herfra. */
  korrespondansetype: Korrespondansetype | null;
  sendemaate: Sendemaate | null;
  /** Det partene har sagt i et dokument lagt til (OV-U150 punkt 2). Tom for et brev herfra. */
  punkter: readonly Dokumentpunkt[];
  /** D-13 i BF-49: dokumentasjonen korrespondansen ble lagt til på nytt i stedet for. */
  retter: Rettingen | null;
  /** Korrespondansen som ble lagt til på nytt i stedet for denne dokumentasjonen (OV-U17). */
  rettetAv: Rettingen | null;
  /** Siden som har rettet bort dokumentet fordi det ikke hører til saken (OV-U150 punkt 2), ellers `null`. */
  ikkeISaken: { lagtTilAv: Part; registrert: string } | null;
  /**
   * OV-U132, U-10 i BF-49: motpartens registreringer av samme korrespondanse, som tråden viser i
   * denne. Tom ellers.
   */
  ogsaaLagtTil: OgsaaLagtTil[];
  /** Sidene som oppga at det er samme korrespondanse (OV-U131, OV-U134). Tom ellers. */
  sammeOppgittAv: Part[];
  /** Registreringen tråden viser denne i (OV-U132), eller `null` når tråden viser den for seg. */
  vistI: string | null;
}

/** Motpartens registrering av samme korrespondanse, med datoen motparten oppga (OV-U123 punkt 11). */
export interface OgsaaLagtTil {
  id: string;
  lagtTilAv: Part;
  registrert: string;
  /** Kalenderdagen, eller `null` når datoen ikke kan leses. */
  sendt: string | null;
  /** Sendemåten motparten oppga (OV-U79). */
  sendemaate: Sendemaate | null;
  /** Vedleggene motparten la til med registreringen (#2922). */
  vedlegg: Brevet['vedlegg'];
  /** Det partene har sagt i dokumentet, slik registreringen oppga det (OV-U150 punkt 2). */
  punkter: readonly Dokumentpunkt[];
  /** Registreringen denne ble lagt til på nytt i stedet for (D-13 i BF-49). */
  retter: Rettingen | null;
}

/** Én registrering av korrespondansen i raden, med det siden som la den til, oppga (U-16 i BF-49). */
export type Registreringen = OgsaaLagtTil;

/**
 * Registreringene raden står for, den nyeste først: registreringen raden viser, og de tråden viser
 * i den (OV-U132). Sendedatoen er kalenderdagen.
 */
export function registreringene(
  b: Pick<
    Brevet,
    | 'id'
    | 'lagtTilAv'
    | 'registrert'
    | 'sendt'
    | 'sendemaate'
    | 'vedlegg'
    | 'punkter'
    | 'retter'
    | 'ogsaaLagtTil'
  >
): Registreringen[] {
  const egen: Registreringen = {
    id: b.id,
    lagtTilAv: b.lagtTilAv,
    registrert: b.registrert,
    sendt: b.sendt === null ? null : kalenderdag(b.sendt),
    sendemaate: b.sendemaate,
    vedlegg: b.vedlegg,
    punkter: b.punkter,
    retter: b.retter,
  };
  return [egen, ...b.ogsaaLagtTil].sort((x, y) => y.registrert.localeCompare(x.registrert));
}

/** Den andre registreringen i en retting, også når den står i et annet spor (U-11 og U-12 i BF-49). */
export type Rettingen = Pick<LagtTil, 'id' | 'registrert' | 'beskrivelse'>;

function artAv(d: Dokument): Brevet['art'] {
  if (d.svar.length) return 'svar';
  if (d.krav.length) return 'krav';
  const u = d.utsagn.find((x) => ['aksept', 'trekk', 'varsel', 'innlegg'].includes(x.art));
  return (u?.art as Brevet['art']) ?? 'annet';
}

const brevenePerUtledning = new WeakMap<Utledning, Brevet[]>();

/**
 * Byggherrens gjeldende svar når det gjelder det gjeldende kravet eller den gjeldende
 * påberopelsen i sporet, ellers `null`. Kortene under tråden viser bare et slikt svar (#3107).
 */
export function svaretPaaGjeldende(u: Utledning, spor: Spor): Svar | null {
  const s = slikDenVises(u).spor[spor];
  return s.gjeldendeSvar && s.gjeldendeSvar.gjelder === s.gjeldendeKrav?.id
    ? s.gjeldendeSvar
    : null;
}

/**
 * Brevene i saken i rekkefølgen i journalen, lest én gang per utledning og delt av alle
 * kallerne (#2000).
 */
export function brevene(u: Utledning): Brevet[] {
  const lest = brevenePerUtledning.get(u);
  if (lest) return lest;
  // Frosset, også brevene og listene i dem, så en kaller som endrer noe, feiler i stedet for å
  // endre det for de andre.
  const brev = Object.freeze(
    lesBrevene(u).map((b) =>
      Object.freeze({
        ...b,
        spor: Object.freeze(b.spor),
        avsnitt: b.avsnitt && Object.freeze([...b.avsnitt]),
        vedlegg: Object.freeze(b.vedlegg),
        varselhjemler: Object.freeze(b.varselhjemler),
        svarPaaVarselet: Object.freeze(b.svarPaaVarselet),
      })
    )
  ) as Brevet[];
  brevenePerUtledning.set(u, brev);
  return brev;
}

/** Parten som har sagt det som står i dokumentet. Har begge, er det den som la det til. */
const avsenderen = (d: DokumentISaken): Part =>
  d.innhold.some((p) => p.avsender === d.lagtTilAv) ? d.lagtTilAv : d.innhold[0]!.avsender;

/** Feltene bare et dokument lagt til har. */
const UTEN_DOKUMENT = {
  korrespondansetype: null,
  sendemaate: null,
  punkter: [],
  retter: null,
  rettetAv: null,
  ikkeISaken: null,
  ogsaaLagtTil: [],
  sammeOppgittAv: [],
  vistI: null,
} satisfies Partial<Brevet>;

/** Sporet til varselet et kort brev bytter eller retter datoen for (VS-U146 punkt 11). */
const sporetTilVarselendringen = (
  spor: ReadonlyMap<string, Spor>,
  x: Dokument['utsagn'][number]
): Spor | undefined => {
  if (x.art === 'bytte_av_varsel') return x.til[0] && VARSELSPOR[x.til[0].hjemmel];
  if (x.art !== 'retting_av_varseldato') return undefined;
  return spor.get(x.varsel);
};

function lesBrevene(u: Utledning): Brevet[] {
  const spor = elementenesSpor(u);
  // Innlegget hører til sporene til brevet det viser til, som står før det i journalen (G-7 i BF-03).
  const brevetsSpor = new Map<string, Spor[]>();
  const varselsvar = new Set(
    SPOR.flatMap((n) => beggeDelene(u, n)).flatMap((s) => s.svarPaaVarsler.map((x) => x.id))
  );
  const dokumentene = new Map(u.dokumentene.map((d) => [d.id, d]));
  const rettingen = (id: string | null | undefined): Rettingen | null => {
    const d = id ? dokumentene.get(id) : undefined;
    return d ? { id: d.id, registrert: d.registrert, beskrivelse: d.beskrivelse } : null;
  };
  const rettetBort = new Map(
    u.journal.flatMap((h) => (h.art === 'ikke_i_saken' ? [[h.retter, h] as const] : []))
  );
  const samme = u.sammeKorrespondanse;
  const vistI = new Map(samme.flatMap((g) => g.ogsaa.map((id) => [id, g.dokument] as const)));
  const gruppen = new Map(samme.map((g) => [g.dokument, g]));
  const dokumentet = (d: DokumentISaken): Brevet => {
    const g = gruppen.get(d.id);
    // Et punkt om et varsel har bestemmelsen, som sier hvilket spor det gjelder.
    const sporene = d.innhold.flatMap((p) => p.spor ?? (p.hjemmel ? [VARSELSPOR[p.hjemmel]] : []));
    brevetsSpor.set(d.id, [...new Set(sporene)]);
    return {
      id: d.id,
      nummer: null,
      avsender: avsenderen(d),
      lagtTilAv: d.lagtTilAv,
      registrert: d.registrert,
      sendt: d.sendt,
      spor: [...new Set(sporene)],
      art: 'registrert',
      viserTil: null,
      forhold: null,
      merking: null,
      deresRef: [],
      omtale: omtalenAvDokumentet(d),
      brevtittel: null,
      avsnitt: null,
      beskrivelse: d.beskrivelse,
      vedlegg: d.dokumentasjon.map(({ vedlegg_id, filnavn }) => ({ vedlegg_id, filnavn })),
      varselhjemler: [],
      svarPaaVarselet: {},
      korrespondansetype: d.korrespondansetype,
      sendemaate: d.sendemaate,
      punkter: d.innhold,
      retter: rettingen(d.retter),
      rettetAv: rettingen(d.rettetAv),
      ikkeISaken: rettetBort.get(d.id) ?? null,
      ogsaaLagtTil: (g?.datoer ?? []).flatMap((x) => {
        const o = x.dokument === d.id ? undefined : dokumentene.get(x.dokument);
        return o
          ? [
              {
                id: o.id,
                lagtTilAv: o.lagtTilAv,
                registrert: o.registrert,
                sendt: x.sendt,
                sendemaate: o.sendemaate,
                vedlegg: o.dokumentasjon.map(({ vedlegg_id, filnavn }) => ({
                  vedlegg_id,
                  filnavn,
                })),
                punkter: o.innhold,
                retter: rettingen(o.retter),
              },
            ]
          : [];
      }),
      sammeOppgittAv: g?.henvisningFra ?? [],
      vistI: vistI.get(d.id) ?? null,
    };
  };
  const brev = u.journal.flatMap((h): Brevet[] => {
    const lagtTil = h.art === 'lagt_til' ? dokumentene.get(h.lagtTil.id) : undefined;
    if (lagtTil) return [dokumentet(lagtTil)];
    if (h.art !== 'dokument') return [];
    const d = h.dokument;
    const innlegg = d.utsagn.find((x): x is Utsagn<'innlegg'> => x.art === 'innlegg');
    const i = new Set<Spor>([
      ...d.krav.map((k) => k.spor),
      ...d.svar.map((s) => s.spor),
      // Et varsel har sporet selv, som et varsel for en kravpost (VS-U53).
      ...d.utsagn.flatMap((x) => {
        const s =
          sporetTilVarselendringen(spor, x) ??
          ('gjelder' in x && typeof x.gjelder === 'string' ? spor.get(x.gjelder) : undefined) ??
          spor.get(x.id);
        return s ? [s] : [];
      }),
      ...((innlegg && brevetsSpor.get(innlegg.gjelder)) ?? []),
    ]);
    brevetsSpor.set(d.id, [...i]);
    return [
      {
        id: d.id,
        nummer: d.brevnummer,
        avsender: d.avsender,
        lagtTilAv: d.avsender,
        registrert: d.registrert,
        sendt: null,
        spor: [...i],
        art: artAv(d),
        viserTil: innlegg?.gjelder ?? null,
        forhold: innholdIForholdet(d.krav.find((k) => k.spor === 'forhold')).underkategori,
        merking: d.merking,
        deresRef: d.deresRef,
        brevhode: d.brevhode ?? undefined,
        rammetekst: d.rammetekst ?? undefined,
        blankettramme: d.blankettramme,
        omtale: omtalen(d),
        brevtittel: d.brevtittel,
        ...(d.traadtittel === undefined ? {} : { traadtittel: d.traadtittel }),
        avsnitt: d.brevtekst,
        beskrivelse: null,
        vedlegg: d.dokumentasjon.map(({ vedlegg_id, filnavn }) => ({ vedlegg_id, filnavn })),
        varselhjemler: d.utsagn.flatMap((x) => (x.art === 'varsel' ? [x.hjemmel] : [])),
        svarPaaVarselet: Object.fromEntries(
          SPOR.flatMap((spor) => {
            const navn = new Set(
              d.svar
                .filter((s) => s.spor === spor && varselsvar.has(s.id))
                .map((s) => svaretGjelder(s).del)
            );
            return navn.size ? [[spor, oppramset([...navn])]] : [];
          })
        ),
        ...UTEN_DOKUMENT,
      },
    ];
  });
  // OV-U132: korrespondansen står i sporene til hver registrering av den.
  const medId = new Map(brev.map((b) => [b.id, b]));
  for (const g of samme) {
    const vist = medId.get(g.dokument)!;
    vist.spor = [...new Set([g.dokument, ...g.ogsaa].flatMap((id) => brevetsSpor.get(id) ?? []))];
  }
  return brev;
}

/**
 * `null` når kjernen sier at brevhodet mangler (`manglerBrevhode`, MM-U2), og `undefined` når
 * brevet kan vises uten de frosne feltene.
 */
export function sendtBrevhode(brev: Brevet, journal: Journalrad[]): Brevhode | null | undefined {
  if (brev.brevhode) return brev.brevhode;
  const rad = journal.find((r) => r.event_id === brev.id);
  return rad && manglerBrevhode(rad) ? null : undefined;
}

/**
 * Brevene i tråden på siden for sporet, i rekkefølgen i journalen: alle brevene i saken på siden
 * for forholdet, og brevene i sporet på siden for et krav (oppdragsgiver 13.11, #1898).
 */
/** Dokumentet er rettet: det er lagt til på nytt, eller det hører ikke til saken. */
export const erRettet = (b: Pick<Brevet, 'rettetAv' | 'ikkeISaken'>): boolean =>
  b.rettetAv !== null || b.ikkeISaken !== null;

export const brevITraaden = (brev: Brevet[], spor: Spor): Brevet[] =>
  brev.filter((b) => b.vistI === null && (spor === 'forhold' || b.spor.includes(spor)));

export function ulesteBrev(
  brev: readonly Brevet[],
  part: Part | null,
  leste: ReadonlySet<string> | null
): Brevet[] {
  return part && leste
    ? brev.filter((b) => b.vistI === null && b.avsender !== part && !leste.has(b.id))
    : [];
}

/** Flaten for raden i brevtråden: grønt for en virksom enighet, den aktive tonen og hvit (`null`). */
export type Flate = 'enige' | 'gjeldende' | null;

/**
 * Brevene med kravversjonen en ny kravversjon følger opp, per brev med
 * den nye (`oppdatertI` i kjernens `brevtraaden`).
 */
export function nyeKravversjoner(
  deler: ReadonlyMap<string, readonly BrevetISporet[]>
): Map<string, string[]> {
  const ut = new Map<string, string[]>();
  for (const [id, delene] of deler)
    for (const d of delene)
      if (d.art === 'krav' && d.oppdatertI)
        ut.set(d.oppdatertI, [...(ut.get(d.oppdatertI) ?? []), id]);
  return ut;
}

/**
 * Flaten for brevets rad (system.md, «Brevtråden, versjon 2»). På siden for vederlaget og fristen
 * får raden flaten for sporets del av brevet. Tråden på siden for forholdet er tråden for hele saken
 * (oppdragsgiver 30.11): den aktive tonen hvis noe i brevet gjelder, grønt bare hvis alt i brevet
 * som har en tilstand, hører til en virksom enighet, og ellers hvit (MM-U10). Tilstanden
 * per spor er kjernens (`brevtraaden`).
 */
export function flaten(deler: readonly BrevetISporet[], spor: Spor): Flate {
  const aktuelle = spor === 'forhold' ? deler : deler.filter((d) => d.spor === spor);
  const tilstander = aktuelle.flatMap((d) => d.tilstand ?? []);
  if (!tilstander.length) return null;
  return tilstander.every((t) => t === 'enige') ? 'enige' : 'gjeldende';
}

/** Brevet en rad med virksom enighet hører sammen med, og ordet fra datolinja for det. */
export interface Enighetsparet {
  med: string[];
  ord: string[];
}

/**
 * Paret for et brev med dobbel ring (#3086): brevene raden med virksom enighet hører sammen med,
 * lest fra relasjonene kjernen gir (`brevtraaden`). Ved sammenfall er det kravet og svaret
 * (GR-U10), og ved aksept svaret og aksepten (KA-U1, #2582). Ordet er det datolinja bruker
 * (språkfila, «Datolinja i brevtråden»). `null` når raden ikke har flaten for enighet.
 */
export function enighetsparet(deler: readonly Traaddel[], spor: Spor): Enighetsparet | null {
  if (flaten(deler, spor) !== 'enige') return null;
  const aktuelle = spor === 'forhold' ? deler : deler.filter((d) => d.spor === spor);
  const par = aktuelle.flatMap((d): [string, string][] => {
    if (d.tilstand !== 'enige') return [];
    const godkjent = d.spor === 'forhold' ? 'enig' : 'godkjent';
    const godtatt = `${detGodtatte(!!d.avslag)} godtatt`;
    if (d.art === 'aksept') return d.godtar ? [[d.godtar, godtatt]] : [];
    if (d.art === 'svar' && d.godtattI) return [[d.godtattI, godtatt]];
    if (d.art === 'svar') return d.svarPaa ? [[d.svarPaa, godkjent]] : [];
    if (d.art === 'krav') return d.besvartI ? [[d.besvartI, godkjent]] : [];
    return [];
  });
  return {
    med: [...new Set(par.map(([id]) => id))],
    ord: [...new Set(par.map(([, ord]) => ord))],
  };
}

/**
 * Hvert krav i sporet som et senere krav i et annet brev følger opp, med brevet som følger opp
 * (U-5 i BF-44). Et krav står ved registreringen tråden viser det i (`vistI`, OV-U132), som
 * `oppdatertI` i kjernens `brevtraaden`.
 */
function oppfoelgingeneISporet(u: Utledning, spor: Spor, brev: Map<string, Brevet>) {
  const vist = (id: string) => brev.get(id)?.vistI ?? id;
  return beggeDelene(u, spor).flatMap(({ krav }) =>
    krav.flatMap((k, i) => {
      const dokument = vist(k.dokument);
      const oppfoelgingen = nesteIRekken(u, krav, i);
      const neste = oppfoelgingen && brev.get(vist(oppfoelgingen.dokument));
      return neste && dokument !== neste.id ? [{ dokument, neste }] : [];
    })
  );
}

export function oppfoelgingene(u: Utledning, alle: Brevet[]): Map<string, Brevref> {
  const brev = new Map(alle.map((b) => [b.id, b]));
  const SPORENE = ['forhold', 'vederlag', 'frist'] as const;
  // Et brev med et krav som gjelder i et annet spor, er ikke fulgt opp som helhet.
  const gjelder = new Set(
    SPORENE.flatMap((s) => {
      const id = slikDenVises(u).spor[s].gjeldendeKrav?.dokument;
      return id ? [brev.get(id)?.vistI ?? id] : [];
    })
  );
  const ut = new Map<string, Brevref>();
  for (const s of SPORENE)
    for (const { dokument, neste } of oppfoelgingeneISporet(u, s, brev))
      if (!gjelder.has(dokument)) ut.set(dokument, ref(neste));
  return ut;
}

/** Det en tekst trenger for å vise til et brev, med eller uten nummer. */
export type Brevref = Pick<Brevet, 'id' | 'nummer' | 'registrert' | 'omtale' | 'art'>;

const ref = ({ id, nummer, registrert, omtale, art }: Brevref): Brevref => ({
  id,
  nummer,
  registrert,
  omtale,
  art,
});

/** Brevet eller dokumentet et varsel står i. */
export const stedet = (h: { dokument: string } | { hendelse: string }): string =>
  'dokument' in h ? h.dokument : h.hendelse;

/** Brevet med dokumentet `id`. */
export const brevet = (u: Utledning, id: string) => brevene(u).find((b) => b.id === id) ?? null;

/** Brevet eller dokumentet `b`. Et dokument omtales med `sendt`, datoen totalentreprenøren sist oppga for varselet i det. */
export const brevetMedDatoen = (
  b: Brevet,
  sendt: string,
  punktnavn: string | null = null
): Brevet =>
  b.korrespondansetype
    ? {
        ...b,
        omtale: OMTALEN.punktIDokument(
          haerdet(punktnavn),
          omtalenAvDokumentet({
            innhold: [...b.punkter],
            korrespondansetype: b.korrespondansetype,
            sendt,
          })
        ),
      }
    : b;

/** Brevet eller dokumentet `b` varselet `id` står i, med datoen totalentreprenøren sist oppga (VS-U146 punkt 10 og 11). */
export const brevetMedVarselet = (u: Utledning, b: Brevet, id: string, dato: string): Brevet =>
  brevetMedDatoen(b, dato, punktnavnForFristvarsel(u, id));

const elementenePerUtledning = new WeakMap<Utledning, Map<string, Brevet>>();

/** Brevet med kravet, svaret eller utsagnet `id`, slått opp én gang per utledning. */
export function brevMedElement(u: Utledning, id: string): Brevet | null {
  let kart = elementenePerUtledning.get(u);
  if (!kart) {
    kart = new Map();
    for (const h of u.journal) {
      if (h.art !== 'dokument') continue;
      const b = brevet(u, h.dokument.id);
      if (!b) continue;
      for (const x of [...h.dokument.krav, ...h.dokument.svar, ...h.dokument.utsagn])
        kart.set(x.id, b);
    }
    // Varslene kravpostene bygger på, ligger i kravet og har brevet de viser til (VS-U146 punkt 9).
    for (const h of u.journal) {
      if (h.art !== 'dokument') continue;
      for (const v of vederlagsvarsleneI(h.dokument)) {
        const b = kart.has(v.id) ? null : brevet(u, stedetForVarselet(v));
        if (b) kart.set(v.id, b);
      }
    }
    elementenePerUtledning.set(u, kart);
  }
  return kart.get(id) ?? null;
}

/** Svaret og kravpostene slik kjernen leser dem, for `svarvirkninger.ts`. */
export { erVarselsvar } from '#kjerne/format/leser.ts';
export { kravposterI, svarenePaaKravpostene };

/** Brevet utsagnet `id` står i, som forespørselen etter § 33.6.2. */
export const brevMedUtsagn = brevMedElement;

/** Svaret utkastet gir i sporet i forhåndsvisningen `etter`, eller `null`. */
export function nyttSvarIUtkastet(u: Utledning, etter: Utledning | null, spor: Spor) {
  if (!etter) return null;
  const kjent = new Set(u.spor[spor].svar.map((x) => x.id));
  return etter.spor[spor].svar.find((x) => !kjent.has(x.id)) ?? null;
}

export interface Svarsummene {
  /** Navnet på sumraden i brevet. */
  navn: string;
  /** Summen i tabellen over kravpostene i brevet. */
  iBrevet: number;
  /** Summen når ingen av innsigelsene fører frem, eller `null` når den er den samme (#3760). */
  utenInnsigelsene: number | null;
}

/**
 * Summene i svaret på vederlagskravet, eller `null` når tabellen i brevet ikke har en sum for det
 * byggherren godkjenner.
 */
export function svarsummene(svar: Svar, u: Utledning): Svarsummene | null {
  const brevtekst = dokumentene(u).find((d) => d.id === svar.dokument)?.brevtekst ?? [];
  const sumraden = brevtekst
    .flatMap((a) => (a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter : []))
    .flatMap((r) => (r.art === 'tabell' && r.gjelder === 'kravpost' && r.sum ? [r.sum] : []))[0];
  const navn = sumraden?.flatMap((c) => c.tekst).find((l) => l.art === 'tekst')?.tekst;
  const iBrevet = sumraden?.at(-1)?.tekst.find((l) => l.art === 'beloep')?.beloep;
  if (navn === undefined || iBrevet === undefined) return null;
  const sum = utregningIVederlaget(svar.utregning).subsidiaert_godkjent_beloep ?? iBrevet;
  return { navn, iBrevet, utenInnsigelsene: sum === iBrevet ? null : sum };
}

/** Dagen brevet ble sendt, slik avsenderen oppga den, eller dagen det ble sendt herfra. */
export const dagenSendt = (b: Brevet): string =>
  kalenderdag(b.sendt ?? b.registrert) ?? kalenderdag(b.registrert)!;

/** Dokumentene i saken, i rekkefølgen i journalen. */
export const dokumentene = (u: Pick<Utledning, 'journal'>) => [...dokumenterI(u.journal)];

/** En dato en part har oppgitt i et brev, med brevet den står i. */
export interface OppgittDato {
  dato: string;
  hva: 'paalegg_mottatt' | 'klar_over_forholdet' | 'klar_over_utgiftene';
  /** Utgiftene datoen etter § 34.1.3 gjelder. */
  utgifter?: Utgiftene;
  oppgittAv: Part;
  brev: Brevref;
  spor: Spor[];
}

/**
 * Datoene partene har oppgitt: når TE mottok pålegget eller ble klar over forholdet
 * (påberopelsen og korrigeringene, `datoopplysninger` i utledningen, MM-U59 punkt 10), og når TE
 * ble klar over at utgiftene etter § 34.1.3 ville påløpe (`kunnskapsdatoer`, VS-U86). Løsningen vurderer dem ikke (MM-U12, MM-U50).
 */
export function oppgitteDatoer(u: Utledning): OppgittDato[] {
  const brev = new Map(brevene(u).map((b) => [b.id, b]));
  const ut: OppgittDato[] = [];
  for (const o of u.datoopplysninger) {
    const b = brev.get(o.dokument);
    if (b) ut.push({ dato: o.dato, hva: o.felt, oppgittAv: 'TE', brev: ref(b), spor: ['forhold'] });
  }
  // U-2 i BF-48: hver dato TE har oppgitt for når utgiftene etter § 34.1.3 ble kjent.
  for (const o of u.kunnskapsdatoer) {
    const b = brev.get(o.dokument);
    if (b)
      ut.push({
        dato: o.dato,
        hva: 'klar_over_utgiftene',
        utgifter: utgifteneIVarselet(u, o.varsel),
        oppgittAv: 'TE',
        brev: ref(b),
        spor: ['vederlag'],
      });
  }
  return ut;
}

/** TEs opplysning om datoen etter VS-U26, i påberopelsen eller en korrigering (MM-U59 punkt 10). */
export interface Datoopplysningen {
  /** Påberopelsen eller korrigeringen med opplysningen, som handlingen `korrigere:<id>` viser til. */
  id: string;
  hva: 'paalegg_mottatt' | 'klar_over_forholdet';
  dato: string;
  brev: Brevref;
  korrigering: boolean;
  /** Opplysningen før denne i samme felt, som en korrigering viser til. */
  forrige: Datoopplysningen | null;
  /** TEs siste opplysning i feltet. */
  siste: boolean;
  /** Brevet med korrigeringen av denne opplysningen, `null` for den siste. */
  korrigertI: Brevref | null;
}

/** TEs opplysninger om datoen i rekkefølgen i journalen, med brevene de står i. */
export function datoopplysningene(u: Utledning): Datoopplysningen[] {
  const brev = new Map(brevene(u).map((b) => [b.id, b]));
  const ut: Datoopplysningen[] = [];
  for (const o of u.datoopplysninger) {
    const b = brev.get(o.dokument);
    if (!b) continue;
    const forrige = ut.findLast((x) => x.hva === o.felt) ?? null;
    if (forrige) forrige.korrigertI = ref(b);
    ut.push({
      id: o.id,
      hva: o.felt,
      dato: o.dato,
      brev: ref(b),
      korrigering: o.korrigering,
      forrige,
      siste: sisteDatoopplysning(u, o.felt) === o,
      korrigertI: null,
    });
  }
  return ut;
}

/**
 * TEs opplysning om datoen TE ble klar over at utgiftene etter § 34.1.3 annet ledd ville påløpe,
 * i varselet, i vederlagskravet eller i et eget brev (VS-U86 punkt 12–14, G-7 i BF-48).
 */
export interface Kunnskapsdatoen {
  /** Varselet, kravet eller det egne utsagnet med opplysningen (`Kunnskapsopplysning.id`). */
  id: string;
  /** Varselet etter § 34.1.3 datoen gjelder. Opplysningene om hvert varsel står for seg (VS-U146 punkt 17). */
  varsel: string;
  dato: string;
  brev: Brevref;
  /** Opplysningen står i et eget brev etter VS-U86 punkt 14. */
  egen: boolean;
  /** Opplysningen ble TEs siste om varselet da den ble gitt (VS-U85). */
  blirSiste: boolean;
  /** TEs siste opplysning om varselet da det egne brevet ble sendt, som brevet nevner. */
  forrige: Kunnskapsdatoen | null;
  /** TEs siste opplysning om varselet (VS-U85). */
  siste: boolean;
  /** Det egne brevet med TEs neste opplysning om varselet, `null` når ingen er sendt etter denne. */
  endretI: Brevref | null;
}

/**
 * TEs opplysninger om kunnskapsdatoen i rekkefølgen i journalen, med brevene de står i. Datoen i
 * et varsel lagt til etter TEs siste opplysning står som opplysningen i det brevet (VS-U85).
 */
export function kunnskapsdatoene(u: Utledning): Kunnskapsdatoen[] {
  const lest = kunnskapsdatoenePerUtledning.get(u);
  if (lest) return lest;
  const brev = new Map(brevene(u).map((b) => [b.id, b]));
  const egne = new Set(
    u.journal.flatMap((h) =>
      h.art === 'dokument'
        ? h.dokument.utsagn.flatMap((x) => (x.art === 'kunnskapsdato' ? [x.id] : []))
        : []
    )
  );
  const ut: Kunnskapsdatoen[] = [];
  const siste = new Map<string, Kunnskapsdatoen>();
  for (const o of u.kunnskapsdatoer) {
    const b = brev.get(o.dokument);
    if (!b) continue;
    const egen = egne.has(o.id);
    const forrige = siste.get(o.varsel) ?? null;
    const x: Kunnskapsdatoen = {
      id: o.id,
      varsel: o.varsel,
      dato: o.dato,
      brev: ref(b),
      egen,
      blirSiste: o.blirSiste,
      forrige: egen ? forrige : null,
      siste: false,
      endretI: null,
    };
    if (egen && forrige) forrige.endretI = ref(b);
    if (o.blirSiste) siste.set(o.varsel, x);
    ut.push(x);
  }
  for (const x of siste.values()) x.siste = true;
  kunnskapsdatoenePerUtledning.set(u, ut);
  return ut;
}

const kunnskapsdatoenePerUtledning = new WeakMap<Utledning, Kunnskapsdatoen[]>();

/** TEs siste opplysning om kunnskapsdatoen for varselet, eller `null` når datoen ikke er oppgitt (VS-U85). */
export const sisteKunnskapsdatoen = (u: Utledning, varsel: string): Kunnskapsdatoen | null =>
  kunnskapsdatoene(u).find((o) => o.varsel === varsel && o.siste) ?? null;

/** Et varsel etter § 34.1.3 i saken, med TEs opplysninger om når utgiftene det gjelder, ble kjent. */
export interface Kunnskapsdatovarselet {
  id: string;
  /** Det varselet gjelder, når saken har flere varsler etter § 34.1.3: kravpostene, eller TEs egne ord. */
  navn: string | null;
  utgifter: Utgiftene;
  /** Brevet varselet står i. */
  varselbrev: string | null;
  opplysningene: Kunnskapsdatoen[];
  /**
   * Brevet handlingen for datoen står ved: TEs siste opplysning, eller varselet når datoen ikke er oppgitt
   * (U-4 i BF-48). Handlingen står i verktøylinja over brevet (#3087).
   */
  handlingVed: string | null;
}

/** Varslene det egne brevet med kunnskapsdatoen kan gjelde, hvert for seg (VS-U146 punkt 17). */
export function kunnskapsdatovarslene(u: Utledning): Kunnskapsdatovarselet[] {
  const varslene = varsleneMedKunnskapsdato(u);
  return varslene.map((id) => {
    const opplysningene = kunnskapsdatoene(u).filter((o) => o.varsel === id);
    const varselbrev = brevMedUtsagn(u, id)?.id ?? null;
    return {
      id,
      navn: varslene.length > 1 ? KUNNSKAPSDATO.navnet(detVarseletGjelder(u, id)) : null,
      utgifter: utgifteneIVarselet(u, id),
      varselbrev,
      opplysningene,
      handlingVed: opplysningene.find((o) => o.siste)?.brev.id ?? varselbrev,
    };
  });
}

/** Varslene etter § 34.1.3 kjernen tilbyr TE å oppgi datoen for (`oppgi_kunnskapsdato:<id>`). */
export const kunnskapsdatoerTilbudt = (
  tilbudte: readonly { type: string; gjelder: string | null }[]
): string[] =>
  tilbudte.flatMap((h) => (h.type === 'oppgi_kunnskapsdato' && h.gjelder ? [h.gjelder] : []));

/** Forbeholdet om ubesvart forhold er en forutsetning i «Forholdet» (BL-10). */
const harForbeholdet = ({ punkt, oppbygning }: Pick<Avsnitt, 'punkt' | 'oppbygning'>): boolean =>
  punkt === FORHOLDET &&
  oppbygning?.art === 'blankett' &&
  oppbygning.ruter.some((r) => r.art === 'forutsetning');

/**
 * Svaret ble gitt mens forholdet ikke var besvart, og brevet har punktet med forbeholdet (GR-U34):
 * brevet hadde ikke noe svar på forholdet foran seg.
 */
export const medForbehold = (u: Utledning, svar: Svar, svarbrev: Brevet): boolean =>
  u.svar[svar.id]?.forholdssvaret === null &&
  svar.paaberopelse !== null &&
  !!svarbrev.avsnitt?.some(harForbeholdet);

/**
 * I lesekortene står bare de standpunktene om varsler som kjernen fant i de sendte brevene.
 * I skjemaet kan byggherren også se egne valg som ikke kommer med i brevet (MM-U60 punkt 7).
 */
export function meddeltISaken(
  u: Utledning,
  tidligere: readonly TidligereSvar[] = tidligereSvar(u)
) {
  const perId = new Map(tidligere.map((x) => [x.standpunkt.id, x]));
  const meddelt = (s: Standpunkt) =>
    (!erStandpunktTilVarsel(s) && s.art !== 'ikke_svar') || perId.has(s.id);
  return { meddelt, perId };
}

/** Det et av byggherrens svar om et varsel gjaldt, og brevet det står i (VS-U178). */
export interface Svargjenstand {
  art: 'krav' | 'paaberopelse' | 'varsel' | 'spesifisering' | 'foresporselssvar' | 'begrunnelse';
  brev: Brevet | null;
  /** Kravet hadde flere kravposter. */
  flerePoster: boolean;
}

export function svaretGjaldt(u: Utledning, { svar, standpunkt }: TidligereSvar): Svargjenstand {
  const krav = alleKravene(u, svar.spor).find((k) => k.id === svar.gjelder);
  const brev = brevMedElement(u, svar.gjelder);
  const flerePoster = krav?.spor === 'vederlag' && kravposterI(krav).length > 1;
  // Et eget svar på et varsel i kravet har kravets ID (VS-U146 punkt 16).
  const varselet =
    (svar.spor === 'vederlag' && svaretGjelderEtVarsel(svar)) ||
    (svar.spor === 'frist' && svaretGjelderFristvarselet(svar));
  const art =
    standpunkt.art === 'ikke_svar'
      ? 'begrunnelse'
      : krav && !varselet
        ? svar.spor === 'forhold'
          ? 'paaberopelse'
          : 'krav'
        : standpunkt.hjemmel === '33.6.2'
          ? 'foresporselssvar'
          : standpunkt.hjemmel === '33.6.1'
            ? 'spesifisering'
            : 'varsel';
  return { art, brev, flerePoster };
}

/** Et standpunkt eller en grunn fra svaret på forholdet slik det sto da brevet ble sendt. */
export type Standpunktet = {
  vilkaar?: Innsigelsen[];
  heller?: boolean;
} & ({ grunn: Subsidiaergrunn; brev: Brevref } | { standpunkt: Standpunkt });

// LV-U107: leselinjen viser det nærmeste vilkåret én gang for sammenhengende standpunkter.
function vederlagslinjene(
  svar: Svar,
  grunner: Subsidiaergrunn[],
  brev: Brevet | null
): Standpunktet[] {
  const grunnene = grunner.map((grunn) => [{ art: 'grunn' as const, grunn, brev: brev! }]);
  const vilkaar = new Map<string, Innsigelsen[]>();
  const linjer: Standpunktet[] = grunner.map((grunn, i) => ({
    grunn,
    brev: ref(brev!),
    ...(i ? { vilkaar: grunnene[i - 1], heller: i > 1 } : {}),
  }));
  for (const { x, foran } of standpunkteneMedVilkaar(svar)) {
    if (x.art === 'beloep' && x.godkjent === undefined) continue;
    const siste = foran.at(-1);
    const linje: Standpunktet = { standpunkt: x };
    if (siste) {
      const id = siste.standpunkt.id;
      if (!vilkaar.has(id)) vilkaar.set(id, [innsigelsenFor(siste)]);
      linje.vilkaar = vilkaar.get(id);
      linje.heller = grunner.length + foran.length > 1;
    } else if (grunner.length && (x.art !== 'rettidighet' || erInnsigelseIVederlaget(x))) {
      linje.vilkaar = grunnene.at(-1);
      linje.heller = grunner.length > 1;
    }
    linjer.push(linje);
  }
  return linjer;
}

/**
 * Linjene i brevets rekkefølge med vilkårene i svaret (LV-U107). Grunnene
 * fra svaret på forholdet brevet hadde foran seg står først (OV-U33,
 * `Svarberegning.forholdssvaret`). Et svar på forholdet revidert etter brevet endrer ikke det
 * brevet sa. `u` er saken med svaret, for et utkast forhåndsvisningen. Et svar på et varsel som
 * står alene (VS-U79), har ingen beregning i `u.svar`, og kalleren gir svaret på forholdet det
 * fryses med (`forholdssvaret`).
 */
export function standpunktene(
  svar: Svar,
  u: Utledning,
  forholdssvaret?: Svar | null
): Standpunktet[] {
  const beregning = u.svar[svar.id];
  if (!beregning && forholdssvaret === undefined)
    throw new Error(`Svaret ${svar.id} er ikke i saken`);
  const g = beregning
    ? beregning.forholdssvaret
      ? u.svar[beregning.forholdssvaret].svar
      : null
    : (forholdssvaret ?? null);
  const grunner = g ? grunnerFraForholdet(g) : [];
  if (svar.spor === 'vederlag')
    return vederlagslinjene(svar, grunner, g ? brevet(u, g.dokument)! : null);
  const grunnbrev = g && brevet(u, g.dokument);
  const grunnene: Innsigelsen[] = grunnbrev
    ? grunner.map((grunn) => ({ art: 'grunn', grunn, brev: grunnbrev }))
    : [];
  const linjer: Standpunktet[] = grunnbrev
    ? grunner.map((grunn, i) => ({
        grunn,
        brev: ref(grunnbrev),
        ...(i ? { vilkaar: grunnene.slice(0, i) } : {}),
      }))
    : [];
  const vilkaar = new Map<string, Innsigelsen[]>();
  for (const s of svar.standpunkter) {
    const foran =
      svar.spor === 'frist'
        ? vilkaarForFriststandpunkt(svar.standpunkter, s, !!grunner.length)
        : s.art === 'forhold'
          ? svar.standpunkter.filter((p) => innsigelsenIForholdet(p))
          : null;
    if (!foran || (!foran.length && !grunnene.length)) {
      linjer.push({ standpunkt: s });
      continue;
    }
    // Samme vilkår vises én gang for sammenhengende standpunkter (#2182).
    const id = JSON.stringify(foran.map((p) => p.id));
    if (!vilkaar.has(id)) {
      const liste = [...grunnene];
      for (const p of foran) {
        const i = svar.spor === 'frist' ? innsigelsenIFristen(p) : innsigelsenIForholdet(p);
        if (!i) continue;
        if (i.innsigelse === '33.6.1') liste.push({ art: 'spesifisering' });
        else if (i.innsigelse === 'hindring') liste.push({ art: 'hindring' });
        else
          liste.push({
            art: 'varsel',
            hjemmel: i.innsigelse,
            ...(p.art === 'rettidighet' && p.mener ? { mener: p.mener } : {}),
          });
      }
      vilkaar.set(id, liste);
    }
    linjer.push({ standpunkt: s, vilkaar: vilkaar.get(id) });
  }
  return linjer;
}

/**
 * Brevet linja for sporet viser til: brevet kravet falt bort ved (`bortfalletISporet`), eller brevet
 * med trekket når sporet er trukket (`trekketISporet`), og ellers siste brev i sporet.
 */
export function brevForLinja(
  u: Utledning,
  brev: readonly Brevet[],
  spor: Spor
): Brevet | undefined {
  const fall = (spor !== 'forhold' && bortfalletISporet(u, spor)) || trekketISporet(u, spor);
  return (
    (fall ? brev.find((b) => b.id === fall.dokument) : undefined) ??
    // OV-U132: en registrering tråden viser i en annen, står ikke for seg på linja heller.
    brev.findLast((b) => !b.vistI && b.spor.includes(spor))
  );
}

/** Innleggene som viser til brevet `id`, i rekkefølgen i journalen (D-8 i BF-03). */
export const innleggSomViserTil = (brev: Brevet[], id: string): Brevet[] =>
  brev.filter((b) => b.art === 'innlegg' && b.viserTil === id);

/** Koden for forholdet påberopelsen gjelder. */
export const underkategorien = (u: Utledning) =>
  kategori(u.spor.forhold.gjeldendeKrav).underkategori;

/**
 * Forholdet TE påberoper i gjeldende krav, med gruppen fra kjernens liste (OV-U77, OV-U78).
 * Uten krav, eller med en kode lista ikke har, er begge `null`.
 */
export function forholdetISaken(u: Utledning): { navn: string; gruppe: string } | null {
  const f = forholdet(innholdIForholdet(slikDenVises(u).spor.forhold.gjeldendeKrav).underkategori);
  const g = f && FORHOLDSGRUPPER.find((x) => x.forhold.some((y) => y.kode === f.kode));
  return f && g ? { navn: f.navn, gruppe: g.navn } : null;
}

/**
 * Handlingene kjernen tilbyr i sporet, med sporet kjernen gir hver av dem. Saken som helhet
 * (`registrere_brev`) hører ikke til et spor.
 */
export function handlingerISporet(tilbudt: TilbudtHandling[], spor: Spor): TilbudtHandling[] {
  return tilbudt.filter(
    (h) => h.spor === spor && (h.hjemmel === null || erSvarbarVarselhjemmel(h.hjemmel))
  );
}

/**
 * Betegnelsen i MM-U30 for hvert spor, slik lesepunktet har utledet den i saksbildet. Visningen
 * kaller ikke utledningen i kjernen selv (lesepunktvakten i `lesepunkter.test.ts`).
 */
export const betegnelsene = (
  bilde: Kjernesakkontekst['saksbilde']
): Record<Spor, Betegnelse | null> => {
  const kode = (spor: Spor) =>
    (bilde?.spor.find((s) => s.spor === spor)?.betegnelse?.kode ?? null) as Betegnelse | null;
  return { forhold: kode('forhold'), vederlag: kode('vederlag'), frist: kode('frist') };
};

/** Fristtabellen og sakene i prosjektet, som gjeldende frist regnes av (KA-U77, BF-45 U-5). */
export interface Fristtabellen {
  /** Fristene med gjeldende frist uten dagene i saken siden viser (KA-U77). */
  datoer: readonly GjeldendeFristdato[];
  /** Lenken til en annen sak i prosjektet. */
  sakslenke?: (sakId: string) => string;
}

/** Fristtabellen for saken `kjernesak`, som siden for fristen og kravskjemaet regner gjeldende frist av. */
export const fristtabellen = (
  kjernesak: Kjernesakkontekst,
  sakslenke?: (sakId: string) => string
): Fristtabellen => ({
  datoer: kjernesak.fristdatoer,
  sakslenke,
});

/** Det sidene for forholdet, vederlaget og fristen får fra `Sporlesing` (oppsett B, #1997). */
export interface Sideprops {
  u: Utledning;
  part?: Part;
  oninnlegg?: (brev: string) => void;
  regler?: Regelsett;
  /** Senkningen og enighetene om eldre svar i sporet (`Visning.spor`, S-1 og S-2 i #2014). */
  sporvisning?: Pick<
    Visning['spor'][Spor],
    'senkning' | 'enigheterOmEldreSvar' | 'foresporsler'
  > | null;
  /** Lenkene i hodet til tråden: «Send innlegg» og «Legg til dokument» (BF-03, OV-U150 punkt 2). */
  traadlenkene?: Snippet;
  /**
   * Siden gir fra seg det den viser først ved et brev, så høyre kolonne kan vise det ved
   * korrespondanse lagt til (U-16 i BF-49).
   */
  onoeverst?: (oeverst: Snippet<[Brevet]> | undefined) => void;
  /**
   * Siden gir fra seg datohandlingen ved et brev, som står som lenke i verktøylinja over brevet
   * (#3087). Lenken har `data-datohandling` med brevets ID, så meldingen i raden kan sette fokus på den.
   */
  onverktoy?: (verktoy: Snippet<[Brevet]> | undefined) => void;
  /** Meldingen i raden åpner brevet og setter fokus på datohandlingen i verktøylinja (#3087). */
  ondatohandling?: (brev: string) => void;
  /** Betegnelsen i MM-U30 for hvert spor, fra saksbildet (`betegnelsene`). */
  betegnelser: Record<Spor, Betegnelse | null>;
  /** Fristtabellen, til siden for fristen. */
  fristtabell?: Fristtabellen;
  /** Endringsordren saken inngår i. */
  endringsordren?: EndringsordrenISaken | null;
  /** Opplysningene om datoen TE kan korrigere (`korrigere:<id>`), til siden for forholdet. */
  korrigerbare?: string[];
  /** Brevet som vises ved siden av tråden, eller i raden når `smal`. */
  vist?: string | null;
  /** Under 1181 px står brevet i raden, ikke i høyre kolonne (U-16 i BF-44). */
  smal?: boolean;
  uleste?: ReadonlySet<string>;
  onles: (id: string, beholdFokus?: boolean) => void;
  /** Brukeren går til et annet spor, som forholdet fra forbeholdet. */
  onspor?: (spor: Spor) => void;
  onkorriger?: (opplysning: string) => void;
  /** Varslene etter § 34.1.3 kjernen tilbyr TE å oppgi datoen for (`kunnskapsdatoerTilbudt`). */
  kunnskapsdatoerTilbudt?: readonly string[];
  onkunnskapsdato?: (varselet: string) => void;
  /** Brevene som har en handling ved seg, den brevet svarer på (U-16 i BF-44). */
  handlingerVed?: readonly string[];
  /** Handlingene ved brevet med ID-en. */
  handling?: Snippet<[string]>;
  /** Brevet slik det ble sendt, i raden. */
  brevet?: Snippet<[Brevet]>;
  /** Leveringen av brevene sendt herfra til Catenda (`leveringene`). */
  levering?: ReadonlyMap<string, Leveringen>;
  /** Leveringen av vedleggene til Catenda, etter vedleggets ID (`vedleggsleveringene`). */
  vedleggslevering?: ReadonlyMap<string, Leveringen>;
  /** Det som står i hodet på siden under overskriften, som et spor uten varsel eller krav (U-2 i BF-51). */
  merknad?: Snippet;
  /** Blokken «Varsler du kan sende» under tidslinja på siden for vederlaget (U-1 i BF-52). */
  varselblokk?: Snippet;
  /** Totalentreprenørens neste brev som forslag, stiplet øverst i tråden (#2610). */
  forslag?: Snippet;
}

/**
 * Leveringen av ett brev til Catenda: når den ble kvittert, eller `null` før det, og om den er
 * stanset (LV-U16, LV-U94). En levert levering er aldri stanset.
 */
export type Leveringen = { levert: string | null; stanset: boolean };

/**
 * Leveringen av hvert brev sendt herfra, etter brevets ID (G-5 i BF-44). Kvitteringen kommer etter
 * at vedleggene er levert (`server/jobber.ts`). Et brev uten leveringsoppdrag, som i demoruta, står
 * ikke i lista. Korrespondanse sendt utenfor løsningen blir ikke et eget dokument (LV-U87 punkt 9),
 * så oppdraget har ikke noe filnavn og står heller ikke her; vedleggene står i `vedleggsleveringene`.
 */
export const leveringene = (
  oppdrag: readonly {
    event_id: string;
    filnavn: string | null;
    levert: string | null;
    stanset: boolean;
  }[]
): ReadonlyMap<string, Leveringen> =>
  new Map(
    oppdrag
      .filter((o) => o.filnavn !== null)
      .map((o) => [o.event_id, { levert: o.levert, stanset: o.levert === null && o.stanset }])
  );

/**
 * Leveringen av hvert vedlegg til Catenda, etter vedleggets ID (U-5 i BF-44, #2028), også i et
 * registrert brev. Vedlegget leveres én gang, med det første brevet som har det, så det er stanset
 * bare når hvert oppdrag med vedlegget er stanset. Et vedlegg uten oppdrag, som i demoruta, står ikke
 * i lista.
 */
export function vedleggsleveringene(
  oppdrag: readonly {
    stanset: boolean;
    vedlegg: readonly { vedlegg_id: string; levert: string | null }[];
  }[]
): ReadonlyMap<string, Leveringen> {
  const kart = new Map<string, Leveringen>();
  for (const o of oppdrag)
    for (const v of o.vedlegg) {
      const foer = kart.get(v.vedlegg_id);
      const levert = v.levert ?? foer?.levert ?? null;
      kart.set(v.vedlegg_id, {
        levert,
        stanset: levert === null && o.stanset && (foer?.stanset ?? true),
      });
    }
  return kart;
}

/**
 * Innholdet i et brev i tråden om forholdet, som i prototypen `grunnlagsoversikt.html`: TEs
 * beskrivelse, som står som utdypningen under kravet i brevteksten (`brevtekst.ts`), og datoen
 * TE oppgir; byggherrens standpunkter med vilkårene i brevet (OV-U32), og begrunnelsen.
 */
export interface Brevinnholdet {
  /** «Pålegget» for en irregulær endring, ellers «forholdet». */
  gjelderPaalegg: boolean;
  utdypning: string | null;
  oppgitt: { hva: 'paalegg_mottatt' | 'klar_over_forholdet'; dato: string } | null;
  /** TEs opplysning om datoen i brevet, i påberopelsen eller en korrigering (G-7 i BF-02A). */
  opplysning: Datoopplysningen | null;
  /**
   * I et svar: TEs siste opplysning om datoen da svaret ble sendt, når TE har korrigert den
   * senere (designdelen i MM-U59, U-5 i BF-02A).
   */
  sisteOpplysningVedSvaret: Datoopplysningen | null;
  /** Standpunktene med vilkårene og brevet med varselet en påberopelse av sen varsling gjelder. */
  standpunkter: {
    standpunkt: Standpunkt;
    brev: Brevref | null;
    ordene: Forholdsordene;
    vilkaar?: Innsigelsen[];
    heller?: boolean;
  }[];
}

/** Det som avgjør kontraktens ord for byggherrens standpunkt til forholdet i svaret. */
function forholdsordeneISvaret(svar: Svar, u: Utledning): Forholdsordene {
  const krav = alleKravene(u, 'forhold').find((k) => k.id === svar.gjelder);
  if (!krav) throw new Error(`Påberopelsen ${svar.gjelder} som svaret gjelder, er ikke i saken`);
  return forholdsordene(
    svar.beslutningsgrunnlag,
    krav,
    u.endringsordre !== null && u.endringsordre !== svar.id
  );
}

/** Innholdet i brevene om forholdet, etter brevets ID. Brev uten krav eller svar har ingen. */
export function brevinnholdene(u: Utledning): Map<string, Brevinnholdet> {
  const alle = brevene(u);
  const brev = new Map(alle.map((b) => [b.id, b]));
  // Byggherrens begrunnelse står per punkt i svaret (KA-U46, LV-U70), i rekkefølgen i brevet.
  const utdypning = (dokument: string, gjelder: string) =>
    (brev.get(dokument)?.avsnitt ?? [])
      .filter((a) => a.gjelder === gjelder)
      .flatMap(partstekstene)
      .flatMap((t) => t.tekst.trim() || [])
      .join('\n\n') || null;
  const kravbrev = new Map(alleKravene(u, 'forhold').map((k) => [k.id, brev.get(k.dokument)]));
  const opplysningene = datoopplysningene(u);
  const iBrevet = (dokument: string) =>
    opplysningene.findLast((o) => o.brev.id === dokument) ?? null;
  const oppgitt = (o: Datoopplysningen | null) => (o ? { hva: o.hva, dato: o.dato } : null);
  /** TE har korrigert datoen i feltet etter opplysningen, ikke bare gjentatt den (U-5 i BF-02A). */
  const korrigertSenere = (o: Datoopplysningen) =>
    opplysningene.slice(opplysningene.indexOf(o) + 1).some((x) => x.hva === o.hva && x.korrigering);
  const ut = new Map<string, Brevinnholdet>();
  for (const k of alleKravene(u, 'forhold')) {
    const innhold = innholdIForholdet(k);
    const kode = innhold.underkategori;
    const o = iBrevet(k.dokument);
    // En ny versjon som gjengir TEs siste opplysning, er ingen ny opplysning i utledningen, men
    // brevet sier datoen (MM-U59 punkt 10, #1647).
    const gjentatt = datoenIPaaberopelsen(innhold);
    ut.set(k.dokument, {
      gjelderPaalegg: kode === 'irregulaer_endring',
      utdypning: utdypning(k.dokument, k.id),
      oppgitt: oppgitt(o) ?? (gjentatt && { hva: gjentatt.felt, dato: gjentatt.dato }),
      opplysning: o,
      sisteOpplysningVedSvaret: null,
      standpunkter: [],
    });
  }
  for (const o of opplysningene.filter((x) => x.korrigering))
    ut.set(o.brev.id, {
      gjelderPaalegg: o.hva === 'paalegg_mottatt',
      utdypning: utdypning(o.brev.id, o.id),
      oppgitt: oppgitt(o),
      opplysning: o,
      sisteOpplysningVedSvaret: null,
      standpunkter: [],
    });
  const { meddelt } = meddeltISaken(u);
  for (const s of beggeDelene(u, 'forhold').flatMap((x) => x.svar)) {
    const ordene = forholdsordeneISvaret(s, u);
    const daSvaretBleSendt = opplysningene.find((o) => o.id === u.svar[s.id]?.datoopplysning);
    ut.set(s.dokument, {
      gjelderPaalegg: false,
      utdypning: utdypning(s.dokument, s.id),
      oppgitt: null,
      opplysning: null,
      sisteOpplysningVedSvaret:
        daSvaretBleSendt && korrigertSenere(daSvaretBleSendt) ? daSvaretBleSendt : null,
      // Svaret på forholdet har ingen grunner fra et annet svar foran seg (OV-U33).
      standpunkter: standpunktene(s, u).flatMap((l) => {
        if (!('standpunkt' in l) || !meddelt(l.standpunkt)) return [];
        const g = 'gjelder' in l.standpunkt ? l.standpunkt.gjelder : undefined;
        const b = g ? kravbrev.get(g) : undefined;
        return [
          {
            standpunkt: l.standpunkt,
            brev: b ? ref(b) : null,
            ordene,
            ...(l.vilkaar ? { vilkaar: l.vilkaar, heller: l.heller } : {}),
          },
        ];
      }),
    });
  }
  return ut;
}

/**
 * Et krav om vederlagsjustering eller fristforlengelse i «Tilknyttede krav», som i prototypen
 * `grunnlagsoversikt.html`: det TE krevde i gjeldende kravversjon, beløpene eller dagene i
 * byggherrens svar og vilkårene for dem (D1 A 24.11 i #2248).
 */
interface Tilknyttet {
  krevd: { tall: number | null; utenFast: number; brev: Brevref } | null;
  grunner: Subsidiaergrunn[];
}

type TilknyttetVederlag = Tilknyttet & {
  spor: 'vederlag';
  svaret:
    | (Pick<
        KravetOgSvaret,
        | 'godkjent'
        | 'vilkaar'
        | 'utenFast'
        | 'ubetingetAntall'
        | 'betingetAntall'
        | 'vilkaarForAntallet'
      > & { brev: Brevref })
    | null;
};
type TilknyttetFrist = Tilknyttet & {
  spor: 'frist';
  svaret: { dager: Dagene | null; utenFast: number; brev: Brevref } | null;
  frister: Fristen[];
};
export type TilknyttetKrav = TilknyttetVederlag | TilknyttetFrist;
type Fristen = KravetOgSvaretIFristen['frister'][number];

export function tilknyttetKrav(u: Utledning, spor: 'vederlag'): TilknyttetVederlag;
export function tilknyttetKrav(u: Utledning, spor: 'frist'): TilknyttetFrist;
export function tilknyttetKrav(u: Utledning, spor: 'vederlag' | 'frist'): TilknyttetKrav;
export function tilknyttetKrav(u: Utledning, spor: 'vederlag' | 'frist'): TilknyttetKrav {
  const alle = brevene(u);
  const s = slikDenVises(u).spor[spor];
  const krav = s.gjeldendeKrav;
  const kravbrev = krav && brevet(u, krav.dokument);
  const grunner = s.subsidiaer;
  if (spor === 'vederlag') {
    const k = kravetOgSvaret(u, alle);
    // En kravpost etter en beregningsregel har ikke et krevd beløp (KA-U61). Visningen sier hvor
    // mange poster som ikke har et fast beløp (#1752).
    const fast = krav ? fasteBeloepIKravet(krav) : null;
    const svar = s.gjeldendeSvar;
    return {
      spor,
      krevd:
        k && fast
          ? {
              tall: k.krevd,
              utenFast: fast.utenFastBeloep,
              brev: ref(k.kravbrev),
            }
          : null,
      svaret:
        k?.svarbrev && svar
          ? {
              godkjent: k.godkjent,
              vilkaar: k.vilkaar,
              utenFast: k.utenFast,
              ubetingetAntall: k.ubetingetAntall,
              betingetAntall: k.betingetAntall,
              vilkaarForAntallet: k.vilkaarForAntallet,
              brev: ref(k.svarbrev),
            }
          : null,
      grunner,
    };
  }
  const k = kravetOgSvaretIFristen(u, alle);
  // KA-U74: dagene står per frist og legges ikke sammen. Med én frist står dagene for den som
  // tallet for kravet og svaret, og med flere står de per frist.
  const frister = k?.frister ?? [];
  const enFrist = frister.length === 1;
  return {
    spor,
    krevd:
      k && kravbrev
        ? { tall: enFrist ? frister[0]!.krevd : null, utenFast: 0, brev: ref(k.kravbrev) }
        : null,
    svaret: k?.svarbrev
      ? {
          dager: enFrist ? frister[0]!.dager : null,
          utenFast: 0,
          brev: ref(k.svarbrev),
        }
      : null,
    frister: enFrist ? [] : frister,
    grunner,
  };
}

/** Innsigelsene mot varslene som aksepten omfatter, hver én gang (VS-U146 punkt 12). */
export function paaberopteVarsler(
  svar: Pick<Svar, 'standpunkter'>
): { hjemmel: string; mener: MenerOmVarselet }[] {
  const egne = svar.standpunkter.flatMap((s) => (s.art === 'rettidighet' && !s.iTide ? [s] : []));
  const alle = [
    ...egne.map((s) => ({ hjemmel: s.hjemmel, mener: s.mener ?? ('for_sent' as const) })),
  ];
  return [...new Map(alle.map((x) => [`${x.hjemmel} ${x.mener}`, x])).values()];
}

/**
 * Betegnelsene på kravpostene utfallet sier ikke har fast beløp prinsipalt (OV-U73, svar 6 A
 * i #1663), slått opp i kravversjonene i sporet, siden svaret kan gjelde en tidligere versjon
 * enn den gjeldende. En kravpost som ikke finnes, står med id.
 */
export const kravposterUtenFastBeloep = (utfall: Utfall, krav: readonly Krav[]): string[] =>
  posteneUtenFastBeloep(utfall.uten_fast_beloep ?? [], krav);

/**
 * Byggherren avslår forholdet eller hele kravet i svaret. Et krav som er tapt eller begrenset av en
 * innsigelse mot et varsel, er ikke avslått (#3631).
 */
export const erAvslag = (svar: Svar): boolean => {
  if (svar.spor === 'forhold') return avslaarForholdet(svar);
  const avslaatt =
    svar.spor === 'vederlag'
      ? svarenePaaKravpostene(svar).map((p) => p.avslaatt && !p.ledd[0]!.foererFram.length)
      : 'frister' in svar.utregning
        ? utregningIFristen(svar.utregning).frister.map(
            (f) =>
              f.resultat === 'avslaatt' &&
              ['manglende_hindring', 'ellers'].includes(f.alternativer[0]!.ved)
          )
        : [];
  return avslaatt.length > 0 && avslaatt.every(Boolean);
};

/** Svarene i saken som er avslag, også de eldre. */
export const avslagene = (u: Utledning): Svar[] =>
  Object.values(u.svar).flatMap(({ svar }) => (erAvslag(svar) ? [svar] : []));

/** Om totalentreprenøren har avsluttet saken eller en endringsordre omfatter den, og ellers `null`. */
export const lukningen = (u: Utledning): Lukning | null =>
  sakenErAapen(u) ? null : avsluttetAvTe(u) ? 'avsluttet' : 'stengt';

/** Som `lukningen`, da brevet ble sendt (MM-U50). En sak som er avsluttet eller stengt, åpnes ikke igjen. */
export const lukningenFoer = (u: Utledning, brev: string, regler?: Regelsett): Lukning | null =>
  varLukketFoer(u, brev, regler) ? lukningen(u) : null;

/** Overskriften uten brevets nummer foran, som «3 Beløpene». */
export const utenNummeret = (overskrift: string): string => overskrift.replace(/^\d+\.?\s/, '');

/**
 * Avsnittene i et punkt i brevet, uten overskriften, som står først i den låste delen. Står den
 * ikke først, står hele den låste delen, så ingen tekst faller bort (#1824).
 */
export function underOverskriften(
  a: Pick<Avsnitt, 'laast' | 'overskrift' | 'oppbygning'>
): string[] {
  if (a.oppbygning?.art === 'blankett') return standpunktstekstene(a.oppbygning);
  return (
    a.laast === a.overskrift
      ? ''
      : a.overskrift && a.laast.startsWith(`${a.overskrift}\n\n`)
        ? a.laast.slice(a.overskrift.length + 2)
        : a.laast
  )
    .split('\n\n')
    .filter((del) => del !== '');
}

/** Ledeteksten det frosne brevet har foran standpunktet til oppgjørsformen. */
const OPPGJOER = 'Oppgjør';
/** Det brevet sier om oppgjørsformen for kravposten `noekkel`. */
export const omOppgjoersformen = (a: Avsnitt, noekkel: string): string[] =>
  a.oppbygning?.art === 'blankett' ? standpunktstekstene(a.oppbygning, noekkel, OPPGJOER) : [];
