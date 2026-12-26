/** Godkjenningen på siden for en sak (#3533): pakkene, og det saksbehandleren gjør med dem. */
import { ApiError } from '#lib/api/client.ts';
import {
  hentFramleggingsgrunnlaget,
  hentSakspakkene,
  leggFramBrevet,
  trekkBrevet,
  type Framlegging,
  type Sakspakke,
} from '#lib/api/godkjenning.ts';
import { erUsikkertUtfall } from '#lib/api/kjerne.ts';
import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';

export type { Sakspakke };

/** Hvorfor brevet ikke ble tatt tilbake. */
interface IkkeTattTilbake {
  melding: { tekst: string; art: 'endret' | 'feil' };
  /** Godkjenneren kom først, så saken har et nytt brev (D-11). */
  erSendt: boolean;
}

export type Saksgodkjenning = ReturnType<typeof lagSaksgodkjenning>;

export function lagSaksgodkjenning({ prosjektId, sakId }: { prosjektId: string; sakId: string }) {
  let pakker = $state.raw<Sakspakke[] | null>(null);
  let feilet = $state(false);
  let hentinger = 0;

  /** `false` når pakkene ikke kunne hentes. De fra hentingen før står da. */
  async function hent(): Promise<boolean> {
    const nr = ++hentinger;
    try {
      const { godkjenninger } = await hentSakspakkene(prosjektId, sakId);
      if (nr === hentinger) [pakker, feilet] = [godkjenninger, false];
      return true;
    } catch {
      if (nr === hentinger) feilet = true;
      return false;
    }
  }

  /** Tar brevet tilbake og henter pakkene på nytt. `null` når det er tatt tilbake, også av en kollega. */
  async function taTilbake(pakkeId: string): Promise<IkkeTattTilbake | null> {
    let feil: unknown;
    try {
      await trekkBrevet(prosjektId, sakId, pakkeId);
      await hent();
      return null;
    } catch (e) {
      feil = e;
    }
    const naa = (await hent()) ? pakker?.find((p) => p.pakke_id === pakkeId)?.handling : null;
    if (naa?.handling === 'trukket') return null;
    if (naa?.handling === 'godkjent')
      return {
        melding: { tekst: T.altSendt(naa.av, naa.tidspunkt), art: 'endret' },
        erSendt: true,
      };
    if (naa) return { melding: { tekst: T.altBehandlet, art: 'endret' }, erSendt: false };
    const tekst = erUsikkertUtfall(feil)
      ? T.trekkUkjent
      : `${T.ikkeTattTilbake} ${feil instanceof ApiError ? feil.message : ''}`.trim();
    return { melding: { tekst, art: 'feil' }, erSendt: false };
  }

  return {
    /** Den nyeste først, eller `null` før de er hentet. */
    get pakker() {
      return pakker;
    },
    get feilet() {
      return feilet;
    },
    hent,
    grunnlaget: (kropp: Pick<Framlegging, 'expected_version' | 'kommando'>) =>
      hentFramleggingsgrunnlaget(prosjektId, sakId, kropp),
    leggFram: (kropp: Framlegging) => leggFramBrevet(prosjektId, sakId, kropp),
    taTilbake,
    /** Stedet for `brevlenken`. */
    lenken: (pakkeId: string) => ({ prosjekt_id: prosjektId, sak_id: sakId, pakke_id: pakkeId }),
  };
}
