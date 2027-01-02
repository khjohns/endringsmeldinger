/**
 * Klientsiden i prøven: handlingene i bevis-sakene som kommandoer, regnet med
 * kjernen slik nettleseren gjør (B-15), og radene en annen skriver lagrer.
 * Regelsettet `n+1` er en kontrollert regelendring i prøven, ikke et vedtak.
 */

import { alleKravene, varsleneI } from '../utledning/bortfallet.ts';
import { slikDenVises } from '../utledning/slikdenvises.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import { createHash } from 'node:crypto';
import type { Journalrad } from '../typer.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import {
  vedleggI,
  type Kommando,
  type Punktutkast,
  type Svarutkast,
} from '../kommandoer/kommando.ts';
import type { Vedleggsoppslag } from '../kommandoer/skriving.ts';
import { svarPaaForholdet } from '../spor/forhold/kommando.ts';
import { standpunkter as standpunkterIUtkastet } from '../kommandoer/standpunkter.ts';
import { GJELDENDE_REGLER, type Regelsett } from '../regler/regelsett.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { type Svarvurdering } from '../frosset/byggeklosser.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { foresporselsvalg } from '../utledning/dokumentene.ts';
import { harHattInnsigelse, tidligereSvar } from '../utledning/innsigelser.ts';
import type { Utledning } from '../utledning/typer.ts';
import { varsleneMedKunnskapsdato } from '../spor/vederlag/kommando.ts';
import type { Korrespondansetype, Krav, Varselhjemmel, Part, Sendemaate, Spor } from '../typer.ts';
import { tilfeldigeIder, type NyId } from './testmiljoe.ts';
import { oppgittDato } from '../spor/forhold/format.ts';
import { SOM_BREV } from './brevet.ts';

export type Handling = Record<string, unknown> & { handling: string };

/**
 * Varslingsplikten i § 34.1.2 gjelder ikke `svikt`, og den i § 32.2 ikke `samordning`. Den første
 * endrer virkningen av et svar, den andre bare hva svaret må inneholde (VS-U167). Står for
 * innsnevringen #220 kan gi; omfanget avgjøres ikke her. Frafallet endres for seg: det gjelder ikke `valg_av_loesning`, men fortsatt
 * `samordning`, fordi GR-U18 er en tolkning av § 32.3 c, ikke av § 32.2 (T4 i #770).
 */
export const NESTE_REGLER: Regelsett = {
  ...GJELDENDE_REGLER,
  versjon: GJELDENDE_REGLER.versjon + 1,
  gjelderVarslingsplikten: (h, u) =>
    GJELDENDE_REGLER.gjelderVarslingsplikten(h, u) && u !== 'samordning',
  gjelderVarslingspliktenForVederlag: (h) =>
    GJELDENDE_REGLER.gjelderVarslingspliktenForVederlag(h) && h !== 'svikt',
  gyldigeForholdsresultater: (h, u) =>
    GJELDENDE_REGLER.gyldigeForholdsresultater(h, u).filter(
      (r) => r !== 'paalegg_frafalt' || u !== 'valg_av_loesning'
    ),
};

export const REGELSETT: Record<string, Regelsett> = { n: GJELDENDE_REGLER, 'n+1': NESTE_REGLER };

/** Etikettene i bevis-sakene og ID-ene kjøringen ga dem. */
export class Navn {
  private readonly tilId = new Map<string, string>();
  private readonly tilNavn = new Map<string, string>();
  /** Etiketter en rad har vist til før hendelsen med etiketten er skrevet. */
  private readonly reservert = new Set<string>();

  /** ID-ene klienten lager selv: reserverte etiketter, vedlegg og rader. */
  readonly nyId: NyId;

  constructor(nyId: NyId = tilfeldigeIder) {
    this.nyId = nyId;
  }

  sett(navn: unknown, id: string): void {
    if (typeof navn !== 'string') return;
    if (this.tilId.has(navn) && this.tilId.get(navn) !== id)
      throw new Error(
        this.reservert.has(navn)
          ? `Etiketten ${navn} er reservert av en rad og må skrives av en rad`
          : `Etiketten ${navn} er allerede brukt i bevis-saken`
      );
    this.tilId.set(navn, id);
    this.tilNavn.set(id, navn);
    this.reservert.delete(navn);
  }

  /** ID-en til etiketten. En ukjent etikett blir en ID som ikke finnes. */
  id(navn: string): string {
    return this.tilId.get(navn) ?? `ukjent-${navn}`;
  }

  /**
   * ID-en til etiketten, reservert om den ikke finnes ennå, så en rad kan vise
   * til seg selv eller til en rad som skrives senere. Bare en `rad` kan ta en
   * reservert etikett (`ta`); `sett` for en annen ID feiler.
   */
  reserver(navn: unknown): string {
    if (typeof navn !== 'string') throw new Error('Raden mangler en etikett (`navn`)');
    if (!this.tilId.has(navn)) {
      const id = this.nyId();
      this.tilId.set(navn, id);
      this.tilNavn.set(id, navn);
      this.reservert.add(navn);
    }
    return this.tilId.get(navn)!;
  }

  /** ID-en en ny rad med etiketten får. Feiler når etiketten alt er brukt av en annen hendelse. */
  ta(navn: unknown): string {
    if (typeof navn !== 'string') throw new Error('Raden mangler en etikett (`navn`)');
    if (this.tilId.has(navn) && !this.reservert.has(navn))
      throw new Error(`Etiketten ${navn} er allerede brukt i bevis-saken`);
    const id = this.reserver(navn);
    this.reservert.delete(navn);
    return id;
  }

  /** Verdien med hver kjent ID erstattet av etiketten. */
  navngi(verdi: unknown): unknown {
    if (typeof verdi === 'string') {
      let ut = verdi;
      for (const [id, navn] of this.tilNavn) ut = ut.split(id).join(navn);
      return ut;
    }
    if (Array.isArray(verdi)) return verdi.map((v) => this.navngi(v));
    if (verdi && typeof verdi === 'object')
      return Object.fromEntries(Object.entries(verdi).map(([k, v]) => [k, this.navngi(v)]));
    return verdi;
  }
}

/** Datoen TE oppgir å ha blitt klar over at utgiftene etter § 34.1.3 ville påløpe, i handlingen. */
const kunnskapsdatoI = (h: Handling) =>
  typeof h.klar_over_utgiftene === 'string' ? { klar_over_utgiftene: h.klar_over_utgiftene } : {};

export const PART: Record<string, Part> = {
  krav: 'TE',
  aksept: 'TE',
  trekk: 'TE',
  trekk_av_bestridelse: 'TE',
  varsel: 'TE',
  korrigering: 'TE',
  kunnskapsdato: 'TE',
  retting: 'TE',
  foresporsel: 'BH',
  foresporselssvar: 'TE',
  brev: 'BH',
  revisjon: 'BH',
  utstede_endringsordre: 'BH',
};

