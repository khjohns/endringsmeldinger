/**
 * Sakskonteksten for en TS-sak (#663): journalen hentes, og visningen, handlingene
 * og den låste brevteksten regnes lokalt av kjernen. Serveren er erstattet av
 * falske `hent` og `send`; at serveren avgjør, prøves over HTTP i `server/tester/`.
 */

import { MERKING, linje } from './provejournal';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import type { Kjernesak, LastetKjernesak } from '#lib/api/kjerne.ts';
import {
  avvisningFoerBrevet,
  brevaarsak,
  brevhindring,
  Feltavvisning,
  lagKjernesak,
  tekstenKanVaereUtdatert,
  PROGRAMFEIL,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { kanVaereLagret } from '#lib/kjernesak/forsoek.ts';
import { forhaandsvis, forhaandsvistBrev, utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import { visning, type Visning } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';

const SAK = 'sak-1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const opprettet: Journalrad = {
  event_id: 'e-1',
  sak_id: SAK,
  event_type: 'sak_opprettet',
  versjon: 1,
  tidsstempel: '2026-10-16T08:00:00.000Z',
  aktor_id: 'te',
  aktor_rolle: 'TE',
  aktor_team_id: null,
  refererer_til_event_id: null,
  format: 1,
  data: { sakstittel: 'Ny peling', sakstype: 'krav_om_endringsordre' },
};

const grunnlagskrav = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    paalegg_mottatt: '2026-10-01',
  },
};

const kontekst = {
  sakId: SAK,
  aktoerId: 'te',
  part: 'TE' as const,
  teamId: null,
  tidspunkt: () => new Date('2026-10-16T09:00:00.000Z'),
  nyId: () => crypto.randomUUID(),
  ...MERKING,
  kontraktsfrister: [],
  endringsordren: undefined,
};

/** Raden kjernen selv skriver for kommandoen, som versjonen etter `journal`. */
function skrevet(kommando: unknown, journal: Journalrad[]): Journalrad {
  const utfall = forhaandsvis(kommando, kontekst, journal, KJERNE);
  if (!utfall.godtatt) throw new Error(`Kjernen avviste kommandoen: ${utfall.avvisning.melding}`);
  return { ...utfall.hendelser[0], versjon: journal.length + 1 };
}

/** Svaret fra serveren, med en visning kjernen aldri lager, så det synes om konteksten leser den. */
const svar = (journal: Journalrad[], part: Kjernesak['part'] = null): LastetKjernesak => ({
  versjon: journal.at(-1)!.versjon,
  part,
  sakskode: MERKING.sakskode,
  kontraktsforkortelse: MERKING.kontraktsforkortelse,
  kan_foreslaa_sakskode: false,
  visning: { status: { kode: 'fra_serveren', tekst: 'Fra serveren' } } as unknown as Visning,
  journal: journal.map(linje),
  leveringsoppdrag: [],
  catenda_lenke: null,
  merking: MERKING,
});

