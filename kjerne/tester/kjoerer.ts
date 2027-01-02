/**
 * Kjører bevis-sakene i `docs/domenetabell/bevis-saker-maalmodell.json` mot
 * målmodellen i en bane. Samme kontrollroller som korpuset i språkprøven: en
 * forutsetning eller kontrollsak som ikke holder, feiler med `Forutsetning`;
 * målet meldes gjennom `paastand`. Et avvist steg skal la journalen stå uendret.
 */

import { enighetenVises, slikDenVises } from '../utledning/slikdenvises.ts';
import { bortfalletISporet, paaberopelsenErTrukket } from '../utledning/bortfallet.ts';
import { AssertionError } from 'node:assert';
import bevis from '../../docs/domenetabell/bevis-saker-maalmodell.json' with { type: 'json' };
import { trekkerBestridelsenAv } from '../kommandoer/kommando.ts';
import { handlinger } from '../kommandoer/handlinger.ts';
import { gjelderVarslingsplikten } from '../frosset/byggeklosser.ts';
import { GJELDENDE_REGLER, type Regelsett } from '../regler/regelsett.ts';
import { KJERNE, type Kjerne } from '../versjon.ts';
import { dokumenterI, lesJournal, registrertDato } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import { rapporten, type Rapporten } from '../utledning/rapport.ts';
import { telling, type SakITellingen, type Tellingen } from '../utledning/telling.ts';
import { Uforstaatt } from '../format/skjema.ts';
import { brevmerking, sakensKode } from '../format/brevet.ts';
import {
  forhaandsvis,
  frysBrev,
  forhaandsvistBrev,
  vurder,
  Skrivefeil,
  utledJournal,
  type Kontekst,
  type Utfall,
} from '../kommandoer/skriving.ts';
import { maaGodkjennes } from '../kommandoer/godkjenning.ts';
import { kraveneErAvgjort } from '../utledning/predikater.ts';
import type { Utledning } from '../utledning/typer.ts';
import { kanInngaaIEo } from '../utledning/predikater.ts';
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
import { utregningIFristen, vilkaarForFriststandpunkt } from '../spor/frist/format.ts';
import { forlengelseneISaken } from '../spor/frist/utledning.ts';
import { forseringKanVelges, visning } from '../utledning/visning.ts';
import { svarenePaaKravpostene, vederlagsvarsleneI } from '../spor/vederlag/format.ts';
import type { Bane } from './bane.ts';
import { testklokke, tilfeldigeIder, type Klokke, type NyId } from './testmiljoe.ts';
import {
  dokumenteneFoerKravet,
  kommandoFor,
  mellomlager,
  Navn,
  NESTE_REGLER,
  partFor,
  radFor,
  REGELSETT,
  type Handling,
} from './klient.ts';
import type { Kommando } from '../kommandoer/kommando.ts';
import type { Dokumentpunkt, Journalrad, Relasjonsart, Sakskode, Svar } from '../typer.ts';
import { utstedelse, type LestKoeSak } from '../kommandoer/endringsordre.ts';
import { kraveneISaken } from '../kommandoer/poster.ts';
import { henvisningsrad } from '../kommandoer/henvisning.ts';
import {
  henvisningForBestridelsen,
  type LestAnnenSak,
  type LestEndringsordre,
} from '../kommandoer/bestridelse.ts';

export type Kontroll = {
  etter: number;
  rolle: 'mal' | 'forutsetning' | 'kontroll';
  kilde: string[];
  forventet: Record<string, unknown>;
  prov?: Handling;
  /** Koden til saken kontrollen gjelder, når det ikke er forløpets egen sak (#3057). */
  sak?: string;
};

export type Forloep = {
  id: string;
  rader: string[];
  start: string | null;
  steg: Handling[];
  kontroller: Kontroll[];
  /**
   * De andre sakene i forløpet, med koden og tittelen (#3175). Et forløp med flere saker kjøres
   * bare i minnet, som brukerforløpene med flere saker (#3057).
   */
  saker?: { kode: string; tittel: string }[];
};

export const MAALMODELL = bevis as unknown as {
  prefikser: Record<string, Handling[]>;
  forlop: Forloep[];
  genererte: {
    seed: number;
    antall: number;
    lengde: number;
    start: string;
    handlinger: Handling[];
  };
};

