/**
 * Brevene som venter på godkjenning fra den innloggede, i alle prosjektene, det eldste først. Delt av
 * topplinja, køen og brevet (U-1 i BF-56). Rotlayouten henter dem etter innloggingen og hver
 * navigering, så `koen` er `null` på sider uten innlogging, og topplinja har da ingen lenke.
 */
import { hentKoen, type Koen } from '#lib/api/godkjenning.ts';

let koen = $state.raw<Koen | null>(null);
let feil = $state<unknown>(null);
let innlogget = $state(false);
let hentinger = 0;

export const tilGodkjenning = {
  get koen() {
    return koen;
  },
  /** Feilen fra siste henting. `koen` har da brevene fra hentingen før. */
  get feil() {
    return feil;
  },
  get innlogget() {
    return innlogget;
  },
};

export async function hentTilGodkjenning(): Promise<void> {
  innlogget = true;
  const nr = ++hentinger;
  try {
    const svar = await hentKoen();
    if (nr === hentinger) [koen, feil] = [svar, null];
  } catch (e) {
    if (nr === hentinger) feil = e;
  }
}

/** Køen til en annen bruker blir ikke stående. */
export function glemTilGodkjenning(): void {
  hentinger++;
  [koen, feil, innlogget] = [null, null, false];
}
