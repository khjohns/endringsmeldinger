/**
 * Saken i prøven (#3498), med en journal i minnet. Steget velger hvor langt forløpet er kommet.
 * Brevene før det lages av den samme kjernen som skjemaene sender til. Ingenting sendes.
 */
import { opprettelse } from '#kjerne/kommandoer/opprettelse.ts';
import { lesSaken, type Saken } from '#kjerne/proeve/leser.ts';
import type { Kommando } from '#kjerne/proeve/kommando.ts';
import { laastTekst, vurder, type Utfall } from '#kjerne/proeve/skriving.ts';
import type { Frosset } from '#kjerne/proeve/format.ts';
import type { Journalrad, Part } from '#kjerne/typer.ts';
import { DEMOMERKING, demobrevhode } from '#lib/kjernesak/demosak.ts';

/** Datoen hvert steg i forløpet sendes. */
const DAGENE = ['2026-10-05', '2026-10-12', '2026-10-20', '2026-10-27', '2026-10-29', '2026-10-30'];

type Steg = (saken: Saken) => [Part, Record<string, unknown>];
const varselet = (saken: Saken, hjemmel: string) =>
  saken.varsler.find((v) => v.hjemmel === hjemmel)!.id;
const STEGENE: Steg[] = [
  () => [
    'TE',
    {
      type: 'send_brev',
      paaberopelse: {
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        klar_over_forholdet: '2026-10-02',
      },
      varsler: [{ hjemmel: '34.1.2' }],
      begrunnelser: {
        forhold: 'Fundamenttegningene kom tre uker etter datoen i fremdriftsplanen.',
      },
    },
  ],
  () => [
    'TE',
    {
      type: 'send_brev',
      varsler: [
        { hjemmel: '34.1.3', utgifter: 'produktivitet', klar_over_utgiftene: '2026-10-06' },
      ],
    },
  ],
  (s) => [
    'TE',
    {
      type: 'send_brev',
      krav: {
        poster: [
          {
            betegnelse: 'P1',
            beskrivelse: 'Omprosjektering av fundamentene',
            beloep: 300000,
            varsler: { '34.1.2': [varselet(s, '34.1.2')] },
          },
          {
            betegnelse: 'P2',
            beskrivelse: 'Nedsatt produktivitet i grunnarbeidene',
            beloep: 80000,
            saerskilt: 'produktivitet',
            varsler: { '34.1.2': [varselet(s, '34.1.2')], '34.1.3': [varselet(s, '34.1.3')] },
          },
        ],
      },
    },
  ],
  (s) => {
    const krav = s.stilling.vederlag.krav!;
    return [
      'BH',
      {
        type: 'send_brev',
        svar: {
          forhold: { paaberopelse: s.stilling.forhold.paaberopt!.id, resultat: 'godkjent' },
          vederlag: {
            krav: krav.id,
            varsler: [
              { varsel: varselet(s, '34.1.2'), mener: 'ingen' },
              { varsel: varselet(s, '34.1.3'), mener: 'for_sent' },
            ],
            poster: [
              { post: krav.poster[0].id, ellers: 300000 },
              { post: krav.poster[1]!.id, hvis: { '34.1.3': 50000 }, ellers: 80000 },
            ],
          },
        },
      },
    ];
  },
  () => [
    'TE',
    {
      type: 'legg_til_dokument',
      sendt: '2026-10-28',
      korrespondansetype: 'e_post',
      innhold: [{ avsender: 'TE', art: 'godtakelse', spor: 'vederlag' }],
    },
  ],
];

const SAKSTITTEL = 'Sene fundamenttegninger';

export class Proevesak {
  journal = $state.raw<Journalrad[]>([]);
  part = $state<Part>('TE');
  readonly saken = $derived(lesSaken(this.journal));
  readonly iDag = $derived(DAGENE[Math.min(this.journal.length - 1, DAGENE.length - 1)]!);
  #id = 0;

  constructor(steg: number, part: Part) {
    this.part = part;
    const opprettet = opprettelse({ type: 'opprett_sak', sakstittel: SAKSTITTEL }, 'TE');
    if (!opprettet.godtatt) throw new Error(opprettet.avvisning.melding);
    this.journal = [
      {
        event_id: this.#nyId(),
        sak_id: 'proeven',
        event_type: 'sak_opprettet',
        versjon: 1,
        tidsstempel: '2026-10-05T07:00:00Z',
        aktor_id: 'te',
        aktor_rolle: 'TE',
        aktor_team_id: null,
        refererer_til_event_id: null,
        format: opprettet.format,
        data: opprettet.data,
      },
    ];
    for (const lag of STEGENE.slice(0, steg)) {
      const [avsender, kommando] = lag(lesSaken(this.journal));
      const u = this.send(kommando as unknown as Kommando, avsender);
      if (!u.godtatt) throw new Error(u.avvisning.melding);
    }
  }

  #nyId = () => `00000000-0000-4000-8000-${String(++this.#id).padStart(12, '0')}`;
  #vurder(kommando: Kommando, part: Part, sendes: boolean): Utfall {
    const dag = this.iDag;
    return vurder(
      kommando,
      {
        sakId: 'proeven',
        aktoerId: part.toLowerCase(),
        part,
        teamId: null,
        tidspunkt: () => new Date(`${dag}T09:00:00Z`),
        nyId: this.#nyId,
        sakskode: DEMOMERKING.sakskode as never,
        kontraktsforkortelse: DEMOMERKING.kontraktsforkortelse,
        brevhode: demobrevhode(part),
      },
      this.journal,
      sendes
    );
  }
  vis = (kommando: Kommando): Utfall => this.#vurder(kommando, this.part, false);
  /** Sender det avsenderen har sett. Raden går gjennom JSON, som i basen. */
  send = (kommando: Kommando, part = this.part): Utfall => {
    const vist = this.#vurder(kommando, part, false);
    if (!vist.godtatt) return vist;
    const brevtekst = (vist.rad.data as unknown as Partial<Frosset>).brevtekst;
    const u = brevtekst
      ? this.#vurder({ ...kommando, vist: laastTekst(brevtekst) } as Kommando, part, true)
      : vist;
    if (u.godtatt)
      this.journal = [...this.journal, JSON.parse(JSON.stringify(u.rad)) as Journalrad];
    return u;
  };
}

export type Feil = { felt?: string; melding: string } | null;
/** Brevet varselet står i, som «brev 2». */
export const brevnummeret = (saken: Saken, hendelse: string): number | null => {
  const h = saken.hendelser.find((x) => x.id === hendelse);
  return h?.type === 'brev' ? h.frosset.brevnummer : null;
};