/** Like som JSON, uavhengig av rekkefølgen på nøklene. */
export function likeVerdier(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const na = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const nb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  return (
    na.length === nb.length &&
    na.every((k) =>
      likeVerdier((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
    )
  );
}

/** Koden kjøreren skriver med når banen ikke har fått en av serveren. */
export const SAKSKODEN: Sakskode = { kode: 'koe', loepenummer: 17 };

/** Fristtabellen for prosjektet i bevis-sakene (GFK-U18, KA-U79). */
export const FRISTTABELLEN = [
  { fristId: 1, nummer: '2', navn: 'Overtakelse' },
  { fristId: 2, nummer: '3', navn: 'Mekanisk ferdigstillelse' },
];

export class Forutsetning extends Error {}
export type Paastand = (holder: boolean, melding: string) => void;

const kastVedBrudd: Paastand = (holder, melding) => {
  if (!holder) throw new AssertionError({ message: melding });
};

export const medRegler = (regler: Regelsett, kjerne: Kjerne = KJERNE): Kjerne => ({
  ...kjerne,
  regler,
});

/**
 * Tidspunktet steget `tiden_gaar` flytter klokka til: datoen i `til` kl. 08.00 UTC, som er samme
 * dato i norsk tid (BF-46 G-1).
 */
export function tidspunktForDagen(til: unknown): Date {
  if (typeof til !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(til))
    throw new Forutsetning(
      `tiden_gaar trenger datoen i \`til\` (ÅÅÅÅ-MM-DD), ikke ${JSON.stringify(til)}`
    );
  const tidspunkt = new Date(`${til}T08:00:00.000Z`);
  if (Number.isNaN(tidspunkt.getTime()) || tidspunkt.toISOString().slice(0, 10) !== til)
    throw new Forutsetning(`tiden_gaar: ${til} er ingen dato`);
  return tidspunkt;
}

/** Det kjøringen holder rede på mellom stegene. */
export class Kjoering {
  readonly navn: Navn;
  kjerne: Kjerne;
  sist: { utfall: Utfall | null; nye: number } = { utfall: null, nye: 0 };
  /** Radene kjernen har skrevet gjennom en kommando, til kontrollen av formatet. */
  readonly skrevet: string[] = [];
  private readonly klokke: Klokke;
  private readonly velgPaaberopelsenVedVarslingsplikt: boolean;

  /** Sakene i kjøringen etter koden, med forløpets egen sak først (#3057). */
  readonly saker = new Map<string, Bane>();
  /** Saken steget eller kontrollen gjelder: forløpets egen sak, ellers saken i `sak`. */
  private aktiv: Bane;

  /** `nyId` og `klokke` gir ID-ene og tidspunktene kjøringen lager (#1330). */
  constructor(
    bane: Bane,
    kjerne: Kjerne = KJERNE,
    {
      nyId = tilfeldigeIder,
      klokke = testklokke('2026-09-20T08:00:00.000Z'),
      velgPaaberopelsenVedVarslingsplikt = false,
    }: { nyId?: NyId; klokke?: Klokke; velgPaaberopelsenVedVarslingsplikt?: boolean } = {}
  ) {
    this.aktiv = bane;
    this.leggTilSak(bane);
    this.kjerne = kjerne;
    this.navn = new Navn(nyId);
    this.klokke = klokke;
    this.velgPaaberopelsenVedVarslingsplikt = velgPaaberopelsenVedVarslingsplikt;
  }

  get bane(): Bane {
    return this.aktiv;
  }

  /** En sak til i kjøringen, som et steg eller en kontroll kan gjelde med `sak` (#3057). */
  leggTilSak(bane: Bane): void {
    const kode = sakensKode(bane.sakskode ?? SAKSKODEN);
    if (this.saker.has(kode)) throw new Forutsetning(`Kjøringen har alt saken ${kode}`);
    this.saker.set(kode, bane);
  }

  /** Sakene i kjøringen som har en journal, lest og utledet. */
  async sakene(): Promise<SakITellingen[]> {
    const saker: SakITellingen[] = [];
    for (const bane of this.saker.values()) {
      const lest = lesJournal(await bane.journal(), this.kjerne.leserformat);
      if (lest.length) saker.push({ sakId: bane.sakId, lest, u: utled(lest, this.kjerne.regler) });
    }
    return saker;
  }

  /** Telleregelen over alle sakene i kjøringen (EO-U59, #3175). */
  async telling(): Promise<Tellingen> {
    return telling(await this.sakene());
  }

  /** Rapporten over alle sakene i kjøringen, regnet for `dato` (#3098). */
  async rapporten(dato: string): Promise<Rapporten> {
    return rapporten(await this.sakene(), dato);
  }

  /** Koden til saken med ID-en, som «EO-14». */
  kodeFor(sakId: string): string {
    for (const [kode, bane] of this.saker) if (bane.sakId === sakId) return kode;
    throw new Forutsetning(`Kjøringen har ikke saken ${sakId}`);
  }

  /** Saken med koden, som «KOE-18». */
  sak(kode: unknown): Bane {
    const bane = typeof kode === 'string' ? this.saker.get(kode) : undefined;
    if (!bane) throw new Forutsetning(`Kjøringen har ikke saken ${JSON.stringify(kode)}`);
    return bane;
  }

  /** `arbeid` i saken med koden `sak`, eller i saken som er aktiv når `sak` mangler. */
  async iSak<T>(sak: unknown, arbeid: () => Promise<T>): Promise<T> {
    if (sak === undefined) return arbeid();
    const foer = this.aktiv;
    this.aktiv = this.sak(sak);
    try {
      return await arbeid();
    } finally {
      this.aktiv = foer;
    }
  }

  kontekst(h: Handling, part = partFor(h)): Kontekst {
    return {
      sakId: this.bane.sakId,
      aktoerId: this.bane.aktor(part),
      part,
      teamId: `team-${part.toLowerCase()}`,
      sakskode: this.bane.sakskode ?? SAKSKODEN,
      kontraktsforkortelse: 'K201',
      kontraktsfrister: FRISTTABELLEN,
      endringsordren: undefined,
      ...(this.bane.brevhode?.[part] ? { brevhode: this.bane.brevhode[part] } : {}),
      tidspunkt: () => this.klokke.neste(),
      nyId: this.navn.nyId,
    };
  }

  async utledning(kjerne: Kjerne = this.kjerne): Promise<Utledning> {
    return utledJournal(await this.bane.journal(), kjerne);
  }

  /**
   * Vurder handlingen uten å lagre. Klienten regner med `klientregler`, ellers
   * kjernens regler. Klienten sender den låste teksten forhåndsvisningen viste; med
   * `brevtekst: false` sender den ingen, og med en liste sender den den. `endre` endrer
   * kommandoen før forhåndsvisningen. Skriver kjernen en rad den selv ikke forstår, er det
   * et brudd på 7.1.2 i designnotatet og meldes som en assertion, ikke som et oppsett som
   * feilet.
   */
  async prov(h: Handling, endre?: (kommando: Record<string, unknown>) => void): Promise<Utfall> {
    return this.iSak(h.sak, async () => {
      if (h.handling === 'utstedelse') return this.utsted(h);
      if (h.handling === 'utstede_endringsordre') return this.utstedEndringsordre(h, false);
      return (await this.vurder(h, endre)).utfall;
    });
  }

  /**
   * #2999: byggherrens utstedelse av en endringsordre i en ny EO-sak som omfatter saken, prøvd
   * uten å lagre. EO-saken finnes bare i minnet; henvisningsraden i saken er steget `henvisning`.
   * Med `avslag: 'alle'` avslår byggherren hvert krav i saken (EO-U49 punkt 69).
   */
  private async utsted(h: Handling): Promise<Utfall> {
    const journal = await this.bane.journal();
    const kontekst = this.kontekst(h, 'BH');
    const kravene =
      h.avslag === 'alle' ? kraveneISaken(utledJournal(journal, this.kjerne), 'saken') : [];
    if (!Array.isArray(kravene)) return { godtatt: false, feil: 'REGELBRUDD', avvisning: kravene };
    const u = utstedelse(
      {
        type: 'utstede_endringsordre',
        sakstittel: 'Endringsordren',
        omfatter: [this.bane.sakId],
        beskrivelse: 'Endringen byggherren pålegger.',
        avslag: kravene.map(({ gjelder, saerskilt }) => ({
          gjelder,
          ...(saerskilt ? { saerskilt } : {}),
        })),
      },
      {
        ...kontekst,
        sakId: this.navn.nyId(),
        sakskode: { kode: 'eo', loepenummer: 1 },
        tidspunkt: () => this.klokke.naa(),
      },
      new Map([[this.bane.sakId, { journal, sakskode: kontekst.sakskode }]]),
      this.kjerne,
      { sendes: false }
    );
    return u.godtatt ? { godtatt: true, hendelser: [u.opprettet, u.brev] } : u;
  }

  /**
   * #3057: byggherren sender en endringsordre i EO-saken steget gjelder (`sak`), som omfatter
   * sakene med kodene i `omfatter`, slik serveren skriver den (`utstedEndringsordre` i
   * `server/saker.ts`): `sak_opprettet` og brevet i EO-saken, og en henvisningsrad i hver sak den
   * omfatter. Brevet sendes med teksten forhåndsvisningen ga (MM-U58). `gjelder` i postene og
   * avslagene er etikettene til kravene og kravpostene.
   */
  private async utstedEndringsordre(h: Handling, skriv = true): Promise<Utfall> {
    const eo = this.bane;
    if (eo.kommando) throw new Forutsetning('Kjøreren skriver endringsordren bare i minnet');
    if ((await eo.journal()).length)
      throw new Forutsetning('Endringsordren utstedes i en EO-sak uten rader');
    if (!Array.isArray(h.omfatter)) throw new Forutsetning('Steget mangler `omfatter`');
    const omfattet = new Map<string, LestKoeSak>();
    const koder = new Map<string, Sakskode>();
    for (const bane of this.saker.values()) koder.set(bane.sakId, bane.sakskode ?? SAKSKODEN);
    for (const kode of h.omfatter) {
      const bane = this.sak(kode);
      omfattet.set(bane.sakId, {
        journal: await bane.journal(),
        sakskode: bane.sakskode ?? SAKSKODEN,
      });
    }
    // Et utsagn om særskilt vederlagsjustering viser i forløpene til kravet med den særskilte kravposten.
    const postId = (x: Record<string, unknown>, g: string) =>
      this.navn.id(x.saerskilt && !g.includes('#') ? `${g}#saerskilt` : g);
    const medId = (liste: unknown) =>
      ((liste ?? []) as Record<string, unknown>[])
        .map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'navn')))
        .map((x) => ({
          ...x,
          gjelder: Array.isArray(x.gjelder)
            ? x.gjelder.map((g: string) => postId(x, g))
            : postId(x, x.gjelder as string),
          ...(Array.isArray(x.erstatter)
            ? { erstatter: x.erstatter.map((g: string) => this.navn.id(g)) }
            : {}),
        }));
    // #3175: EO-sakene med utsagnene sakene bestrider, som serveren leser.
    const endringsordrene = new Map<string, LestAnnenSak>();
    for (const bane of this.saker.values())
      if (bane !== eo)
        endringsordrene.set(bane.sakId, {
          journal: await bane.journal(),
          sakskode: bane.sakskode ?? SAKSKODEN,
        });
    const kommando: Record<string, unknown> = {
      type: 'utstede_endringsordre',
      sakstittel: h.sakstittel,
      omfatter: [...omfattet.keys()],
      beskrivelse: h.beskrivelse,
      ...(h.paalegger_endring === undefined ? {} : { paalegger_endring: h.paalegger_endring }),
      ...(h.poster ? { poster: medId(h.poster) } : {}),
      ...(h.avslag ? { avslag: medId(h.avslag) } : {}),
    };
    const kontekst = this.kontekst(h, 'BH');
    const inngaarI = (eoSak: string) => koder.get(eoSak) ?? null;
    const vist = utstedelse(
      structuredClone(kommando),
      { ...kontekst, tidspunkt: () => this.klokke.naa() },
      omfattet,
      this.kjerne,
      { sendes: false, inngaarI, endringsordrene }
    );
    if (!vist.godtatt) {
      if (skriv) this.sist = { utfall: vist, nye: 0 };
      return vist;
    }
    if (!skriv) return { godtatt: true, hendelser: [vist.opprettet, vist.brev] };
    Object.assign(kommando, forhaandsvistBrev(vist.brev));
    const u = utstedelse(kommando, kontekst, omfattet, this.kjerne, {
      inngaarI,
      endringsordrene,
    });
    if (!u.godtatt) {
      this.sist = { utfall: u, nye: 0 };
      return u;
    }
    await eo.skriv([u.opprettet, u.brev], 0);
    const skrevet = [u.opprettet, u.brev];
    for (const sakId of u.omfatter) {
      const bane = [...this.saker.values()].find((b) => b.sakId === sakId)!;
      const versjon = (await bane.journal()).at(-1)!.versjon;
      const { aktoerId, teamId } = this.kontekst(h, 'BH');
      const rad = henvisningsrad(
        {
          sakId,
          versjon,
          eventId: this.navn.nyId(),
          tidspunkt: this.klokke.neste(),
          aktoerId,
          part: 'BH',
          teamId,
        },
        { art: 'inngaar_i_endringsordre', fraSak: eo.sakId, fraHendelse: u.brev.event_id },
        this.kjerne
      );
      await bane.skriv([rad], versjon);
      skrevet.push(rad);
    }
    this.skrevet.push(...skrevet.map((r) => r.event_id));
    this.navn.sett(h.navn, u.brev.event_id);
    // #3175: en post eller et avslag med `navn` får ID-en det har i brevet.
    const iBrevet = (u.brev.data.utsagn ?? []) as { id: string; art: string }[];
    const poster = iBrevet.filter((x) => x.art === 'post');
    const avslag = iBrevet.filter((x) => x.art === 'avslag');
    ((h.poster ?? []) as Handling[]).forEach((p, i) => this.navn.sett(p.navn, poster[i].id));
    ((h.avslag ?? []) as Handling[]).forEach((a, i) => this.navn.sett(a.navn, avslag[i].id));
    if (typeof h.navn === 'string') {
      const utsagn = (u.brev.data.utsagn ?? []) as { id: string; art: string }[];
      for (const x of utsagn) {
        const like = utsagn.filter((y) => y.art === x.art);
        const nr = like.length > 1 ? like.indexOf(x) + 1 : '';
        this.navn.sett(`${h.navn}#${x.art}${nr}`, x.id);
      }
    }
    const utfall: Utfall = { godtatt: true, hendelser: skrevet };
    this.sist = { utfall, nye: skrevet.length };
    return utfall;
  }

  /** Som `prov`, med kommandoen klienten sender. */
  private async vurder(
    h: Handling,
    endre?: (kommando: Record<string, unknown>) => void
  ): Promise<{ kommando: Kommando; utfall: Utfall }> {
    const journal = await this.bane.journal();
    const klientregler =
      typeof h.klientregler === 'string' ? REGELSETT[h.klientregler] : this.kjerne.regler;
    const klient = utledJournal(journal, medRegler(klientregler, this.kjerne));
    const k = kommandoFor(h, klient, klientregler, this.navn);
    if (
      this.velgPaaberopelsenVedVarslingsplikt &&
      k.type === 'krav' &&
      k.spor === 'forhold' &&
      !klient.spor.forhold.gjeldendeKrav &&
      k.varsler === undefined &&
      gjelderVarslingsplikten(k, klientregler)
    )
      k.varsler = ['paaberopelsen'];
    const endringsordren = await this.endringsordren(h, k, klient);
    // #3175: utsagnene påberopelsen bestrider, med etikettene, i EO-saken med koden i `sak`.
    if (endringsordren && k.type === 'krav' && h.bestrider && !Array.isArray(h.bestrider))
      k.bestrider = {
        endringsordre: endringsordren.sakId,
        utsagn: ((h.bestrider as { utsagn: string[] }).utsagn ?? []).map((x) => this.navn.id(x)),
      };
    endre?.(k as unknown as Record<string, unknown>);
    const vedlegg = mellomlager(k, typeof h.filnavn === 'string' ? h.filnavn : undefined);
    // A1: klienten sender den låste teksten den viste, laget med sine regler. Avviser
    // forhåndsvisningen kommandoen, sendes den uten tekst, og serveren avviser den.
    try {
      let kontekst: Kontekst = { ...this.kontekst(h), endringsordren };
      const vis = () =>
        forhaandsvis(
          structuredClone(k),
          { ...kontekst, tidspunkt: () => this.klokke.naa() },
          journal,
          medRegler(klientregler, this.kjerne),
          vedlegg
        );
      let vist = vis();
      const { godkjent } = this.bane;
      if (godkjent && vist.godtatt && maaGodkjennes(vist.hendelser.at(-1)!)) {
        kontekst = { ...kontekst, ...godkjent };
        vist = vis();
      }
      // Brevet er den siste raden handlingen gir (VS-U53).
      const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser.at(-1)!) : null;
      if (brev && h.brevtekst !== false) Object.assign(k, brev);
      if (Array.isArray(h.brevtekst)) k.brevtekst = h.brevtekst as string[];
      const utfall = vurder(structuredClone(k), kontekst, journal, this.kjerne, vedlegg);
      return { kommando: k, utfall };
    } catch (feil) {
      if (feil instanceof Skrivefeil)
        throw new AssertionError({ message: `${h.handling}: ${feil.message}` });
      throw feil;
    }
  }

  /**
   * Utfør steget, i saken med koden i `sak` når steget har den. En godtatt kommando lagres, og
   * etikettene får ID-ene. `endre` er som i `prov`.
   */
  async send(
    h: Handling,
    endre?: (kommando: Record<string, unknown>) => void
  ): Promise<Utfall | null> {
    return this.iSak(h.sak, () => this.utfoer(h, endre));
  }

  private async utfoer(
    h: Handling,
    endre?: (kommando: Record<string, unknown>) => void
  ): Promise<Utfall | null> {
    if (h.handling === 'utstede_endringsordre') return this.utstedEndringsordre(h);
    if (h.handling === 'regelendring') {
      this.kjerne = medRegler(REGELSETT[h.regelsett as string], this.kjerne);
      this.sist = { utfall: null, nye: 0 };
      return null;
    }
    if (h.handling === 'tiden_gaar') {
      if (!this.klokke.flytt) throw new Forutsetning('Klokka i kjøringen kan ikke la tid gå');
      this.klokke.flytt(tidspunktForDagen(h.til));
      this.sist = { utfall: null, nye: 0 };
      return null;
    }
    const journal = await this.bane.journal();
    let versjon = journal.at(-1)!.versjon;
    // #2999: henvisningsraden en handling i en annen sak skriver i denne (#2998), som når
    // byggherren sender en endringsordre i en EO-sak som omfatter saken.
    if (h.handling === 'henvisning') {
      if (this.bane.kommando)
        throw new Forutsetning('En henvisningsrad skrives av en handling i en annen sak');
      const { aktoerId, teamId } = this.kontekst(h, 'BH');
      const rad = henvisningsrad(
        {
          sakId: this.bane.sakId,
          versjon,
          eventId: this.navn.nyId(),
          tidspunkt: this.klokke.neste(),
          aktoerId,
          part: 'BH',
          teamId,
        },
        {
          art: h.art as Relasjonsart,
          fraSak: h.fra_sak as string,
          fraHendelse: h.fra_hendelse as string,
        },
        this.kjerne
      );
      await this.bane.skriv([rad], versjon);
      this.sist = { utfall: { godtatt: true, hendelser: [rad] }, nye: 1 };
      return this.sist.utfall;
    }
    if (h.handling === 'rad') {
      if (this.bane.kommando)
        throw new Forutsetning('En rad fra en annen skriver kan ikke sendes som en kommando');
      const u = utledJournal(journal, this.kjerne);
      const part = partFor(h);
      if (part !== 'TE' && part !== 'BH')
        throw new Forutsetning(`En rad må ha part TE eller BH, ikke ${JSON.stringify(h.part)}`);
      const { aktoerId, teamId } = this.kontekst(h, part);
      const rad = radFor(h, u, this.navn, {
        sak_id: this.bane.sakId,
        versjon: versjon + 1,
        tidsstempel: this.klokke.neste().toISOString(),
        aktor_id: aktoerId,
        aktor_rolle: part,
        aktor_team_id: teamId,
      });
      // En rad uten `sendt` står for et brev fra løsningen og har nummeret og merkingen
      // skrivingen gir (LV-U44, LV-U53).
      if (typeof h.sendt !== 'string') {
        const nummer =
          Math.max(0, ...journal.map((r) => (r.data.brevnummer as number | undefined) ?? 0)) + 1;
        const { sakskode, kontraktsforkortelse } = this.kontekst(h, part);
        rad.data.brevnummer = nummer;
        if (kontraktsforkortelse)
          rad.data.merking = brevmerking(kontraktsforkortelse, sakskode, nummer);
      }
      // Registrert korrespondanse får brevet frosset som et svar fra kjernen (merknaden til
      // MM-U9), også når relasjonene ikke henger sammen, så forløp E prøver relasjonene.
      try {
        frysBrev(rad, journal, this.kjerne);
      } catch (feil) {
        if (!(feil instanceof Uforstaatt)) throw feil;
      }
      await this.bane.skriv([rad], versjon);
      const etikett = typeof h.dokument === 'string' ? h.dokument : h.navn;
      if (typeof etikett === 'string') {
        // En dag for ett svar i brevet (`gjelder`) har ingen etikett; brevets dag har den.
        for (const o of (rad.data.opplysninger ?? []) as {
          id: string;
          hva: string;
          gjelder?: string;
        }[])
          if (o.gjelder === undefined) this.navn.sett(`${etikett}#${o.hva}`, o.id);
        for (const x of (rad.data.utsagn ?? []) as { id: string; art: string }[])
          this.navn.sett(`${etikett}#${x.art}`, x.id);
      }
      this.sist = { utfall: { godtatt: true, hendelser: [rad] }, nye: 1 };
      return this.sist.utfall;
    }
    let vurdert = await this.vurder(h, endre);
    let utfall = vurdert.utfall;
    // Varslene kravet oppgir at er gitt før det, legges til i egne dokumenter når kravet godtas.
    const foran: Journalrad[] = [];
    const dokumentene = utfall.godtatt ? dokumenteneFoerKravet(h) : [];
    for (const d of dokumentene) {
      const lagtTil = (await this.utfoer(d))!;
      if (!lagtTil.godtatt) return lagtTil;
      foran.push(...lagtTil.hendelser);
    }
    if (foran.length) {
      // varsel_sendt i kravet er et uttrykkelig valg av dokumentet som nettopp ble lagt til.
      if (h.spor === 'frist' && typeof h.varsel_sendt === 'string') {
        const dokument = `${h.navn}#varselbrevet`;
        this.navngiDokumentet(dokument, foran[0]!);
        h = { ...h, viser_til: [{ dokument, varsel: `${dokument}#varsel`, dato: h.varsel_sendt }] };
      }
      vurdert = await this.vurder(h, endre);
      utfall = vurdert.utfall;
      versjon = (await this.bane.journal()).at(-1)!.versjon;
    }
    if (utfall.godtatt && this.bane.kommando) {
      // Serveren vurderer kommandoen på nytt og skriver radene med sine egne ID-er.
      const rader = await this.bane.kommando(vurdert.kommando, partFor(h), versjon);
      utfall = { godtatt: true, hendelser: rader };
    } else if (utfall.godtatt) {
      await this.bane.skriv(utfall.hendelser, versjon);
    }
    if (utfall.godtatt) {
      this.skrevet.push(...utfall.hendelser.map((r) => r.event_id));
      utfall = { godtatt: true, hendelser: [...foran, ...utfall.hendelser] };
      this.navngi(h, utfall);
      await this.skrivBestridelsen(h, utfall.hendelser.at(-1)!);
    }
    this.sist = { utfall, nye: utfall.godtatt ? utfall.hendelser.length : 0 };
    return utfall;
  }

  /**
   * EO-saken med koden i `bestrider.sak` (#3175), eller som saken alt bestrider ved et krav og en
   * aksept (EO-U92), med alle sakene i kjøringen, slik serveren leser dem i skrivetransaksjonen
   * (`Kontekst.endringsordren`).
   */
  private async endringsordren(
    h: Handling,
    k: Kommando,
    u: Utledning
  ): Promise<LestEndringsordre | undefined> {
    const b = h.bestrider as { sak?: string } | undefined;
    const gjelderPosten =
      k.type === 'krav' || k.type === 'aksept' || trekkerBestridelsenAv(k).length > 0;
    const bestrides = gjelderPosten ? u.bestridelsen?.endringsordre : undefined;
    const eo = b?.sak
      ? this.sak(b.sak)
      : [...this.saker.values()].find((bane) => bane.sakId === bestrides);
    if (!eo) return undefined;
    const saker = new Map<string, LestAnnenSak>();
    for (const bane of this.saker.values())
      saker.set(bane.sakId, {
        journal: await bane.journal(),
        sakskode: bane.sakskode ?? SAKSKODEN,
      });
    return {
      sakId: eo.sakId,
      sakskode: eo.sakskode ?? SAKSKODEN,
      journal: await eo.journal(),
      saker,
    };
  }

  /** #3175: henvisningsraden i EO-saken for bestridelsen i brevet, slik serveren skriver den. */
  private async skrivBestridelsen(h: Handling, brevet: Journalrad): Promise<void> {
    const funnet = henvisningForBestridelsen(brevet);
    if (!funnet) return;
    const eo = [...this.saker.values()].find((b) => b.sakId === funnet.sakId);
    if (!eo) throw new Forutsetning(`Kjøringen har ikke EO-saken ${funnet.sakId}`);
    const versjon = (await eo.journal()).at(-1)!.versjon;
    const { aktoerId, teamId } = this.kontekst(h, 'TE');
    const rad = henvisningsrad(
      {
        sakId: eo.sakId,
        versjon,
        eventId: this.navn.nyId(),
        tidspunkt: this.klokke.neste(),
        aktoerId,
        part: 'TE',
        teamId,
      },
      funnet.henvisning,
      this.kjerne
    );
    await eo.skriv([rad], versjon);
    this.skrevet.push(rad.event_id);
  }

  /** Radene et steg ga, skrevet utenfor kjøringen, som i demoruta: etikettene får ID-ene. */
  registrer(h: Handling, rader: Journalrad[]): void {
    const utfall = { godtatt: true as const, hendelser: rader };
    this.navngi(h, utfall);
    this.sist = { utfall, nye: rader.length };
  }

  /**
   * Etikettene i bevis-saken: et krav og et svar navngis etter elementet, de andre
   * handlingene etter dokumentet. Opplysningene i dokumentet heter `<etikett>#sendt`
   * og `<etikett>#mottatt`. Et varsel kravskjemaet skriver foran kravet (VS-U34, VS-U53), heter
   * `<etikett>#varselbrevet`, eller `<etikett>#varselbrevet1`, `…2` når de er flere. Opplysningene
   * og utsagnene i det heter `<brevets etikett>#sendt` og `<brevets etikett>#varsel`, og utsagn med
   * samme art i ett brev nummereres (`#varsel1`, `#varsel2`).
   */
  private navngi(h: Handling, utfall: Extract<Utfall, { godtatt: true }>): void {
    const rad = utfall.hendelser.at(-1)!;
    const data = rad.data as { krav?: { id: string }[]; svar?: { id: string }[] };
    if (rad.event_type === 'dokument_lagt_til') {
      this.navngiDokumentet(h.handling === 'revisjon' ? h.dokument : h.navn, rad);
      if (h.handling === 'revisjon') this.navn.sett(h.navn, punkteneI(rad)[0].id);
      if (h.handling === 'brev')
        (h.svar as Handling[]).forEach((s, i) => this.navn.sett(s.navn, punkteneI(rad)[i].id));
      return;
    }
    if (h.handling === 'brev') {
      this.navn.sett(h.navn, rad.event_id);
      (h.svar as Handling[]).forEach((s, i) => this.navn.sett(s.navn, data.svar![i].id));
    } else if (h.handling === 'revisjon') {
      this.navn.sett(h.navn, data.svar![0].id);
      this.navn.sett(h.dokument, rad.event_id);
    } else if (h.handling === 'krav') {
      this.navn.sett(h.navn, data.krav![0].id);
      // #3175: kravpostene heter `<etikett>#<betegnelse>`, så en post i en endringsordre kan gjelde dem.
      // Den særskilte heter også `<etikett>#saerskilt`.
      const { kravposter = [], viser_til: viserTil = [] } = data.krav![0] as {
        viser_til?: { id: string; henvisning: { element?: string } }[];
        kravposter?: {
          id: string;
          betegnelse: string;
          saerskilt?: string;
          varsler?: {
            id: string;
            hjemmel: string;
            henvisning: { hendelse?: string; element?: string };
          }[];
        }[];
      };
      if (typeof h.navn === 'string') {
        for (const v of viserTil)
          if (
            h.spor === 'vederlag' &&
            v.henvisning.element &&
            viserTil.length === 1 &&
            this.navn.navngi(v.id) === v.id
          )
            this.navn.sett(`${h.navn}#34.1.2`, v.id);
        for (const p of kravposter) {
          if (p.saerskilt && kravposter.filter((q) => q.saerskilt).length === 1)
            this.navn.sett(`${h.navn}#saerskilt`, p.id);
          this.navn.sett(`${h.navn}#${p.betegnelse}`, p.id);
          for (const v of p.varsler ?? [])
            if (
              (v.henvisning.hendelse === rad.event_id || v.henvisning.element) &&
              this.navn.navngi(v.id) === v.id
            )
              this.navn.sett(`${h.navn}#${p.betegnelse}#${v.hjemmel}`, v.id);
        }
      }
    } else {
      this.navn.sett(h.navn, rad.event_id);
    }
    if (typeof h.navn === 'string') {
      const foran = utfall.hendelser.slice(0, -1);
      foran.forEach((r, i) => {
        const navn = `${h.navn}#varselbrevet${foran.length > 1 ? i + 1 : ''}`;
        this.navngiDokumentet(navn, r);
      });
      for (const o of (rad.data.opplysninger ?? []) as { id: string; hva: string }[])
        this.navn.sett(`${h.navn}#${o.hva}`, o.id);
      const utsagn = (rad.data.utsagn ?? []) as { id: string; art: string }[];
      for (const x of utsagn) {
        const like = utsagn.filter((y) => y.art === x.art);
        const nr = like.length > 1 ? like.indexOf(x) + 1 : '';
        this.navn.sett(`${h.navn}#${x.art}${nr}`, x.id);
      }
    }
  }

  /** Dokumentet heter etiketten, og et punkt i det `<etikett>#<arten>`. Et varsel har ID-en et brev viser til. */
  private navngiDokumentet(etikett: unknown, rad: Journalrad): void {
    this.navn.sett(etikett, rad.event_id);
    if (typeof etikett !== 'string') return;
    const punktene = punkteneI(rad);
    for (const p of punktene) {
      const like = punktene.filter((x) => x.art === p.art);
      const nr = like.length > 1 ? like.indexOf(p) + 1 : '';
      this.navn.sett(`${etikett}#${p.art}${nr}`, p.varsel_id ?? p.id);
    }
  }
}

