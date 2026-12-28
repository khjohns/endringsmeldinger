import { sisteKunnskapsdatoer } from '../spor/vederlag/utledning.ts';
import { kjentVarsel } from './varselendring.ts';
/**
 * Én kommando blir ett dokument i journalen, eller en avvisning: formen,
 * utledningen av journalen, forutsetningene, nyttelastkontrollen og til sist
 * raden med det serveren fryser. Et brev med flere svar er én rad (4.1 i
 * designnotatet). Serveren gir hvert krav, svar, utsagn og hver opplysning en ny
 * ID, og relasjonene står som `gjelder` og `erstatter` (4.2).
 */

import { alleKravene, utfalletIForholdet } from '../utledning/bortfallet.ts';
import { bestridelsen, type GodtattBestridelse, type LestEndringsordre } from './bestridelse.ts';
import { SKRIVING_I_VEDERLAGET } from '../spor/vederlag/kommando.ts';
import {
  frysInnsigelsene,
  harHattInnsigelseMotVarselet,
  innsigelseneISporene,
} from '../utledning/innsigelser.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import { avvisning } from './avvisning.ts';
import { akseptfristeneIBrevet } from './nyttelast.ts';
import {
  BREVFELTENE,
  formfeil,
  vedleggI,
  type Kommando,
  type Avsnittsinndeling,
  type ForhaandsvistBrev,
  type Varselposten,
  type Svarutkast,
} from './kommando.ts';
import { henvisningen } from '../spor/vederlag/kommando.ts';
import { korrigertDato, SKRIVING_I_FORHOLDET, varselendringen } from '../spor/forhold/kommando.ts';
import { SKRIVING_I_FRISTEN } from '../spor/frist/kommando.ts';
import { foresporselenKravetSvarerPaa } from '../spor/frist/utledning.ts';
import type { Registrertfrist } from '../spor/frist/format.ts';
import { frys } from '../frosset/frysing.ts';
import { INGEN_INNSIGELSER, type InnsigelseneISporene } from '../frosset/standpunkt.ts';
import { standpunkter, type Svaretsvarsel } from './standpunkter.ts';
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
  type VarseletISvaret,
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
import {
  brevhodeI,
  brevtekstI,
  lesJournal,
  blankettrammeI,
  rammetekstI,
  registrertDato,
  standpunkterISvaret,
  dokumenterI,
} from '../format/leser.ts';
import {
  kommandoenHarTegnSomIkkeKanVises,
  tegnSomIkkeKanVises,
  tekstSomIkkeKanLagres,
  Uforstaatt,
} from '../format/skjema.ts';
import { utled, utledJournal } from '../sakstyper/register.ts';
import { utfalletIKravsporet } from '../utledning/kravsutfall.ts';
import { harGodtattSvarPaaKravet } from '../utledning/aksepten.ts';
import { svaretPaaForholdet } from '../utledning/gjeldende.ts';
import { paaberopelseFor } from '../utledning/predikater.ts';
import type { Utledning } from '../utledning/typer.ts';
import { oversettSvarene } from '../utledning/oversettelsen.ts';
import { varseletEtter3412, varseletFoerBrevet } from '../utledning/varslene.ts';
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
  type Krav,
  type Dokumentpunkt,
  type Part,
  type Sakskode,
  type Spor,
  type Brevutfall,
  type Svar,
  type Tittelopplysninger,
  type Vedlegg,
  SPOR,
  type Dokument,
  erKravspor,
} from '../typer.ts';
import { lagFraForholdet } from '../spor/forhold/frysing.ts';
import { vedleggsnoekkel } from './vedlegg.ts';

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

