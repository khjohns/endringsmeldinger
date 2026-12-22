/**
 * Rapporten for prosjektet (BF-53, #3099): sakene og summene fra kjernen som JSON, og de samme
 * tallene som en Excel-fil. Sakene leses som i sakslisten, under lesefilteret, og begge parter får
 * samme svar. Ingenting lagres.
 */

import type { Rapportsvaret } from '../src/lib/kontroll/rapport.ts';
import { rapportsvaret } from '../src/lib/kontroll/rapportsvaret.ts';
import { sesjonskontekst } from './autorisasjon.ts';
import { lesProsjektet } from './prosjekter.ts';
import { rapportfila } from './rapportark.ts';
import type { Avhengigheter, Prosjektforespoersel, Prosjektrute, Svar } from './rutetyper.ts';
import { lesSakslisten } from './saksliste.ts';
import { innholdsdisposisjon } from './vedlegg.ts';

async function lesRapporten(
  { bruker, prosjekt, side }: Prosjektforespoersel,
  avh: Required<Avhengigheter>
): Promise<Rapportsvaret> {
  const saker = await lesSakslisten(
    avh.datalag,
    sesjonskontekst(bruker.id, prosjekt.prosjektId, side)
  );
  return rapportsvaret(saker, avh.tidspunkt(), avh.kjerne);
}

async function visRapporten(f: Prosjektforespoersel, avh: Required<Avhengigheter>): Promise<Svar> {
  return [200, { success: true, ...(await lesRapporten(f, avh)) }];
}

async function lastNedRapporten(
  f: Prosjektforespoersel,
  avh: Required<Avhengigheter>
): Promise<Svar> {
  const rapport = await lesRapporten(f, avh);
  const prosjektet = await lesProsjektet(avh.datalag, f.bruker.id, f.prosjekt.prosjektId);
  const navn = prosjektet?.name ?? f.prosjekt.prosjektId;
  return [
    200,
    rapportfila(rapport, navn),
    {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': innholdsdisposisjon(`Rapport ${navn} ${rapport.dato}.xlsx`),
    },
  ];
}

const TILGANG: Prosjektrute['tilgang'] = {
  prosjektrolle: 'viewer',
  utenSak:
    'Rapporten over sakene i prosjektet; den gjelder prosjektet, ikke én sak. Sakene leses under lesefilteret, som sakslisten.',
  kontraktsrolle: 'lesing',
};

export const RAPPORTRUTER: readonly Prosjektrute[] = [
  {
    metode: 'GET',
    sti: /^\/api\/projects\/([^/]+)\/rapport$/,
    eksempel: (p) => `/api/projects/${p}/rapport`,
    tilgang: TILGANG,
    behandle: visRapporten,
  },
  {
    metode: 'GET',
    sti: /^\/api\/projects\/([^/]+)\/rapport\/excel$/,
    eksempel: (p) => `/api/projects/${p}/rapport/excel`,
    tilgang: TILGANG,
    behandle: lastNedRapporten,
  },
];