const punkteneI = (rad: Journalrad) => (rad.data.innhold ?? []) as Dokumentpunkt[];

/** Verdien på stien i utledningen, visningen, handlingene eller siste utfall. */
/**
 * En verdi i telleregelen (#3175), med beløpene i kroner og sakene med koden: `telling.` og
 * `summen_av_endringsordrene`, `summen_av_kravene`, `uenigheten`, `uenigheten_kan_ikke_regnes`,
 * `poster_uten_beloep`, `fradrag_uten_beloep`, `kravposter_uten_beloep`, `fristkrav`,
 * `endringsordrer_med_frist`, `bestridende` (KOE-ene som står for seg), `krav_uten_beloep`,
 * `telles.<EO-kode>`, `differansene.<KOE-kode>` og `erstattet_av.<etikett>`.
 */
export function lesTellingen(sti: string, t: Tellingen, k: Kjoering): unknown {
  const [, hode, ...hale] = sti.split('.');
  const kroner = (oere: bigint) => Number(oere) / 100;
  switch (hode) {
    case 'summen_av_endringsordrene':
      return kroner(t.summenAvEndringsordrene);
    case 'summen_av_kravene':
      return kroner(t.summenAvKravene);
    case 'uenigheten':
      return kroner(t.uenigheten.sum);
    case 'uenigheten_kan_ikke_regnes':
      return t.uenigheten.kanIkkeRegnes;
    case 'fristkrav':
      return t.fristen.krav;
    case 'endringsordrer_med_frist':
      return t.fristen.endringsordrer;
    case 'poster_uten_beloep':
      return t.posterUtenBeloep;
    case 'fradrag_uten_beloep':
      return t.fradragUtenBeloep;
    case 'kravposter_uten_beloep':
      return t.kravposterUtenBeloep;
    case 'bestridende':
      return t.koene.filter((x) => x.bestridelse).map((x) => k.kodeFor(x.sak));
    case 'krav_uten_beloep':
      return t.koene.filter((x) => x.vederlag === 'uten_beloep').map((x) => k.kodeFor(x.sak));
    case 'telles': {
      const e = t.endringsordrene.find((x) => k.kodeFor(x.sak) === hale[0]);
      if (!e) throw new Forutsetning(`${sti}: endringsordren ${hale[0]} finnes ikke`);
      return kroner(e.telles);
    }
    case 'differansene': {
      const b = t.koene.find((x) => k.kodeFor(x.sak) === hale[0])?.bestridelse;
      if (!b) throw new Forutsetning(`${sti}: ${hale[0]} bestrider ikke noe`);
      return b.differansene.map((d) => ({
        bestridt: d.bestridt,
        kravposter: d.kravposter,
        beloep: d.beloep === null ? null : kroner(d.beloep),
      }));
    }
    case 'erstattet_av': {
      const id = k.navn.id(hale[0]);
      return t.endringsordrene.find((e) => id in e.erstattetAv)?.erstattetAv[id] ?? [];
    }
    default:
      throw new Forutsetning(`${sti}: kjøreren kan ikke lese telleregelen der`);
  }
}

