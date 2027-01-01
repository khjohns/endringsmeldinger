/**
 * Kroppen til `POST /api/kjerne/endringsordrer` med brevet byggherren har sett, regnet av kjernen som i
 * nettleseren (MM-U58). Brukes av prøvene der en endringsordre omfatter eller erstatter noe i en annen sak.
 */

import { randomUUID } from 'node:crypto';
import { lesJournal } from '../../kjerne/format/leser.ts';
import type { LestAnnenSak, LestEndringsordre } from '../../kjerne/kommandoer/bestridelse.ts';
import { utstedelse } from '../../kjerne/kommandoer/endringsordre.ts';
import { forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import { ENDRINGSORDRE, type Journalrad } from '../../kjerne/typer.ts';
import { bestridelseneIEndringsordren } from '../../kjerne/utledning/endringsordre.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../autorisasjon.ts';
import { lesNesteSakskode } from '../kommandoer.ts';
import { lesSaken } from '../lager.ts';
import type { Oppsett } from './testbase.ts';

/** Sakene med koden de har, lest som byggherren. */
export async function lesSakene(
  o: Oppsett,
  sakene: Iterable<string>
): Promise<Map<string, LestAnnenSak>> {
  const lest = new Map<string, LestAnnenSak>();
  for (const id of sakene) {
    const { journal, sakskode } = await lesSaken(o.datalag.kjoeretid.pool, somByggherren(o), id, {
      merking: true,
    });
    lest.set(id, { journal, sakskode });
  }
  return lest;
}

/**
 * EO-saken saken med `journal` bestrider noe i, med de andre KOE-sakene som har bestridt noe i den, som
 * skjemaet leser den (`lesEndringsordrenSakenBestrider`), ellers `undefined`.
 */
export async function endringsordrenSakenBestrider(
  o: Oppsett,
  sakId: string,
  journal: Journalrad[]
): Promise<LestEndringsordre | undefined> {
  const eo = utledJournal(journal, KJERNE).bestridelsen?.endringsordre;
  const lest = eo && (await lesSakene(o, [eo])).get(eo);
  if (!lest) return undefined;
  const andre = bestridelseneIEndringsordren(lesJournal(lest.journal, KJERNE.leserformat))
    .map((b) => b.sak)
    .filter((id) => id !== sakId);
  return {
    sakId: eo,
    sakskode: lest.sakskode!,
    journal: lest.journal,
    saker: await lesSakene(o, new Set(andre)),
  };
}

export const somByggherren = (o: Oppsett) => ({
  aktor: o.bh.id,
  prosjekt: o.prosjekt.id,
  side: 'BH' as const,
  team: catendaId(o.prosjekt.bhTeam)!,
});

export async function endringsordrekroppen(
  o: Oppsett,
  sakene: string[],
  mer: Record<string, unknown> = {}
) {
  const sakId = randomUUID();
  const omfattet = await lesSakene(o, sakene);
  const bestridt = [...omfattet.values()].flatMap(({ journal }) => {
    const eo = utledJournal(journal, KJERNE).bestridelsen?.endringsordre;
    return eo ? [eo] : [];
  });
  const neste = await lesNesteSakskode(
    o.datalag.kjoeretid.pool,
    somByggherren(o),
    sakId,
    ENDRINGSORDRE
  );
  const kommando = {
    type: 'utstede_endringsordre',
    sakstittel: 'Flytting av teknisk rom',
    omfatter: sakene,
    beskrivelse: 'Teknisk rom flyttes fra plan U1 til plan 2.',
    ...mer,
  };
  const vist = utstedelse(
    kommando,
    {
      sakId,
      aktoerId: o.bh.id,
      part: 'BH',
      teamId: null,
      sakskode: { kode: neste.kode, loepenummer: neste.loepenummer },
      kontraktsforkortelse: neste.kontraktsforkortelse,
      brevhode: neste.brevhode,
      kontraktsfrister: [],
      endringsordren: undefined,
      tidspunkt: () => new Date(),
      nyId: randomUUID,
    },
    omfattet,
    KJERNE,
    { sendes: false, endringsordrene: await lesSakene(o, new Set(bestridt)) }
  );
  if (!vist.godtatt) throw new Error(vist.avvisning.melding);
  return {
    kommando_id: randomUUID(),
    ny_sak_id: sakId,
    kommando: { ...kommando, ...forhaandsvistBrev(vist.brev) },
    versjoner: sakene.map((id) => ({
      sak_id: id,
      versjon: omfattet.get(id)!.journal.at(-1)!.versjon,
    })),
  };
}
