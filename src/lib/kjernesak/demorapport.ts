/**
 * Eksempelprosjektet i demoruta for rapporten (BF-53, #3101): journalene til sakene i prosjektet, som
 * `kjerne/tester/rapportprosjekt.ts` skriver. Rapporten regnes av dem i nettleseren med den samme
 * beregningen som på serveren, og sakene åpnes som i et forløp med flere saker.
 */

import rapportprosjekt from '../../../docs/domenetabell/brukerforlop/rapportprosjekt.json';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import type { Rapportsvaret } from '#lib/kontroll/rapport.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Sakskode } from '#kjerne/typer.ts';
import { DEMOMERKING, medGjeldendeRegelversjon, type Startjournal } from './demosak';

export const RAPPORTPROSJEKTET = medGjeldendeRegelversjon(
  rapportprosjekt as unknown as { prosjektet: Startjournal }
).prosjektet;

/** Prosjektet slik det står i rapporten. */
export const RAPPORTPUNKTET = RAPPORTPROSJEKTET.kontrollpunkter[0]!;

export function demorapporten(): Rapportsvaret {
  const { journal, saker = [] } = RAPPORTPROSJEKTET;
  const egen = {
    sakId: journal[0]!.sak_id,
    sakskode: DEMOMERKING.sakskode as Sakskode,
    journal,
  };
  return rapportsvaret(
    [egen, ...saker].map((s) => ({ ...s, opprettet: s.journal[0]!.tidsstempel })),
    new Date(RAPPORTPUNKTET.klokke!),
    KJERNE
  );
}
