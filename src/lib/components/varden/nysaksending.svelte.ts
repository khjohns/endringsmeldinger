/**
 * Sendingen fra et skjema som oppretter en ny sak, der saken først finnes etter sendingen:
 * skjemaet for ny sak (KT-U11) og skjemaet for endringsordren (#3000). Den gir `Brevsending`
 * til brevkontrollen. Ved et usikkert utfall venter forsøket, og «Prøv å sende igjen» sender det
 * uendret med samme kommando-ID (#418). Kan teksten være utdatert, lager skjemaet brevet med det
 * nye nummeret, og avsenderen kontrollerer det på nytt (LV-U46).
 */

import { sendForsoek } from '#lib/kjernesak/forsoek.ts';
import {
  erKvittertBrevMangler,
  sendeavvisningFra,
  tekstenKanVaereUtdatert,
  type Sendeavvisning,
} from '#lib/kjernesak/kontekst.svelte.ts';
import type { Part } from '#kjerne/typer.ts';
import type { Brevsending } from './nysak';

export class Nysaksending<F> {
  sender = $state(false);
  feil = $state<string | null>(null);
  sendeavvisning = $state<Sendeavvisning | null>(null);
  nummerEndret = $state(false);
  ventende = $state<F | null>(null);

  /**
   * `send` er grensen skjemaet sender gjennom. `nyttBrev` lager brevet på nytt når teksten kan
   * være utdatert, og svarer om nummeret er endret. `ventende` er et forsøk som ble gjenopptatt.
   */
  constructor(
    private readonly send: (forsoek: F) => Promise<unknown>,
    private readonly nyttBrev: () => Promise<boolean>,
    ventende: F | null = null
  ) {
    this.ventende = ventende;
  }

  /** Sender forsøket og svarer om det er lagret. */
  async forsoek(forsoek: F): Promise<boolean> {
    this.sender = true;
    this.fjernFeil();
    try {
      const utfall = await sendForsoek(forsoek, this.send);
      if (utfall.lagret || erKvittertBrevMangler(utfall.feil)) {
        this.ventende = null;
        return true;
      }
      this.ventende = utfall.ventende;
      const e = utfall.feil;
      this.sendeavvisning = sendeavvisningFra(e);
      this.feil = e instanceof Error ? e.message : String(e);
      if (tekstenKanVaereUtdatert(e)) this.nummerEndret = await this.nyttBrev();
      return false;
    } finally {
      this.sender = false;
    }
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
    send: (brev: NonNullable<Parameters<Brevsending['send']>[1]>) => Promise<boolean>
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
      send: (_kommando, brev) => (brev ? send(brev) : Promise.resolve(false)),
      provIgjen: async () =>
        s.ventende && !s.sender ? s.forsoek($state.snapshot(s.ventende) as F) : false,
      fjernFeil: () => s.fjernFeil(),
    };
  }
}