/** `hendelser` er raden kommandoen gir. */
export type Utfall =
  | { godtatt: true; hendelser: Journalrad[] }
  | { godtatt: false; feil: 'UGYLDIG_FORM' | 'REGELBRUDD'; avvisning: Avvisning };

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
 * ellers svaret på påberopelsen svaret viser til (`svaretPaaForholdet`),
 * som i brevteksten (OV-U32, OV-U33, svaret i #1199, K7 i #2090). `kravet` gir kravet
 * svaret gjelder, og `foer` byggherrens innsigelser mot varslene i hvert spor som står før brevet
 * (`innsigelseneFoer`, `sammenfallet`).
 */
function frysSvarene(
  svarene: Data[],
  p: Utledning,
  paaberopelse: (s: Data) => Krav | null | undefined,
  kravet: (s: Data) => Krav | undefined,
  foer: InnsigelseneISporene,
  kjerne: Kjerne
): void {
  const g = svarene.find((s) => s.spor === 'forhold');
  let iBrevet: number | null = null;
  if (g) {
    const frosset = frys(g, paaberopelse(g), kjerne.regler, 0, kravet(g), foer);
    g.beslutningsgrunnlag = lagret(frosset);
    const innhold = { spor: 'forhold' as const, standpunkter: standpunkterISvaret('forhold', g) };
    iBrevet = lagFraForholdet({ ...innhold, utregning: {} }, frosset);
  }
  for (const s of svarene) {
    if (s === g) continue;
    const f = iBrevet === null ? svaretPaaForholdet(p, paaberopelse(s)) : null;
    const forskyvning = iBrevet ?? (f ? lagFraForholdet(f, f.beslutningsgrunnlag) : 0);
    s.beslutningsgrunnlag = lagret(
      frys(
        s,
        paaberopelse(s),
        kjerne.regler,
        forskyvning,
        kravet(s),
        foer,
        harGodtattSvarPaaKravet(p, s.spor as Spor, s.gjelder as string)
      )
    );
  }
}

/**
 * Svarene i et brev eller en revisjon, med brevet frosset i hvert. `foer` er innsigelsene før
 * brevet, som brevteksten får de samme av.
 */
function frosneSvar(
  svarene: Data[],
  p: Utledning,
  kjerne: Kjerne,
  foer: InnsigelseneISporene
): Data[] {
  const u = p;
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
    kjerne
  );
  return svarene;
}

/** De frosne svarene slik brevet lagrer dem (FM-02). */
function lagreSvarene(
  data: Data,
  u: Utledning,
  hendelse: string,
  dato: string,
  utkast: Svarutkast[] = []
): boolean {
  if (!Array.isArray(data.svar)) return true;
  for (const [i, s] of (data.svar as Data[]).entries()) {
    const spor = s.spor as Spor;
    const punkter = standpunkterISvaret(spor, s);
    if (
      !frysInnsigelsene(
        u,
        spor,
        punkter,
        { hendelse, dato, element: s.id as string },
        utkast[i]?.foerst_gitt
      )
    )
      return false;
    for (const p of punkter)
      if (p.art === 'rettidighet' && p.foerstGitt)
        (s.standpunkter as Data[]).find((x) => x.id === p.id)!.foerst_gitt = p.foerstGitt;
  }
  data.svar = (data.svar as Data[]).map((s) => iSporet(SKRIVING, s.spor as Spor).svaret?.(s) ?? s);
  return true;
}

/** Det som er sporets eget i skrivingen (#1783). */
export interface Sporsskriving {
  /** Innholdet i kravet slik det lagres. */
  kravinnhold(
    innhold: Data,
    u: Utledning,
    kontekst: Pick<Kontekst, 'nyId' | 'kontraktsfrister'>,
    brevet: { id: string; dato: string }
  ): Data;
  /** Varslene kravet i brevet `brevet` bygger på, når kravet lagrer dem (VS-U146 punkt 9). */
  varsler?(
    k: Extract<Kommando, { type: 'krav' }>,
    u: Utledning,
    brevet: { id: string; dato: string },
    nyId: () => string,
    regler: Regelsett
  ): Data;
  /** Svaret slik brevet lagrer det, når formen er en annen enn den frysingen leser. */
  svaret?(svar: Data): Data;
  /** Det i kravet `k` som strider mot det serveren stempler i konteksten, eller `null`. */
  kontekstsperre?(k: Extract<Kommando, { type: 'krav' }>, kontekst: Kontekst): Avvisning | null;
  /**
   * For et svar bare på varselet i det nye brevet: betegnelsen og kravet varselet for hver
   * kravpost ble gitt i, til brevteksten (VS-U113). `u` er saken før brevet.
   */
  varseletISvaret?(s: Svar, u: Utledning): Record<string, VarseletISvaret>;
}