function vurderinger(spor: Spor, h: Record<string, unknown>, krav: Krav | null): Svarvurdering {
  if (spor === 'forhold')
    return {
      resultat: h.resultat,
      grunnlag_varslet_i_tide: h.varslet_i_tide,
      ...(h.mener_om_varselet === undefined ? {} : { mener_om_varselet: h.mener_om_varselet }),
    };
  if (spor === 'vederlag') {
    // `kravposter` i handlingen gir svaret per kravpost, med betegnelsen i `post` (KA-U59).
    // Ellers beskriver forløpet svaret på kravets første kravpost.
    const poster = krav ? kravposterI(krav) : [];
    const svarene = Array.isArray(h.kravposter)
      ? (h.kravposter as Record<string, unknown>[]).map((s) => ({
          gjelder: poster.find((p) => p.betegnelse === s.post)?.id ?? s.post,
          s,
        }))
      : poster
          .filter((p) => !p.saerskilt)
          .slice(0, 1)
          .map((p) => ({ gjelder: p.id, s: h }));
    // `produktivitet` i handlingen gir svaret på den særskilte kravposten (VS-U5, OV-U27).
    const p = h.produktivitet as Record<string, unknown> | null | undefined;
    const saerskilt = poster.find((x) => x.saerskilt)?.id ?? 'ukjent-kravpost';
    return {
      hovedkrav_varslet_i_tide: h.varslet_i_tide,
      kravposter: [
        ...svarene.map(({ gjelder, s }) => ({
          gjelder,
          vurdering: s.vurdering,
          godkjent_beloep: s.godkjent_belop,
          blir_null: s.blir_null,
          aksepterer: s.metode_akseptert ?? true,
          oensket_oppgjoersform: s.oensket_metode,
          // Varselet for kravposten står bare i `kravposter`; ellers er `varslet_i_tide` § 34.1.2.
          ...(s === h
            ? {}
            : {
                krever_tilbud: s.krever_tilbud,
                varslet_i_tide: s.varslet_i_tide,
                godtar_justering: s.godtar_justering,
                saerskilt_varslet_i_tide: s.saerskilt_varslet_i_tide,
                begrenset_beloep: s.begrenset_belop,
              }),
        })),
        ...(typeof p === 'object' && p !== null
          ? [
              {
                gjelder: saerskilt,
                vurdering: p.vurdering,
                godkjent_beloep: p.godkjent_belop,
                blir_null: p.blir_null,
                saerskilt_varslet_i_tide: p.varslet_i_tide,
                begrenset_beloep: p.begrenset_belop,
                // OV-U106: standpunktet til oppgjørsformen for posten, som for de andre.
                aksepterer: p.metode_akseptert ?? true,
                oensket_oppgjoersform: p.oensket_metode,
                krever_tilbud: p.krever_tilbud,
              },
            ]
          : []),
      ],
    };
  }
  return {
    frist_varsel_ok: h.varsel_i_tide,
    spesifisert_krav_ok: h.spesifisering_i_tide,
    vilkar_oppfylt: h.hindring,
    // KA-U74: én vurdering per frist i kravet. `frister` i steget gir dagene og dagene byggherren
    // måtte forstå for hver frist i kravets rekkefølge; ellers gjelder `dager` alle fristene.
    frister: (krav ? innholdIFristen(krav).frister : [{ dager: undefined }]).map((f, i) => {
      const egen = Array.isArray(h.frister)
        ? (h.frister as Record<string, unknown>[])[i]
        : undefined;
      return {
        dager: egen?.dager ?? h.dager ?? f.dager,
        dager_maatte_forstaa: egen?.maatte_forstaa ?? h.maatte_forstaa,
        blir_null: egen?.blir_null ?? h.blir_null,
      };
    }),
  };
}

/**
 * Forløp som ikke oppgir standpunkt på 34.3.3 eller 34.4, gir et internt ja
 * bare når et uttrykkelig valg ikke er påkrevd (VS-U178 og VS-U179).
 */
function medSvarPaaVarslene(v: Svarvurdering, u: Utledning, krav: Krav | null): Svarvurdering {
  if (krav?.spor !== 'vederlag') return v;
  const tidligere = tidligereSvar(u);
  const poster = new Map(kravposterI(krav).map((p) => [p.id, p]));
  const kravposter = (v.kravposter as Record<string, unknown>[]).map((svar) => {
    const post = poster.get(svar.gjelder as string);
    const trenger = post && (post.oppgjoersform === 'regningsarbeid' || post.justert === true);
    const harInnsigelse = harHattInnsigelse(
      tidligere,
      post?.oppgjoersform === 'regningsarbeid' ? '34.4' : '34.3.3'
    );
    return trenger && svar.varslet_i_tide === undefined && !harInnsigelse
      ? { ...svar, varslet_i_tide: true }
      : svar;
  });
  return { ...v, kravposter };
}

function svarutkast(
  h: Record<string, unknown>,
  u: Utledning,
  regler: Regelsett,
  navn: Navn
): Svarutkast {
  const spor = h.spor as Spor;
  // OV-U98: et svar lagt til kan gjelde en eldre kravversjon, og regnes mot den.
  const krav =
    (typeof h.gjelder === 'string'
      ? u.spor[spor].krav.find((k) => k.id === navn.id(h.gjelder as string))
      : undefined) ?? u.spor[spor].gjeldendeKrav;
  // VS-U79: et svar på et varsel som står alene, har bare standpunktet til varselet.
  const paaVarselet =
    typeof h.gjelder === 'string' &&
    !u.spor[spor].krav.some((k) => k.id === navn.id(h.gjelder as string));
  const v = paaVarselet
    ? ({
        varslet_i_tide: h.varslet_i_tide,
        ...(h.hovedkrav_varslet_i_tide === undefined
          ? {}
          : { hovedkrav_varslet_i_tide: h.hovedkrav_varslet_i_tide }),
        ...(h.godtar_justering === undefined ? {} : { godtar_justering: h.godtar_justering }),
      } as Svarvurdering)
    : medSvarPaaVarslene(vurderinger(spor, h, krav), u, krav);
  let resultat: Record<string, unknown> = {};
  try {
    if (krav && !paaVarselet)
      resultat = regnUtSvar(
        spor,
        v,
        {
          krav,
          paaberopelse: u.spor.forhold.gjeldendeKrav,
        },
        regler
      );
  } catch (feil) {
    // Klienten sender likevel, så serveren avviser med sin begrunnelse.
    if (!(feil instanceof UgyldigVurdering)) throw feil;
  }
  return {
    spor,
    gjelder: typeof h.gjelder === 'string' ? navn.id(h.gjelder) : (krav?.id ?? 'ingen'),
    regelversjon: regler.versjon,
    vurderinger: v,
    resultat,
    ...svarutdypning(spor, h, krav),
    ...(typeof h.akseptfrist === 'string' ? { akseptfrist: h.akseptfrist } : {}),
  };
}

