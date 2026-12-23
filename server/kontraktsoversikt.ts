/**
 * Alle kontraktene med prosjektet, det som er registrert, det som mangler, og antallet
 * saker, for driften (G-3 i BF-54, #3246). Bare `koe_driftsrolle` kan kjøre prosedyren.
 */
import { utenKontekst, type Pool } from './datalag.ts';
import { fristtabell, type Fristrad, type Fristtabell, type Satsrad } from './kontraktsfrister.ts';
import type { Kontraktsparter, Kontraktsteam } from './registrering.ts';

export type Oekonomistatus = 'aktiv' | 'parkert' | 'sperret' | 'avsluttet';

/** Det kontrakten ikke kan brukes uten. En tom liste er «Klar til bruk» (U-1). */
export type Mangel =
  | 'parter'
  | 'catenda_prosjekt'
  | 'board'
  | 'mappe'
  | 'team_for_byggherren'
  | 'team_for_totalentreprenoeren'
  | 'webhooker';

/** Det kontrakten kan brukes uten, men som siden for kontrakten nevner (U-3). */
export type Uregistrert =
  | 'kontraktssum'
  | 'frister'
  | 'byggherrens_representant'
  | 'totalentreprenoerens_representant'
  | 'websak_saksnummer';

type Partsfelt =
  | 'byggherre_navn'
  | 'totalentreprenor_navn'
  | 'kontraktsforkortelse'
  | 'kontraktsnavn'
  | 'websak_saksnummer'
  | 'byggherre_representant_navn'
  | 'totalentreprenor_representant_navn';

/** Feltene om partene er `null` når partene ikke er registrert. */
type Partene = { [F in Partsfelt]: Kontraktsparter[F] | null };

interface Kontraktrad extends Partene {
  prosjekt: string;
  navn: string;
  aktiv: boolean;
  samleprosjekt: string | null;
  samleprosjekt_nummer: string | null;
  samleprosjekt_navn: string | null;
  samleprosjekt_prosjekttype: string | null;
  samleprosjekt_adresse: string | null;
  samleprosjekt_websak_saksnummer: string | null;
  samleprosjekt_oekonomi_status: Oekonomistatus | null;
  oekonomi_status_ved_registrering: Oekonomistatus | null;
  catenda_prosjekt: string | null;
  bibliotek: string | null;
  mappe: string | null;
  board: string | null;
  webhooker_i_orden: boolean | null;
  webhooker_kontrollert: Date | null;
  kontraktssum: unknown;
  antall_saker: number;
  har_brev: boolean;
}

export interface Kontrakt {
  prosjekt: string;
  /** Navnet i brevene. */
  navn: string;
  /** Usann når kontrakten eller koblingen til Catenda er gjort inaktiv. */
  aktiv: boolean;
  samleprosjekt: {
    id: string;
    nummer: string | null;
    navn: string | null;
    prosjekttype: string | null;
    adresse: string | null;
    websakSaksnummer: string | null;
    oekonomistatus: Oekonomistatus | null;
  } | null;
  oekonomistatusVedRegistrering: Oekonomistatus | null;
  byggherre: string | null;
  totalentreprenoer: string | null;
  kontraktsforkortelse: string | null;
  kontraktsnavn: string | null;
  websakSaksnummer: string | null;
  catendaProsjekt: string | null;
  bibliotek: string | null;
  mappe: string | null;
  board: string | null;
  /**
   * Når webhookene i Catenda-prosjektet sist ble lest, eller `null`. Mangelen `webhooker` gjelder
   * da; Catenda kan ha slått dem av etterpå (`kontrollerWebhooker`).
   */
  webhookerKontrollert: Date | null;
  team: Kontraktsteam[];
  fristtabell: Fristtabell;
  antallSaker: number;
  /** Kontrakten har et sendt brev, så kontraktsforkortelsen er låst (LV-U113). */
  harBrev: boolean;
  mangler: Mangel[];
  uregistrert: Uregistrert[];
}

const navnPaa = <T extends string>(...par: [T, boolean][]): T[] =>
  par.filter(([, mangler]) => mangler).map(([navn]) => navn);

function kontrakt(
  k: Kontraktrad,
  team: Kontraktsteam[],
  frister: Fristrad[],
  satser: Satsrad[]
): Kontrakt {
  const tabell = fristtabell([[{ kontraktssum: k.kontraktssum }], satser, frister]);
  const utenTeam = (side: Kontraktsteam['contract_role']) =>
    !team.some((t) => t.contract_role === side);
  return {
    prosjekt: k.prosjekt,
    navn: k.navn,
    aktiv: k.aktiv,
    samleprosjekt:
      k.samleprosjekt === null
        ? null
        : {
            id: k.samleprosjekt,
            nummer: k.samleprosjekt_nummer,
            navn: k.samleprosjekt_navn,
            prosjekttype: k.samleprosjekt_prosjekttype,
            adresse: k.samleprosjekt_adresse,
            websakSaksnummer: k.samleprosjekt_websak_saksnummer,
            oekonomistatus: k.samleprosjekt_oekonomi_status,
          },
    oekonomistatusVedRegistrering: k.oekonomi_status_ved_registrering,
    byggherre: k.byggherre_navn,
    totalentreprenoer: k.totalentreprenor_navn,
    kontraktsforkortelse: k.kontraktsforkortelse,
    kontraktsnavn: k.kontraktsnavn,
    websakSaksnummer: k.websak_saksnummer,
    catendaProsjekt: k.catenda_prosjekt,
    bibliotek: k.bibliotek,
    mappe: k.mappe,
    board: k.board,
    webhookerKontrollert: k.webhooker_kontrollert,
    team,
    fristtabell: tabell,
    antallSaker: k.antall_saker,
    harBrev: k.har_brev,
    mangler: navnPaa<Mangel>(
      ['parter', k.kontraktsforkortelse === null],
      ['catenda_prosjekt', k.catenda_prosjekt === null],
      ['board', k.board === null],
      ['mappe', k.mappe === null],
      ['team_for_byggherren', utenTeam('BH')],
      ['team_for_totalentreprenoeren', utenTeam('TE')],
      ['webhooker', !k.webhooker_i_orden]
    ),
    uregistrert: navnPaa<Uregistrert>(
      ['kontraktssum', tabell.kontraktssum === null],
      ['frister', tabell.frister.length === 0],
      ['byggherrens_representant', k.byggherre_representant_navn === null],
      ['totalentreprenoerens_representant', k.totalentreprenor_representant_navn === null],
      ['websak_saksnummer', k.websak_saksnummer === null]
    ),
  };
}

export async function lesKontraktsoversikt(pool: Pool): Promise<Kontrakt[]> {
  const svar = await utenKontekst(pool).execute('koe_drift.kontraktsoversikt');
  const [kontrakter, team, frister, satser] = svar.recordsets as unknown as [
    Kontraktrad[],
    ({ prosjekt: string } & Kontraktsteam)[],
    ({ prosjekt: string } & Fristrad)[],
    ({ prosjekt: string } & Satsrad)[],
  ];
  return kontrakter.map((k) =>
    kontrakt(
      k,
      team
        .filter((t) => t.prosjekt === k.prosjekt)
        .map(({ team_id, contract_role }) => ({ team_id, contract_role })),
      frister.filter((f) => f.prosjekt === k.prosjekt),
      satser.filter((s) => s.prosjekt === k.prosjekt)
    )
  );
}
