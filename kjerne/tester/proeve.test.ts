import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { opprettelse } from '../kommandoer/opprettelse.ts';
import { vurder } from '../proeve/skriving.ts';
import { lesSaken } from '../proeve/leser.ts';
import { etter, NY_SAK, vederlaget } from '../proeve/utfall.ts';
import type { Dokument, Varsel } from '../proeve/format.ts';
import type { SendBrev } from '../proeve/kommando.ts';
import type { Journalrad, Part } from '../typer.ts';

/** Forløpet i bestillingen av prøven (#3498, kommentar 8074549028). */
export function lagSaken() {
  let n = 0;
  const nyId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  let dag = 1;
  const sakId = nyId();
  const opprettet = opprettelse({ type: 'opprett_sak', sakstittel: 'Sene tegninger' }, 'TE');
  if (!opprettet.godtatt) throw new Error('saken');
  const journal: Journalrad[] = [
    {
      event_id: nyId(),
      sak_id: sakId,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: '2026-10-01T08:00:00Z',
      aktor_id: 'te',
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: opprettet.format,
      data: opprettet.data,
    },
  ];
  const kontekst = (part: Part) => ({
    sakId,
    aktoerId: part.toLowerCase(),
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

export const TIL_SVARET = (s: ReturnType<typeof lagSaken>) => {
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
const varselet = (s: ReturnType<typeof lagSaken>, h: Varsel['hjemmel']) =>
  s.saken().varsler.find((v) => v.hjemmel === h)!.id;
const kravet = (s: ReturnType<typeof lagSaken>): SendBrev => ({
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
const svaret = (s: ReturnType<typeof lagSaken>, mener: 'ingen' | 'for_sent' = 'for_sent') => {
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

describe('prøven av kjernen (#3498)', () => {
  it('går fra påberopelsen til det partene er enige om', () => {
    const s = lagSaken();
    TIL_SVARET(s);
    const k = s.send('TE', 20, kravet(s) as never);
    const b = s.send('BH', 27, svaret(s));
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
    s.send('TE', 29, {
      type: 'legg_til_dokument',
      sendt: '2026-10-28',
      korrespondansetype: 'e_post',
      innhold: [{ avsender: 'TE', art: 'godtakelse', spor: 'vederlag' }],
    });
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
    const g = s.send('TE', 30, {
      type: 'send_brev',
      aksept: {
        svar: s.saken().stilling.vederlag.svar!.id,
        foerst_gitt: s.saken().dokumenter[0].id,
      },
    });
    if (process.env.VIS) writeFileSync(process.env.VIS, [k, b, g].join('\n\n==========\n\n'));
    const u = vederlaget(s.saken().stilling);
    expect(u).toMatchObject({ sammenfall: true, grunn: 'godtatt', sum: 350000 });
    expect(u.sammenfall && u.poster.map((p) => [p.enige_om, p.gitt_opp])).toEqual([
      [{ beloep: 300000 }, undefined],
      [{ beloep: 50000 }, { beloep: 30000 }],
    ]);
  });

  it('gir sammenfall med en gang når hele kravet godkjennes uten innsigelse', () => {
    const s = lagSaken();
    TIL_SVARET(s);
    s.send('TE', 20, kravet(s) as never);
    s.send('BH', 27, svaret(s, 'ingen'));
    expect(vederlaget(s.saken().stilling)).toMatchObject({ grunn: 'godkjent', sum: 380000 });
  });

  it('krever godtakelse på nytt når totalentreprenøren har godtatt et svar på kravet før (VS-U146 punkt 12)', () => {
    const s = lagSaken();
    TIL_SVARET(s);
    s.send('TE', 20, kravet(s) as never);
    s.send('BH', 21, svaret(s));
    s.send('TE', 22, {
      type: 'send_brev',
      aksept: { svar: s.saken().stilling.vederlag.svar!.id },
    });
    s.send('BH', 23, svaret(s, 'ingen'));
    expect(s.saken().stilling.vederlag.svar!.godkjenner_alt).toBe(true);
    expect(vederlaget(s.saken().stilling)).toEqual({ sammenfall: false });
  });

  it('avviser et svar som ikke tar stilling til hvert varsel, og tall i feil rekkefølge', () => {
    const s = lagSaken();
    TIL_SVARET(s);
    s.send('TE', 20, kravet(s) as never);
    const uten = structuredClone(svaret(s));
    uten.svar.vederlag.varsler.pop();
    expect(s.send('BH', 27, uten)).toBe('VARSELET_ER_UBESVART');
    const feil = structuredClone(svaret(s));
    feil.svar.vederlag.poster[1].hvis = { '34.1.3': 90000 };
    expect(s.send('BH', 27, feil)).toBe('BELOEPET_ER_FOR_HOEYT');
  });

  it('avviser et krav der en kravpost mangler et varsel den trenger', () => {
    const s = lagSaken();
    TIL_SVARET(s);
    const uten = structuredClone(kravet(s));
    delete uten.krav!.poster[1].varsler['34.1.3'];
    expect(s.send('TE', 20, uten as never)).toBe('VARSELET_ER_IKKE_VALGT');
  });

  it('et dokument kan ikke nå utfallsdelen', () => {
    // @ts-expect-error Et dokument er ikke et brev.
    const f = (d: Dokument) => etter(NY_SAK, d);
    expect(f).toBeTypeOf('function');
  });
});