/**
 * Punktet for dagene i en frist er fristens `id`, som serveren setter (`temaer` i
 * `kjerne/spor/frist/tekst.ts`). Steget skriver navnet på fristen i stedet.
 */
function punkteneIFristen(
  utdypninger: Record<string, string>,
  spor: Spor,
  krav: Krav | null
): Record<string, string> {
  if (spor !== 'frist' || !krav) return utdypninger;
  const frister = innholdIFristen(krav).frister;
  return Object.fromEntries(
    Object.entries(utdypninger).map(([punkt, tekst]) => [
      frister.find((f) => f.navn === punkt)?.id ?? punkt,
      tekst,
    ])
  );
}

/**
 * Begrunnelsen i svaret står per punkt (KA-U46, LV-U71). I svaret på forholdet står den i
 * punktet om forholdet, så kravet etter KA-U47 ikke avviser et steg som prøver noe annet. Svaret
 * på vederlaget har ingen begrunnelse med mindre steget har en, og da står den under «Forbehold».
 * `utdypninger` går videre som den står.
 */
function svarutdypning(spor: Spor, h: Record<string, unknown>, krav: Krav | null) {
  if (typeof h.utdypninger === 'object' && h.utdypninger !== null)
    return {
      utdypninger: punkteneIFristen(h.utdypninger as Record<string, string>, spor, krav),
      ...(typeof h.utdypning === 'string' ? { utdypning: h.utdypning } : {}),
    };
  if (spor === 'forhold')
    return h.utdypning === false
      ? {}
      : {
          utdypninger: {
            forhold: typeof h.utdypning === 'string' ? h.utdypning : 'Utdypning i bevis-saken.',
          },
        };
  if (spor === 'vederlag') return typeof h.utdypning === 'string' ? { utdypning: h.utdypning } : {};
  return utdypning(h);
}

/**
 * Begrunnelsen eller beskrivelsen under den låste teksten (KA-U31, KA-U33, GR-U15).
 * Bevis-sakene har den, så kravet til den ikke avviser et steg som prøver noe annet;
 * `utdypning: false` sender uten.
 */
const utdypning = (h: Record<string, unknown>) =>
  h.utdypning === false
    ? {}
    : { utdypning: typeof h.utdypning === 'string' ? h.utdypning : 'Utdypning i bevis-saken.' };

const INNHOLD = {
  forhold: (h: Handling) => {
    const hovedkategori = h.hovedkategori ?? 'endring';
    // VS-U26: datoen varslingsplikten løper fra, før kjørerens klokke, i feltet formatet har.
    // `dato` gir en annen dato enn 15.09.
    const dato = oppgittDato(hovedkategori, h.underkategori);
    return {
      hovedkategori,
      underkategori: h.underkategori,
      // GR-U16: TE identifiserer endringsordren kravet følger av.
      ...(h.underkategori === 'endringsordre' ? { endringsordre: 'EO 1' } : {}),
      ...(dato ? { [dato]: typeof h.dato === 'string' ? h.dato : '2026-09-15' } : {}),
    };
  },
  // Én kravpost med fast sum, P1, som følger med fra forrige versjon (OV-U115 punkt 19, arbeidsvalget 07.11 i domenetabellen).
  // `kravposter` og `trekker` i handlingen gir kravpostene selv; `post` er betegnelsen til
  // en kravpost i en tidligere versjon, og kravposten sendes med dens id (KA-U56, KA-U75).
  // `produktivitet` er beløpet i en særskilt kravpost (OV-U152), sist i kravet og bare i
  // versjonen handlingen lager; uten `belop` og `kravposter` har kravet bare den (OV-U23). Som
  // objekt gir den oppgjørsformen for posten (OV-U106).
  // `trekker_saerskilt: true` trekker posten fra forrige versjon. `klar_over_utgiftene`
  // er datoen i posten (VS-U86 punkt 12).
  vederlag: (h: Handling, u?: Utledning, nyId?: () => string, navn?: Navn) => {
    const bareSaerskilt = h.produktivitet != null && h.belop === undefined && !h.kravposter;
    const {
      kravposter,
      trekker = [],
    }: { kravposter: Record<string, unknown>[]; trekker?: string[] } = bareSaerskilt
      ? { kravposter: [] }
      : kravposterIKravet(h, u, nyId, navn);
    const foer = [...(u?.spor.vederlag.krav ?? [])]
      .reverse()
      .flatMap((k) => kravposterI(k))
      .find((p) => p.saerskilt);
    const id = foer?.id ?? nyId?.();
    const brukte = new Set([
      ...(u ? alleKravene(u, 'vederlag') : [])
        .flatMap((k) => kravposterI(k))
        .map((p) => p.betegnelse),
      ...kravposter.map((p) => p.betegnelse),
    ]);
    const saerskilt =
      h.produktivitet == null
        ? []
        : [
            {
              ...(id ? { id } : {}),
              ...(nyId ? { betegnelse: foer?.betegnelse ?? `P${brukte.size + 1}` } : {}),
              beskrivelse: 'Den særskilte kravposten i bevis-saken',
              saerskilt: 'produktivitet',
              ...(typeof h.produktivitet === 'number'
                ? { oppgjoersform: 'tilbud', beloep: h.produktivitet }
                : (h.produktivitet as Record<string, unknown>)),
            },
          ];
    const trukket = [
      ...trekker,
      ...(h.trekker_saerskilt === true ? [foer?.id ?? 'ukjent-kravpost'] : []),
    ];
    const viserTil = (Array.isArray(h.varsler) ? (h.varsler as Handling[]) : []).flatMap((v) => {
      if (v.hjemmel !== '34.1.2') return [];
      const dato = (v.dokument as Record<string, unknown> | undefined)?.sendt;
      const dokument = [...(u?.journal ?? [])]
        .reverse()
        .find(
          (r) =>
            r.art === 'lagt_til' &&
            r.lagtTil.sendt === dato &&
            r.lagtTil.innhold.some((p) => p.hjemmel === '34.1.2')
        );
      if (dokument?.art !== 'lagt_til') return [];
      const punkt = dokument.lagtTil.innhold.find((p) => p.hjemmel === '34.1.2')!;
      return [{ varsel: punkt.varsel_id, dokument: dokument.id, dato }];
    });
    return {
      kravposter: [...kravposter, ...saerskilt].map((p) => medVarselvalg(p, h, u, navn)),
      ...(viserTil.length ? { viser_til: viserTil } : {}),
      ...(trukket.length ? { trekker: trukket } : {}),
    };
  },
  // KA-U74, KA-U79: bevis-sakene har én frist, som ikke er registrert. En ny versjon tar den med
  // med sin `id`.
  frist: (h: Handling, u?: Utledning, nyId?: () => string, navn?: Navn) => {
    // Flere frister: `frister` med navnet eller `frist_id` i fristtabellen (`FRISTTABELLEN`), og
    // `trekker` og `erstatter` med navnet på en frist som har stått i sporet.
    if (Array.isArray(h.frister)) {
      const idFor = (navn: unknown) => {
        for (const k of [...(u?.spor.frist.krav ?? [])].reverse()) {
          const f = innholdIFristen(k).frister.find((x) => x.navn === navn);
          if (f) return f.id;
        }
        return String(navn);
      };
      return {
        frister: (h.frister as Record<string, unknown>[]).map(({ erstatter, bestrider, ...f }) => ({
          ...(erstatter === undefined ? {} : { id: idFor(erstatter) }),
          ...f,
          // EO-U96: etikettene til utsagnene i endringsordren.
          ...(Array.isArray(bestrider) ? { bestrider: bestrider.map((x) => navn!.id(x)) } : {}),
        })),
        ...(Array.isArray(h.trekker) ? { trekker: h.trekker.map(idFor) } : {}),
      };
    }
    const forrige = u?.spor.frist.gjeldendeKrav;
    const id = forrige ? innholdIFristen(forrige).frister[0]!.id : nyId?.();
    return { frister: [{ ...(id ? { id } : {}), navn: FRISTEN, dager: h.dager }] };
  },
};