describe('sakskonteksten for en TS-sak', () => {
  it('regner visningen og versjonen av journalen, ikke av visningen i svaret', async () => {
    const journal = [opprettet, skrevet(grunnlagskrav, [opprettet])];
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar(journal),
    });
    await sak.last();
    expect(sak.versjon).toBe(2);
    expect(sak.visning).toEqual(visning(utledJournal(journal, KJERNE), KJERNE.regler));
    expect(sak.visning?.status?.tekst).not.toBe('Fra serveren');
  });

  it('tilbyr parten det kjernen tilbyr for journalen, og svaret tilbys BH etter kravet (INV-MM-1)', async () => {
    const journal = [opprettet, skrevet(grunnlagskrav, [opprettet])];
    const u = utledJournal(journal, KJERNE);
    const te = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar(journal),
    });
    const bh = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => svar(journal),
    });
    await Promise.all([te.last(), bh.last()]);
    expect(te.handlinger).toEqual(handlinger(u, 'TE'));
    expect(bh.handlinger).toEqual(handlinger(u, 'BH'));
    expect(bh.handlinger).toContain('svare:forhold');
    expect(te.handlinger).not.toContain('svare:forhold');
  });

  it('bruker leserens side fra serveren når ruta ikke oppgir en (#705)', async () => {
    const journal = [opprettet, skrevet(grunnlagskrav, [opprettet])];
    const te = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      hent: async () => svar(journal, 'TE'),
    });
    const uten = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      hent: async () => svar(journal, null),
    });
    expect(te.part).toBeNull();
    await Promise.all([te.last(), uten.last()]);
    expect(te.part).toBe('TE');
    expect(te.handlinger).toContain('krav:vederlag');
    expect(uten.handlinger).toEqual([]);
  });

  it('tilbyr ingen handling og lager ingen brevtekst uten kontraktsside', async () => {
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: null,
      hent: async () => svar([opprettet]),
    });
    await sak.last();
    expect(sak.visning).not.toBeNull();
    expect(sak.handlinger).toEqual([]);
    expect(sak.brev(grunnlagskrav)).toBeNull();
  });

  it('sender den låste teksten kjernen lager, med versjonen som er lastet (LV-U2)', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 });
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send,
    });
    await sak.last();
    const forventet = forhaandsvistBrev(skrevet(grunnlagskrav, [opprettet]));
    expect(forventet?.brevtekst.length).toBeGreaterThan(0);

    expect(await sak.send(grunnlagskrav)).toBe(true);
    expect(send).toHaveBeenCalledWith(
      SAK,
      1,
      expect.stringMatching(UUID),
      {
        ...grunnlagskrav,
        ...forventet,
        // LV-U100: datoen i ordene rundt brevteksten er dagen brevet sendes.
        blankettramme: { ...forventet!.blankettramme, dato: expect.anything() },
      },
      'p-1'
    );
  });

  it('sender kommandoen til prosjektet saken ble lest i', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 });
    const hent = vi.fn(async () => svar([opprettet]));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-2', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(true);
    expect(hent).toHaveBeenCalledWith(SAK, 'p-2');
    expect(send).toHaveBeenCalledWith(SAK, 1, expect.anything(), expect.anything(), 'p-2');
  });

  it('laster saken på nytt ved versjonskonflikt og lar meldingen stå', async () => {
    let journal = [opprettet];
    const hent = vi.fn(async () => svar(journal));
    const send = vi.fn(async () => {
      journal = [opprettet, skrevet(grunnlagskrav, [opprettet])];
      throw new ApiError(409, 'Saken er endret. Last den inn på nytt.');
    });
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(hent).toHaveBeenCalledTimes(2);
    expect(sak.versjon).toBe(2);
    expect(sak.feil).toBe('Brevet ble ikke sendt. Saken er endret. Last den inn på nytt.');
    expect(sak.sender).toBe(false);
  });

  it('laster saken på nytt når kjernen avviser teksten fordi en annen sak fikk nummeret (LV-U46)', async () => {
    const hent = vi.fn(async () => svar([opprettet]));
    // Formen fra `regelavvisning` i server/app.ts: regelen står i `rule`, ikke i `error`.
    const send = vi.fn(async () => {
      throw new ApiError(400, 'Teksten er en annen.', {
        error: 'REGELBRUDD',
        rule: 'ANNEN_BREVTEKST',
      });
    });
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(hent).toHaveBeenCalledTimes(2);
    expect(
      tekstenKanVaereUtdatert(
        new ApiError(400, '', { error: 'REGELBRUDD', rule: 'ANNEN_BREVTEKST' })
      )
    ).toBe(true);
    expect(tekstenKanVaereUtdatert(new ApiError(409, '', { error: 'LOEPENUMMER_TATT' }))).toBe(
      true
    );
    expect(tekstenKanVaereUtdatert(new ApiError(400, '', { error: 'ANNEN_BREVTEKST' }))).toBe(
      false
    );
  });

  it('laster ikke saken på nytt når serveren avviser kommandoen av en annen grunn', async () => {
    const hent = vi.fn(async () => svar([opprettet]));
    const send = vi.fn(async () => {
      throw new ApiError(400, 'Grunnlaget er allerede krevd.');
    });
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(hent).toHaveBeenCalledTimes(1);
    expect(sak.feil).toBe('Brevet ble ikke sendt. Grunnlaget er allerede krevd.');
  });

  it('sier at saken finnes når serveren svarer, og bygger saksbildet av journalen', async () => {
    const hent = vi.fn(async () => svar([opprettet]));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: null, hent });
    expect(sak.finnes).toBeNull();
    await sak.last();
    expect(hent).toHaveBeenCalledWith(SAK, 'p-1');
    expect(sak.finnes).toBe(true);
    expect(sak.saksbilde?.tittel).toBe(opprettet.data.sakstittel);
  });

  // Kilde: invariant 4 i 2.3 i hovedplanen og #418: et nytt forsøk sender samme kommando-ID.
  it('når svaret går tapt, sender «Prøv igjen» samme kommando med samme ID og versjon, og saken lastes etter kvitteringen (#418)', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, NETTFEIL))
      .mockResolvedValueOnce({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 });
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockResolvedValueOnce(svar([opprettet, skrevet(grunnlagskrav, [opprettet])]));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe(
      'Det er usikkert om brevet ble lagret. Prøv igjen: det lagres ikke to ganger.'
    );
    expect(sak.ventende).not.toBeNull();
    expect(await sak.provIgjen()).toBe(true);
    expect(send.mock.calls[0][2]).toMatch(UUID);
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
    expect(sak.ventende).toBeNull();
    expect(sak.versjon).toBe(2);
    expect(await sak.provIgjen()).toBe(false);
  });

  // Kilde: #418, og oppdragsgiver 19.10 i #816: serveren avgjør. `UTFALL_USIKKERT` og en
  // 5xx uten kode er usikre; en annen kode er sikker, og feilen vises.
  it('ved UTFALL_USIKKERT og en 5xx uten kode får samme kommando samme ID; en annen kommando får en ny, og en avvisning eller en 5xx med en annen kode på det første forsøket venter ikke (#418, #816)', async () => {
    const usikkert = new ApiError(503, 'Usikkert.', { error: 'UTFALL_USIKKERT' });
    const send = vi
      .fn()
      .mockRejectedValueOnce(usikkert)
      .mockRejectedValueOnce(usikkert)
      .mockRejectedValueOnce(new ApiError(400, 'Kravet er avvist.'))
      .mockRejectedValueOnce(
        new ApiError(503, 'Tilgang kunne ikke bekreftes.', { error: 'ACCESS_UNAVAILABLE' })
      )
      .mockRejectedValueOnce(new ApiError(504, 'Gateway Timeout'));
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send,
    });
    await sak.last();

    await sak.send(grunnlagskrav);
    await sak.send(grunnlagskrav);
    expect(send.mock.calls[1][2]).toBe(send.mock.calls[0][2]);
    await sak.send({ ...grunnlagskrav, utdypning: 'En annen utdypning.' });
    expect(send.mock.calls[2][2]).not.toBe(send.mock.calls[0][2]);
    expect(sak.ventende).toBeNull();
    expect(sak.feil).toBe('Brevet ble ikke sendt. Kravet er avvist.');
    // Tilgangskontrollen svarer før kommandoen er kjørt (server/autorisasjon.ts).
    await sak.send(grunnlagskrav);
    expect(sak.ventende).toBeNull();
    expect(sak.feil).toBe('Brevet ble ikke sendt. Tilgang kunne ikke bekreftes.');
    // En proxy kan svare mens serveren skriver.
    await sak.send(grunnlagskrav);
    expect(sak.ventende).not.toBeNull();
  });

  // Kilde: forventet resultat 1 i #3380. Det første forsøket kan være lagret, og feilen på
  // gjentaket gjelder bare gjentaket.
  it.each([
    ['INTERNAL_ERROR', 500],
    ['ACCESS_UNAVAILABLE', 503],
    ['FORBIDDEN', 403],
  ])(
    'svarer serveren %s på et gjentak etter et usikkert utfall, er utfallet fortsatt usikkert, og neste forsøk har samme ID (#3380)',
    async (error, status) => {
      const send = vi
        .fn()
        .mockRejectedValueOnce(new ApiError(0, 'Nettbrudd.'))
        .mockRejectedValueOnce(new ApiError(status, 'Kommandoen ble ikke lagret.', { error }))
        .mockResolvedValueOnce({ event_id: 'brev-1', versjon: 2 });
      const sak = lagKjernesak({
        sakId: SAK,
        prosjektId: 'p-1',
        part: 'TE',
        hent: async () => svar([opprettet]),
        send,
      });
      await sak.last();
      await sak.send(grunnlagskrav);

      expect(await sak.provIgjen()).toBe(false);
      expect(sak.feil).toBe(
        'Det er usikkert om brevet ble lagret. Prøv igjen: det lagres ikke to ganger.'
      );
      expect(await sak.provIgjen()).toBe(true);
      expect(new Set(send.mock.calls.map((k) => k[2])).size).toBe(1);
      expect(sak.sistSendteHendelse).toBe('brev-1');
    }
  );

  it.each([
    ['nettet er brutt igjen', 0, undefined],
    ['sesjonen er borte', 401, 'UNAUTHORIZED'],
    ['tilgangen er borte', 403, 'FORBIDDEN'],
    ['kontraktssiden er borte', 403, 'CONTRACT_ROLE_REQUIRED'],
    ['CSRF-tokenet avvises', 403, 'CSRF validation failed'],
    ['saken finnes ikke for brukeren', 404, 'SAK_FINNES_IKKE'],
    ['ruteren avviser størrelsen', 413, 'PAYLOAD_TOO_LARGE'],
    ['kroppen avvises før behandlingen', 400, 'UGYLDIG_FORESPOERSEL'],
    ['ID-en er alt brukt', 422, 'KOMMANDO_ID_BRUKT'],
    ['en mellomtjener avviser', 429, undefined],
  ])(
    'kan være lagret når et gjentak stopper før kvitteringen er lest: %s (#3380)',
    (_hva, status, error) => {
      expect(kanVaereLagret(new ApiError(status, '', { error }), true)).toBe(true);
    }
  );

  it.each([
    ['VERSJONSKONFLIKT', 409, {}],
    ['LOEPENUMMER_TATT', 409, {}],
    ['KONTRAKT_INAKTIV', 409, {}],
    ['REGELBRUDD', 400, { rule: 'ANNEN_BREVTEKST' }],
  ])(
    'er ikke lagret når et gjentak avslås etter at kvitteringen er lest: %s (#3380)',
    (error, status, data) => {
      expect(kanVaereLagret(new ApiError(status, '', { error, ...data }), true)).toBe(false);
    }
  );

  it('er ikke lagret når det første forsøket avslås på tilgangen (kontrollsak til #3380)', () => {
    expect(kanVaereLagret(new ApiError(403, '', { error: 'FORBIDDEN' }), false)).toBe(false);
  });

  it('avvises gjentaket av kjernen, er brevet ikke sendt, og ingenting venter (kontrollsak til #3380)', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'Nettbrudd.'))
      .mockRejectedValueOnce(
        new ApiError(400, 'Kravet er avvist.', { error: 'REGELBRUDD', rule: 'KRAV_AVVIST' })
      );
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send,
    });
    await sak.last();
    await sak.send(grunnlagskrav);
    expect(await sak.provIgjen()).toBe(false);
    expect(sak.ventende).toBeNull();
    expect(sak.feil).toBe('Brevet ble ikke sendt. Kravet er avvist.');
  });

  it('kan ikke saken hentes etter at brevet er lagret, er brevet sendt, og meldingen sier at saken ikke ble lastet (#2188, #3380)', async () => {
    const send = vi.fn().mockResolvedValue({ event_id: 'brev-1', versjon: 2 });
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new Error('Saken kunne ikke lastes på nytt.'));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(true);
    expect(sak.feil).toContain('Brevet er lagret');
    expect(sak.sendeavvisning).toBeNull();
    expect(sak.ventende).toBeNull();
  });

  it('sier at saken ikke finnes i TS når serveren svarer 404', async () => {
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: null,
      hent: async () => {
        throw new ApiError(404, 'Saken finnes ikke.');
      },
    });
    await sak.last();
    expect(sak.finnes).toBe(false);
    expect(sak.saksbilde).toBeNull();
  });

  it('fjerner den lastede saken når en ny lasting avvises med 403 (#2188)', async () => {
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(403, 'Du har ikke tilgang.'))
      .mockResolvedValueOnce(svar([opprettet]));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', hent });
    expect(await sak.last()).toBe(true);
    expect(await sak.last()).toBe(false);
    expect(sak.lasteutfall).toBe('utilgjengelig');
    expect(sak.saksbilde).toBeNull();
    expect(await sak.last()).toBe(true);
    expect(sak.lasteutfall).toBeNull();
  });

  it('en sak som var lastet og så gir 403, gir «utilgjengelig» også ved en senere 404, ikke en serverfeil (#2210)', async () => {
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(403, 'Du har ikke tilgang.'))
      .mockRejectedValueOnce(new ApiError(404, 'Saken finnes ikke.'));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', hent });
    await sak.last();
    await sak.last();
    expect(sak.finnes).toBe(false);
    await sak.last();
    expect(sak.lasteutfall).toBe('utilgjengelig');
  });

  it.each([400, 422])(
    'en lenke serveren avviser med %i, er ugyldig og ikke en midlertidig feil (#2210)',
    async (status) => {
      const sak = lagKjernesak({
        sakId: SAK,
        prosjektId: 'p-1',
        hent: async () => {
          throw new ApiError(status, 'Ugyldig.');
        },
      });
      await sak.last();
      expect(sak.lasteutfall).toBe('ugyldig');
    }
  );

  it('lar det være uavgjort om saken finnes når serveren svarer med en annen feil', async () => {
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: null,
      hent: async () => {
        throw new ApiError(503, 'Catenda svarte ikke.');
      },
    });
    await sak.last();
    expect(sak.finnes).toBeNull();
    expect(sak.feil).toBe('Catenda svarte ikke.');
  });

  // Kilde: #695 p1. Bare det siste kallet skriver saken.
  it('et eldre svar som kommer sist, overskriver ikke saken fra et nyere kall', async () => {
    const nyere = [opprettet, skrevet(grunnlagskrav, [opprettet])];
    let slipp: (k: LastetKjernesak) => void = () => {};
    const hent = vi
      .fn()
      .mockReturnValueOnce(new Promise<LastetKjernesak>((r) => (slipp = r)))
      .mockResolvedValueOnce(svar(nyere));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent });
    const foerste = sak.last();
    expect(await sak.last()).toBe(true);
    slipp(svar([opprettet]));
    expect(await foerste).toBe(true);
    expect(sak.versjon).toBe(2);
  });

  // Kilde: #695 p2 og #719 p6, p7 og p12.
  it('en 404 på lastingen etter sendingen beholder saken, sier at den er utdatert, og en vellykket lasting fjerner meldingen', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 });
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(404, 'Saken finnes ikke.'))
      .mockResolvedValueOnce(svar([opprettet, skrevet(grunnlagskrav, [opprettet])]));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(true);
    expect(sak.finnes).toBe(true);
    expect(sak.utdatert).toBe(true);
    expect(sak.versjon).toBe(1);
    expect(sak.feil).toBe(
      'Brevet er lagret, men saken kunne ikke lastes på nytt. Saken finnes ikke.'
    );

    expect(await sak.last()).toBe(true);
    expect(sak.utdatert).toBe(false);
    expect(sak.feil).toBeNull();
    expect(sak.versjon).toBe(2);
  });

  // Kilde: #882 (reviewet, i #877). Den siste lastefeilen er årsaken til at saken er
  // utdatert, så Avbryt ikke henter fram en eldre årsak.
  it('en manuell lasting som feiler mens saken er utdatert, sier fortsatt at brevet er lagret, og Avbryt beholder den nye årsaken', async () => {
    const send = vi
      .fn()
      .mockResolvedValue({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 });
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(404, 'Saken finnes ikke.'))
      .mockRejectedValueOnce(new ApiError(500, 'Serveren svarte ikke.'));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();
    expect(await sak.send(grunnlagskrav)).toBe(true);

    expect(await sak.last()).toBe(false);
    const nyAarsak = 'Brevet er lagret, men saken kunne ikke lastes på nytt. Serveren svarte ikke.';
    expect(sak.utdatert).toBe(true);
    expect(sak.manglerBrev).toBe('sendt');
    expect(sak.feil).toBe(nyAarsak);
    sak.fjernFeil();
    expect(sak.feil).toBe(nyAarsak);
  });

  it('korrespondanse som er lagret uten brevtekst, er lagt til og ikke sendt (#3380)', async () => {
    const send = vi.fn().mockResolvedValue({ event_id: 'e-2', versjon: 2 });
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValue(new ApiError(500, 'Serveren svarte ikke.'));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();
    const utenBrevtekst = {} as Parameters<typeof sak.send>[1];
    expect(await sak.send({ type: 'registrer_brev' }, utenBrevtekst)).toBe(true);
    expect(sak.manglerBrev).toBe('lagtTil');
  });

  // Kilde: #719 p9. Hodet i saksrommet viser til årsaken i Kontrollrommet.
  it('etter Avbryt er feilen fra en avvist sending borte, men årsaken til at saken er utdatert står (#719 p9)', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 })
      .mockRejectedValueOnce(new ApiError(400, 'Beløpet er ikke gyldig.'));
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(404, 'Saken finnes ikke.'));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();
    expect(await sak.send(grunnlagskrav)).toBe(true);

    sak.fjernFeil();
    expect(sak.feil).toBe(
      'Brevet er lagret, men saken kunne ikke lastes på nytt. Saken finnes ikke.'
    );

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe('Brevet ble ikke sendt. Beløpet er ikke gyldig.');
    sak.fjernFeil();
    expect(sak.utdatert).toBe(true);
    expect(sak.feil).toBe(
      'Brevet er lagret, men saken kunne ikke lastes på nytt. Saken finnes ikke.'
    );
  });

  // Kilde: #882 (i #877) og code-review av #1273. En 409 mens saken er utdatert, sier ikke
  // i samme melding at brevet er lagret; den meldingen gjelder det forrige brevet.
  it('en 409 mens saken er utdatert og lastingen feiler, sier bare at brevet ikke ble sendt, og Avbryt henter fram at det forrige er lagret', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ event_id: 'e-2', leveringsoppdrag: 'l-1', versjon: 2 })
      .mockRejectedValueOnce(new ApiError(409, 'Saken er endret.'));
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(404, 'Saken finnes ikke.'))
      .mockRejectedValueOnce(new ApiError(500, 'Serveren svarte ikke.'));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();
    expect(await sak.send(grunnlagskrav)).toBe(true);

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe('Brevet ble ikke sendt. Saken er endret. Serveren svarte ikke.');
    sak.fjernFeil();
    expect(sak.utdatert).toBe(true);
    // Det siste brevet er det avviste, så saken sier at det er et tidligere som er lagret (#3380).
    expect(sak.manglerBrev).toBe('tidligere');
    expect(sak.feil).toBe(
      'Brevet er lagret, men saken kunne ikke lastes på nytt. Serveren svarte ikke.'
    );
  });

  // Kilde: #877 p15 (gjennomgangen 16.11). Serveren har sagt at saken er endret, så saken som
  // vises, er utdatert også etter Avbryt, og en ny lasting som feiler, sier det samme.
  it('en 409 der lastingen feiler, sier etter Avbryt at saken som vises, kan være utdatert, til den er lastet', async () => {
    const send = vi.fn().mockRejectedValueOnce(new ApiError(409, 'Saken er endret.'));
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([opprettet]))
      .mockRejectedValueOnce(new ApiError(500, 'Serveren svarte ikke.'))
      .mockRejectedValueOnce(new ApiError(503, 'Tjenesten er utilgjengelig.'))
      .mockResolvedValueOnce(svar([opprettet]));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
    await sak.last();

    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe('Brevet ble ikke sendt. Saken er endret. Serveren svarte ikke.');
    sak.fjernFeil();
    expect(sak.utdatert).toBe(true);
    expect(sak.feil).toBe(
      'Saken som vises, kan være utdatert, og den kunne ikke lastes på nytt. Serveren svarte ikke.'
    );

    expect(await sak.last()).toBe(false);
    expect(sak.feil).toBe(
      'Saken som vises, kan være utdatert, og den kunne ikke lastes på nytt. Tjenesten er utilgjengelig.'
    );
    expect(await sak.last()).toBe(true);
    expect(sak.utdatert).toBe(false);
    expect(sak.feil).toBeNull();
  });

  // Kilde: #695 p3. En avvisning fra kjernen sendes ikke; serveren ville avvist den.
  it('sender ikke en kommando kjernen avviser, og sier hvorfor', async () => {
    const send = vi.fn();
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => svar([opprettet]),
      send,
    });
    await sak.last();
    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(sak.feil).toMatch(/^Brevet ble ikke sendt\. ./);
  });

  // Kilde: #865 p2. Kalleren får avvisningen fra kjernen, ikke `null`.
  it('gir avvisningen fra kjernen som brev, med meldingen kalleren viser', async () => {
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => svar([opprettet]),
    });
    await sak.last();
    const brev = sak.brev(grunnlagskrav);
    expect(brev).toMatchObject({ avvisning: { melding: expect.any(String) } });
    const aarsak = (brev as { avvisning: { melding: string } }).avvisning.melding;
    expect(brevhindring(brev!)).toBe(`Brevet ble ikke sendt. ${aarsak}`);
    // Reviewet av #898: før noe er prøvd, sier ikke siden at brevet ikke ble sendt.
    // #1264, oppdragsgiver 24.10: før brevet er vist, kan det ikke sendes ennå.
    expect(brevaarsak(brev)).toBe(`Brevet kan ikke sendes ennå. ${aarsak}`);
    expect(avvisningFoerBrevet(brev!)).not.toBeInstanceOf(Feltavvisning);
    expect(avvisningFoerBrevet(brev!)?.message).toBe(`Brevet kan ikke sendes ennå. ${aarsak}`);
    expect(brevaarsak(null)).toBeNull();
    expect(
      brevaarsak({
        avsnitt: [{ gjelder: 'k', laast: 'brevet' }],
        inndeling: [{ gjelder: '#1' }],
        brevnummer: 1,
        brevtittel: 'Brevet',
        merking: 'K201-KOE-017-01',
        deresRef: [],
      })
    ).toBeNull();
    expect(
      brevaarsak({
        avsnitt: null,
        inndeling: [],
        brevnummer: null,
        brevtittel: null,
        merking: null,
        deresRef: [],
      })
    ).toBeNull();
  });

  // Kilde: #865 p1. En programfeil i kjernen blir en melding om feil i appen, ikke en
  // avvisning, og visningen som leser brevet, velter ikke.
  it('gjør en programfeil i kjernen til en melding om feil i appen, og sender ikke', async () => {
    let kast = false;
    const kjerne = {
      ...KJERNE,
      get regler() {
        if (kast) throw new Error('programfeil');
        return KJERNE.regler;
      },
    };
    const send = vi.fn();
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send,
      kjerne,
    });
    await sak.last();
    kast = true;
    const feil = vi.spyOn(console, 'error').mockImplementation(() => {});
    const brev = sak.brev(grunnlagskrav);
    expect(brev).toEqual({ programfeil: PROGRAMFEIL });
    expect(brevaarsak(brev)).toBe(PROGRAMFEIL);
    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe(PROGRAMFEIL);
    expect(send).not.toHaveBeenCalled();
    feil.mockRestore();
  });

  // Kilde: #737 p2. Kalleren skal ikke vise en gammel melding.
  it('sier hvorfor når saken ikke er lastet, eller når et brev alt sendes', async () => {
    let slipp: () => void = () => {};
    const send = vi.fn(() => new Promise<never>((_, avvis) => (slipp = () => avvis(new Error()))));
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send,
    });
    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe('Saken er ikke lastet. Last den på nytt og prøv igjen.');

    await sak.last();
    const foerste = sak.send(grunnlagskrav);
    expect(await sak.send(grunnlagskrav)).toBe(false);
    expect(sak.feil).toBe('Et brev sendes allerede. Vent til det er ferdig.');
    slipp();
    await foerste;
  });

  // Kilde: #816 p3. Uten meldingen står «Prøv igjen» alene.
  it('meldingen om et usikkert utfall står etter en ny lasting så lenge kommandoen venter', async () => {
    const send = vi.fn().mockRejectedValue(new ApiError(0, 'Network error'));
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send,
    });
    await sak.last();
    await sak.send(grunnlagskrav);
    await sak.last();
    expect(sak.ventende).not.toBeNull();
    expect(sak.feil).toBe(
      'Det er usikkert om brevet ble lagret. Prøv igjen: det lagres ikke to ganger.'
    );
  });
  it('det usikre utfallet gjelder bare kommandoen som ble sendt, så et annet brev ikke får «Prøv å sende igjen» (#2213)', async () => {
    const sak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'TE',
      hent: async () => svar([opprettet]),
      send: vi.fn().mockRejectedValue(new ApiError(0, 'Network error')),
    });
    await sak.last();
    await sak.send(grunnlagskrav);
    expect(sak.venterPaa(grunnlagskrav)).toBe(true);
    expect(sak.venterPaa({ ...grunnlagskrav, tittel: 'Et annet brev' })).toBe(false);
  });
});
