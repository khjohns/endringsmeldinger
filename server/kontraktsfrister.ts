/**
 * Fristtabellen fra kontrakten og satsene for dagmulkten (GFK-U29), i
 * `database/migrasjoner/20261222180000_dagmulkt_for_kontrakten.sql`. Driften registrerer
 * dem med `kontraktsfrister` i `server/driftsskript.ts`. Begge parter og
 * leserollen leser dem (GFK-U23) med `lesKontraktsfrister` inne i `transaksjon`.
 * Satsen i kroner regnes her, ikke i kjernen.
 */
import { beloep, tilTall } from '../kjerne/regler/beloep.ts';
import { fristtabellsvaret, type FristIKontrakten } from '../kjerne/spor/frist/visning.ts';
import { sesjonskontekst } from './autorisasjon.ts';
import { tall, transaksjon, type Foresp } from './datalag.ts';
import { lesForlengelsene } from './forlengelser.ts';
import type { Avhengigheter, Prosjektforespoersel, Rute, Svar } from './rutetyper.ts';

/** Typen avgjør satsen for fristen: § 40.3 a eller § 40.3 b (GFK-U29 punkt 4). */
export const FRISTTYPER = ['overtakelsesfrist', 'delfrist'] as const;
export type Fristtype = (typeof FRISTTYPER)[number];

/**
 * Satsen for en type frist, slik driften har registrert den for kontrakten. Promillen er av
 * kontraktssummen for en overtakelsesfrist og av verdien av delen for en delfrist. Beløp i kroner.
 */
export type Dagmulktsats = { promille: number; minstebeloep: number } | { beloepPerDag: number };

/** Det promillen er av for hver type frist (GFK-U29 punkt 4). */
export const SATSGRUNNLAG: Record<Fristtype, string> = {
  overtakelsesfrist: 'kontraktssummen',
  delfrist: 'verdien av delen',
};

/** Satsene for kontrakten. `null` er en sats som ikke er registrert. */
export type Dagmulktsatser = Record<Fristtype, Dagmulktsats | null>;

/** Fristen fra kontrakten (`FristIKontrakten`) med dagmulkten. */
export interface Kontraktsfrist extends FristIKontrakten {
  fristtype: Fristtype;
  /** Kroner, eller `null` når den ikke er registrert eller fristen ikke er en dagmulktbelagt delfrist. */
  delensVerdi: number | null;
  /**
   * Dagmulkten i kroner per dag, eller `null` når den ikke kan regnes: fristen er ikke
   * dagmulktbelagt (GFK-U20), satsen for typen mangler, eller satsen er en promille og
   * kontraktssummen eller verdien av delen mangler (GFK-U3).
   */
  sats: number | null;
}

export interface Fristtabell {
  /** Kroner, eller `null` når den ikke er registrert. */
  kontraktssum: number | null;
  satser: Dagmulktsatser;
  frister: Kontraktsfrist[];
}

/**
 * Promillen av grunnlaget i kroner, avrundet til nærmeste øre, halve øre opp. Grunnlaget
 * leses i øre som reglene leser beløp (`beloep`); promillen har høyst fire desimaler.
 */
function promilleAv(grunnlag: number, promille: number): number {
  const teller = beloep(grunnlag)! * BigInt(Math.round(promille * 10_000));
  const nevner = 10_000_000n;
  return tilTall((teller * 2n + nevner) / (nevner * 2n));
}

/** Satsene når ikke annet er avtalt (GFK-U29 punkt 4), som driften registrerer uttrykkelig. */
export const STANDARDSATSER = {
  overtakelsesfrist: { promille: 1, minstebeloep: 3000 },
  delfrist: { promille: 1, minstebeloep: 1500 },
} as const satisfies Dagmulktsatser;

/**
 * Dagmulkten per dag, eller `null` når den ikke kan regnes. `grunnlag` er kontraktssummen for en
 * overtakelsesfrist og verdien av delen for en delfrist.
 */