/** Kravpostene i vederlagskravet for handlingen; se `INNHOLD.vederlag`. */
function kravposterIKravet(h: Handling, u?: Utledning, nyId?: () => string, navn?: Navn) {
  if (Array.isArray(h.kravposter)) {
    const tidligere = (u?.spor.vederlag.krav ?? []).flatMap((k) => kravposterI(k));
    const idFor = (betegnelse: unknown) =>
      tidligere.find((p) => p.betegnelse === betegnelse)?.id ?? 'ukjent-kravpost';
    return {
      kravposter: (h.kravposter as Record<string, unknown>[]).map((p) => ({
        ...(typeof p.post === 'string' ? { id: idFor(p.post) } : {}),
        beskrivelse: p.beskrivelse ?? 'Kravposten i bevis-saken',
        oppgjoersform: p.oppgjoersform ?? 'tilbud',
        ...(p.justert === undefined ? {} : { justert: p.justert }),
        ...(p.justert === true ? { enhetspris: p.enhetspris ?? '100 kr per enhet' } : {}),
        ...(p.saerskilt === undefined ? {} : { saerskilt: p.saerskilt }),
        ...(p.belop === undefined ? {} : { beloep: p.belop }),
        // EO-U75: etiketten til utsagnet i endringsordren.
        ...(typeof p.bestrider === 'string' ? { bestrider: navn!.id(p.bestrider) } : {}),
        ...(p.varsel === undefined ? {} : { varsel: p.varsel }),
        ...kunnskapsdatoI(p as Handling),
      })),
      ...(Array.isArray(h.trekker) ? { trekker: h.trekker.map(idFor) } : {}),
    };
  }
  const forrige = u?.spor.vederlag.gjeldendeKrav;
  const p1 = forrige ? kravposterI(forrige)[0] : undefined;
  const brukte = new Set(
    (u ? alleKravene(u, 'vederlag') : []).flatMap((k) => kravposterI(k)).map((p) => p.betegnelse)
  );
  const id = p1?.id ?? nyId?.();
  return {
    kravposter: [
      {
        ...(id ? { id } : {}),
        // KA-U53: betegnelsen på en kravpost som er falt bort, brukes ikke på nytt.
        ...(nyId ? { betegnelse: p1?.betegnelse ?? `P${brukte.size + 1}` } : {}),
        beskrivelse: 'Kravposten i bevis-saken',
        oppgjoersform: 'tilbud',
        beloep: h.belop,
      },
    ],
  };
}

/** Varselvalgene i de faste forløpene oversettes til kravpostens liste (VS-U146). */
function medVarselvalg(p: Record<string, unknown>, h: Handling, u?: Utledning, navn?: Navn) {
  // `varsler` i handlingen sier at varselet for den særskilte kravposten står i et dokument.
  const iKravet = (Array.isArray(h.varsler) ? (h.varsler as Handling[]) : []).find(
    (v) => p.saerskilt && v.hjemmel === '34.1.3'
  );
  const {
    varsel = iKravet?.dokument,
    klar_over_utgiftene: klarOverUtgiftene = iKravet?.klar_over_utgiftene,
    ...post
  } = p;
  const tidligere = u?.spor.vederlag.gjeldendeKrav;
  const foer = tidligere && kravposterI(tidligere).find((q) => q.id === p.id);
  const hjemler = [
    ...(p.saerskilt ? ['34.1.3'] : []),
    ...(p.oppgjoersform === 'regningsarbeid' ? ['34.4'] : []),
    ...(p.oppgjoersform === 'enhetspriser' && p.justert ? ['34.3.3'] : []),
  ];
  const varsler = (hjemler.length || varsel === undefined ? hjemler : ['34.4']).map((hjemmel) => {
    const dato =
      hjemmel === '34.1.3' && typeof (klarOverUtgiftene ?? h.klar_over_utgiftene) === 'string'
        ? { klar_over_utgiftene: klarOverUtgiftene ?? h.klar_over_utgiftene }
        : {};
    const dokumenter = (u?.journal ?? []).flatMap((r) => (r.art === 'lagt_til' ? [r.lagtTil] : []));
    const dokument =
      typeof varsel === 'object' && varsel !== null
        ? [...dokumenter]
            .reverse()
            .find(
              (d) =>
                d.sendt === (varsel as Record<string, unknown>).sendt &&
                d.innhold.some((p) => p.hjemmel === hjemmel)
            )
        : dokumenter.find((d) =>
            d.innhold.some(
              (p) =>
                p.varsel_id ===
                navn?.id(
                  typeof varsel === 'string' && varsel.includes('#') ? varsel : `${varsel}#varsel`
                )
            )
          );
    const punkt = dokument?.innhold.find((p) => p.hjemmel === hjemmel);
    if (dokument && punkt)
      return {
        hjemmel,
        varsel: punkt.varsel_id,
        dokument: dokument.id,
        dato: dokument.sendt,
        ...dato,
      };
    const id =
      typeof varsel === 'string' && varsel !== 'kravet'
        ? navn?.id(varsel.includes('#') ? varsel : `${varsel}#varsel`)
        : (foer?.varsler?.find((v) => v.hjemmel === hjemmel)?.id ??
          (u && varsleneI(u.spor.vederlag).find((v) => v.hjemmel === hjemmel)?.id));
    return {
      hjemmel,
      ...(hjemler.length === 0
        ? { varsel: typeof varsel === 'string' ? id : 'ukjent-varsel' }
        : varsel === 'kravet' || !id
          ? { kravet: true }
          : { varsel: id }),
      ...dato,
    };
  });
  return { ...post, ...(varsler.length ? { varsler } : {}) };
}