/** Varslene saken har før brevet, etter bestemmelsene for sporene brevet har krav i. */
function varsletFoer(d: Dokument, u: Utledning): Saken['varsletFoer'] {
  const ut: Saken['varsletFoer'] = {};
  const har = (spor: Spor) => d.krav.some((k) => k.spor === spor);
  const etter334 = har('frist') ? varseletFoerBrevet(u, '33.4') : undefined;
  if (etter334 !== undefined) ut['33.4'] = etter334;
  const v = har('vederlag')
    ? varseletEtter3412([...dokumenterI(u.journal)], (id) => !u.bortfall[id])
    : undefined;
  if (v) {
    ut['34.1.2'] = {
      id: v.id,
      henvisning: {
        ...(v.kilde === 'dokument' ? { dokument: v.dokument } : { hendelse: v.dokument }),
        dato: v.dato,
      },
    };
  }
  return ut;
}

/** Skrivingen i hvert spor. */
const SKRIVING: Record<Spor, Sporsskriving> = {
  forhold: SKRIVING_I_FORHOLDET,
  vederlag: SKRIVING_I_VEDERLAGET,
  frist: SKRIVING_I_FRISTEN,
};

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
    ...(v.gjelder === undefined ? {} : { gjelder: v.gjelder }),
    ...(v.hjemmel === '34.1.3' ? { utgifter: v.utgifter ?? 'produktivitet' } : {}),
    ...medKunnskapsdatoen(v),
  }));

/** Kommandoene som legger til eller retter et dokument (OV-U150 punkt 2). */
type Dokumentkommando = Extract<Kommando, { type: 'registrert_brev' | 'ikke_i_saken' }>;

const gjelderDokument = (k: Kommando): k is Dokumentkommando =>
  k.type === 'registrert_brev' || k.type === 'ikke_i_saken';

/**
 * Innholdet i `dokument_lagt_til`. Et punkt får ID-en, og et varsel ID-en et brev kan vise til. Et punkt
 * med `id` i en retting beholder begge.
 */
function lagtTil(k: Dokumentkommando, u: Utledning, nyId: () => string, bundne: Vedlegg[]): Data {
  // OV-U18: rettingen har bare henvisningen.
  if (k.type === 'ikke_i_saken') return { retter: k.retter, ikke_i_saken: true };
  const rettet = u.dokumentene.find((d) => d.id === k.retter);
  return {
    innhold: k.innhold.map((p): Dokumentpunkt => {
      const varselId = rettet?.innhold.find((x) => x.id === p.id)?.varsel_id;
      return {
        ...p,
        id: p.id ?? nyId(),
        ...(p.art === 'varsel' ? { varsel_id: varselId ?? nyId() } : {}),
      };
    }),
    sendt: k.sendt,
    beskrivelse: k.beskrivelse,
    korrespondansetype: k.korrespondansetype,
    ...(k.sendemaate ? { sendemaate: k.sendemaate } : {}),
    dokumentasjon: bundne,
    ...(k.retter ? { retter: k.retter } : {}),
    ...(k.samme_korrespondanse ? { samme_korrespondanse: k.samme_korrespondanse } : {}),
  };
}

