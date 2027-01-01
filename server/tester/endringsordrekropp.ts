/**
 * Kroppen til `POST /api/kjerne/endringsordrer` med brevet byggherren har sett, regnet av kjernen som i
 * nettleseren (MM-U58). Brukes av prøvene der en endringsordre omfatter eller erstatter noe i en annen sak.
 */

import { randomUUID } from 'node:crypto';
import type { LestAnnenSak } from '../../kjerne/kommandoer/bestridelse.ts';
import { utstedelse } from '../../kjerne/kommandoer/endringsordre.ts';
import { forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import { ENDRINGSORDRE } from '../../kjerne/typer.ts';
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