/** Fristen i bevis-sakene. */
const FRISTEN = 'Sluttfristen';

/** Bestemmelsen varselet for kravposten gis etter, eller `undefined` når oppgjørsformen ikke trenger et. */
const dokumenthjemmel = (p: Record<string, unknown>): Varselhjemmel | undefined =>
  p.oppgjoersform === 'regningsarbeid'
    ? '34.4'
    : p.oppgjoersform === 'enhetspriser'
      ? '34.3.3'
      : undefined;

/**
 * Varslene kravet i bevis-saken oppgir at er gitt før det, i et dokument med en dato: `varsel_sendt` i
 * fristen, `varsler` i vederlaget (D-9 i BF-51), og `varsel` for en kravpost (VS-U51). Dokumentet
 * endrer ikke utfallet (OV-U150 punkt 1) og legges til før kravet. Varsler med den samme
 * `dokumentasjon` står i ett dokument.
 */
export function dokumenteneFoerKravet(h: Handling): Handling[] {
  if (h.handling !== 'krav' || erLagtTil(h)) return [];
  const poster = Array.isArray(h.kravposter) ? (h.kravposter as Handling[]) : [];
  const varslene = [
    ...(typeof h.varsel_sendt === 'string'
      ? [{ varsel: { hjemmel: '33.4' }, dokument: { sendt: h.varsel_sendt } as object }]
      : []),
    ...(Array.isArray(h.varsler) ? (h.varsler as Handling[]) : []).map(
      ({ dokument, ...varsel }) => ({ varsel, dokument: dokument as object })
    ),
    ...poster.flatMap((p) => {
      const hjemmel = dokumenthjemmel(p);
      return typeof p.varsel === 'object' && p.varsel !== null && hjemmel
        ? [{ varsel: { hjemmel }, dokument: p.varsel }]
        : [];
    }),
  ];
  const ut: Handling[] = [];
  for (const { varsel, dokument } of varslene) {
    const samme = ut.find(
      (d) =>
        d.dokumentasjon !== undefined &&
        JSON.stringify(d.dokumentasjon) ===
          JSON.stringify((dokument as Record<string, unknown>).dokumentasjon)
    );
    if (samme) (samme.varsler as object[]).push(varsel);
    else ut.push({ ...dokument, handling: 'varsel', spor: h.spor, varsler: [varsel] });
  }
  return ut;
}

/**
 * Typen, sendemåten og beskrivelsen i korrespondanse lagt til (OV-U79), slik forløpet oppgir dem.
 * Forløpene nevner dem sjelden; uten typen registreres korrespondansen som brev (LV-U42).
 */
function lagtTil(h: Handling) {
  const type = (h.korrespondansetype as Korrespondansetype | undefined) ?? 'brev';
  return {
    korrespondansetype: type,
    ...(type === 'brev'
      ? { sendemaate: (h.sendemaate as Sendemaate | undefined) ?? SOM_BREV.sendemaate }
      : {}),
    beskrivelse: typeof h.beskrivelse === 'string' ? h.beskrivelse : SOM_BREV.beskrivelse,
  };
}

const erLagtTil = (h: Handling) => typeof h.sendt === 'string';

/** OV-U150 punkt 2: dokumentet parten legger til, med det partene har sagt i det. */
const registrertBrev = (h: Handling, innhold: Punktutkast[], navn: Navn): Kommando => ({
  type: 'registrert_brev',
  innhold,
  sendt: h.sendt as string,
  ...lagtTil(h),
  // Dokumentet har alltid en fil (OV-U153), også når forløpet ikke nevner den.
  dokumentasjon: Array.isArray(h.dokumentasjon) ? (h.dokumentasjon as string[]) : [navn.nyId()],
  // D-13 i BF-49: `retter` er dokumentet det retter.
  ...(typeof h.retter === 'string' ? { retter: navn.id(h.retter) } : {}),
  ...sammeKorrespondanseI(h, navn),
});

/** OV-U150 punkt 3: et svar i et dokument, med kravet det svarer på når saken har det. */
function svarpunktet(s: Handling, u: Utledning): Punktutkast {
  const spor = s.spor as Spor;
  const krav = u.spor[spor].gjeldendeKrav;
  const brev = krav && [...dokumenterI(u.journal)].find((d) => d.id === krav.dokument);
  return {
    avsender: 'BH',
    art: 'svar',
    spor,
    ...(brev
      ? { svarer_paa: { hendelse: brev.id, element: krav.id, dato: registrertDato(brev) } }
      : {}),
  };
}

/** OV-U130, OV-U131: motpartens registrering av samme korrespondanse, ved navnet i forløpet. */
const sammeKorrespondanseI = (h: Handling, navn: Navn) =>
  typeof h.samme_korrespondanse === 'string'
    ? { samme_korrespondanse: navn.id(h.samme_korrespondanse) }
    : {};

/** EO-U95: etikettene til utsagnene bestridelsen trekkes for i det samme brevet. */
const trekkerBestridelsen = (h: Handling, navn: Navn) =>
  Array.isArray(h.trekker_bestridelsen)
    ? { trekker_bestridelsen: h.trekker_bestridelsen.map((x) => navn.id(x)) }
    : {};