/** Utledningen har ikke lenger det stien leser: det fulgte av datoene og virkningen av et dokument (OV-U150 punkt 1). */
const fjernet = (sti: string): never => {
  throw new Forutsetning(`${sti}: utledningen har ikke lenger dette`);
};

/** Et dokument med et krav eller et svar står ikke i rekken (OV-U150 punkt 1), så ingen er utenfor den. */
const UTENFOR_REKKEN: string[] = [];

// MM-U79 og OV-U155: behold brevets rekkefølge og vilkår for hver kravpost.
function vederlagsoppgjoer(svar: Svar) {
  return svarenePaaKravpostene(svar).map(({ gjelder, innsigelser, godtatt, ledd }) => ({
    gjelder,
    innsigelser: innsigelser.map((p) =>
      p.art === 'rettidighet' ? { hjemmel: p.hjemmel, gjelder: p.gjelder, mener: p.mener } : p
    ),
    godtatt,
    ledd,
  }));
}

export function les(sti: string, u: Utledning, k: Kjoering): unknown {
  const [hode, ...hale] = sti.split('.');
  const id = (navn: string) => k.navn.id(navn);
  const svar = () => {
    const s = u.svar[id(hale[0])];
    if (!s) throw new Forutsetning(`${sti}: svaret ${hale[0]} finnes ikke`);
    return s;
  };
  // OV-U4: et svar i et registrert brev har ingen virkning og står bare i journalen. Et svar
  // sendt fra appen leses bare i utledningen, så et som mister virkningen, ikke finnes.
  const svaretSomSendt = () => {
    const s = u.svar[id(hale[0])]?.svar;
    if (!s) throw new Forutsetning(`${sti}: svaret ${hale[0]} finnes ikke`);
    return s;
  };
  switch (hode) {
    case 'forstaatt':
      return u.forstaatt;
    case 'gjeldende_krav':
      return u.spor[hale[0] as 'forhold'].gjeldendeKrav?.id ?? null;
    // OV-U102: kravene sendt før totalentreprenørens siste krav i sporet.
    case 'krav_utenfor_rekken':
      return UTENFOR_REKKEN;
    case 'gjeldende_svar':
      return u.spor[hale[0] as 'forhold'].gjeldendeSvar?.id ?? null;
    // OV-U103: byggherrens svar sendt før det gjeldende svaret på samme kravversjon.
    case 'svar_utenfor_rekken':
      return UTENFOR_REKKEN;
    case 'svar':
      return svaretSomSendt()[hale[1] as 'gjelder' | 'erstatter' | 'dokument' | 'akseptfrist'];
    case 'standpunkt': {
      const s = svaretSomSendt().standpunkter.find((x) => x.art === hale[1]);
      return s ? (s as Record<string, unknown>)[hale[2]] : null;
    }
    case 'grunner_fra_forholdet':
      return grunnerFraForholdet(svaretSomSendt());
    case 'vederlagsoppgjoer':
      return vederlagsoppgjoer(svaretSomSendt());
    // LV-U107, OV-U32. Null er et eget utsagn, [] et standpunkt uten forutgående
    // innsigelser i fristen. Bruk bare svaret på forholdet som gjaldt da brevet ble sendt.
    case 'fristvilkaar': {
      const { svar: s, forholdssvaret } = svar();
      const forhold = forholdssvaret && u.svar[forholdssvaret]!.svar;
      const avvist = !!forhold && grunnerFraForholdet(forhold).length > 0;
      return s.standpunkter
        .filter((p) => p.art === hale[1])
        .map((p) => {
          const foran = vilkaarForFriststandpunkt(s.standpunkter, p, avvist);
          return foran?.map((x) => ('hjemmel' in x ? x.hjemmel : x.art)) ?? null;
        });
    }
    // VS-U163 punkt 6. Faktiske vilkår og dager for hver frist i kravets rekkefølge.
    case 'fristutfall':
      return utregningIFristen(svaretSomSendt().utregning).frister.map((f) => ({
        innsigelser: f.innsigelser.map((x) => ('hjemmel' in x ? x.hjemmel : x.art)),
        alternativer: f.alternativer,
        godkjent: f.godkjent_dager,
      }));
    case 'annet_varsel':
      return fjernet(sti);
    case 'beslutningsgrunnlag':
      return (
        (svar().svar.beslutningsgrunnlag as unknown as Record<string, unknown> | null)?.[hale[1]] ??
        null
      );
    case 'enighet': {
      const e = slikDenVises(u).spor[hale[0] as 'forhold'].enighet;
      if (hale.length === 1 || e === null) return e === null ? null : 'finnes';
      const felt = hale[1];
      // MM-U50 punkt 13 og 14: følg svaret som ble godtatt, også etter en revisjon.
      if (hale[0] === 'vederlag' && felt === 'oppgjoer') {
        const godtatt = u.svar[e.grunnlag.svar]?.svar;
        if (!godtatt) throw new Forutsetning(`${sti}: svaret i enigheten finnes ikke`);
        return vederlagsoppgjoer(godtatt);
      }
      // KA-U74: dagene står per frist, og bevis-sakene har én frist.
      if (felt === 'utfall' && hale[2] === 'dager')
        return e.grunnlag.utfall.frister?.[0]?.dager ?? null;
      if (felt === 'utfall') return e.grunnlag.utfall[hale[2] as 'beloep'] ?? null;
      if (felt === 'svar' || felt === 'kilde' || felt === 'regelversjon') return e.grunnlag[felt];
      if (felt === 'virkning' && hale.length === 2) return enighetenVises(u, hale[0] as 'forhold');
      return e[felt as 'holder'];
    }
    // OV-U110: svarene med en registrert enighet som ikke er det gjeldende svaret.
    case 'enigheter_om_eldre_svar':
      return u.spor[hale[0] as 'forhold'].enigheterOmEldreSvar.map((e) => e.grunnlag.svar);
    case 'subsidiaer_aarsaker':
      return u.spor[hale[0] as 'vederlag'].subsidiaer;
    case 'uten_virkning':
      return fjernet(sti);
    case 'paaberopelse':
      return svar().svar.paaberopelse;
    case 'forhold_avklart':
      return u.forholdAvklart;
    case 'forhold_avvist':
      return u.forholdAvvist;
    case 'preklusjon_godtatt':
      return u.preklusjonGodtatt;
    case 'frafalt':
      return u.frafalt;
    case 'endringsordre':
      return u.endringsordre === null ? 'nei' : 'ja';
    // LV-U27, LV-U49: Vår ref. og Deres ref. i det frosne hodet til brevet med elementet, med
    // brevnummeret alene når koden har sakens merking. Saksnummeret er 17 i minnet og det
    // serveren tildeler i saksruta.
    case 'vaar_ref':
    case 'deres_ref': {
      const h = u.journal.find((j) => j.id === hendelsenMed(id(hale[0]), u));
      if (h?.art !== 'dokument') throw new Forutsetning(`${sti}: brevet ${hale[0]} finnes ikke`);
      const { merking, deresRef } = h.dokument;
      const sakens = merking?.slice(0, merking.lastIndexOf('-') + 1);
      const kort = (kode: string) =>
        sakens && kode.startsWith(sakens) ? kode.slice(sakens.length) : kode;
      return hode === 'vaar_ref' ? merking && kort(merking) : deresRef.map(kort);
    }
    case 'registrert': {
      const h = u.journal.find((j) => j.id === hendelsenMed(id(hale[0]), u));
      return h ? h.art === 'lagt_til' : null;
    }
    // FO-U10 punkt 1, og dagene fristene flyttes med (VS-U88 punkt 15).
    case 'kan_velge_forsering':
      return forseringKanVelges(u);
    case 'forlengelser':
      return forlengelseneISaken(u).tattMed.map((f) => f.dager);
    case 'kravene_avgjort':
      return kraveneErAvgjort(u);
    case 'kan_inngaa_i_eo':
      return kanInngaaIEo(u);
    case 'inngaar_i_endringsordre':
      return u.inngaarIEndringsordre !== null;
    case 'trukket':
      return (
        paaberopelsenErTrukket(u) || bortfalletISporet(u, hale[0] as 'forhold')?.art === 'trekk'
      );
    case 'varsel':
      // Varselet i sporet: § 33.4 i fristen, § 34.1.2 i vederlaget.
      return hale[0] === 'frist'
        ? (u.spor.frist.varsler['33.4']?.dokument ?? null)
        : (u.spor.vederlag.varsler['34.1.2']?.dokument ?? null);
    case 'innlegg': {
      const brev = [...dokumenterI(u.journal)].find((d) => d.id === id(hale[0]));
      const innlegg = brev?.utsagn.find((x) => x.art === 'innlegg');
      if (innlegg?.art !== 'innlegg') throw new Forutsetning(`${sti}: innlegget finnes ikke`);
      const avsnitt = brev?.brevtekst?.find((a) => a.gjelder === innlegg.id);
      return { gjelder: innlegg.gjelder, laast: avsnitt?.laast, utdypning: avsnitt?.utdypning };
    }
    case 'varselvalg': {
      const fristkrav = u.spor.frist.krav.find((x) => x.id === id(hale[0]));
      if (fristkrav) return fristkrav.innhold.viser_til ?? [];
      const krav = u.spor.vederlag.krav.find((x) => x.id === id(hale[0]));
      if (!krav) throw new Forutsetning(`${sti}: kravet finnes ikke`);
      const varsler = vederlagsvarsleneI({ krav: [krav], utsagn: [] });
      // Serveren bruker sin egen klokke. Prøv datoen mot brevet varselet viser til.
      if (hale[1] === 'brevdato')
        return varsler.map((v) => {
          const h = v.henvisning;
          const brev =
            'hendelse' in h
              ? [...dokumenterI(u.journal)].find((d) => d.id === h.hendelse)
              : undefined;
          return brev && registrertDato(brev) === h.dato
            ? { ...v, henvisning: { ...h, dato: 'brevets dato' } }
            : v;
        });
      return varsler;
    }
    case 'opplysning':
      return fjernet(sti);
    case 'handlinger':
      return handlinger(u, hale[0] as 'TE');
    case 'dato_som_gjelder': {
      const hendelse = hendelsenMed(id(hale[0]), u);
      const dokument = u.dokumentene.find((d) => d.id === hendelse);
      if (dokument) return dokument.sendt;
      const brev = [...dokumenterI(u.journal)].find((d) => d.id === hendelse);
      return brev ? registrertDato(brev) : null;
    }
    case 'dato_ved_svar':
      return fjernet(sti);
    // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): TEs opplysninger om datoen,
    // med datoen, og opplysningen som var TEs siste da svaret ble gitt (designdelen).
    case 'datoopplysninger':
      return u.datoopplysninger.map((o) => `${o.id}:${o.dato}`);
    case 'datoopplysning':
      return svar().datoopplysning;
    case 'visning': {
      const v = visning(u, k.kjerne.regler);
      if (hale[0] === 'status') return v.status?.kode ?? null;
      if (hale[0] === 'etiketter') return v.spor[hale[1] as 'forhold'].etiketter;
      if (hale[0] === 'opplysning') return fjernet(sti);
      if (hale[0] === 'merknader') return v.merknader;
      // HF-U29 punkt 8: senkningen i det gjeldende svaret, eller ett felt i den.
      if (hale[0] === 'senkning') {
        const senkning = v.spor[hale[1] as 'forhold'].senkning;
        return hale[2] ? (senkning?.[hale[2] as 'bestemmelse'] ?? null) : senkning;
      }
      // OV-U110, HF-U29 punkt 8: hver enighet om et eldre svar, med svaret og om det gjeldende
      // svaret stemmer med den.
      if (hale[0] === 'eldre_enigheter')
        return v.spor[hale[1] as 'forhold'].enigheterOmEldreSvar.map(
          (e) => `${e.svar}:${e.gjeldendeSvar ?? 'ikke_sammenliknet'}`
        );
      // OV-U62: begge partenes dokumenter ved kravet i sporet.
      if (hale[0] === 'registrerte_brev')
        return v.spor[hale[1] as 'forhold'].dokumenter.map((d) => d.id);
      // OV-U17, OV-U18: rettingen av dokumentet, eller `null`.
      if (hale[0] === 'rettet')
        return u.dokumentene.find((d) => d.id === id(hale[1]))?.rettetAv ?? null;
      const rad = v.journal.find((j) => j.hendelse === hendelsenMed(id(hale[1]), u));
      return rad ? (rad.tolket ? 'tolket' : 'ikke_tolket') : null;
    }
    case 'avvist':
      return k.sist.utfall !== null && !k.sist.utfall.godtatt;
    case 'regel':
      return k.sist.utfall && !k.sist.utfall.godtatt ? k.sist.utfall.avvisning.regel : null;
    case 'nye_hendelser':
      return k.sist.nye;
  }
  throw new Forutsetning(`Ukjent sti i bevis-saken: ${sti}`);
}

