/**
 * Hvorfor svaret som venter på godkjenning, ikke kan sendes slik det er (GFK-U7, GFK-U40). Serveren
 * avviser det samme. Brevet som ble lagt fram, kan leses likevel (GFK-U48).
 */
import type { Sakspakke } from '#lib/api/godkjenning.ts';
import { sammeTekst } from '#lib/kontroll/brevtilgodkjenning.ts';
import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
import { brevfeltene, harTekst, type Brev } from '#lib/kjernesak/brevtekst.ts';
import { brevaarsak, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';

/**
 * Det som er skjedd, i én setning eller to, eller `null` når svaret kan sendes. `naa` er brevet
 * kjernen lager for svaret i saken nå.
 */
export function hindringen(
  p: Pick<Sakspakke, 'handling' | 'kravendring' | 'brev' | 'saksbehandler'>,
  naa: Brev | { programfeil: string } | null
): string | null {
  if (p.handling || !p.brev) return null;
  if (p.kravendring) return T.kravendring(p.kravendring, p.saksbehandler);
  if (harTekst(naa))
    return sammeTekst(p.brev, brevfeltene(naa)) ? null : T.tekstendring(p.saksbehandler);
  return brevaarsak(naa, T.endretEtter(p.saksbehandler));
}

/** Hindringen for pakken i saken, for kortet på siden for saken. */
export const hindringenISaken = (kjernesak: Kjernesakkontekst, p: Sakspakke): string | null =>
  p.handling
    ? null
    : hindringen(
        p,
        kjernesak.tilGodkjenning(p.kommando, {
          utarbeidetAv: { navn: p.saksbehandler, stilling: null },
          stilling: null,
          godkjenner: p.godkjenner,
        })
      );