/** Kommandoen klienten sender for handlingen, regnet av klientens utledning `u`. */
export function kommandoFor(h: Handling, u: Utledning, regler: Regelsett, navn: Navn): Kommando {
  const spor = h.spor as Spor;
  switch (h.handling) {
    case 'krav':
      if (erLagtTil(h)) return registrertBrev(h, [{ avsender: 'TE', art: 'krav', spor }], navn);
      return {
        type: 'krav',
        spor,
        innhold: {
          ...(spor === 'vederlag'
            ? INNHOLD.vederlag(h, u, undefined, navn)
            : spor === 'forhold'
              ? INNHOLD.forhold(h)
              : INNHOLD.frist(h, u, undefined, navn)),
          // VS-U146 punkt 10: vis til et dokument som allerede er lagt til i forløpet.
          ...(spor !== 'forhold' && Array.isArray(h.viser_til)
            ? {
                viser_til: h.viser_til.map((v) =>
                  v.kravet
                    ? v
                    : {
                        varsel: navn.id(v.varsel),
                        dokument: navn.id(v.dokument),
                        dato: v.dato,
                      }
                ),
              }
            : {}),
        },
        ...(h.bekrefter_lavere_krav ? { bekrefter_lavere_krav: true } : {}),
        ...trekkerBestridelsen(h, navn),
        ...(spor === 'vederlag' ? {} : utdypning(h)),
        ...(spor === 'forhold' ? varsleneSomFoer(u) : {}),
      };
    case 'brev':
      if (erLagtTil(h)) {
        const punktene = (h.svar as Handling[]).map((s) => svarpunktet(s, u));
        return registrertBrev(h, punktene, navn);
      }
      return {
        type: 'brev',
        // F-1306a beholder det utgåtte feltet i sammenligningsgrunnlaget. Kjernen skal avvise det.
        ...('svart_utenfor_loesningen' in h && {
          svart_utenfor_loesningen: h.svart_utenfor_loesningen,
        }),
        svar: (h.svar as Handling[]).map((s) => svarutkast(s, u, regler, navn)),
      } as Kommando;
    case 'revisjon':
      if (erLagtTil(h)) return registrertBrev(h, [svarpunktet(h, u)], navn);
      return {
        type: 'revisjon',
        erstatter:
          typeof h.erstatter === 'string'
            ? navn.id(h.erstatter)
            : (u.spor[spor].gjeldendeSvar?.id ?? u.spor[spor].svar.at(-1)?.id ?? 'ingen'),
        svar: svarutkast(h, u, regler, navn),
      } as Kommando;
    case 'aksept': {
      if (erLagtTil(h))
        return registrertBrev(h, [{ avsender: 'TE', art: 'godtakelse', spor }], navn);
      // TE godtar svaret TE har sett: gjeldende svar, ellers det siste i sporet (KA-07).
      const svar =
        typeof h.svar === 'string'
          ? navn.id(h.svar)
          : (u.spor[spor].gjeldendeSvar?.id ?? u.spor[spor].svar.at(-1)?.id ?? 'ingen');
      return {
        type: 'aksept',
        spor,
        svar,
        regelversjon: regler.versjon,
        ...trekkerBestridelsen(h, navn),
      };
    }
    case 'trekk':
      return { type: 'trekk', spor, ...trekkerBestridelsen(h, navn) };
    case 'trekk_av_bestridelse':
      return {
        type: 'trekk_av_bestridelse',
        utsagn: (h.utsagn as string[]).map((x) => navn.id(x)),
      };
    case 'varsel': {
      // OV-U5: varselet etter § 33.4 i fristen, etter § 34.1.2 i vederlaget. `hjemmel` velger
      // et annet varsel i vederlaget (OV-U25, VS-U48, VS-U52), og `arbeid` er arbeidet etter
      // VS-U87 punkt 27. Ett varsel i brevet.
      const varselet = {
        // Svaret A 26.11 i #1823: varselet etter § 32.2 lagt til i forholdet.
        hjemmel: (spor === 'vederlag'
          ? ((h.hjemmel as '34.1.3' | '34.3.3' | '34.4' | undefined) ?? '34.1.2')
          : spor === 'forhold'
            ? '32.2'
            : '33.4') as Varselhjemmel,
        ...(typeof h.arbeid === 'string' && h.hjemmel !== '34.1.3' ? { arbeid: h.arbeid } : {}),
        ...(h.hjemmel === '34.1.3'
          ? {
              gjelder:
                typeof h.gjelder === 'string'
                  ? h.gjelder
                  : typeof h.arbeid === 'string'
                    ? h.arbeid
                    : 'Utgiftene i bevis-saken',
            }
          : {}),
        ...kunnskapsdatoI(h),
      };
      // Beslutningsdelen i VS-U87: `varsler` gir flere varsler i samme brev.
      const varsler = (
        Array.isArray(h.varsler) ? (h.varsler as (typeof varselet)[]) : [varselet]
      ).map((v) =>
        v.hjemmel === '34.1.3'
          ? { ...v, gjelder: v.gjelder ?? v.arbeid ?? 'Utgiftene i bevis-saken' }
          : v
      );
      // VS-U15: uten en dato sender appen varselet. VS-U86 punkt 12: `klar_over_utgiftene`.
      if (typeof h.sendt !== 'string') return { type: 'send_varsel', varsler } as Kommando;
      return registrertBrev(
        h,
        varsler.map(({ hjemmel, arbeid, gjelder }) => ({
          avsender: 'TE',
          art: 'varsel',
          spor,
          hjemmel,
          ...((gjelder ?? arbeid) === undefined ? {} : { gjelder: gjelder ?? arbeid }),
        })),
        navn
      );
    }
    case 'registrert_brev': {
      // OV-U79: parten som sendte brevet, når det er motparten. D-12 i BF-49: skjemaet parten avbrøt.
      const punktet: Punktutkast = {
        avsender: (h.avsender as Part | undefined) ?? partFor(h),
        art: h.ikke_fylt_ut === 'krav' || h.ikke_fylt_ut === 'svar' ? h.ikke_fylt_ut : 'annet',
      };
      const sporene = Array.isArray(h.sporene) ? (h.sporene as Spor[]) : [];
      const innhold = sporene.length ? sporene.map((x) => ({ ...punktet, spor: x })) : [punktet];
      return registrertBrev(h, innhold, navn);
    }
    case 'ikke_i_saken':
      return { type: 'ikke_i_saken', retter: navn.id(h.retter as string) };
    case 'korrigering': {
      // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): datoen i feltet kategorien
      // har, uten `gjelder` til TEs siste opplysning. `felt` prøver et annet felt.
      const krav = u.spor.forhold.gjeldendeKrav;
      const felt =
        (h.felt as string | undefined) ??
        (krav ? oppgittDato(krav.innhold.hovedkategori, krav.innhold.underkategori) : null) ??
        'paalegg_mottatt';
      return {
        type: 'korrigering',
        gjelder:
          typeof h.gjelder === 'string'
            ? navn.id(h.gjelder)
            : (u.datoopplysninger.at(-1)?.id ?? 'ingen'),
        [felt]: h.dato as string,
      };
    }
    case 'kunnskapsdato':
      // VS-U86 punkt 14: uten `gjelder` viser utsagnet til det første varselet etter § 34.1.3.
      return {
        type: 'kunnskapsdato',
        gjelder:
          typeof h.gjelder === 'string'
            ? navn.id(h.gjelder)
            : (varsleneMedKunnskapsdato(u)[0] ?? 'ingen'),
        klar_over_utgiftene: h.klar_over_utgiftene as string,
        ...(typeof h.utdypning === 'string' ? { utdypning: h.utdypning } : {}),
      };
    case 'retting': {
      // OV-U150 punkt 2: `gjelder` er etiketten til varselet eller kravet i dokumentet, som legges til
      // på nytt med den riktige datoen.
      const id = navn.id(h.gjelder as string);
      const rettes = u.dokumentene
        .filter((d) => d.id === id || d.innhold.some((p) => p.id === id || p.varsel_id === id))
        .at(-1);
      if (!rettes) throw new Error(`Dokumentet ${JSON.stringify(h.gjelder)} finnes ikke i saken`);
      return {
        type: 'registrert_brev',
        innhold: rettes.innhold.map(
          (p) =>
            Object.fromEntries(
              Object.entries(p).filter(([felt]) => felt !== 'varsel_id')
            ) as unknown as Punktutkast
        ),
        sendt: h.dato as string,
        korrespondansetype: rettes.korrespondansetype,
        ...(rettes.sendemaate ? { sendemaate: rettes.sendemaate } : {}),
        beskrivelse: rettes.beskrivelse,
        dokumentasjon: [navn.nyId()],
        retter: rettes.id,
      };
    }
    case 'foresporsel':
      // VS-U19.
      return {
        type: 'foresporsel',
        spor: 'frist',
        hjemmel: '33.6.2',
        gjelder: 'Forsinket levering av tegninger.',
      };
    case 'foresporselssvar': {
      // FM-27 og FM-41. Forløpet angir etiketten til hvert punkt TE svarer på.
      const valg = foresporselsvalg(u);
      if (!Array.isArray(h.svarer_paa)) throw new Error('Oppgi hvilke forespørsler TE svarer på.');
      return {
        type: 'foresporselssvar',
        svarer_paa: h.svarer_paa.map((etikett: string) => {
          const element = navn.id(etikett);
          const f = valg.find((x) => x.valg.element === element);
          if (!f) throw new Error(`Ukjent forespørsel i forløpet: ${etikett}`);
          return f.valg;
        }),
        utdypning: (h.utdypning as string | undefined) ?? 'Omfanget er ikke kjent ennå.',
      };
    }
    case 'innlegg':
      // MM-U47 punkt 2: innlegget viser til brevet. Etiketten kan være brevet eller et krav, et svar
      // eller et utsagn i det, som i de andre handlingene.
      return {
        type: 'innlegg',
        gjelder: brevetMed(navn.id(h.gjelder as string), u),
        tittel: (h.tittel as string | undefined) ?? 'Innlegg',
        utdypning: (h.utdypning as string | undefined) ?? 'Teksten i innlegget.',
        ...(h.vedlegg ? { dokumentasjon: [navn.nyId()] } : {}),
      };
    default:
      throw new Error(`Handlingen ${h.handling} er ikke en kommando`);
  }
}

