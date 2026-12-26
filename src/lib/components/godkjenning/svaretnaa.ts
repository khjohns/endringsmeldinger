/**
 * Svaret som venter på godkjenning, mot saken slik den er nå: om det kan sendes (GFK-U7), og hva som er
 * endret i brevet siden det ble lagt fram (GFK-U49). Serveren avviser det som ikke kan sendes. Brevet som ble lagt
 * fram, kan leses likevel (GFK-U48).
 */
import type { Sakspakke } from '#lib/api/godkjenning.ts';
import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
import { brevAvFeltene, harTekst, type Brev, type BrevMedTekst } from '#lib/kjernesak/brevtekst.ts';
import { brevaarsak, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';

/** Avsnittene som bare står i brevet som ble lagt fram, og de som bare står i brevet nå. */
export interface Tekstendring {
  foer: string[];
  naa: string[];
}

export interface SvaretNaa {
  /** Hvorfor svaret ikke kan sendes, eller `null`. */
  hindring: string | null;
  /** `null` når teksten er den samme, eller svaret ikke kan sendes. */
  tekstendring: Tekstendring | null;
}

const avsnittene = (b: BrevMedTekst): string[] => [
  ...(b.brevtittel ? [b.brevtittel] : []),
  ...b.deresRef.map(T.deresRef),
  ...b.avsnitt.flatMap((a) => [...a.laast.split('\n\n'), ...(a.ledetekst ? [a.ledetekst] : [])]),
];

/** Avsnittene i `a` som ikke står i `b`, også når det samme avsnittet står flere ganger. */
function bareI(a: readonly string[], b: readonly string[]): string[] {
  const igjen = [...b];
  return a.filter((t) => {
    const plass = igjen.indexOf(t);
    if (plass >= 0) igjen.splice(plass, 1);
    return plass < 0;
  });
}

function tekstendringen(lagtFram: BrevMedTekst, naa: BrevMedTekst): Tekstendring | null {
  const [a, b] = [avsnittene(lagtFram), avsnittene(naa)];
  const endring = { foer: bareI(a, b), naa: bareI(b, a) };
  return endring.foer.length || endring.naa.length ? endring : null;
}

/** `naa` er brevet kjernen lager for svaret i saken nå. */
export function svaretNaa(
  p: Pick<Sakspakke, 'handling' | 'kravendring' | 'brev' | 'saksbehandler'>,
  naa: Brev | { programfeil: string } | null
): SvaretNaa {
  if (p.handling || !p.brev) return { hindring: null, tekstendring: null };
  if (p.kravendring)
    return { hindring: T.kravendring(p.kravendring, p.saksbehandler), tekstendring: null };
  return harTekst(naa)
    ? { hindring: null, tekstendring: tekstendringen(brevAvFeltene(p.brev), naa) }
    : { hindring: brevaarsak(naa, T.endretEtter(p.saksbehandler)), tekstendring: null };
}

/** Svaret i pakken mot saken, for kortet på siden for saken. */
export const svaretISaken = (kjernesak: Kjernesakkontekst, p: Sakspakke): SvaretNaa =>
  svaretNaa(
    p,
    p.handling
      ? null
      : kjernesak.tilGodkjenning(p.kommando, {
          utarbeidetAv: { navn: p.saksbehandler, stilling: null },
          stilling: null,
          godkjenner: p.godkjenner,
        })
  );
