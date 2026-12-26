/**
 * Én kommando blir ett dokument i journalen, eller en avvisning: formen,
 * utledningen av journalen, forutsetningene, nyttelastkontrollen og til sist
 * raden med det serveren fryser. Et brev med flere svar er én rad (4.1 i
 * designnotatet). Serveren gir hvert krav, svar, utsagn og hver opplysning en ny
 * ID, og relasjonene står som `gjelder` og `erstatter` (4.2).
 */

import { alleKravene } from '../utledning/bortfallet.ts';
import { bestridelsen, type GodtattBestridelse, type LestEndringsordre } from './bestridelse.ts';
import { SKRIVING_I_VEDERLAGET } from '../spor/vederlag/kommando.ts';
import { sisteKunnskapsdato } from '../spor/vederlag/utledning.ts';
import { innsigelseneISporene } from '../utledning/innsigelser.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import { avvisning, sakenForKommandoen } from './avvisning.ts';
import { akseptfristeneIBrevet } from './nyttelast.ts';
import {
  BREVFELTENE,
  erRegistrering,
  formfeil,
  vedleggI,
  type Kommando,
  type Avsnittsinndeling,
  type ForhaandsvistBrev,
  type Varselposten,
  type Endringsordren,
  type Registrering,
  type Svarutkast,
} from './kommando.ts';
import { korrigertDato, SKRIVING_I_FORHOLDET } from '../spor/forhold/kommando.ts';
import { SKRIVING_I_FRISTEN } from '../spor/frist/kommando.ts';
import { foresporselenKravetSvarerPaa } from '../spor/frist/utledning.ts';
import type { Registrertfrist } from '../spor/frist/format.ts';
import { frys } from '../frosset/frysing.ts';
import { INGEN_INNSIGELSER, type InnsigelseneISporene } from '../frosset/standpunkt.ts';
import { standpunkter, type Svaretsvarsel, type VarsleneIKravet } from './standpunkter.ts';
import {
  forbeholdetBestrider,
  lagBrevtekst,
  lagDeresRef,
  lagViserTil,
} from '../frosset/brevtekst.ts';
import {
  BrevetAvvises,
  KanIkkeUttrykkes,
  UtdypningUtenPunkt,
  type Saken,
  type Utdypning,
} from '../frosset/brevdeler.ts';
import { lagBrevetsTitler } from '../frosset/brevtittel.ts';
import { brevmerking } from '../format/brevet.ts';
import {
  FORMAT_MED_BLANKETT,
  FORMAT_MED_BREVHODE,
  FORMAT_MED_PARTSOPPLYSNINGER,
  FORMAT_MED_BREVOPPBYGNING,
  FORMAT_MED_RAMMETEKST,
} from '../format/format.ts';
import { svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
import { blankettramme, rammetekst, type Blankettgrunnlag } from '../frosset/brevhode.ts';
import { erBlankett, harBeloep } from '../format/blanketten.ts';
import { norskDato } from '../frosset/brevdeler.ts';
import { medLedeteksten } from '../frosset/tekst.ts';
import { detSomRettes } from './rettingen.ts';
import { sakenNaa, sakenPaaDagen, type SakenPaaDagen } from '../utledning/rettingen.ts';
import {
  brevhodeI,
  brevtekstI,
  datoForDokumentet,
  erRegistrert,
  kalenderdag,
  lesJournal,
  blankettrammeI,
  rammetekstI,
  registrertDato,
  standpunkterISvaret,
} from '../format/leser.ts';
import {
  kommandoenHarTegnSomIkkeKanVises,
  tegnSomIkkeKanVises,
  tekstSomIkkeKanLagres,
  Uforstaatt,
} from '../format/skjema.ts';
import { utled, utledJournal } from '../sakstyper/register.ts';
import {
  sendtFoerGjeldendeSvar,
  sendtFoerSisteKrav,
  svaretPaaForholdetPaaDagen,
} from '../utledning/gjeldende.ts';
import { paaberopelseFor } from '../utledning/predikater.ts';
import type { Utledning } from '../utledning/typer.ts';
import { oversettForholdet } from '../utledning/oversettelsen.ts';
import { svaretMedStandpunktet } from '../spor/forhold/format.ts';
import { varselIBrevetOgsaaEtter3412, varseletFoerBrevet } from '../utledning/varslene.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Kjerne } from '../versjon.ts';
import {
  avvis,
  type Avsnitt,
  type Avsnittsoppbygning,
  type Blankettramme,
  type Avvisning,
  type Beslutningsgrunnlag,
  type Adresse,
  type Brevhode,
  type Godkjenning,
  type Partsopplysninger,
  type Hodelinje,
  type Rammetekst,
  type Referansefelt,
  type Journalrad,
  type Kilde,
  type Krav,
  type Domenehendelse,
  type Kravpostvarselet,
  type Opplysning,
  type Part,
  type Sakskode,
  type Spor,
  type Svar,
  type Tittelopplysninger,
  type Vedlegg,
  SPOR,
  VARSELSPOR,
  erKravspor,
} from '../typer.ts';
import { lagFraForholdet } from '../spor/forhold/frysing.ts';
import { kravetErVarselet, vedleggsnoekkel } from './vedlegg.ts';

/** Det serveren stempler kommandoen med. Klienten bestemmer ingen av dem. */
export interface Kontekst {
  sakId: string;
  aktoerId: string;
  part: Part;
  teamId: string | null;
  tidspunkt: () => Date;
  nyId: () => string;
  /**
   * Sakens kode, eller koden og løpenummeret saken får med sitt første brev (LV-U44, LV-U46).
   * Tittelen og teksten omtaler saken med den (S3 i #1497), så nettleseren henter den før
   * forhåndsvisningen, og serveren leser den i skrivetransaksjonen.
   */
  sakskode: Sakskode;
  /**
   * Kontraktsforkortelsen i prosjektinnstillingene, `null` når prosjektet ikke har den. Et brev
   * viser til et tidligere brev med merkingen, og merkingen begynner med den (LV-U44).
   */
  kontraktsforkortelse: string | null;
  /** Opplysningene til brevhodet for avsenderens side (LV-U88). */
  brevhode?: Brevhode;
  /** Satt når byggherrens godkjenner sender svaret (GFK-U34 punkt 6). */
  godkjenning?: Godkjenning;
  /**
   * Fristtabellen for prosjektet (GFK-U18, GFK-U23), lest i skrivetransaksjonen. Et fristkrav
   * viser til en frist i den, og kravet lagrer nummeret og navnet derfra (KA-U79). Tom når
   * prosjektet ikke har registrerte frister.
   */
  kontraktsfrister: readonly Registrertfrist[];
  /**
   * EO-U54, #3175: EO-saken påberopelsen bestrider utsagn i, med sakene den omfatter og KOE-sakene
   * som har bestridt utsagn i den, lest i skrivetransaksjonen. Bare med `bestrider` i kommandoen.
   */
  endringsordren?: LestEndringsordre;
}

/**
 * Vedleggene kommandoen kan binde, etter ID med små bokstaver (LV-U14). Serveren leser
 * dem i skrivetransaksjonen: de i saken og prosjektet, og et ubundet vedlegg bare for
 * teamet som lastet det opp (arbeidsvalg 3 i #790).
 */
export type Vedleggsoppslag = ReadonlyMap<string, Vedlegg>;

/**
 * `hendelser` er radene kommandoen gir, i rekkefølge, og den siste er brevet kommandoen gjelder.
 * Bare `vurderTrinnvis` gir `neste`, som lager raden etter (VS-U51, VS-U53).
 */
export type Utfall =
  | { godtatt: true; hendelser: Journalrad[]; neste?: Neste }
  | { godtatt: false; feil: 'UGYLDIG_FORM' | 'REGELBRUDD'; avvisning: Avvisning };

/**
 * Raden etter i samme handling, laget med sin egen klokke og journalen med radene handlingen
 * alt har gitt. Serveren skriver hver rad med basens klokke for sin skriving (VS-U51, VS-U53).
 */
export type Neste = (kontekst: Kontekst, journal: Journalrad[]) => Utfall;

/**
 * Stedet i brevteksten et avsnitt står, slik avsenderen leser brevet: punktet med overskriften
 * over avsnittet, eller nummeret på elementet (LV-U70).
 */
function avsnittsnavn(brevtekst: readonly Avsnitt[], i: number): string {
  const a = brevtekst[i];
  const over = brevtekst
    .slice(0, i + 1)
    .reverse()
    .find((b) => b.gjelder === a.gjelder && b.overskrift !== undefined);
  if (a.punkt !== undefined && over) return `Punktet «${over.overskrift}» i brevteksten`;
  const elementer = new Set(brevtekst.slice(0, i + 1).map((b) => b.gjelder));
  return `Avsnitt ${elementer.size} i brevteksten`;
}

const ugyldigForm = (avvisning: Avvisning): Utfall => ({
  godtatt: false,
  feil: 'UGYLDIG_FORM',
  avvisning,
});

// Videreeksportert, så kallerne kan hente utledningen sammen med kommandoene (#1354).
export { utledJournal };

/** Kjernen forstår ikke raden den selv skriver. Raden lagres ikke (MM-U2). */
export class Skrivefeil extends Error {}

type Data = Record<string, unknown>;

/**
 * Beslutningsgrunnlaget i formatet. Virkningene viser til standpunktet, og arten
 * leses derfra. Laget lagres som et nummer fra 1, og upåvirket står uttrykkelig for
 * seg (OV-U32). Standpunktene uten virkning står for seg, fordi det er appens
 * vurdering og ikke noe byggherren har sagt (HF-U2).
 */
function lagret({
  virkninger,
  innsigelser_lest_med: lestMed,
  ...resten
}: Beslutningsgrunnlag): Data {
  const med = (virkning: 'upaavirket' | 'uten_virkning') =>
    virkninger.filter((v) => v.virkning === virkning).map((v) => v.standpunkt);
  const [upaavirket, uten] = [med('upaavirket'), med('uten_virkning')];
  return {
    ...resten,
    virkninger: virkninger.flatMap(({ standpunkt, virkning }) =>
      typeof virkning === 'number' ? [{ standpunkt, lag: virkning }] : []
    ),
    ...(upaavirket.length ? { upaavirket } : {}),
    ...(uten.length ? { uten_virkning: uten } : {}),
    ...(lestMed.length ? { innsigelser_lest_med: lestMed } : {}),
  };
}

/** Partens utdypning per element og per punkt i brevet, til brevteksten. */
type Utdypninger = Map<string, Utdypning>;

/**
 * Standpunktene og serverens utregning nyttelastkontrollen leste i hvert svarutkast, i
 * formen brevet lagrer dem (#804, #814). Brevet lagrer det kontrollen leste.
 */
type Bygde = Map<Svarutkast, { standpunkter: Data[]; utregning: Data; paaberopelse: Krav | null }>;

function svar(
  s: Svarutkast,
  nyId: () => string,
  utdypninger: Utdypninger,
  bygde: Bygde,
  erstatter?: string
): Data {
  const bygd = bygde.get(s);
  if (!bygd)
    throw new Skrivefeil(`Nyttelastkontrollen har ikke kontrollert svaret på ${s.spor} (#814).`);
  const id = nyId();
  if (s.utdypning !== undefined || s.utdypninger)
    utdypninger.set(id, { utdypning: s.utdypning, utdypninger: s.utdypninger });
  const e: Data = {
    id,
    spor: s.spor,
    gjelder: s.gjelder,
    ...(s.bare_varselet ? { bare_varselet: true } : {}),
    ...(erstatter ? { erstatter } : {}),
    // #342: påberopelsesversjonen svaret regnes mot, som `regnUtSvar` i nyttelastkontrollen.
    ...(bygd.paaberopelse ? { paaberopelse: bygd.paaberopelse.id } : {}),
    ...(s.akseptfrist !== undefined ? { akseptfrist: s.akseptfrist } : {}),
    standpunkter: bygd.standpunkter,
  };
  // B-13: serverens utregning lagres, ikke klientens. Svaret på påberopelsen har ingen.
  if (erKravspor(s.spor)) e.utregning = bygd.utregning;
  return e;
}

/**
 * Fryser brevet i hvert svar i dokumentet (MM-U9, MM-U11 (opphevet av MM-U50)). Lagene i vederlag og frist
 * flyttes ned med lagene svaret på forholdet opptar foran dem: svaret i samme dokument,
 * ellers svaret på påberopelsen svaret viser til, på dagen `p` (`svaretPaaForholdetPaaDagen`),
 * som i brevteksten (OV-U32, OV-U33, svaret i #1199, K7 i #2090). `kravet` gir kravet
 * svaret gjelder, og `foer` byggherrens innsigelser mot varslene i hvert spor som står før brevet
 * (`innsigelseneFoer`, `sammenfallet`). `lagtTil` er et brev lagt til (VS-U119).
 */
function frysSvarene(
  svarene: Data[],
  p: SakenPaaDagen,
  paaberopelse: (s: Data) => Krav | null | undefined,
  kravet: (s: Data) => Krav | undefined,
  foer: InnsigelseneISporene,
  kjerne: Kjerne,
  lagtTil: boolean
): void {
  const g = svarene.find((s) => s.spor === 'forhold');
  let iBrevet: number | null = null;
  if (g) {
    const frosset = frys(g, paaberopelse(g), kjerne.regler, 0, kravet(g), foer, lagtTil);
    g.beslutningsgrunnlag = lagret(frosset);
    const innhold = { spor: 'forhold' as const, standpunkter: standpunkterISvaret('forhold', g) };
    iBrevet = lagFraForholdet({ ...innhold, utregning: {} }, frosset);
  }
  for (const s of svarene) {
    if (s === g) continue;
    const f = iBrevet === null ? svaretPaaForholdetPaaDagen(p, paaberopelse(s)) : null;
    const forskyvning = iBrevet ?? (f ? lagFraForholdet(f, f.beslutningsgrunnlag) : 0);
    s.beslutningsgrunnlag = lagret(
      frys(s, paaberopelse(s), kjerne.regler, forskyvning, kravet(s), foer, lagtTil)
    );
  }
}

/**
 * Svarene i et brev eller en revisjon, med brevet frosset i hvert. `foer` er innsigelsene før
 * brevet, som brevteksten får de samme av, og `lagtTil` et brev lagt til.
 */
function frosneSvar(
  svarene: Data[],
  p: SakenPaaDagen,
  kjerne: Kjerne,
  foer: InnsigelseneISporene,
  lagtTil: boolean
): Data[] {
  const u = p.saken;
  frysSvarene(
    svarene,
    p,
    (s) =>
      paaberopelseFor(
        {
          spor: s.spor as Spor,
          gjelder: s.gjelder as string,
          paaberopelse: s.paaberopelse as string | undefined,
        },
        u
      ),
    (s) => alleKravene(u, s.spor as Spor).find((k) => k.id === s.gjelder),
    foer,
    kjerne,
    lagtTil
  );
  return svarene;
}

/** De frosne svarene slik brevet lagrer dem. FM-02: et svar lagt til beholder formen det har. */
function lagreSvarene(data: Data): void {
  if (!Array.isArray(data.svar) || erRegistrert((data.opplysninger ?? []) as Opplysning[])) return;
  data.svar = (data.svar as Data[]).map((s) => iSporet(SKRIVING, s.spor as Spor).svaret?.(s) ?? s);
}

/** Det som er sporets eget i skrivingen (#1783). */
export interface Sporsskriving {
  /** Innholdet i kravet slik det lagres. */
  kravinnhold(
    innhold: Data,
    u: Utledning,
    kontekst: Pick<Kontekst, 'nyId' | 'kontraktsfrister'>
  ): Data;
  /** Varslene kravet i brevet `brevet` bygger på, når kravet lagrer dem (VS-U146 punkt 9). */
  varsler?(
    k: Extract<Kommando, { type: 'krav' }>,
    u: Utledning,
    brevet: { id: string; dato: string },
    nyId: () => string,
    regler: Regelsett
  ): Data;
  /** Svaret slik et brev fra løsningen lagrer det, når det er en annen form enn svar lagt til har. */
  svaret?(svar: Data): Data;
  /** Det i kravet `k` som strider mot det serveren stempler i konteksten, eller `null`. */
  kontekstsperre?(k: Extract<Kommando, { type: 'krav' }>, kontekst: Kontekst): Avvisning | null;
  /** Det i kravet `k` som strider mot dokumentene i saken, eller `null`. */
  saksperre?(k: Extract<Kommando, { type: 'krav' }>, sak: Sakssperre): Avvisning | null;
  /**
   * Kravet som flere rader, når sporet skriver noe før kravet i samme handling, ellers `null`,
   * og kravet er én rad (VS-U51, VS-U53).
   */
  handlingen?(k: Extract<Kommando, { type: 'krav' }>, skriving: Skrivesteg): Utfall | null;
  /**
   * Varselet for hver post i kravet `k` i det nye dokumentet som trenger et, etter postens `id`,
   * til brevteksten. `u` er saken før dokumentet, og `dag` dagen dokumentet sendes.
   */
  postvarsler?(k: Krav, u: Utledning, dag: string): Record<string, Kravpostvarselet>;
  /**
   * For et svar bare på varselet i det nye dokumentet: betegnelsen og kravet varselet for hver
   * kravpost ble gitt i, til brevteksten (VS-U113). `u` er saken før dokumentet.
   */
  varseletISvaret?(s: Svar, u: Utledning): Record<string, { betegnelse: string; krav: string }>;
}

/**
 * Det skrivingen gir sporet for en handling med flere rader (`Sporsskriving.handlingen`):
 * kontrollen av formen, én rad med kjernen og vedleggene i handlingen, hele handlingen
 * prøvd før den første raden gis, og saken før handlingen.
 */
export interface Skrivesteg {
  formen(kommando: unknown): Utfall | null;
  /** Én rad, som `skriv`. */
  skriv(
    k: Kommando,
    kontekst: Kontekst,
    journal: Journalrad[],
    vedKravet?: readonly string[]
  ): Utfall;
  /**
   * Handlingen `kjede` lager fra konteksten og journalen. Når den sendes, prøves hele handlingen
   * først, så en avvisning av en senere rad kommer før den første raden gis (VS-U51, VS-U53).
   */
  proevd(kjede: (kontekst: Kontekst, journal: Journalrad[]) => Utfall): Utfall;
  /** Saken før handlingen, utledet én gang i handlingen. */
  sakenFoer(): LestSak;
  /** Vedleggene i mellomlageret, som `skriv` binder. */
  oppslag: Vedleggsoppslag;
}

/**
 * Det `saksperre` prøver kravet mot: saken med radene før kravet i samme handling, saken før
 * handlingen, vedleggene sporet legger ved kravet i handlingen og oppslaget i mellomlageret.
 */
export interface Sakssperre extends LestSak {
  foer: LestSak;
  /** Dagen kravet sendes eller ble sendt, også for et krav fra løsningen (OV-U104). */
  dag: string;
  vedKravet: readonly string[];
  oppslag: Vedleggsoppslag;
}

/** Journalen lest og utledet. */
export interface LestSak {
  lest: readonly Domenehendelse[];
  u: Utledning;
}

/** Skrivingen i hvert spor. */
const SKRIVING: Record<Spor, Sporsskriving> = {
  forhold: SKRIVING_I_FORHOLDET,
  vederlag: SKRIVING_I_VEDERLAGET,
  frist: SKRIVING_I_FRISTEN,
};

/** Meldingen når en registrering ikke får virkning med datoen avsenderen oppgir (OV-U98). */
const UTEN_VIRKNING_MELDING = (grunn: string) =>
  `Brevet kan ikke legges til med virkning: ${grunn.replace(/ \(.*\)$/, '')}.`;

/** GR-U34 punkt 6–7: henvisningen, med gjeldende versjon av påberopelsen. */
function henvisningTilSvaret(
  k: Extract<Kommando, { type: 'brev' | 'revisjon' }>,
  u: Utledning,
  nyId: () => string
): Data {
  const dokumentet = k.svart_utenfor_loesningen;
  const paaberopelse = u.spor.forhold.gjeldendeKrav;
  if (!dokumentet || !paaberopelse) return {};
  return {
    utsagn: [{ id: nyId(), art: 'henvisning_til_svar', gjelder: paaberopelse.id, ...dokumentet }],
  };
}

/**
 * OV-U80, OV-U98: et krav, et svar eller en aksept lagt til med datoen avsenderen oppgir, typen
 * og brevet som vedlegg. Tomt for et brev fra løsningen.
 */
function registrering(
  k: Registrering & Endringsordren,
  nyId: () => string,
  bundne: Vedlegg[]
): Data {
  if (k.sendt === undefined) return {};
  return {
    opplysninger: [
      { id: nyId(), hva: 'sendt', dato: k.sendt },
      // OV-U6, D-11 i BF-49: opplysningen om § 31.3 i brevet med endringsordren.
      ...(k.endringsordre ? [{ id: nyId(), hva: 'endringsordre', oppfylt: true }] : []),
    ],
    korrespondansetype: k.korrespondansetype,
    ...(k.sendemaate ? { sendemaate: k.sendemaate } : {}),
    ...(k.beskrivelse === undefined ? {} : { beskrivelse: k.beskrivelse }),
    dokumentasjon: bundne,
    // D-13 i BF-49: registreringen retter dokumentasjonen fra samme side (OV-U17).
    ...(k.retter ? { retter: k.retter } : {}),
    ...(k.samme_korrespondanse ? { samme_korrespondanse: k.samme_korrespondanse } : {}),
  };
}

/**
 * VS-U86 punkt 12: datoen i varselet etter § 34.1.3, når TE har oppgitt den. Formen tillater den
 * bare etter § 34.1.3 (`formfeil`).
 */
const medKunnskapsdatoen = (v: Varselposten) =>
  v.klar_over_utgiftene === undefined ? {} : { klar_over_utgiftene: v.klar_over_utgiftene };

/**
 * Ett utsagn per varsel i brevet (beslutningsdelen i VS-U87), med arbeidet etter punkt 27 og
 * kunnskapsdatoen etter VS-U86 punkt 12.
 */
const varselutsagn = (varsler: readonly Varselposten[], nyId: () => string) =>
  varsler.map((v) => ({
    id: nyId(),
    art: 'varsel',
    hjemmel: v.hjemmel,
    ...(v.arbeid === undefined ? {} : { arbeid: v.arbeid }),
    ...medKunnskapsdatoen(v),
  }));

/** Innholdet i dokumentet kommandoen gir. */
function dokument(
  k: Kommando,
  p: SakenPaaDagen,
  kjerne: Kjerne,
  kontekst: Kontekst,
  utdypninger: Utdypninger,
  bygde: Bygde,
  bundne: Vedlegg[],
  innsigelser: InnsigelseneISporene,
  brevet: { id: string; dato: string }
): Data {
  const nyId = kontekst.nyId;
  const { saken: u, dag: sendt } = p;
  switch (k.type) {
    case 'krav': {
      // OV-U102: et krav lagt til, sendt før det siste, står utenfor rekken og erstatter ikke det.
      const forrige = sendtFoerSisteKrav(u, k.spor, sendt) ? null : u.spor[k.spor].gjeldendeKrav;
      const id = nyId();
      if (k.utdypning !== undefined || k.utdypninger || k.forbehold !== undefined)
        utdypninger.set(id, {
          utdypning: k.utdypning,
          utdypninger: k.utdypninger,
          forbehold: k.forbehold,
        });
      // HF-U1, LV-U18 punkt 3: et krav om dager mens forespørselen etter § 33.6.2 er ubesvart,
      // er svaret på den og viser til den (avgrensningen i #1567), med unntaket i OV-U109.
      const foresporsel = k.spor === 'frist' ? foresporselenKravetSvarerPaa(u, sendt) : undefined;
      const data: Data = {
        krav: [
          {
            id,
            spor: k.spor,
            ...(forrige ? { erstatter: forrige.id } : {}),
            ...(foresporsel ? { gjelder: foresporsel.foresporsel } : {}),
            ...iSporet(SKRIVING, k.spor).kravinnhold(k.innhold, u, kontekst),
            ...(erRegistrering(k)
              ? {}
              : iSporet(SKRIVING, k.spor).varsler?.(k, u, brevet, nyId, kjerne.regler)),
          },
        ],
      };
      // OV-U5: brevet med varselet ligger ved kravet.
      if (bundne.length) data.dokumentasjon = bundne;
      return { ...data, ...registrering(k, nyId, bundne) };
    }
    case 'brev':
      return {
        svar: frosneSvar(
          k.svar.map((s) => svar(s, nyId, utdypninger, bygde)),
          p,
          kjerne,
          innsigelser,
          erRegistrering(k)
        ),
        ...henvisningTilSvaret(k, u, nyId),
        ...registrering(k, nyId, bundne),
      };
    case 'revisjon': {
      // OV-U103: et svar lagt til, sendt før det gjeldende, står utenfor rekken og erstatter ikke det.
      const foer = sendt !== null && sendtFoerGjeldendeSvar(u, k.svar.spor, k.svar.gjelder, sendt);
      return {
        svar: frosneSvar(
          [svar(k.svar, nyId, utdypninger, bygde, foer ? undefined : k.erstatter)],
          p,
          kjerne,
          innsigelser,
          erRegistrering(k)
        ),
        ...henvisningTilSvaret(k, u, nyId),
        ...registrering(k, nyId, bundne),
      };
    }
    case 'aksept':
      // KA-U10, MM-U50: aksepten viser til svaret og lagrer regelversjonen TE fikk se.
      return {
        utsagn: [{ id: nyId(), art: 'aksept', gjelder: k.svar, regelversjon: k.regelversjon }],
        ...registrering(k, nyId, bundne),
      };
    case 'trekk':
      return { utsagn: [{ id: nyId(), art: 'trekk', gjelder: u.spor[k.spor].gjeldendeKrav!.id }] };
    case 'varsel':
      return {
        utsagn: varselutsagn(k.varsler, nyId),
        opplysninger: [{ id: nyId(), hva: 'sendt', dato: k.sendt }],
        korrespondansetype: k.korrespondansetype,
        ...(k.sendemaate ? { sendemaate: k.sendemaate } : {}),
        ...(k.beskrivelse === undefined ? {} : { beskrivelse: k.beskrivelse }),
        dokumentasjon: bundne,
        ...(k.retter ? { retter: k.retter } : {}),
        ...(k.samme_korrespondanse ? { samme_korrespondanse: k.samme_korrespondanse } : {}),
      };
    case 'registrert_brev':
      // OV-U4, OV-U16: dokumentasjon, med datoen avsenderen oppgir og brevet som vedlegg.
      return {
        beskrivelse: k.beskrivelse,
        ...(k.spor ? { spor: k.spor } : {}),
        opplysninger: [{ id: nyId(), hva: 'sendt', dato: k.sendt }],
        korrespondansetype: k.korrespondansetype,
        ...(k.sendemaate ? { sendemaate: k.sendemaate } : {}),
        dokumentasjon: bundne,
        // OV-U17: rettingen er en fullstendig ny registrering med henvisning til den feil.
        ...(k.retter ? { retter: k.retter } : {}),
        ...(k.samme_korrespondanse ? { samme_korrespondanse: k.samme_korrespondanse } : {}),
        // OV-U79, OV-U80: avsenderen står bare når det er motparten (`leser.ts`).
        ...(k.avsender && k.avsender !== kontekst.part ? { avsender: k.avsender } : {}),
        ...(k.ikke_fylt_ut ? { ikke_fylt_ut: k.ikke_fylt_ut } : {}),
      };
    case 'ikke_i_saken':
      // OV-U18: rettingen har bare henvisningen.
      return { retter: k.retter, ikke_i_saken: true };
    case 'send_varsel':
      // VS-U15, VS-U8: brevet er varselet, og datoen er serverens.
      return { utsagn: varselutsagn(k.varsler, nyId) };
    case 'foresporsel':
      // VS-U19: brevet er forespørselen, og datoen er serverens.
      return { utsagn: [{ id: nyId(), art: 'foresporsel', hjemmel: k.hjemmel }] };
    case 'foresporselssvar': {
      // LV-U18 setning 2: TEs begrunnelse følger som utdypningen.
      const id = nyId();
      utdypninger.set(id, { utdypning: k.utdypning });
      return { utsagn: [{ id, art: 'foresporselssvar', gjelder: k.gjelder }] };
    }
    case 'korrigering': {
      // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): datoen i feltet kravet har.
      const { felt, dato } = korrigertDato(k);
      const id = nyId();
      // MM-U53: TEs forklaring følger som utdypningen.
      if (k.utdypning !== undefined) utdypninger.set(id, { utdypning: k.utdypning });
      return { utsagn: [{ id, art: 'korrigering', gjelder: k.gjelder, [felt]: dato }] };
    }
    case 'kunnskapsdato': {
      // VS-U86 punkt 14 (VS-U82): et eget utsagn med henvisning til varselet.
      const id = nyId();
      // D-5 i BF-48, etter MM-U53: TEs forklaring følger som utdypningen.
      if (k.utdypning !== undefined) utdypninger.set(id, { utdypning: k.utdypning });
      return {
        utsagn: [
          {
            id,
            art: 'kunnskapsdato',
            gjelder: k.gjelder,
            klar_over_utgiftene: k.klar_over_utgiftene,
          },
        ],
      };
    }
    case 'retting': {
      // Punkt 8 og 18 i samlevedtaket for retting av sendt brev (MM-U59): et eget utsagn med
      // henvisning til varselet eller kravet.
      const id = nyId();
      // D-9 i BF-50, etter MM-U53: TEs forklaring følger som utdypningen.
      if (k.utdypning !== undefined) utdypninger.set(id, { utdypning: k.utdypning });
      return { utsagn: [{ id, art: 'retting', gjelder: k.gjelder, dato: k.dato }] };
    }
    case 'innlegg': {
      // MM-U47 punkt 2: henvisningen er den låste teksten, og partens tekst følger som utdypningen.
      const id = nyId();
      utdypninger.set(id, { utdypning: k.utdypning });
      return {
        utsagn: [{ id, art: 'innlegg', gjelder: k.gjelder }],
        ...(bundne.length ? { dokumentasjon: bundne } : {}),
      };
    }
    case 'ingen_krav':
      // OV-U7: forutsetningene avviser kommandoen før dokumentet lages.
      throw new Error(`kommandoen ${k.type} skrives ikke i første versjon (OV-U7)`);
  }
}

/**
 * Kommandoen vurdert og skrevet som rader, uten å lagre dem: alle radene handlingen gir,
 * laget med samme kontekst etter hverandre. Brevet kommandoen bærer, må stemme med det
 * kjernen lager (MM-U58, LV-U2).
 */
export function vurder(
  kommando: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag
): Utfall {
  return hele(vurderTrinnvis(kommando, kontekst, journal, kjerne, vedlegg), kontekst, journal);
}

/**
 * Som `vurder`, men én rad om gangen: `hendelser` har én rad, og `neste` lager raden etter
 * med sin egen kontekst. Serveren bruker den, så hver rad får basens klokke (VS-U51, VS-U53).
 */
export function vurderTrinnvis(
  kommando: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag
): Utfall {
  return handlingen(kommando, kontekst, journal, kjerne, vedlegg, true);
}

function hele(utfall: Utfall, kontekst: Kontekst, journal: Journalrad[]): Utfall {
  const hendelser: Journalrad[] = [];
  for (let u = utfall; ; ) {
    if (!u.godtatt) return u;
    hendelser.push(...u.hendelser);
    if (!u.neste) return { godtatt: true, hendelser };
    u = u.neste(kontekst, [...journal, ...hendelser]);
  }
}

/**
 * Det klienten viser avsenderen før brevet sendes: raden kommandoen ville gitt,
 * med det kjernen fryser i brevet. Kontrollen av det forhåndsviste brevet (MM-U58)
 * og kravene til begrunnelse og beskrivelse gjelder ved sending. Forhåndsvisningen trenger vedleggene
 * kommandoen viser til: et registrert brev godtas med dem, og et brev fra appen har
 * filnavnene i teksten (A4), som fristkravet med varselet (OV-U5).
 */
export function forhaandsvis(
  kommando: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag = new Map()
): Utfall {
  return hele(handlingen(kommando, kontekst, journal, kjerne, vedlegg, false), kontekst, journal);
}

/**
 * Den låste teksten i avsnittene, slik kommandoen bærer den og serveren sammenlikner den (A1,
 * LV-U2). `null` for et registrert brev, som ikke har avsnitt.
 */
export const laastTekstIAvsnittene = (avsnitt: readonly Avsnitt[] | null): string[] | null =>
  avsnitt?.map((a) => a.laast) ?? null;

/** Den låste teksten i en rad (`laastTekstIAvsnittene`). `null` for et registrert brev. */
export const laastTekst = (rad: Journalrad): string[] | null =>
  laastTekstIAvsnittene(brevtekstI(rad));

/** ID-ene til elementene i raden, også til kravpostene og fristene i kravene, i rekkefølgen de står. */
function egneIder(verdi: unknown): string[] {
  if (Array.isArray(verdi)) return verdi.flatMap(egneIder);
  if (typeof verdi !== 'object' || verdi === null) return [];
  return Object.entries(verdi).flatMap(([felt, v]) =>
    felt === 'id' && typeof v === 'string' ? [v] : egneIder(v)
  );
}

/**
 * Inndelingen av avsnittene i raden (#3164). ID-ene i raden lages på nytt ved sendingen, så de
 * står som plassen i brevet: `brevet`, og `#1` og oppover for elementene.
 */
export function inndelingen(rad: Journalrad, avsnitt: readonly Avsnitt[]): Avsnittsinndeling[] {
  const { krav, svar, utsagn, opplysninger } = rad.data;
  const plass = new Map([
    [rad.event_id, 'brevet'],
    ...egneIder([krav, svar, utsagn, opplysninger]).map((id, i) => [id, `#${i + 1}`] as const),
  ]);
  const medPlass = (verdi: unknown): unknown => {
    if (typeof verdi === 'string') return plass.get(verdi) ?? verdi;
    if (Array.isArray(verdi)) return verdi.map(medPlass);
    if (typeof verdi !== 'object' || verdi === null) return verdi;
    return Object.fromEntries(Object.entries(verdi).map(([felt, v]) => [felt, medPlass(v)]));
  };
  return avsnitt.map(({ gjelder, punkt, overskrift, poster, oppbygning, utdypning }) => ({
    gjelder: plass.get(gjelder) ?? gjelder,
    ...(punkt === undefined ? {} : { punkt }),
    ...(overskrift === undefined ? {} : { overskrift }),
    ...(poster === undefined ? {} : { poster }),
    ...(oppbygning === undefined ? {} : { oppbygning: medPlass(oppbygning) as Avsnittsoppbygning }),
    ...(utdypning === undefined ? {} : { utdypning }),
  }));
}

/** Feltene kommandoen bærer fra brevets forhåndsviste rad (MM-U58). */
export function forhaandsvistBrev(rad: Journalrad): ForhaandsvistBrev | null {
  const avsnitt = brevtekstI(rad);
  if (avsnitt === null) return null;
  const { brevtittel, merking, deres_ref: deresRef } = rad.data;
  const brevhode = brevhodeI(rad);
  const ramme = rammetekstI(rad);
  const blankettramme = blankettrammeI(rad);
  return {
    brevtittel: typeof brevtittel === 'string' ? brevtittel : null,
    ...(brevhode === null ? {} : { brevhode }),
    merking: typeof merking === 'string' ? merking : null,
    deres_ref: Array.isArray(deresRef) ? deresRef : [],
    brevtekst: laastTekstIAvsnittene(avsnitt) ?? [],
    ...(ramme === null
      ? {}
      : { rammetekst: ramme, ledetekster: avsnitt.map((a) => a.ledetekst ?? null) }),
    inndeling: inndelingen(rad, avsnitt),
    ...(blankettramme === null ? {} : { blankettramme }),
  };
}

/** Avvisningen av formen, eller `null`. */
function formen(kommando: unknown): Utfall | null {
  // #373: det basen ikke kan lagre, avvises før noe annet, med sin egen kode.
  const ulagringsbar = tekstSomIkkeKanLagres(kommando);
  if (ulagringsbar) return ugyldigForm(ulagringsbar);
  const feil = formfeil(kommando);
  return feil.length ? ugyldigForm({ regel: 'UGYLDIG_FORM', melding: feil.join('; ') }) : null;
}

/**
 * Kommandoen som én eller flere rader. Et spor kan skrive rader før kravet i samme handling
 * (`Sporsskriving.handlingen`), og prøver da hele handlingen før den første raden gis.
 */
function handlingen(
  kommando: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag,
  sendes: boolean
): Utfall {
  const form = formen(kommando);
  if (form) return form;
  const k = kommando as Kommando;
  // #2076: saken før handlingen utledes én gang. Kalleren kan legge rader til i samme liste
  // før den neste raden (`neste`), så lengden må være den samme.
  const les = (jx: Journalrad[]): LestSak => {
    const u = utled(lesJournal(jx, kjerne.leserformat), kjerne.regler);
    return { lest: u.journal, u };
  };
  const antall = journal.length;
  const foer = les(journal);
  const saken = (jx: Journalrad[]): LestSak =>
    jx === journal && jx.length === antall ? foer : les(jx);
  const skriving: Skrivesteg = {
    formen,
    skriv: (kx, kont, jx, vedKravet) =>
      skriv(kx, kont, jx, kjerne, vedlegg, sendes, saken, foer, vedKravet),
    proevd: (kjede) => {
      // Den første raden er den samme i prøven; `neste` lager de andre fra sin egen journal.
      const foerste = kjede(kontekst, journal);
      if (sendes) {
        const proeve = hele(foerste, kontekst, journal);
        if (!proeve.godtatt) return proeve;
      }
      return foerste;
    },
    sakenFoer: () => foer,
    oppslag: vedlegg,
  };
  return (
    (k.type === 'krav' ? iSporet(SKRIVING, k.spor).handlingen?.(k, skriving) : null) ??
    skriv(k, kontekst, journal, kjerne, vedlegg, sendes, saken, foer)
  );
}

/**
 * Én rad. `vedKravet` er dokumentene kravskjemaet la til som varsel i samme handling, som
 * legges ved kravet (VS-U51, VS-U34).
 */
function skriv(
  k: Kommando,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag,
  sendes: boolean,
  saken: (journal: Journalrad[]) => LestSak,
  foer: LestSak,
  vedKravet: readonly string[] = []
): Utfall {
  // Saken kan være delt med de andre radene i handlingen (`handlingen`).
  const lestSak = saken(journal);
  const lest = [...lestSak.lest];
  const { u } = lestSak;
  const paaDagen = sakenForKommandoen(u, k);
  const tidspunkt = kontekst.tidspunkt();
  const bygde: Bygde = new Map();
  // Nyttelastkontrollen leser standpunktene slik brevet lagrer dem (#776).
  const svarstandpunkter = (
    s: Svarutkast,
    utregning: Data,
    krav: Krav | Svaretsvarsel | VarsleneIKravet,
    paaberopelse: Krav | null
  ) => {
    // Punkt 8 i samlevedtaket for retting av sendt brev (MM-U59): et svar lagt til står med
    // datoen som gjaldt dagen det oppgir (OV-U98).
    const lagret = standpunkter(s, krav, paaDagen, kontekst.nyId);
    bygde.set(s, { standpunkter: lagret, utregning, paaberopelse });
    try {
      return standpunkterISvaret(s.spor, { standpunkter: lagret, utregning });
    } catch (feil) {
      if (feil instanceof Uforstaatt)
        throw new Skrivefeil(`Kjernen forstår ikke dokumentet den selv skriver: ${feil.message}`);
      throw feil;
    }
  };
  const brevetsDato = registrertDato({ registrert: tidspunkt.toISOString() });
  const brudd = avvisning(
    k,
    kontekst.part,
    paaDagen,
    kjerne.regler,
    svarstandpunkter,
    brevetsDato,
    // OV-U80: utdypningen og begrunnelsen kreves ikke i en registrering.
    sendes && !erRegistrering(k)
  );
  if (brudd) return { godtatt: false, feil: 'REGELBRUDD', avvisning: brudd };
  const sperre =
    k.type === 'krav'
      ? (iSporet(SKRIVING, k.spor).kontekstsperre?.(k, kontekst) ??
        iSporet(SKRIVING, k.spor).saksperre?.(k, {
          lest,
          u,
          foer,
          vedKravet,
          oppslag: vedlegg,
          dag: paaDagen.dag ?? brevetsDato,
        }))
      : k.type === 'varsel'
        ? kravetErVarselet(k, lestSak, vedlegg)
        : null;
  if (sperre) return { godtatt: false, feil: 'REGELBRUDD', avvisning: sperre };
  const bestridt =
    k.type === 'krav' && k.bestrider
      ? bestridelsen({ ...k, bestrider: k.bestrider }, u, kontekst.endringsordren, kjerne)
      : null;
  if (bestridt && 'regel' in bestridt)
    return { godtatt: false, feil: 'REGELBRUDD', avvisning: bestridt };
  // LV-U14: brevet lagrer ID-en, filnavnet og summen fra mellomlageret.
  const bundne: Vedlegg[] = [];
  for (const id of [...vedleggI(k), ...vedKravet]) {
    const funnet = vedlegg.get(vedleggsnoekkel(id));
    if (!funnet)
      return {
        godtatt: false,
        feil: 'REGELBRUDD',
        avvisning: avvis('VEDLEGG_FINNES_IKKE', `Vedlegget ${id} finnes ikke i saken.`),
      };
    bundne.push(funnet);
  }

  const eventId = kontekst.nyId();
  const utdypninger: Utdypninger = new Map();
  // #2750: innsamlingen regnes én gang, og frysingen og brevteksten får den samme (VS-U81).
  const innsigelser =
    k.type === 'brev' || k.type === 'revisjon'
      ? innsigelseneISporene(paaDagen, [k.svar].flat())
      : INGEN_INNSIGELSER;
  let data: Data;
  try {
    data = dokument(k, paaDagen, kjerne, kontekst, utdypninger, bygde, bundne, innsigelser, {
      id: eventId,
      dato: brevetsDato,
    });
    if (bestridt)
      data.utsagn = [
        ...((data.utsagn as unknown[] | undefined) ?? []),
        {
          id: kontekst.nyId(),
          art: 'bestridelse_av_utsagn',
          endringsordre: bestridt.endringsordre,
          utsagn: bestridt.utsagn,
        },
      ];
  } catch (feil) {
    // Frysingen leser standpunktene kjernen nettopp skrev; kan den ikke det, er raden feil.
    if (feil instanceof Uforstaatt)
      throw new Skrivefeil(`Kjernen forstår ikke dokumentet den selv skriver: ${feil.message}`);
    throw feil;
  }
  // HF-U23 punkt 1 og 2: akseptfristen kontrolleres mot svaret slik brevet fryser det, fordi
  // sammenfallet (GR-U7) bare finnes i det frosne svaret. Et registrert svar er gitt dagen det
  // ble sendt (OV-U98).
  const frist = Array.isArray(data.svar)
    ? akseptfristeneIBrevet(data.svar, erRegistrering(k) ? k.sendt : brevetsDato)
    : null;
  if (frist) return { godtatt: false, feil: 'REGELBRUDD', avvisning: frist };
  lagreSvarene(data);
  const rad: Journalrad = {
    event_id: eventId,
    sak_id: kontekst.sakId,
    event_type: 'dokument_registrert',
    versjon: (journal.at(-1)?.versjon ?? 0) + 1,
    tidsstempel: tidspunkt.toISOString(),
    aktor_id: kontekst.aktoerId,
    aktor_rolle: kontekst.part,
    aktor_team_id: kontekst.teamId,
    refererer_til_event_id: null,
    format: kjerne.format,
    data,
  };
  let brevet: ReturnType<typeof brevtekstFor>;
  try {
    brevet = brevtekstFor(
      rad,
      lest,
      u,
      kjerne,
      utdypninger,
      innsigelser,
      { sakskode: kontekst.sakskode, bestridelsen: bestridt ?? undefined },
      k.type === 'innlegg' ? k.tittel.trim() : null
    );
  } catch (feil) {
    if (feil instanceof BrevetAvvises)
      return {
        godtatt: false,
        feil: 'REGELBRUDD',
        avvisning: { regel: feil.regel, melding: feil.message },
      };
    if (feil instanceof UtdypningUtenPunkt)
      return ugyldigForm({ regel: 'UGYLDIG_FORM', melding: feil.message });
    throw feil;
  }
  if (brevet) {
    const { tekst: brevtekst, titler, deresRef, blankett } = brevet;
    // #801: brevet PDF-en lages av, har bare tegn den kan vise. Et registrert brev har ingen PDF.
    // Sakstittelen og filnavnene er lagret, ikke i kommandoen, så de nevnes for seg (#1138).
    // Sakstittelen står i hodet på en blankett og i noen andre brev (KA-U22), og filnavnene i hvert
    // brev som binder dem (A4).
    const teksten = brevtekst.map((a) => a.laast).join('\n');
    const kommando = Object.fromEntries(
      Object.entries(k).filter(([felt]) => !BREVFELTENE.includes(felt))
    );
    const sak = lest.find((h) => h.art === 'sak');
    const tegn =
      (sak?.art === 'sak' && (blankett || teksten.includes(`«${sak.tittel}»`))
        ? tegnSomIkkeKanVises(sak.tittel, 'Sakstittelen')
        : null) ??
      (blankett && kontekst.brevhode?.kontraktsnavn
        ? tegnSomIkkeKanVises(kontekst.brevhode.kontraktsnavn, 'Kontraktsnavnet')
        : null) ??
      bundne.reduce<Avvisning | null>(
        (funnet, v) =>
          funnet ?? tegnSomIkkeKanVises(v.filnavn, `Filnavnet til vedlegget «${v.filnavn}»`),
        null
      ) ??
      kommandoenHarTegnSomIkkeKanVises(kommando) ??
      brevtekst.reduce<Avvisning | null>(
        (funnet, a, i) => funnet ?? tegnSomIkkeKanVises(a.laast, avsnittsnavn(brevtekst, i)),
        null
      );
    if (tegn) return ugyldigForm(tegn);
    frysBrevdelene(
      data,
      brevtekst,
      titler,
      deresRef,
      kontekst,
      kjerne,
      nesteBrevnummer(lest),
      tidspunkt,
      blankett
    );
  }
  if (sendes) {
    const laget = forhaandsvistBrev(rad);
    const avvik = avvikVedSendingen(k, laget, journal, new Set(foer.lest.map((h) => h.id)));
    if (avvik) return { godtatt: false, feil: 'REGELBRUDD', avvisning: avvik };
  }
  // Kjernen må forstå det den selv skriver (MM-U2, 7.1.2 i designnotatet). Hver rad leses
  // for seg, så bare den nye leses; hele journalen utledes på nytt med den. I en sak som
  // ikke er forstått, godtas bare registreringen etter OV-U4, og den nye raden må forstås.
  const etter = utled([...lest, ...lesJournal([rad], kjerne.leserformat)], kjerne.regler);
  // En begrensning raden gir, kan stå på en eldre hendelse, så den nye leses som differansen.
  const hindrer = etter.begrensninger.filter(
    (b) => !u.begrensninger.some((f) => f.hendelse === b.hendelse && f.grunn === b.grunn)
  );
  if (u.forstaatt ? !etter.forstaatt : hindrer.length > 0)
    throw new Skrivefeil(
      `Kjernen forstår ikke dokumentet den selv skriver: ${hindrer.map((b) => b.grunn).join('; ')}`
    );
  // OV-U98: en registrering godtas bare når den får virkning med datoen avsenderen oppgir.
  // Regelen står i utledningen (`registreringenStrider`), så kommandoen og journalen er enige.
  const uten = etter.utenVirkning.find((x) => x.hendelse === eventId);
  if (erRegistrering(k) && uten)
    return {
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: avvis('IKKE_GJELDENDE_PAA_SENDEDATOEN', UTEN_VIRKNING_MELDING(uten.grunn)),
    };
  return { godtatt: true, hendelser: [rad] };
}

/** Det ordene rundt en blankett lages av i brevet og saken. Konteksten har resten. */
type BlankettensDeler = Pick<Blankettgrunnlag, 'sakstittel' | 'viserTil' | 'vedlegg' | 'medBeloep'>;

/**
 * Fryser brevteksten, titlene, hodet, nummeret, merkingen, Deres ref. og ordene rundt teksten i
 * `data` (LV-U44, LV-U88, LV-U100). `brevnummer` er nummeret etter det høyeste i saken (LV-U45).
 */
export function frysBrevdelene(
  data: Data,
  brevtekst: Avsnitt[],
  titler: Partial<Record<'brevtittel' | 'traadtittel', string>> & {
    tittelopplysninger?: Tittelopplysninger;
  },
  deresRef: string[],
  kontekst: Pick<
    Kontekst,
    'brevhode' | 'part' | 'kontraktsforkortelse' | 'sakskode' | 'godkjenning'
  >,
  kjerne: Kjerne,
  brevnummer: number,
  tidspunkt: Date,
  blankett: BlankettensDeler | null = null
): void {
  if (kjerne.format >= FORMAT_MED_RAMMETEKST) {
    data.brevtekst = brevtekst.map(medLedeteksten);
    Object.assign(data, titler);
  } else if (kjerne.format >= FORMAT_MED_BREVOPPBYGNING) {
    data.brevtekst = brevtekst;
    Object.assign(data, titler);
  } else {
    data.brevtekst = brevtekst.map((a) => {
      const avsnitt = { ...a };
      delete avsnitt.oppbygning;
      return avsnitt;
    });
    if (titler.brevtittel) data.brevtittel = titler.brevtittel;
  }
  const brevhode = frysBrevhode(kontekst.brevhode, kjerne.format);
  if (kjerne.format >= FORMAT_MED_BREVHODE) data.brevhode = brevhode;
  // LV-U44: nummeret etter det høyeste i saken.
  data.brevnummer = brevnummer;
  // LV-U44: merkingen fryses i brevet, så en senere henvisning viser til den som
  // står på det, også om kontraktsforkortelsen endres (oppdragsgiver 04.11 i #1570). Uten
  // forkortelsen merkes brevet ikke, og leveringen avviser sendingen (S2 A i #1497).
  const merking = kontekst.kontraktsforkortelse
    ? brevmerking(kontekst.kontraktsforkortelse, kontekst.sakskode, brevnummer)
    : null;
  if (merking) {
    data.merking = merking;
    // LV-U23, LV-U27, A-3 A i #1497: Deres ref. fryses med hodet, slik journalen står nå.
    if (deresRef.length) data.deres_ref = deresRef;
  }
  const dato = norskDato(tidspunkt.toISOString());
  if (blankett && kjerne.format >= FORMAT_MED_BLANKETT)
    data.blankettramme = blankettramme(brevhode, {
      ...blankett,
      part: kontekst.part,
      kontraktsforkortelse: kontekst.kontraktsforkortelse ?? null,
      sakskode: kontekst.sakskode,
      merking,
      dato,
      godkjenning: kontekst.godkjenning,
    });
  else if (kjerne.format >= FORMAT_MED_RAMMETEKST)
    data.rammetekst = rammetekst(
      brevhode,
      kontekst.part,
      merking,
      merking ? deresRef : [],
      dato,
      kontekst.godkjenning
    );
}

/** LV-U45: et nummer kan stå to ganger i saken, så det neste regnes fra det høyeste. */
function nesteBrevnummer(lest: ReturnType<typeof lesJournal>): number {
  return (
    Math.max(0, ...lest.map((h) => (h.art === 'dokument' ? (h.dokument.brevnummer ?? 0) : 0))) + 1
  );
}

const likeTekstlister = (vist: string[] | undefined, laget: string[]): boolean =>
  vist !== undefined && vist.length === laget.length && laget.every((t, i) => t === vist[i]);

const adressen = (a: Partial<Adresse> | null | undefined): Adresse | null =>
  a
    ? { adresse: a.adresse ?? null, postnummer: a.postnummer ?? null, poststed: a.poststed ?? null }
    : null;

/** Opplysningene slik de lagres, der et felt som mangler, kan være utelatt. */
export type UfullstendigeOpplysninger = Partial<
  Omit<Partsopplysninger, 'forretningsadresse' | 'postadresse'> & {
    forretningsadresse: Partial<Adresse> | null;
    postadresse: Partial<Adresse> | null;
  }
>;

/** LV-U103: opplysningene om avsenderen, med `null` for hvert felt som mangler. */
export const frysOpplysningene = (o: UfullstendigeOpplysninger | undefined): Partsopplysninger => ({
  organisasjonsnummer: o?.organisasjonsnummer ?? null,
  organisasjonsform: o?.organisasjonsform ?? null,
  forretningsadresse: adressen(o?.forretningsadresse),
  postadresse: adressen(o?.postadresse),
  epost: o?.epost ?? null,
  telefon: o?.telefon ?? null,
});

/**
 * LV-U88: journalraden eier en kopi av opplysningene fra konteksten. Fra format 4 fryses
 * opplysningene om avsenderen med hodet (LV-U103).
 */
function frysBrevhode(hode: Brevhode | undefined, format: number): Brevhode {
  return {
    prosjektnavn: hode?.prosjektnavn ?? null,
    kontraktsnavn: hode?.kontraktsnavn ?? null,
    websak_saksnummer: hode?.websak_saksnummer ?? null,
    avsender: {
      navn: hode?.avsender.navn ?? null,
      organisasjon: hode?.avsender.organisasjon ?? null,
      ...(format >= FORMAT_MED_PARTSOPPLYSNINGER
        ? { opplysninger: frysOpplysningene(hode?.avsender.opplysninger) }
        : {}),
    },
    mottaker: hode ? { ...hode.mottaker } : { navn: null, stilling: null, organisasjon: null },
    kopi: hode?.kopi.map((mottaker) => ({ ...mottaker })) ?? [],
  };
}

/** MM-U58: sammenlikner det avsenderen har sett med det kjernen fryser. */
export function tekstavvik(
  vist: Partial<ForhaandsvistBrev>,
  laget: ForhaandsvistBrev | null
): Avvisning | null {
  if (laget === null)
    return BREVFELTENE.some((felt) => felt in vist)
      ? avvis(
          'ANNEN_BREVTEKST',
          'Et brev lagt til som korrespondanse har ingen brevtekst fra løsningen.'
        )
      : null;
  if (vist.brevtekst === undefined)
    return avvis(
      'BREVTEKST_MANGLER',
      'Brevteksten du har sett, mangler. Åpne brevet på nytt før du sender.'
    );
  const avvik = (del: string) =>
    avvis(
      'ANNEN_BREVTEKST',
      `${del} har endret seg siden forhåndsvisningen. Last inn saken på nytt og kontroller brevet.`
    );
  if (vist.brevtittel !== laget.brevtittel) return avvik('Brevets tittel');
  if (vist.merking !== laget.merking) return avvik('Vår ref. (merkingen)');
  if (!likeTekstlister(vist.deres_ref, laget.deres_ref)) return avvik('Deres ref.');
  const hode = avvikIBrevhodet(vist.brevhode, laget.brevhode);
  if (hode) return avvik(hode);
  if (!likeTekstlister(vist.brevtekst, laget.brevtekst)) return avvik('Brevteksten');
  if (laget.rammetekst) {
    const ramme = avvikIRammeteksten(vist.rammetekst, laget.rammetekst);
    if (ramme) return avvik(ramme);
    if (!likeLedetekster(vist.ledetekster, laget.ledetekster ?? [])) return avvik('Ledetekstene');
  } else if (vist.rammetekst !== undefined || vist.ledetekster !== undefined)
    return avvik('Ordene rundt brevteksten');
  if (!like(utenDato(vist.blankettramme), utenDato(laget.blankettramme)))
    return avvik('Ordene rundt blanketten');
  if (!like(vist.inndeling, laget.inndeling)) return avvik('Oppbygningen av brevet');
  return null;
}

/** ID-ene i raden og elementene i den. */
const idene = (rad: Journalrad): string[] => [rad.event_id, ...egneIder(rad.data)];

/** `tekstavvik`, der ID-ene til radene skrevet etter `foerHandlingen` ikke er et avvik (VS-U34). */
function avvikVedSendingen(
  k: Partial<ForhaandsvistBrev>,
  laget: ForhaandsvistBrev | null,
  journal: readonly Journalrad[],
  foerHandlingen: ReadonlySet<string>
) {
  const nye = new Set(
    journal.filter((h) => !foerHandlingen.has(h.event_id)).flatMap((h) => idene(h))
  );
  if (!nye.size || !laget) return tekstavvik(k, laget);
  const kjente = new Set(journal.flatMap((h) => idene(h)));
  // ID-en til et standpunkt i svaret på forholdet er regnet av svaret og står ikke i raden (#3524).
  const kjent = (id: string) => kjente.has(id) || kjente.has(svaretMedStandpunktet(id));
  return tekstavvik(
    medNyeKilder(k, (id) => !kjent(id)),
    medNyeKilder(laget, (id) => nye.has(id))
  );
}

/**
 * Inndelingen der kildene til rader skrevet i samme handling, som varselet foran kravet (VS-U34),
 * står som `ny#1` og oppover. ID-ene deres lages på nytt ved sendingen.
 */
function medNyeKilder<T extends Partial<ForhaandsvistBrev>>(
  brev: T,
  erNy: (id: string) => boolean
): T {
  if (!brev.inndeling) return brev;
  const plass = new Map<string, string>();
  const kilden = (id: unknown): unknown => {
    if (typeof id !== 'string' || id === 'brevet' || id.startsWith('#') || !erNy(id)) return id;
    if (!plass.has(id)) plass.set(id, `ny#${plass.size + 1}`);
    return plass.get(id);
  };
  const lest = (verdi: unknown): unknown => {
    if (Array.isArray(verdi)) return verdi.map(lest);
    if (typeof verdi !== 'object' || verdi === null) return verdi;
    return Object.fromEntries(
      Object.entries(verdi).map(([felt, v]) => {
        if (felt !== 'kilde' || typeof v !== 'object' || v === null) return [felt, lest(v)];
        const { dokument, element } = v as Partial<Kilde>;
        return [
          felt,
          {
            dokument: kilden(dokument),
            ...(element === undefined ? {} : { element: kilden(element) }),
          },
        ];
      })
    );
  };
  return { ...brev, inndeling: lest(brev.inndeling) as Avsnittsinndeling[] };
}

/** Datoen settes når brevet sendes og sammenliknes ikke. */
const utenDato = (ramme: Blankettramme | undefined) =>
  ramme && { ...ramme, dato: { ...ramme.dato, verdier: [] } };

/** Om to verdier er like i JSON, uten hensyn til rekkefølgen på feltene. */
function like(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [feltA, feltB] = [Object.entries(a), new Map(Object.entries(b))];
  return (
    feltA.length === feltB.size && feltA.every(([f, v]) => feltB.has(f) && like(v, feltB.get(f)))
  );
}

const likeLedetekster = (vist: (string | null)[] | undefined, laget: (string | null)[]) =>
  vist !== undefined && vist.length === laget.length && laget.every((t, i) => t === vist[i]);

const likeHodelinjer = (vist: Hodelinje[], laget: Hodelinje[]) =>
  vist.length === laget.length &&
  laget.every((l, i) => l.tekst === vist[i].tekst && !!l.dempet === !!vist[i].dempet);

const likeReferansefelt = (vist: Referansefelt | null, laget: Referansefelt | null) =>
  vist === null || laget === null
    ? vist === laget
    : vist.etikett === laget.etikett && likeTekstlister(vist.verdier, laget.verdier);

/**
 * Delen av ordene rundt brevteksten som avviker (MM-U58, LV-U100). Datoen settes når brevet
 * sendes og sammenliknes ikke.
 */
function avvikIRammeteksten(vist: Rammetekst | undefined, laget: Rammetekst): string | null {
  if (!vist) return 'Ordene rundt brevteksten';
  if (!likeHodelinjer(vist.avsender, laget.avsender)) return 'Avsenderen i brevhodet';
  if (!likeHodelinjer(vist.mottaker, laget.mottaker)) return 'Mottakeren i brevhodet';
  if (!likeReferansefelt(vist.deres, laget.deres)) return 'Deres ref.';
  if (!likeReferansefelt(vist.vaar, laget.vaar)) return 'Vår ref.';
  if (vist.dato.etikett !== laget.dato.etikett) return 'Datofeltet';
  if (vist.prosjekt !== laget.prosjekt) return 'Prosjektlinjen';
  if (vist.hilsen !== laget.hilsen) return 'Hilsenen';
  if (!likeTekstlister(vist.underskrift, laget.underskrift)) return 'Underskriften';
  if (!likeReferansefelt(vist.kopi, laget.kopi)) return 'Kopilisten';
  return null;
}

/** Feltet som avviker i brevhodet, med betegnelsen avsenderen får se (MM-U58). */
function avvikIBrevhodet(vist: Brevhode | undefined, laget: Brevhode | undefined): string | null {
  if (!vist || !laget) return vist === laget ? null : 'Brevhodet';
  if (vist.prosjektnavn !== laget.prosjektnavn) return 'Prosjektnavnet';
  if (vist.kontraktsnavn !== laget.kontraktsnavn) return 'Kontraktsnavnet';
  if (vist.websak_saksnummer !== laget.websak_saksnummer) return 'Saksnummeret i Websak';
  if (vist.avsender.navn !== laget.avsender.navn) return 'Avsenderens navn';
  if (vist.avsender.organisasjon !== laget.avsender.organisasjon) return 'Avsenderens organisasjon';
  // LV-U103: opplysningene sammenliknes når kjernen fryser dem, fra format 4. I et eldre format
  // fryses de ikke, og det serveren viste, står ikke i brevet.
  const [vistO, lagetO] = [vist.avsender.opplysninger, laget.avsender.opplysninger];
  if (lagetO && (!vistO || JSON.stringify(frysOpplysningene(vistO)) !== JSON.stringify(lagetO)))
    return 'Opplysningene om avsenderen';
  if (vist.mottaker.navn !== laget.mottaker.navn) return 'Mottakerens navn';
  if (vist.mottaker.stilling !== laget.mottaker.stilling) return 'Mottakerens stilling';
  if (vist.mottaker.organisasjon !== laget.mottaker.organisasjon) return 'Mottakerens organisasjon';
  if (
    vist.kopi.length !== laget.kopi.length ||
    vist.kopi.some(
      (mottaker, i) =>
        mottaker.navn !== laget.kopi[i].navn || mottaker.organisasjon !== laget.kopi[i].organisasjon
    )
  )
    return 'Kopilisten';
  return null;
}

/** U-3 i BF-50: om rettingen gjelder et varsel eller et krav, for tittelen. */
/** #1635: sporet til kravet trekket gjelder, for brevtittelen. */
function trukket(u: Utledning, gjelder: string): Spor {
  const spor = SPOR.find((s) => alleKravene(u, s).some((k) => k.id === gjelder));
  if (!spor) throw new Skrivefeil(`Trekket viser til ${gjelder}, som ikke er et krav i saken.`);
  return spor;
}

function rettes(u: Utledning, gjelder: string): 'varsel' | 'krav' {
  const det = detSomRettes(u, gjelder);
  if (!det) throw new Skrivefeil(`Rettingen viser til ${gjelder}, som ikke kan rettes.`);
  return det.art;
}

/**
 * LV-U2, LV-U3: teksten i brevet appen sender, laget av alle partens utsagn i det.
 * Et registrert brev, som et varsel sendt utenfor appen, får ingen (MM-U17 (opphevet av MM-U50)).
 * Svaret på påberopelsen og om sporene er subsidiære, leses av utledningen før brevet og
 * kommer som argumenter, så `frosset/` ikke når utledningen (A6).
 */
function brevtekstFor(
  rad: Journalrad,
  lest: ReturnType<typeof lesJournal>,
  u: Utledning,
  kjerne: Kjerne,
  utdypninger: Utdypninger,
  innsigelser: InnsigelseneISporene,
  {
    sakskode,
    bestridelsen: bestridt,
  }: Pick<Kontekst, 'sakskode'> & { bestridelsen?: GodtattBestridelse },
  /** MM-U47, designdelen: tittelen parten skrev på innlegget. */
  partensTittel: string | null = null
): {
  tekst: Avsnitt[];
  titler: ReturnType<typeof lagBrevetsTitler>;
  deresRef: string[];
  blankett: BlankettensDeler | null;
} | null {
  const [lestRad] = lesJournal([rad], kjerne.leserformat);
  if (lestRad.art !== 'dokument')
    throw new Skrivefeil(
      `Kjernen forstår ikke dokumentet den selv skriver: ${lestRad.art === 'ukjent' ? lestRad.grunn : lestRad.art}`
    );
  const ny = { dokument: oversettForholdet(lestRad.dokument, u, kjerne.regler) };
  // OV-U18: rettingen om feil sak er heller ikke et brev fra appen.
  if (erRegistrert(ny.dokument.opplysninger) || ny.dokument.ikkeISaken) return null;
  const sak = lest.find((h) => h.art === 'sak');
  if (sak?.art !== 'sak') throw new Skrivefeil('Saken har ingen tittel å sette i brevteksten.');
  try {
    const saken: Saken = {
      sakskode,
      tittel: sak.tittel,
      svarPaaPaaberopelsen: u.spor.forhold.gjeldendeSvar?.id ?? null,
      utenVirkning: u.utenVirkning.map((x) => x.element),
      datoopplysninger: u.datoopplysninger,
      rettetDato: Object.fromEntries(
        u.rettinger.map((r) => [r.gjelder, { dato: r.dato, dokument: r.dokument }])
      ),
      sisteKunnskapsdato: sisteKunnskapsdato(u),
      subsidiaer: { vederlag: u.spor.vederlag.subsidiaer, frist: u.spor.frist.subsidiaer },
      avklartVedFrafall: u.frafalt,
      innsigelseneFoer: innsigelser,
      kravpostvarsler: Object.fromEntries(
        ny.dokument.krav.flatMap((k) =>
          Object.entries(
            iSporet(SKRIVING, k.spor).postvarsler?.(k, u, registrertDato(ny.dokument)) ?? {}
          )
        )
      ),
      varseletISvaret: Object.fromEntries(
        ny.dokument.svar.flatMap((s) =>
          Object.entries(iSporet(SKRIVING, s.spor).varseletISvaret?.(s, u) ?? {})
        )
      ),
      varselOgsaaEtter3412: varselIBrevetOgsaaEtter3412(sakenNaa(u), ny.dokument.utsagn),
      // Varslene for sporene brevet har krav i, som kravteksten viser til.
      varsletFoer: Object.fromEntries(
        (['33.4', '34.1.2', '34.1.3'] as const)
          .filter((h) => ny.dokument.krav.some((k) => k.spor === VARSELSPOR[h]))
          .flatMap((h) => {
            const varsel = varseletFoerBrevet(sakenNaa(u), h);
            return varsel === undefined ? [] : [[h, varsel]];
          })
      ),
      registrerteVarsler: {
        '34.1.2': u.spor.vederlag.varsler['34.1.2']?.id,
        '34.1.3': u.spor.vederlag.varsler['34.1.3']?.id,
      },
      paaberopelse:
        ny.dokument.krav.find((k) => k.spor === 'forhold') ?? u.spor.forhold.gjeldendeKrav,
      ...(bestridt ? { bestridelsen: bestridt.omtale } : {}),
    };
    const tekst = lagBrevtekst(ny.dokument, lest, saken, kjerne.regler, utdypninger);
    const bestrider = forbeholdetBestrider(ny.dokument, lest, saken);
    const paaberopelsen = (gjelder: string) => {
      const krav = lest
        .flatMap((h) => (h.art === 'dokument' ? h.dokument.krav : []))
        .find((x) => x.id === gjelder);
      if (!krav) throw new KanIkkeUttrykkes(`${gjelder} er ikke en påberopelse i saken`);
      return krav;
    };
    const blankett: BlankettensDeler | null = erBlankett(tekst)
      ? {
          sakstittel: sak.tittel,
          viserTil: lagViserTil(ny.dokument, lest, bestrider, saken),
          vedlegg: ny.dokument.dokumentasjon.map((v) => v.filnavn),
          medBeloep:
            harBeloep(tekst) ||
            ny.dokument.krav.some((x) => x.spor === 'vederlag') ||
            ny.dokument.svar.some(
              (s) => s.spor === 'vederlag' && !s.bareVarselet && !svaretGjelderEtVarsel(s)
            ),
        }
      : null;
    return {
      tekst,
      titler: lagBrevetsTitler(
        ny.dokument,
        sakskode,
        { rettes: (gjelder) => rettes(u, gjelder), trukket: (gjelder) => trukket(u, gjelder) },
        partensTittel,
        blankett && paaberopelsen
      ),
      blankett,
      // LV-U88 punkt 9: brevet som bestrider, har merkingen på brevet med endringsordren.
      deresRef: [
        ...lagDeresRef(ny.dokument, lest, bestrider, saken),
        ...(bestridt?.deresRef ? [bestridt.deresRef] : []),
      ],
    };
  } catch (feil) {
    if (feil instanceof KanIkkeUttrykkes)
      throw new Skrivefeil(`Kjernen kan ikke lage brevteksten: ${feil.message}`);
    throw feil;
  }
}

/**
 * Fryser brevet i hvert svar i en rad som er registrert uten kommandoen, for
 * eksempel registrert korrespondanse (merknaden til MM-U9, GR-U12). Kategorien
 * brevet regnes med, leses fra radene før, også når saken ikke er forstått.
 * Kaster `Uforstaatt` når et svar ikke kan leses.
 */
export function frysBrev(rad: Journalrad, foer: Journalrad[], kjerne: Kjerne): void {
  const kravene: Krav[] = [];
  for (const h of lesJournal(foer, kjerne.leserformat))
    if (h.art === 'dokument') kravene.push(...h.dokument.krav);
  const paaberopelse = kravene.filter((k) => k.spor === 'forhold');
  // OV-U98: dagen brevet ble sendt, ikke datoen for ett element i det.
  const sendt = datoForDokumentet((rad.data.opplysninger ?? []) as Opplysning[], 'sendt');
  const dag = typeof sendt?.dato === 'string' ? kalenderdag(sendt.dato) : null;
  // Kategorien i påberopelsen: § 32.2 i forholdet (GR-U12), § 34.1.2 i vederlaget (HF-U1, #342).
  const p = sakenPaaDagen(utledJournal(foer, kjerne), dag);
  frysSvarene(
    (rad.data.svar ?? []) as Data[],
    p,
    (s) =>
      paaberopelse.find((k) => k.id === (erKravspor(s.spor as Spor) ? s.paaberopelse : s.gjelder)),
    (s) => kravene.find((k) => k.id === s.gjelder),
    innsigelseneISporene(p, (rad.data.svar ?? []) as Svar[]),
    kjerne,
    erRegistrert((rad.data.opplysninger ?? []) as Opplysning[])
  );
  lagreSvarene(rad.data);
}