/** Brevet elementet `id` står i, eller `id` når det er et brev eller ikke finnes. */
function brevetMed(id: string, u: Utledning): string {
  for (const d of dokumenterI(u.journal))
    if (d.id === id || [...d.krav, ...d.svar, ...d.utsagn].some((e) => e.id === id)) return d.id;
  return id;
}

/** Parten som sender handlingen. En handling begge parter kan sende, har parten i bevis-saken. */
export function partFor(h: Handling): Part {
  return PART[h.handling] ?? (h.part as Part);
}

/**
 * En rad fra en annen skriver i format 1, for eksempel en eldre TS-versjon
 * (forløp E). Den går ikke gjennom kommandovalideringen, så relasjonene er
 * de bevis-saken oppgir. En `rad` med `avklarer` er en avklaring, ellers med `art` et
 * utsagn, ellers med `krav: true` en kravversjon, ellers et svar. Et utsagn kan ha et
 * krav i samme dokument, med kravet som handling i `krav`. Kjøreren gir raden parten i
 * `part`, og `format` gir den et annet format. Beslutningsgrunnlaget fryses av kjøreren
 * (`frysBrev`).
 */
export function radFor(
  h: Handling,
  u: Utledning,
  navn: Navn,
  felles: Pick<
    Journalrad,
    'sak_id' | 'versjon' | 'tidsstempel' | 'aktor_id' | 'aktor_rolle' | 'aktor_team_id'
  >
): Journalrad {
  // En referanse til noe som ikke finnes i saken, er en UUID som ikke finnes.
  const ref = (etikett: string) => {
    const kjent = navn.id(etikett);
    return kjent.startsWith('ukjent-') ? navn.nyId() : kjent;
  };
  const byggSvar = (s: Handling): Record<string, unknown> => {
    const spor = s.spor as Spor;
    const gjelder = ref(s.gjelder as string);
    const krav = alleKravene(u, spor).find((k) => k.id === gjelder) ?? {
      id: gjelder,
      spor,
      dokument: gjelder,
      erstatter: null,
      innhold:
        spor === 'vederlag'
          ? {
              kravposter: [
                {
                  id: 'p1',
                  betegnelse: 'P1',
                  beskrivelse: 'P1',
                  oppgjoersform: 'tilbud',
                  beloep: 100000,
                },
              ],
            }
          : { frister: [{ id: 'f1', navn: FRISTEN, dager: 20 }] },
    };
    const v = vurderinger(spor, s, krav);
    const svar: Record<string, unknown> = {
      id: navn.ta(s.navn),
      spor,
      gjelder,
      ...(typeof s.erstatter === 'string' ? { erstatter: navn.reserver(s.erstatter) } : {}),
    };
    if (spor === 'forhold') return { ...svar, ...svarPaaForholdet(v, krav, u) };
    // #342: bevis-saken kan oppgi en annen påberopelsesversjon.
    const paaberopelse = alleKravene(u, 'forhold').at(-1) ?? null;
    svar.paaberopelse = typeof s.paaberopelse === 'string' ? ref(s.paaberopelse) : paaberopelse?.id;
    if (!svar.paaberopelse) throw new Error('Bevis-saken mangler en påberopelse for svaret');
    svar.standpunkter = standpunkterIUtkastet({ spor, vurderinger: v }, krav, slikDenVises(u), () =>
      navn.nyId()
    );
    svar.utregning = regnUtSvar(spor, v, { krav, paaberopelse }, GJELDENDE_REGLER);
    return svar;
  };
  // En kravversjon fra TE, for eksempel registrert korrespondanse (MM-U43).
  const kravversjon = (k: Handling): Record<string, unknown> => {
    if (typeof k.navn !== 'string' || !(typeof k.spor === 'string' && k.spor in INNHOLD))
      throw new Error('Kravet i raden må ha `navn` og `spor`');
    const spor = k.spor as Spor;
    const forrige = u.spor[spor].gjeldendeKrav;
    return {
      id: navn.ta(k.navn),
      spor,
      ...(forrige ? { erstatter: forrige.id } : {}),
      ...INNHOLD[spor](k, u, () => navn.nyId()),
    };
  };
  // #449: avklaringen og utsagnet har dokumentets etikett i `navn`.
  if ((typeof h.avklarer === 'string' || typeof h.art === 'string') && h.dokument !== undefined)
    throw new Error(
      'En avklaring eller et utsagn har dokumentets etikett i `navn`, ikke `dokument`'
    );
  let data: Record<string, unknown>;
  let eventId = typeof h.dokument === 'string' ? navn.ta(h.dokument) : navn.nyId();
  if (typeof h.avklarer === 'string') {
    // MM-U12 (opphevet av MM-U50): en senere avklaring av om et registrert brev var en endringsordre (§ 31.3).
    // Leseren avviser den i første versjon (OV-U13).
    eventId = navn.ta(h.navn);
    data = {
      opplysninger: [
        { id: navn.nyId(), hva: 'endringsordre', oppfylt: h.oppfylt, gjelder: ref(h.avklarer) },
      ],
    };
  } else if (typeof h.art === 'string') {
    if (h.krav !== undefined && (typeof h.krav !== 'object' || Array.isArray(h.krav)))
      throw new Error('Et krav i samme dokument som utsagnet er en handling, ikke `krav: true`');
    eventId = navn.ta(h.navn);
    data = {
      utsagn: [
        {
          id: navn.nyId(),
          art: h.art,
          ...(typeof h.gjelder === 'string' ? { gjelder: ref(h.gjelder) } : {}),
          ...(typeof h.spor === 'string' ? { spor: h.spor } : {}),
          ...(h.art === 'aksept' ? { regelversjon: GJELDENDE_REGLER.versjon } : {}),
        },
      ],
      // Et krav i samme dokument som utsagnet, for eksempel trekket av forholdet (#434).
      ...(h.krav ? { krav: [kravversjon(h.krav as Handling)] } : {}),
    };
  } else if (h.krav === true) {
    data = { krav: [kravversjon(h)] };
  } else {
    // Et registrert brev kan ha flere svar (`svar`), ellers er raden ett svar.
    data = { svar: (Array.isArray(h.svar) ? (h.svar as Handling[]) : [h]).map(byggSvar) };
  }
  // Registrert korrespondanse: sendt utenfor appen, om § 31.3 er oppfylt, og en
  // merking med sporene den gjelder, som leseren ikke forstår (KA-U45).
  // OV-U98: et svar i brevet kan ha sin egen dag (`sendt` på svaret), som en rad fra en annen skriver.
  const egneDager = (Array.isArray(h.svar) ? (h.svar as Handling[]) : []).flatMap((s) =>
    typeof s.sendt === 'string'
      ? [{ id: navn.nyId(), hva: 'sendt', dato: s.sendt, gjelder: navn.id(s.navn as string) }]
      : []
  );
  if (typeof h.sendt === 'string')
    data.opplysninger = [
      { id: navn.nyId(), hva: 'sendt', dato: h.sendt },
      ...egneDager,
      ...(typeof h.endringsordre === 'boolean'
        ? [{ id: navn.nyId(), hva: 'endringsordre', oppfylt: h.endringsordre }]
        : []),
      ...(Array.isArray(h.merking)
        ? [{ id: navn.nyId(), hva: 'kan_ikke_uttrykkes', spor: h.merking }]
        : []),
    ];
  // LV-U42: forløpene nevner sjelden typen; uten den registreres korrespondansen som brev.
  if (typeof h.sendt === 'string')
    data.korrespondansetype =
      typeof h.korrespondansetype === 'string' ? h.korrespondansetype : 'brev';
  return {
    ...felles,
    event_id: eventId,
    event_type: 'dokument_registrert',
    refererer_til_event_id: null,
    format: typeof h.format === 'number' ? h.format : 1,
    data,
  };
}