export function regnSats(sats: Dagmulktsats, grunnlag: number | null): number | null {
  if ('beloepPerDag' in sats) return sats.beloepPerDag;
  if (grunnlag === null) return null;
  return Math.max(promilleAv(grunnlag, sats.promille), sats.minstebeloep);
}

export interface Fristrad {
  frist_id: number;
  nummer: string | null;
  navn: string;
  dato: string;
  fristtype: Fristtype;
  dagmulktbelagt: boolean;
  delens_verdi: unknown;
}

export interface Satsrad {
  fristtype: Fristtype;
  promille: unknown;
  minstebeloep: unknown;
  beloep_per_dag: unknown;
}

function dagmulktsatser(rader: readonly Satsrad[]): Dagmulktsatser {
  const satser: Dagmulktsatser = { overtakelsesfrist: null, delfrist: null };
  for (const rad of rader) {
    const beloepPerDag = tall(rad.beloep_per_dag);
    satser[rad.fristtype] =
      beloepPerDag !== null
        ? { beloepPerDag }
        : { promille: tall(rad.promille)!, minstebeloep: tall(rad.minstebeloep)! };
  }
  return satser;
}

/** Radsettene fra prosedyrene: kontraktssummen, satsene og fristene. */
export type Radsett = [{ kontraktssum: unknown }[], Satsrad[], Fristrad[]];

/** Fristtabellen av radsettene fra `koe_api.kontraktsfrister` eller `koe_drift.kontraktsfrister`. */
export function fristtabell([sum, satsrader, rader]: Radsett): Fristtabell {
  const kontraktssum = sum.length ? tall(sum[0]!.kontraktssum) : null;
  const satser = dagmulktsatser(satsrader);
  return {
    kontraktssum,
    satser,
    frister: rader.map((rad) => {
      const delensVerdi = tall(rad.delens_verdi);
      const sats = rad.dagmulktbelagt ? satser[rad.fristtype] : null;
      return {
        fristId: rad.frist_id,
        nummer: rad.nummer,
        navn: rad.navn,
        dato: rad.dato,
        fristtype: rad.fristtype,
        dagmulktbelagt: rad.dagmulktbelagt,
        delensVerdi,
        sats: sats && regnSats(sats, rad.fristtype === 'delfrist' ? delensVerdi : kontraktssum),
      };
    }),
  };
}

/**
 * Fristtabellen i prosjektet i konteksten. Tom for den som ikke kan lese saker i
 * prosjektet (`koe_sikkerhet.medlem`).
 */
export async function lesKontraktsfrister(foresp: Foresp): Promise<Fristtabell> {
  const r = await foresp().execute('koe_api.kontraktsfrister');
  return fristtabell(r.recordsets as unknown as Radsett);
}

async function fristtabellsvar(
  { bruker, prosjekt, side }: Prosjektforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const linjer = await transaksjon(
    avh.datalag,
    sesjonskontekst(bruker.id, prosjekt.prosjektId, side),
    async (foresp) =>
      fristtabellsvaret(
        (await lesKontraktsfrister(foresp)).frister,
        await lesForlengelsene(foresp, avh.kjerne)
      )
  );
  return [200, { success: true, ...linjer }];
}

/**
 * Fristtabellen for prosjektet med forlengelsene i sakene, for begge parter og leserollen
 * (GFK-U25, DL-U15, KA-U77).
 */
export const KONTRAKTSFRISTRUTER: readonly Rute[] = [
  {
    metode: 'GET',
    sti: /^\/api\/projects\/([^/]+)\/kontraktsfrister$/,
    eksempel: (p) => `/api/projects/${p}/kontraktsfrister`,
    tilgang: {
      prosjektrolle: 'viewer',
      utenSak:
        'Fristtabellen fra kontrakten med dagene i sakene i prosjektet som forlenger fristene; den gjelder prosjektet, ikke én sak. Sakene leses under lesefilteret, som sakslisten.',
      kontraktsrolle: 'lesing',
    },
    behandle: fristtabellsvar,
  },
];