/** Hendelsen med ID-en, eller hendelsen dokumentet med elementet står i. */
function hendelsenMed(id: string, u: Utledning): string {
  for (const h of u.journal) {
    if (h.id === id) return id;
    if (h.art === 'lagt_til' && h.lagtTil.innhold.some((p) => p.id === id || p.varsel_id === id))
      return h.id;
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    const ider = [
      ...d.krav.map((x) => x.id),
      ...d.svar.flatMap((s) => [s.id, ...s.standpunkter.map((p) => p.id)]),
      ...d.utsagn.map((x) => x.id),
    ];
    if (ider.includes(id)) return h.id;
  }
  return id;
}

const REGELVERSJONER: Record<string, number> = {
  n: GJELDENDE_REGLER.versjon,
  'n+1': NESTE_REGLER.versjon,
};

export function stemmer(sti: string, faktisk: unknown, forventet: unknown): boolean {
  if (sti.endsWith('regelversjon') && typeof forventet === 'string')
    forventet = REGELVERSJONER[forventet];
  if (
    forventet &&
    typeof forventet === 'object' &&
    !Array.isArray(forventet) &&
    ('inneholder' in forventet || 'mangler' in forventet)
  ) {
    const liste = (faktisk ?? []) as unknown[];
    const { inneholder = [], mangler = [] } = forventet as {
      inneholder?: unknown[];
      mangler?: unknown[];
    };
    return inneholder.every((x) => liste.includes(x)) && mangler.every((x) => !liste.includes(x));
  }
  return likeVerdier(faktisk, forventet);
}