/** Summen mellomlageret gir vedlegget: hver fil har sitt eget innhold, så samme fil er samme brev (#2100). */
export const innholdssummen = (id: string): string =>
  createHash('sha256').update(id.toLowerCase()).digest('hex');

/**
 * Mellomlageret slik serveren leser det, for vedleggene kommandoen viser til: hvert av
 * dem finnes, med filnavnet av ID-en. Et vedlegg som ikke finnes, prøves for seg.
 */
export function mellomlager(kommando: unknown, filnavn?: string): Vedleggsoppslag {
  const ider: unknown =
    typeof kommando === 'object' && kommando !== null ? vedleggI(kommando as Kommando) : [];
  const vedlegg = (Array.isArray(ider) ? ider : []).filter((id) => typeof id === 'string');
  return new Map(
    vedlegg.map((id: string) => [
      id.toLowerCase(),
      {
        vedlegg_id: id.toLowerCase(),
        filnavn: filnavn ?? `${id}.pdf`,
        innhold_sha256: innholdssummen(id),
      },
    ])
  );
}

/**
 * Som skjemaet: en ny versjon av påberopelsen bygger på de samme varslene som den gjeldende, når
 * testen ikke velger (VS-U146 punkt 9).
 */
export function varsleneSomFoer(u: Utledning): { varsler?: { varsel: string }[] } {
  const varsler = u.spor.forhold.gjeldendeKrav?.varsler;
  return varsler ? { varsler: varsler.map((v) => ({ varsel: v.id })) } : {};
}

/**
 * Testene skriver kravpostens betegnelse (`P1`) i `gjelder` i svaret på en kravpost, fordi
 * serveren gir kravposten `id`. Gir vurderingene med kravpostens `id` i kravet `krav`.
 */
export function medKravpostIder<T>(vurderinger: T, krav: Krav | null | undefined): T {
  const v = vurderinger as { kravposter?: unknown };
  if (!krav || !Array.isArray(v?.kravposter)) return vurderinger;
  const ider = new Map(kravposterI(krav).map((p) => [p.betegnelse, p.id]));
  return {
    ...v,
    kravposter: v.kravposter.map((p: { gjelder?: unknown }) =>
      typeof p?.gjelder === 'string' && ider.has(p.gjelder)
        ? { ...p, gjelder: ider.get(p.gjelder) }
        : p
    ),
  } as T;
}

type Vurderinger = Record<string, unknown>;

/** Svaret på kravposten P1 med feltene i `svar`, som i kommandoen (`gjelder` er betegnelsen). */
export const P1 = (svar: Vurderinger): Vurderinger => ({
  kravposter: [{ gjelder: 'P1', ...svar }],
});

/**
 * `vurderinger` der byggherren ikke aksepterer tilbudet for kravposten P1 og mener `oensket`,
 * uten vurdering av beløpet (KA-U72).
 */
export function medP1IkkeAkseptert(vurderinger: Vurderinger, oensket: string): Vurderinger {
  const ut = medP1(vurderinger, { aksepterer: false, oensket_oppgjoersform: oensket });
  const [p1, ...resten] = ut.kravposter as Vurderinger[];
  const utenBeloep = Object.fromEntries(
    Object.entries(p1).filter(([k]) => k !== 'vurdering' && k !== 'godkjent_beloep')
  );
  return { ...ut, kravposter: [utenBeloep, ...resten] };
}

/** `vurderinger` med feltene i `svar` lagt til svaret på kravposten P1. */
export function medP1(vurderinger: Vurderinger, svar: Vurderinger): Vurderinger {
  const poster = (vurderinger.kravposter as Vurderinger[] | undefined) ?? [];
  const p1 = poster.find((p) => p.gjelder === 'P1') ?? { gjelder: 'P1' };
  return {
    ...vurderinger,
    kravposter: [{ ...p1, ...svar }, ...poster.filter((p) => p !== p1)],
  };
}
