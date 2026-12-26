/**
 * Veien journalen går i testene. Kjernen har bare banen i minnet; banen
 * gjennom `koe.hendelse` i testbasen står i `sprakprove/kjernelagring/`, fordi den
 * trenger serverens lager og SQL Server.
 */

import type { Brevhode, Journalrad, Part, Sakskode } from '../typer.ts';
import type { Kommando } from '../kommandoer/kommando.ts';
import type { Kontekst } from '../kommandoer/skriving.ts';
import { tilfeldigeIder, type NyId } from './testmiljoe.ts';

export interface Bane {
  sakId: string;
  aktor(part: Part): string;
  /** Koden serveren har gitt saken. Uten den skriver kjøreren som i sak KOE-17. */
  sakskode?: Sakskode;
  /**
   * Brevhodet serveren lager brevet med for hver part (LV-U88), som skjemaet får med saken. Uten
   * det lager kjøreren brevet uten brevhode, og en server med prosjektnavn avviser det (MM-U58).
   */
  brevhode?: Partial<Record<Part, Brevhode | null>>;
  /**
   * Godkjenneren i brevhodet og begge underskriverne, når byggherrens svar er sendt gjennom
   * godkjenningen (GFK-U34 punkt 6). Uten feltet lager kjøreren svaret som et brev uten den.
   */
  godkjent?: Pick<Kontekst, 'brevhode' | 'godkjenning'>;
  journal(): Promise<Journalrad[]>;
  /** Legg hendelsene til etter `forventet`; versjonskonflikt ellers (`expected_version`). */
  skriv(hendelser: Journalrad[], forventet: number): Promise<void>;
  /**
   * Sender kommandoen til en server som vurderer og skriver den selv, og gir radene den
   * skrev. Uten den vurderer kjøreren kommandoen med kjernen og skriver radene med `skriv`.
   */
  kommando?(kommando: Kommando, part: Part, forventet: number): Promise<Journalrad[]>;
}

export class Versjonskonflikt extends Error {
  constructor(forventet: number, faktisk: number) {
    super(`Saken har versjon ${faktisk}, ikke ${forventet}`);
  }
}

/**
 * En sak i minnet med `sak_opprettet`. Saks-ID-en og ID-en til opprettelsen tas fra
 * `nyId`, i den rekkefølgen, og opprettelsen har tidsstempelet `opprettet`. Med `tom` har saken
 * ingen rader, som en EO-sak før utstedelsen skriver `sak_opprettet` (EO-U49 punkt 1).
 */
export function minnebane({
  nyId = tilfeldigeIder,
  opprettet = '2026-10-09T08:00:00.000Z',
  sakstittel = 'Målmodellen',
  sakskode,
  tom = false,
}: {
  nyId?: NyId;
  opprettet?: string;
  sakstittel?: string;
  sakskode?: Sakskode;
  tom?: boolean;
} = {}): Bane {
  const sakId = nyId();
  const rader: Journalrad[] = tom
    ? []
    : [
        {
          event_id: nyId(),
          sak_id: sakId,
          event_type: 'sak_opprettet',
          versjon: 1,
          tidsstempel: opprettet,
          aktor_id: 'te',
          aktor_rolle: 'TE',
          aktor_team_id: null,
          refererer_til_event_id: null,
          format: 1,
          data: { sakstittel, sakstype: 'krav_om_endringsordre' },
        },
      ];
  return {
    sakId,
    ...(sakskode ? { sakskode } : {}),
    aktor: (part) => part.toLowerCase(),
    journal: async () => structuredClone(rader),
    async skriv(hendelser, forventet) {
      const naa = rader.at(-1)?.versjon ?? 0;
      if (naa !== forventet) throw new Versjonskonflikt(forventet, naa);
      hendelser.forEach((h, i) =>
        rader.push(structuredClone({ ...h, versjon: forventet + i + 1 }))
      );
    },
  };
}