/** `utfall` i trekket eller godtakelsen (FM-77). */
function utfalletIBrevet(
  spor: Spor,
  u: Utledning,
  handling: Parameters<typeof utfalletIForholdet>[1]
): { utfall?: Brevutfall } {
  const utfall =
    spor === 'forhold' ? utfalletIForholdet(u, handling) : utfalletIKravsporet(u, spor, handling);
  return utfall ? { utfall } : {};
}

/** Innholdet i brevet kommandoen gir. */
function dokument(
  k: Exclude<Kommando, Dokumentkommando>,
  u: Utledning,
  kjerne: Kjerne,
  kontekst: Kontekst,
  utdypninger: Utdypninger,
  bygde: Bygde,
  bundne: Vedlegg[],
  innsigelser: InnsigelseneISporene,
  brevet: { id: string; dato: string }
): Data {
  const nyId = kontekst.nyId;
  switch (k.type) {
    case 'krav': {
      const forrige = u.spor[k.spor].gjeldendeKrav;
      const id = nyId();
      if (k.utdypning !== undefined || k.utdypninger || k.forbehold !== undefined)
        utdypninger.set(id, {
          utdypning: k.utdypning,
          utdypninger: k.utdypninger,
          forbehold: k.forbehold,
        });
      // HF-U1, LV-U18 punkt 3: et krav om dager mens forespørselen etter § 33.6.2 er ubesvart,
      // er svaret på den og viser til den (avgrensningen i #1567).
      const foresporsel = k.spor === 'frist' ? foresporselenKravetSvarerPaa(u) : undefined;
      const data: Data = {
        krav: [
          {
            id,
            spor: k.spor,
            ...(forrige ? { erstatter: forrige.id } : {}),
            ...(foresporsel ? { gjelder: foresporsel.foresporsel } : {}),
            ...iSporet(SKRIVING, k.spor).kravinnhold(k.innhold, u, kontekst, brevet),
            ...iSporet(SKRIVING, k.spor).varsler?.(k, u, brevet, nyId, kjerne.regler),
          },
        ],
      };
      if (bundne.length) data.dokumentasjon = bundne;
      return data;
    }
    case 'brev':
      return {
        svar: frosneSvar(
          k.svar.map((s) => svar(s, nyId, utdypninger, bygde)),
          u,
          kjerne,
          innsigelser
        ),
        ...henvisningTilSvaret(k, u, nyId),
      };
    case 'revisjon':
      return {
        svar: frosneSvar(
          [svar(k.svar, nyId, utdypninger, bygde, k.erstatter)],
          u,
          kjerne,
          innsigelser
        ),
        ...henvisningTilSvaret(k, u, nyId),
      };
    case 'aksept':
      // KA-U10, MM-U50: aksepten viser til svaret og lagrer regelversjonen TE fikk se.
      return {
        utsagn: [
          {
            id: nyId(),
            art: 'aksept',
            gjelder: k.svar,
            regelversjon: k.regelversjon,
            ...utfalletIBrevet(k.spor, u, { art: 'aksept', gjelder: k.svar }),
          },
        ],
      };
    case 'trekk':
      return {
        utsagn: [
          {
            id: nyId(),
            art: 'trekk',
            gjelder: u.spor[k.spor].gjeldendeKrav!.id,
            ...utfalletIBrevet(k.spor, u, { art: 'trekk' }),
          },
        ],
      };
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
    case 'bytte_av_varsel':
    case 'retting_av_varseldato': {
      const id = nyId();
      if (k.utdypning !== undefined) utdypninger.set(id, { utdypning: k.utdypning });
      return { utsagn: [{ id, ...varselendringen(k, u, nyId) }] };
    }
    case 'viser_til_varsel': {
      const id = nyId();
      if (k.utdypning !== undefined) utdypninger.set(id, { utdypning: k.utdypning });
      return { utsagn: [{ id, ...henvisningen(k, u, nyId) }] };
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
 * Kommandoen vurdert og skrevet som en rad, uten å lagre den. Brevet kommandoen bærer, må stemme med det
 * kjernen lager (MM-U58, LV-U2).
 */
export function vurder(
  kommando: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag
): Utfall {
  return skriv(kommando, kontekst, journal, kjerne, vedlegg, true);
}

/**
 * Det klienten viser avsenderen før brevet sendes: raden kommandoen ville gitt,
 * med det kjernen fryser i brevet. Kontrollen av det forhåndsviste brevet (MM-U58)
 * og kravene til begrunnelse og beskrivelse gjelder ved sending. Forhåndsvisningen trenger vedleggene
 * kommandoen viser til: et dokument godtas med dem, og et brev har filnavnene i teksten (A4).
 */
export function forhaandsvis(
  kommando: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag = new Map()
): Utfall {
  return skriv(kommando, kontekst, journal, kjerne, vedlegg, false);
}

/**
 * Den låste teksten i avsnittene, slik kommandoen bærer den og serveren sammenlikner den (A1,
 * LV-U2). `null` for et dokument, som ikke har avsnitt.
 */
export const laastTekstIAvsnittene = (avsnitt: readonly Avsnitt[] | null): string[] | null =>
  avsnitt?.map((a) => a.laast) ?? null;

/** Den låste teksten i en rad (`laastTekstIAvsnittene`). `null` for et dokument. */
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
  const { krav, svar, utsagn } = rad.data;
  const plass = new Map([
    [rad.event_id, 'brevet'],
    ...egneIder([krav, svar, utsagn]).map((id, i) => [id, `#${i + 1}`] as const),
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

/** Raden kommandoen gir, eller avvisningen. */
function skriv(
  mottatt: unknown,
  kontekst: Kontekst,
  journal: Journalrad[],
  kjerne: Kjerne,
  vedlegg: Vedleggsoppslag,
  sendes: boolean
): Utfall {
  const form = formen(mottatt);
  if (form) return form;
  const k = mottatt as Kommando;
  const u = utled(lesJournal(journal, kjerne.leserformat), kjerne.regler);
  const lest = u.journal;
  const tidspunkt = kontekst.tidspunkt();
  const bygde: Bygde = new Map();
  // Nyttelastkontrollen leser standpunktene slik brevet lagrer dem (#776).
  const svarstandpunkter = (
    s: Svarutkast,
    utregning: Data,
    krav: Krav | Svaretsvarsel,
    paaberopelse: Krav | null
  ) => {
    const lagret = standpunkter(s, krav, u, kontekst.nyId);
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
    u,
    kjerne.regler,
    svarstandpunkter,
    brevetsDato,
    sendes
  );
  if (brudd) return { godtatt: false, feil: 'REGELBRUDD', avvisning: brudd };
  const sperre = k.type === 'krav' ? iSporet(SKRIVING, k.spor).kontekstsperre?.(k, kontekst) : null;
  if (sperre) return { godtatt: false, feil: 'REGELBRUDD', avvisning: sperre };
  const bestridt =
    k.type === 'krav' && k.bestrider
      ? bestridelsen({ ...k, bestrider: k.bestrider }, u, kontekst.endringsordren, kjerne)
      : null;
  if (bestridt && 'regel' in bestridt)
    return { godtatt: false, feil: 'REGELBRUDD', avvisning: bestridt };
  // LV-U14: brevet lagrer ID-en, filnavnet og summen fra mellomlageret.
  const bundne: Vedlegg[] = [];
  for (const id of vedleggI(k)) {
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
  const raden = (data: Data): Journalrad => ({
    event_id: eventId,
    sak_id: kontekst.sakId,
    event_type: gjelderDokument(k) ? 'dokument_lagt_til' : 'dokument_registrert',
    versjon: (journal.at(-1)?.versjon ?? 0) + 1,
    tidsstempel: tidspunkt.toISOString(),
    aktor_id: kontekst.aktoerId,
    aktor_rolle: kontekst.part,
    aktor_team_id: kontekst.teamId,
    refererer_til_event_id: null,
    format: kjerne.format,
    data,
  });
  if (gjelderDokument(k)) {
    const rad = raden(lagtTil(k, u, kontekst.nyId, bundne));
    kontrollerAtRadenForstaas(rad, u, kjerne);
    return { godtatt: true, hendelser: [rad] };
  }
  const utdypninger: Utdypninger = new Map();
  // #2750: innsamlingen regnes én gang, og frysingen og brevteksten får den samme (VS-U81).
  const innsigelser =
    k.type === 'brev' || k.type === 'revisjon'
      ? innsigelseneISporene(u, [k.svar].flat())
      : INGEN_INNSIGELSER;
  let data: Data;
  try {
    data = dokument(k, u, kjerne, kontekst, utdypninger, bygde, bundne, innsigelser, {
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
  // sammenfallet (GR-U7) bare finnes i det frosne svaret.
  const frist = Array.isArray(data.svar) ? akseptfristeneIBrevet(data.svar, brevetsDato) : null;
  if (frist) return { godtatt: false, feil: 'REGELBRUDD', avvisning: frist };
  if (
    !lagreSvarene(
      data,
      u,
      eventId,
      brevetsDato,
      k.type === 'brev' || k.type === 'revisjon' ? [k.svar].flat() : []
    )
  )
    return {
      godtatt: false,
      feil: 'REGELBRUDD',
      avvisning: avvis(
        'UGYLDIG_INNSIGELSESHENVISNING',
        'Henvisningen viser ikke hvor innsigelsen først ble gitt.'
      ),
    };
  const rad = raden(data);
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
  const { tekst: brevtekst, titler, deresRef, blankett } = brevet;
  // #801: brevet PDF-en lages av, har bare tegn den kan vise.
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
  if (sendes) {
    const laget = forhaandsvistBrev(rad);
    if (!laget) throw new Skrivefeil('Brevet har ingen brevtekst.');
    const avvik = tekstavvik(k, laget);
    if (avvik) return { godtatt: false, feil: 'REGELBRUDD', avvisning: avvik };
  }
  kontrollerAtRadenForstaas(rad, u, kjerne);
  return { godtatt: true, hendelser: [rad] };
}

/**
 * Kjernen må forstå det den selv skriver (MM-U2, 7.1.2 i designnotatet). `u` er saken før raden. I en sak
 * som ikke er forstått, godtas bare et dokument (OV-U4), og den nye raden må forstås.
 */
function kontrollerAtRadenForstaas(rad: Journalrad, u: Utledning, kjerne: Kjerne): void {
  const etter = utled([...u.journal, ...lesJournal([rad], kjerne.leserformat)], kjerne.regler);
  // En begrensning raden gir, kan stå på en eldre hendelse, så den nye leses som differansen.
  const hindrer = etter.begrensninger.filter(
    (b) => !u.begrensninger.some((f) => f.hendelse === b.hendelse && f.grunn === b.grunn)
  );
  if (u.forstaatt ? !etter.forstaatt : hindrer.length > 0)
    throw new Skrivefeil(
      `Kjernen forstår ikke dokumentet den selv skriver: ${hindrer.map((b) => b.grunn).join('; ')}`
    );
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
  laget: ForhaandsvistBrev
): Avvisning | null {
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

/** #1635: sporet til kravet trekket gjelder, for brevtittelen. */
function trukket(u: Utledning, gjelder: string): Spor {
  const spor = SPOR.find((s) => alleKravene(u, s).some((k) => k.id === gjelder));
  if (!spor) throw new Skrivefeil(`Trekket viser til ${gjelder}, som ikke er et krav i saken.`);
  return spor;
}

/**
 * LV-U2, LV-U3: teksten i brevet appen sender, laget av alle partens utsagn i det.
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
} {
  const [lestRad] = lesJournal([rad], kjerne.leserformat);
  if (lestRad.art !== 'dokument')
    throw new Skrivefeil(
      `Kjernen forstår ikke dokumentet den selv skriver: ${lestRad.art === 'ukjent' ? lestRad.grunn : lestRad.art}`
    );
  const ny = { dokument: oversettSvarene(lestRad.dokument, u, kjerne.regler) };
  const sak = lest.find((h) => h.art === 'sak');
  if (sak?.art !== 'sak') throw new Skrivefeil('Saken har ingen tittel å sette i brevteksten.');
  try {
    const saken: Saken = {
      sakskode,
      tittel: sak.tittel,
      svarPaaPaaberopelsen: u.spor.forhold.gjeldendeSvar?.id ?? null,
      datoopplysninger: u.datoopplysninger,
      kunnskapsdatoer: Object.fromEntries(sisteKunnskapsdatoer(u.kunnskapsdatoer)),
      subsidiaer: u.preklusjonGodtatt
        ? { vederlag: [], frist: [] }
        : { vederlag: u.spor.vederlag.subsidiaer, frist: u.spor.frist.subsidiaer },
      avklartVedFrafall: u.frafalt,
      innsigelseneFoer: innsigelser,
      varseletISvaret: Object.fromEntries(
        ny.dokument.svar.flatMap((s) =>
          Object.entries(iSporet(SKRIVING, s.spor).varseletISvaret?.(s, u) ?? {})
        )
      ),
      // Varslene for sporene brevet har krav i, som kravteksten viser til.
      varsletFoer: varsletFoer(ny.dokument, u),
      paaberopelse:
        ny.dokument.krav.find((k) => k.spor === 'forhold') ?? u.spor.forhold.gjeldendeKrav,
      gjeldendeKrav: {
        vederlag: u.spor.vederlag.gjeldendeKrav?.id ?? null,
        frist: u.spor.frist.gjeldendeKrav?.id ?? null,
      },
      harHattInnsigelse: ny.dokument.svar.flatMap((s) =>
        s.standpunkter.flatMap((p) =>
          p.art === 'rettidighet' && harHattInnsigelseMotVarselet(u, s.spor, p.gjelder, p.hjemmel)
            ? [p.id]
            : []
        )
      ),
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
        {
          trukket: (gjelder) => trukket(u, gjelder),
          varselhjemmel: (id) => kjentVarsel(u, id)?.varsel.hjemmel,
        },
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
 * Fryser brevet i hvert svar i en rad som er laget uten kommandoen (merknaden til MM-U9, GR-U12). Kategorien
 * brevet regnes med, leses fra radene før, også når saken ikke er forstått.
 * Kaster `Uforstaatt` når et svar ikke kan leses.
 */
export function frysBrev(rad: Journalrad, foer: Journalrad[], kjerne: Kjerne): void {
  const kravene: Krav[] = [];
  for (const h of lesJournal(foer, kjerne.leserformat))
    if (h.art === 'dokument') kravene.push(...h.dokument.krav);
  const paaberopelse = kravene.filter((k) => k.spor === 'forhold');
  // Kategorien i påberopelsen: § 32.2 i forholdet (GR-U12), § 34.1.2 i vederlaget (HF-U1, #342).
  const u = utledJournal(foer, kjerne);
  frysSvarene(
    (rad.data.svar ?? []) as Data[],
    u,
    (s) =>
      paaberopelse.find((k) => k.id === (erKravspor(s.spor as Spor) ? s.paaberopelse : s.gjelder)),
    (s) => kravene.find((k) => k.id === s.gjelder),
    innsigelseneISporene(u, (rad.data.svar ?? []) as Svar[]),
    kjerne
  );
  lagreSvarene(rad.data, u, rad.event_id, registrertDato({ registrert: rad.tidsstempel }));
}
