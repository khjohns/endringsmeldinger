/**
 * Sendingen fra et skjema som oppretter en ny sak, der saken først finnes etter sendingen:
 * skjemaet for ny sak (KT-U11) og skjemaet for endringsordren (#3000). Den gir `Brevsending`
 * til brevkontrollen. Ved et usikkert utfall venter forsøket, og «Prøv å sende igjen» sender det
 * uendret med samme kommando-ID (#418). Kan teksten være utdatert, lager skjemaet brevet med det
 * nye nummeret, og avsenderen kontrollerer det på nytt (LV-U46).
 */

import { sendForsoek } from '#lib/kjernesak/forsoek.ts';
import type { Brev } from '#lib/kjernesak/brevtekst.ts';
import {
  sendeavvisningFra,
  tekstenKanVaereUtdatert,
  type Programfeil,
  type Sendeavvisning,
} from '#lib/kjernesak/kontekst.svelte.ts';
import type { Part, Sakskode } from '#kjerne/typer.ts';
import { detSomKontrolleres, kontrollbrev } from './Brevkontroll.svelte';
import type { Brevsending, Kontrollbrev } from './nysak';

/** Brevet laget av et grunnlag med nummeret saken får nå, eller `null` når nummeret ikke kan hentes. */
export type HentetBrev = { brev: Brev | Programfeil | null; sakskode?: Sakskode } | null;

/** Alt brevkontrollen viser og sender, laget samtidig, også om skjemaet endres mens nummeret hentes. */
export interface Brevet<G> {
  brevet: Kontrollbrev;
  grunnlag: G;
  sakskode?: Sakskode;
}

export class Nysaksending<F, G> {
  sender = $state(false);
  feil = $state<string | null>(null);
  sendeavvisning = $state<Sendeavvisning | null>(null);
  nummerEndret = $state(false);
  ventende = $state<F | null>(null);
  /**
   * Brevet i brevkontrollen, eller `null` når skjemaet vises. Hver sending gjør det til et nytt objekt, og et
   * nummer endrer bare objektet det ble hentet for. Et sent svar treffer derfor aldri et annet brev.
   */
  kontroll = $state.raw<Brevet<G> | null>(null);

  /** `gjenopptatt` er et forsøk med usikkert utfall fra før siden ble lastet på nytt. */
  constructor(
    private readonly send: (forsoek: F) => Promise<unknown>,
    private readonly hentBrevet: (grunnlag: G) => Promise<HentetBrev>,
    gjenopptatt: { forsoek: F; kontroll: Brevet<G> } | null = null
  ) {
    this.ventende = gjenopptatt?.forsoek ?? null;
    this.kontroll = gjenopptatt?.kontroll ?? null;
  }

  /** Sender forsøket og svarer om det er lagret. */
  private async forsoek(forsoek: F, brevet: Brevet<G>): Promise<boolean> {
    this.fjernFeil();
    const sendt = (this.kontroll = { ...brevet });
    this.sender = true;
    try {
      const utfall = await sendForsoek(forsoek, this.send, this.ventende !== null);
      if (utfall.lagret) {
        this.ventende = null;
        return true;
      }
      this.ventende = utfall.ventende;
      const e = utfall.feil;
      this.sendeavvisning = sendeavvisningFra(e);
      this.feil = e instanceof Error ? e.message : String(e);
      if (tekstenKanVaereUtdatert(e)) void this.medNyttNummer(sendt);
      return false;
    } finally {
      this.sender = false;
    }
  }

  /** Avsenderen kontrollerer brevet på nytt når det er endret (LV-U46). */
  private async medNyttNummer(sendt: Brevet<G>) {
    const hentet = await this.hentBrevet(sendt.grunnlag);
    const brevet = kontrollbrev(hentet?.brev ?? null);
    if (this.kontroll !== sendt || !brevet) return;
    if (detSomKontrolleres(brevet) === detSomKontrolleres(sendt.brevet)) return;
    const [foer, naa] = [sendt.sakskode, hentet?.sakskode];
    // En ny kontraktsforkortelse endrer merkingen, men ikke saksnummeret (MM-U58).
    this.nummerEndret =
      foer && naa
        ? foer.kode !== naa.kode || foer.loepenummer !== naa.loepenummer
        : brevet.merking !== sendt.brevet.merking;
    this.kontroll = { brevet, grunnlag: sendt.grunnlag, sakskode: naa };
  }

  fjernFeil() {
    this.feil = null;
    this.sendeavvisning = null;
    this.nummerEndret = false;
  }

  /** Det brevkontrollen trenger. Skjemaet har ett brev, så det ventende forsøket er brevet i kontrollen. */
  brevsending(
    part: Part,
    tittel: () => string,
    /** Forsøket med brevet slik avsenderen har kontrollert det. */
    lagForsoek: (brev: NonNullable<Parameters<Brevsending['send']>[1]>, kontroll: Brevet<G>) => F
  ): Brevsending {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- getterne under leser tilstanden her
    const s = this;
    return {
      part,
      get saksbilde() {
        return { tittel: tittel() };
      },
      get sender() {
        return s.sender;
      },
      get feil() {
        return s.feil;
      },
      get sendeavvisning() {
        return s.sendeavvisning;
      },
      get nummerEndret() {
        return s.nummerEndret;
      },
      get usikkertUtfall() {
        return s.ventende !== null;
      },
      venterPaa: () => s.ventende !== null,
      send: async (_kommando, brev) =>
        brev && s.kontroll ? s.forsoek(lagForsoek(brev, s.kontroll), s.kontroll) : false,
      provIgjen: async () =>
        s.ventende && s.kontroll && !s.sender
          ? s.forsoek($state.snapshot(s.ventende) as F, s.kontroll)
          : false,
      fjernFeil: () => s.fjernFeil(),
    };
  }
}
