import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { ApiError } from '#lib/api/client.ts';
import { registrerOppsett, BF, START } from './vardenOppsett.ts';
import { NYSAK, SAKEN } from '#lib/components/varden/tekster/index.ts';

registrerOppsett();

describe('Varden med brukerforløpet BF-01', () => {
  it('MM-U2: en opprettelse kjernen ikke forstår, gir overskriften «Uten tittel» og en melding om at saken ikke kan leses (#2079)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const hent: typeof demosak.hent = async (...a) => {
      const svar = await demosak.hent(...a);
      return {
        ...svar,
        journal: svar.journal.map((r, i) => (i === 0 ? { ...r, format: 999 } : r)),
      };
    };
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Uten tittel' })).toBeTruthy();
    expect(screen.getByText(/^Saken har en hendelse som ikke kan leses\./)).toBeTruthy();
  });

  it('MM-U44: meldingen i en sak kjernen ikke forstår, sier at et varsel med frist sendes på annen måte og legges til som korrespondanse, og knappen finnes (OV-U4, #2079)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const hent: typeof demosak.hent = async (...a) => {
      const svar = await demosak.hent(...a);
      return {
        ...svar,
        journal: svar.journal.map((r, i) => (i === 0 ? { ...r, format: 999 } : r)),
      };
    };
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const melding = await screen.findByText(/^Saken har en hendelse som ikke kan leses\./);
    expect(melding).toHaveTextContent('Brev kan ikke sendes herfra.');
    expect(melding).toHaveTextContent(
      'Et varsel med frist sender du på annen måte, og legger til i saken etterpå med «Legg til korrespondanse».'
    );
    expect(screen.getByRole('button', { name: 'Legg til korrespondanse' })).toBeTruthy();
  });

  it('kontrollsak for MM-U2: en sak kjernen forstår, har tittelen og ingen melding om at saken ikke kan leses (#2079)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    expect(await screen.findByRole('heading', { level: 1 })).not.toHaveTextContent('Uten tittel');
    expect(screen.queryByText(/^Saken har en hendelse som ikke kan leses\./)).toBeNull();
  });

  it.each([
    [0, 'Beklager, vi fikk ikke svar fra serveren. Kontroller nettforbindelsen, og prøv igjen.'],
    [500, 'Beklager, serveren svarte med en feil. Prøv igjen om litt.'],
  ])(
    'ved lastefeil %i står rådet på arket, og «Prøv igjen» laster saken (#2188)',
    async (status, raad) => {
      const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
      const hent = vi
        .fn()
        .mockRejectedValueOnce(new ApiError(status, 'Teknisk detalj fra serveren.'))
        .mockImplementation(demosak.hent);
      const kjernesak = lagKjernesak({
        sakId: demosak.sakId,
        prosjektId: 'demo',
        part: 'BH',
        hent,
        send: demosak.send,
      });
      await kjernesak.last();
      render(Vardensak, { kjernesak });

      const feil = await screen.findByRole('alert');
      expect(within(feil).getByRole('heading', { name: 'Saken kunne ikke hentes' })).toBeTruthy();
      expect(within(feil).getByText(raad)).toBeTruthy();
      expect(feil.textContent).not.toContain('Teknisk detalj');
      expect(feil.closest('main')).toBeTruthy();
      expect(screen.queryByText('Laster saken …')).toBeNull();

      await fireEvent.click(within(feil).getByRole('button', { name: 'Prøv igjen' }));
      await screen.findByRole('heading', { name: BF.tittel, level: 1 });
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );

  it('når lastingen etter en sending avvises med 403, sier arket at brevet er lagret (review av #2202)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const ekte = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
    });
    const lagret = 'Brevet er lagret, men saken kunne ikke lastes på nytt. Du har ikke tilgang.';
    const overstyrt: Record<string, unknown> = {
      lasteutfall: 'utilgjengelig',
      saksbilde: null,
      utledning: null,
      utdatert: true,
      feil: lagret,
    };
    const kjernesak = new Proxy(ekte, {
      get: (t, k) =>
        typeof k === 'string' && k in overstyrt ? overstyrt[k] : Reflect.get(t, k, t),
    });
    render(Vardensak, { kjernesak });
    const feil = await screen.findByRole('alert');
    expect(
      within(feil).getByRole('heading', {
        name: 'Saken finnes ikke, eller du har ikke tilgang til den',
      })
    ).toBeTruthy();
    expect(within(feil).getByRole('status').textContent).toBe(lagret);
  });

  // Kilde: orkestratoren 23.12 etter oppdragsgiver (#3380): ett ikon og én flate når kvitteringen står, og substantivet fra kvitteringen.
  it('står kvitteringen, sier den samme meldingen at siden ikke er oppdatert, og etter et sporbytte står beskjeden alene (#3380)', async () => {
    const demosak = lagDemosak(START, 'te-har-mottatt-svaret', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: vi
        .fn(demosak.hent)
        .mockImplementationOnce(demosak.hent)
        .mockRejectedValue(new ApiError(0, 'Nettbrudd.')),
      send: vi.fn().mockResolvedValue({ event_id: 'brev-1', versjon: 9 }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(screen.getByRole('button', { name: 'Send innlegg' }));
    await fireEvent.input(screen.getByLabelText('Tittel'), { target: { value: 'Et innlegg' } });
    await fireEvent.input(screen.getByLabelText('Tekst'), { target: { value: 'Teksten.' } });
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]);
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    const overskrift = await screen.findByText('Innlegget er sendt til byggherren');
    const status = overskrift.closest<HTMLElement>('[role="status"]');
    expect(status).toHaveTextContent('Svaret i brev 4 står uendret.');
    expect(status).toHaveTextContent('Siden er ikke oppdatert, så innlegget vises ikke her ennå.');
    expect(screen.getAllByRole('button', { name: SAKEN.oppdater })).toHaveLength(1);

    await fireEvent.click(screen.getByRole('button', { name: /^Fristforlengelse/ }));
    expect(await screen.findByText('Brevet er sendt')).toBeVisible();
    expect(screen.getByText(/så brevet vises ikke her ennå/)).toBeVisible();
    expect(screen.queryByText('Innlegget er sendt til byggherren')).toBeNull();
    expect(screen.getAllByRole('button', { name: SAKEN.oppdater })).toHaveLength(1);
  });

  // Kilde: code-review 23.12 (#3384). Brevet i kontrollen er laget mot saken slik den er lastet, og
  // skal ikke sendes mot en nyere versjon parten ikke har sett.
  it('står en annen brevkontroll åpen når kvitteringen kommer, kan saken ikke lastes på nytt under den (#3380)', async () => {
    const demosak = lagDemosak(START, 'te-har-mottatt-svaret', 'TE');
    let svar!: (v: { event_id: string; versjon: number }) => void;
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: vi
        .fn(demosak.hent)
        .mockImplementationOnce(demosak.hent)
        .mockRejectedValue(new ApiError(0, 'Nettbrudd.')),
      send: () => new Promise((ferdig) => (svar = ferdig)),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(screen.getAllByRole('button', { name: /^Godta svaret/ })[0]);
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
    await fireEvent.click(screen.getByRole('button', { name: /^Manglende medvirkning/ }));
    await fireEvent.click(screen.getByRole('button', { name: 'Send innlegg' }));
    await fireEvent.input(screen.getByLabelText('Tittel'), { target: { value: 'Et innlegg' } });
    await fireEvent.input(screen.getByLabelText('Tekst'), { target: { value: 'Teksten.' } });
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]);
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });

    svar({ event_id: 'brev-1', versjon: 9 });
    expect(await screen.findByText('Brevet er sendt til byggherren.')).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeVisible();
    expect(screen.queryByRole('button', { name: SAKEN.oppdater })).toBeNull();
  });

  it('avvises et nytt brev mens et lagret brev mangler i saken, sier saken at det er et tidligere brev som er lagret (#3380)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: vi
        .fn(demosak.hent)
        .mockImplementationOnce(demosak.hent)
        .mockRejectedValue(new ApiError(0, 'Nettbrudd.')),
      send: vi
        .fn()
        .mockResolvedValueOnce({ event_id: 'brev-1', versjon: 9 })
        .mockRejectedValue(new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' })),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const sett = { brevtekst: [] } as unknown as Parameters<typeof kjernesak.send>[1];
    expect(await kjernesak.send({ type: 'innlegg' }, sett)).toBe(true);
    expect(await screen.findByText(SAKEN.ikkeOppdatert.sendt)).toBeVisible();
    expect(await kjernesak.send({ type: 'innlegg' }, sett)).toBe(false);
    expect(await screen.findByText(new RegExp(SAKEN.ikkeOppdatert.tidligere))).toBeVisible();
    expect(screen.queryByText(SAKEN.ikkeOppdatert.sendt)).toBeNull();
  });

  // Kilde: oppdragsgiver 23.12 (#3380): får klienten ikke hentet saken, sier den det.
  it('kan ikke saken hentes etter at brevet er sendt, sier saken at det er lagret, til «Oppdater siden» har hentet den (#3380)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    let feiler = false;
    const hent: typeof demosak.hent = async (...a) => {
      if (feiler) throw new ApiError(500, 'Uventet feil.', { error: 'INTERNAL_ERROR' });
      return demosak.hent(...a);
    };
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send: async () => ({ event_id: 'brev-1', versjon: 9 }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const melding = () => screen.queryByText(SAKEN.ikkeOppdatert.sendt);
    expect(melding()).toBeNull();

    feiler = true;
    const sett = { brevtekst: [] } as unknown as Parameters<typeof kjernesak.send>[1];
    expect(await kjernesak.send({ type: 'innlegg' }, sett)).toBe(true);
    expect(await screen.findByText(SAKEN.ikkeOppdatert.sendt)).toBeVisible();

    feiler = false;
    const proevIgjen = screen.getByRole('button', { name: SAKEN.oppdater });
    proevIgjen.focus();
    await fireEvent.click(proevIgjen);
    await vi.waitFor(() => expect(melding()).toBeNull());
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('H2'));
  });

  it('avvises en sending, og saken ikke kan hentes på nytt, sier saken ikke at brevet er lagret (kontrollsak til #3380)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: vi
        .fn(demosak.hent)
        .mockImplementationOnce(demosak.hent)
        .mockRejectedValue(new ApiError(0, 'Nettbrudd.')),
      send: vi
        .fn()
        .mockRejectedValue(new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' })),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const sett = { brevtekst: [] } as unknown as Parameters<typeof kjernesak.send>[1];
    expect(await kjernesak.send({ type: 'innlegg' }, sett)).toBe(false);
    expect(await screen.findByText(new RegExp(SAKEN.ikkeOppdatert.kanVaereEndret))).toBeVisible();
    expect(screen.queryByText(SAKEN.ikkeOppdatert.sendt)).toBeNull();
    expect(screen.queryByText(new RegExp(SAKEN.ikkeOppdatert.tidligere))).toBeNull();
  });

  // Kilde: forventet resultat 1 i #3380.
  it.each([
    ['tjenesten svarer ikke', new ApiError(503, 'Tidsavbrudd.', { error: 'ACCESS_UNAVAILABLE' })],
    ['nettet er brutt', new ApiError(0, 'Nettbrudd.')],
  ])(
    'kan en ny sak ikke hentes etter at den er sendt, står kvitteringen sammen med lastefeilen, når %s (#3380)',
    async (_hva, feil) => {
      const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
      const kjernesak = lagKjernesak({
        sakId: demosak.sakId,
        prosjektId: 'demo',
        part: 'BH',
        hent: vi.fn().mockRejectedValueOnce(feil).mockImplementation(demosak.hent),
      });
      await kjernesak.last();
      render(Vardensak, { kjernesak, kvittering: NYSAK.kvittering });
      expect(screen.getByRole('status')).toHaveTextContent(NYSAK.kvittering);
      expect(screen.getByRole('alert')).toHaveTextContent(SAKEN.lastefeil);

      await fireEvent.click(screen.getByRole('button', { name: SAKEN.proevIgjen }));
      await vi.waitFor(() => expect(screen.queryByText(SAKEN.lastefeil)).toBeNull());
      // #3301: fokus går til kvitteringen, som i en sak som ble hentet med en gang.
      await vi.waitFor(() => expect(document.querySelector('[data-leveringen]')).toHaveFocus());
    }
  );

  // Kilde: DL-U21 punkt 2, og «Brukeren får vite at Catenda ikke svarer» i #3282.
  it('hindrer lista over teamene lesingen, står forklaringen fra serveren i stedet for den generelle', async () => {
    const forklaring = 'Løsningen har ikke fått svar fra Catenda på over 72 timer.';
    const kjernesak = lagKjernesak({
      sakId: 'sak-1',
      prosjektId: 'p-1',
      hent: async () => {
        throw new ApiError(503, forklaring, { error: 'CONTRACT_ACCESS_UNAVAILABLE' });
      },
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/p-1' });
    expect(screen.getByRole('alert')).toHaveTextContent(forklaring);
    expect(screen.queryByText(SAKEN.lastefeilBeklager)).toBeNull();
    expect(screen.getByRole('button', { name: SAKEN.proevIgjen })).toBeVisible();
  });

  it.each([403, 404])('viser samme vei til sakslisten ved HTTP %i (#2188)', async (status) => {
    const kjernesak = lagKjernesak({
      sakId: 'sak-1',
      prosjektId: 'p-1',
      hent: async () => {
        throw new ApiError(status, 'Teknisk detalj fra serveren.');
      },
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, saksliste: '/p-1' });
    const kortet = within(screen.getByRole('alert'));
    expect(
      kortet.getByRole('heading', { name: 'Saken finnes ikke, eller du har ikke tilgang til den' })
    ).toBeTruthy();
    expect(kortet.getByRole('link', { name: 'Til sakslisten' }).getAttribute('href')).toBe('/p-1');
    expect(kortet.queryByRole('button')).toBeNull();
  });

  it('«Prøv igjen» er opptatt mens saken lastes på nytt, og en ny feil viser når det sist ble forsøkt (#1373, funn 1)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    let svar!: (v: unknown) => void;
    const hent = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(500, 'Serveren svarte med feilkode 500 uten forklaring.'))
      .mockImplementationOnce(
        () => new Promise((_, avvis) => (svar = () => avvis(new ApiError(500, 'Igjen.'))))
      );
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak });

    await fireEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    const opptatt = await screen.findByRole('button', { name: 'Prøver igjen …' });
    expect(opptatt.getAttribute('aria-busy')).toBe('true');

    svar(null);
    const knapp = await screen.findByRole('button', { name: 'Prøv igjen' });
    expect(knapp.getAttribute('aria-busy')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/Sist forsøkt kl\.\u00a0\d\d\.\d\d\./);
    expect(screen.getByRole('alert').textContent).toContain(
      'Beklager, serveren svarte med en feil. Prøv igjen om litt.'
    );
  });
});