/**
 * Kontrollene etter steg `etter` i forløpet. En forutsetning eller kontrollsak som ikke
 * holder, kaster `Forutsetning`; målet meldes gjennom `paastand`.
 */
export async function kontrollerEtter(
  forloep: Forloep,
  etter: number,
  k: Kjoering,
  paastand: Paastand = kastVedBrudd
): Promise<void> {
  for (const kontroll of forloep.kontroller.filter((x) => x.etter === etter))
    await k.iSak(kontroll.sak, () => kontroller(forloep, etter, kontroll, k, paastand));
}

async function kontroller(
  forloep: Forloep,
  etter: number,
  kontroll: Kontroll,
  k: Kjoering,
  paastand: Paastand
): Promise<void> {
  const hvor = `${forloep.id} etter steg ${etter}${kontroll.sak ? ` i ${String(kontroll.sak)}` : ''} [${kontroll.kilde.join(', ')}]`;
  if (kontroll.prov) {
    const journalFor = JSON.stringify(await k.bane.journal());
    const u = await k.prov(kontroll.prov);
    if (JSON.stringify(await k.bane.journal()) !== journalFor)
      throw new Forutsetning(`${hvor}: prøven skrev til journalen`);
    const holder =
      u.godtatt === !kontroll.forventet.avvist &&
      (kontroll.forventet.regel === undefined ||
        (!u.godtatt && u.avvisning.regel === kontroll.forventet.regel));
    const melding = `${hvor}: ${kontroll.prov.handling} ga ${u.godtatt ? 'godtatt' : `${u.avvisning.regel}: ${u.avvisning.melding}`}, ventet ${JSON.stringify(kontroll.forventet)}`;
    if (kontroll.rolle === 'mal') paastand(holder, melding);
    else if (!holder) throw new Forutsetning(`kontrollsak ${melding}`);
    return;
  }
  const u = await k.utledning();
  const tellingen = Object.keys(kontroll.forventet).some((sti) => sti.startsWith('telling.'))
    ? await k.telling()
    : null;
  for (const [sti, forventet] of Object.entries(kontroll.forventet)) {
    const faktisk = k.navn.navngi(tellingen ? lesTellingen(sti, tellingen, k) : les(sti, u, k));
    const holder = stemmer(sti, faktisk, forventet);
    const melding = `${hvor}: ${sti} er ${JSON.stringify(faktisk)}, ventet ${JSON.stringify(forventet)}`;
    if (kontroll.rolle === 'mal') paastand(holder, melding);
    else if (!holder) throw new Forutsetning(`forutsetning ${melding}`);
  }
}

