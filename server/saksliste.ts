/**
 * Sakslisten i prosjektet (#1022): sakene TS-kjernen har skrevet, med krav, svar og
 * enighet per spor regnet av kjernen ved lesing (MM-U28 (opphevet av MM-U37)) og det som foreligger
 * (MM-U29 (opphevet av MM-U40)). Saken har ingen samlet status, bare en betegnelse i de fire tilfellene
 * i MM-U22. Ingenting i lista er lagret som oppsummering (CLAUDE.md, «Kontrakten
 * først»). Feltnavnene er kontrakter (B-17); betydningen står i domenetabellen.
 */

import type { Journalrad } from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { sakslinjen, type Sakslinje } from '../kjerne/utledning/visning.ts';
import type { Avhengigheter, Prosjektforespoersel, Rute, Svar } from './rutetyper.ts';
import { sesjonskontekst } from './autorisasjon.ts';
import { transaksjon, type Foresp, type Kontekst, type Pool } from './datalag.ts';
import { journalrad, skrevetAvKjernen, type LagretRad } from './lager.ts';

interface Listerad extends LagretRad {
  sakstype: string;
  opprettet: Date;
  kode: 'koe' | 'eo' | null;
  loepenummer: number | null;
}

export interface LestSak {
  sakId: string;
  sakstype: string;
  opprettet: string;
  /** Sakens kode og løpenummer fra `koe.sak_kode`, eller `null` før sakens første brev fra løsningen (LV-U47). */
  sakskode: { kode: 'koe' | 'eo'; loepenummer: number } | null;
  journal: Journalrad[];
}

/**
 * Sakene i prosjektet i konteksten, med journalen, fra `koe_api.saksliste`.
 * Radsikkerheten avgrenser til prosjektet. En sak TS-kjernen ikke har skrevet,
 * er ikke med, som i `lesSaken`.
 */
export async function lesSakslisten(pool: Pool, kontekst: Kontekst): Promise<LestSak[]> {
  return transaksjon(pool, kontekst, lesSakene);
}

/** Det samme som `lesSakslisten`, i en transaksjon som alt har konteksten. */
async function lesSakene(foresp: Foresp): Promise<LestSak[]> {
  return (await lesAlleSakene(foresp)).filter((s) => skrevetAvKjernen(s.journal));
}

/** Sakene i prosjektet i konteksten, også de TS-kjernen ikke har skrevet. */
export async function lesAlleSakene(foresp: Foresp): Promise<LestSak[]> {
  const rader = (await foresp().execute<Listerad>('koe_api.saksliste')).recordset;
  const saker = new Map<string, LestSak>();
  for (const r of rader) {
    let sak = saker.get(r.sak_id);
    if (!sak) {
      sak = {
        sakId: r.sak_id,
        sakstype: r.sakstype,
        opprettet: r.opprettet.toISOString(),
        sakskode:
          r.kode !== null && r.loepenummer !== null
            ? { kode: r.kode, loepenummer: r.loepenummer }
            : null,
        journal: [],
      };
      saker.set(r.sak_id, sak);
    }
    sak.journal.push(journalrad(r));
  }
  return [...saker.values()];
}

/**
 * Linja i lista: linja kjernen gir, og EO-saken KOE-saken inngår i (`inngaar_i_endringsordre`,
 * EO-sakens `sak_id`), lest av henvisningsraden i utledningen. Lista viser merket «Inngår i EO-‹kode›»
 * med koden til EO-linja i samme liste (EO-U13, oppdragsgiver 17.12 i #3000).
 */
export type Listelinje = Sakslinje & { inngaar_i_endringsordre: string | null };

/** Linja for saken: feltene fra lagringen og resten fra utledningen (`sakslinjen`). */
export function sakslinje(sak: LestSak, kjerne: Kjerne): Listelinje {
  const u = utledJournal(sak.journal, kjerne);
  return {
    sak_id: sak.sakId,
    sakstype: sak.sakstype,
    opprettet: sak.opprettet,
    kode: sak.sakskode?.kode ?? null,
    loepenummer: sak.sakskode?.loepenummer ?? null,
    siste_hendelse: sak.journal.at(-1)!.tidsstempel,
    ...sakslinjen(u),
    inngaar_i_endringsordre: u.inngaarIEndringsordre?.sak ?? null,
  };
}

async function sakslisten(
  { bruker, prosjekt, side }: Prosjektforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const saker = await lesSakslisten(
    avh.datalag,
    sesjonskontekst(bruker.id, prosjekt.prosjektId, side)
  );
  const linjer = saker.map((s) => sakslinje(s, avh.kjerne));
  return [
    200,
    {
      success: true,
      part: side?.rolle ?? null,
      saker: linjer,
    },
  ];
}

export const SAKSLISTERUTER: readonly Rute[] = [
  {
    metode: 'GET',
    sti: /^\/api\/projects\/([^/]+)\/saker$/,
    eksempel: (p) => `/api/projects/${p}/saker`,
    tilgang: {
      prosjektrolle: 'viewer',
      utenSak: 'Lista over sakene i prosjektet; den gjelder prosjektet, ikke én sak.',
      kontraktsrolle: 'lesing',
    },
    behandle: sakslisten,
  },
];
