import { opprettelse } from '../kommandoer/opprettelse.ts';
import { lesSaken } from '../proeve/leser.ts';
import { vurder } from '../proeve/skriving.ts';
import type { SendBrev } from '../proeve/kommando.ts';
import type { Varsel } from '../proeve/format.ts';
import type { Journalrad, Part } from '../typer.ts';

/** Forløpet i bestillingen av prøven (#3498, kommentar 8074549028). */
export function lagSaken(
  aktoer = { TE: 'te', BH: 'bh' },
  sakId = '00000000-0000-4000-8000-0000000000aa',
  uuid?: () => string
) {
  let n = 0;
  const nyId = uuid ?? (() => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`);
  let dag = 1;
  const opprettet = opprettelse({ type: 'opprett_sak', sakstittel: 'Sene tegninger' }, 'TE');
  if (!opprettet.godtatt) throw new Error('saken');
  const journal: Journalrad[] = [
    {
      event_id: nyId(),
      sak_id: sakId,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: '2026-10-01T08:00:00Z',
      aktor_id: aktoer.TE,
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: opprettet.format,
      data: opprettet.data,
    },
  ];
  const kontekst = (part: Part) => ({
    sakId,
    aktoerId: aktoer[part],
    part,
    teamId: null,
    tidspunkt: () => new Date(`2026-10-${String(dag).padStart(2, '0')}T10:00:00Z`),
    nyId,
    sakskode: { kode: 'koe' as const, loepenummer: 17 },
    kontraktsforkortelse: 'K201',
  });
  const send = (part: Part, paaDag: number, kommando: Record<string, unknown>) => {
    dag = paaDag;
    const vist = vurder(kommando, kontekst(part), journal, false);
    if (!vist.godtatt) return vist.avvisning.regel;
    const tekst = (vist.rad.data.brevtekst as { laast: string }[] | undefined)?.map((a) => a.laast);
    const sendt = vurder(
      tekst ? { ...kommando, vist: tekst } : kommando,
      kontekst(part),
      journal,
      true
    );
    if (!sendt.godtatt) return sendt.avvisning.regel;
    // Som basen: raden går gjennom JSON før den leses igjen.
    journal.push(JSON.parse(JSON.stringify(sendt.rad)));
    return tekst?.join('\n\n') ?? 'ok';
  };
  return { journal, send, saken: () => lesSaken(journal) };
}

export const TIL_KRAVET = (s: ReturnType<typeof lagSaken>) => {
  s.send('TE', 5, {
    type: 'send_brev',
    paaberopelse: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-10-02',
    },
    varsler: [{ hjemmel: '34.1.2' }],
    begrunnelser: { forhold: 'Tegningene kom tre uker for sent.' },
  });
  s.send('TE', 12, {
    type: 'send_brev',
    varsler: [{ hjemmel: '34.1.3', utgifter: 'produktivitet', klar_over_utgiftene: '2026-10-06' }],
  });
};
export const varselet = (s: ReturnType<typeof lagSaken>, h: Varsel['hjemmel']) =>
  s.saken().varsler.find((v) => v.hjemmel === h)!.id;
export const kravet = (s: ReturnType<typeof lagSaken>): SendBrev => ({
  type: 'send_brev',
  krav: {
    poster: [
      {
        betegnelse: 'P1',
        beskrivelse: 'Omprosjektering',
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
});
export const svaret = (
  s: ReturnType<typeof lagSaken>,
  mener: 'ingen' | 'for_sent' = 'for_sent'
) => {
  const { krav } = s.saken().stilling.vederlag;
  const [p1, p2] = krav!.poster;
  return {
    type: 'send_brev',
    svar: {
      forhold: {
        paaberopelse: s.saken().stilling.forhold.paaberopt!.id,
        resultat: 'godkjent',
      },
      vederlag: {
        krav: krav!.id,
        varsler: [
          { varsel: varselet(s, '34.1.2'), mener: 'ingen' },
          { varsel: varselet(s, '34.1.3'), mener },
        ],
        poster: [
          { post: p1.id, ellers: 300000 },
          {
            post: p2.id,
            ...(mener === 'ingen' ? {} : { hvis: { '34.1.3': 50000 } }),
            ellers: 80000,
          },
        ],
      },
    },
  };
};