/**
 * Kjør prefikset og stegene, og kontroller forventningene etter hvert steg. Med `til`
 * stopper kjøringen etter kontrollene etter steg `til`, så resten kan sendes på en annen
 * måte, som i demoruta (#1330). `valg` gir ID-ene og klokka.
 */
export async function kjoer(
  forloep: Forloep,
  bane: Bane,
  {
    paastand = kastVedBrudd,
    kjerne = KJERNE,
    til = forloep.steg.length,
    valg,
    saker = [],
    kontroller = true,
  }: {
    /**
     * `false` utfører bare stegene, for sammenligningen med grunnlaget. Et steg kjernen avviser, hoppes
     * over, så brevet mangler og resten av forløpet likevel sammenlignes.
     */
    kontroller?: boolean;
    paastand?: Paastand;
    kjerne?: Kjerne;
    til?: number;
    valg?: ConstructorParameters<typeof Kjoering>[2];
    /** De andre sakene i prosjektet, som et steg eller en kontroll kan gjelde med `sak` (#3057). */
    saker?: Bane[];
  } = {}
): Promise<Kjoering> {
  const k = new Kjoering(bane, kjerne, valg);
  for (const sak of saker) k.leggTilSak(sak);
  for (const h of forloep.start ? MAALMODELL.prefikser[forloep.start] : []) {
    const u = await k.send(h);
    if (u && !u.godtatt)
      throw new Forutsetning(
        `prefikset avviste ${h.handling}: ${u.avvisning.regel}: ${u.avvisning.melding}`
      );
  }
  k.sist = { utfall: null, nye: 0 };

  if (kontroller) await kontrollerEtter(forloep, 0, k, paastand);
  for (const [i, h] of forloep.steg.slice(0, til).entries()) {
    const journalFor = JSON.stringify(await bane.journal());
    const u = await k.send(h);
    if (u && !u.godtatt) {
      if (JSON.stringify(await bane.journal()) !== journalFor)
        throw new Forutsetning(`steg ${i + 1} ble avvist, men journalen endret seg`);
      const ventet =
        !kontroller ||
        forloep.kontroller.some((x) => x.etter === i + 1 && !x.prov && 'avvist' in x.forventet);
      if (!ventet)
        throw new Forutsetning(
          `steg ${i + 1} (${h.handling}) avvist: ${u.avvisning.regel}: ${u.avvisning.melding}`
        );
    }
    if (kontroller) await kontrollerEtter(forloep, i + 1, k, paastand);
  }
  return k;
}
