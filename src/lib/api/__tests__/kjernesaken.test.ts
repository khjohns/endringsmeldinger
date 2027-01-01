import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../client';
import {
  hentBrevPdf,
  hentKjernesakMedMerking,
  hentSaksmerkingForNySak,
  slettKjernevedlegg,
} from '../kjerne';

vi.mock('../client', async (original) => ({
  ...(await original<typeof import('../client')>()),
  apiFetch: vi.fn(),
}));

const SAKEN = {
  sak_id: 's-1',
  journal: [],
  leveringsoppdrag: [],
  catenda_lenke: null,
  part: 'TE',
  sakskode: null,
  kan_foreslaa_sakskode: true,
};

describe('saken med merkingen (review av #2202)', () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it.each(['TE', null])('tildelt sakskode lastes via saken for %s (#2210)', async (part) => {
    const sakskode = { kode: 'koe', loepenummer: 17 };
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...SAKEN, part, sakskode, kontraktsforkortelse: null })
      .mockResolvedValueOnce({ frister: [], saker_ikke_forstaatt: [] });
    const sak = await hentKjernesakMedMerking('s-1', 'p-1');
    expect(sak.merking?.sakskode).toEqual(sakskode);
    expect(vi.mocked(apiFetch).mock.calls.map(([sti]) => sti)).toEqual([
      '/api/kjerne/saker/s-1',
      '/api/projects/p-1/kontraktsfrister',
    ]);
  });

  it('gir forhåndsvisningen hodet fra både en tildelt sak og en ny sak (LV-U88, MM-U58)', async () => {
    const sakskode = { kode: 'koe', loepenummer: 17 };
    const brevhode = {
      prosjektnavn: 'Skolegården',
      kontraktsnavn: 'Ombygging',
      websak_saksnummer: '26/0042',
      avsender: { navn: 'Ada Li', organisasjon: 'Bygg AS' },
      mottaker: { navn: 'Per Vik', stilling: 'Prosjektleder', organisasjon: 'Kommunen' },
      kopi: [{ navn: 'Mia Berg', organisasjon: 'Tilsyn AS' }],
    };
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({ ...SAKEN, sakskode, brevhode, kontraktsforkortelse: 'K201' })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...sakskode, brevhode, kontraktsforkortelse: 'K201' })
      // Fristtabellen til den nye saken (#3000).
      .mockResolvedValueOnce(null);
    expect((await hentKjernesakMedMerking('s-1', 'p-1')).merking?.brevhode).toEqual(brevhode);
    expect((await hentSaksmerkingForNySak('p-1')).brevhode).toEqual(brevhode);
  });

  it('dagene i endringsordrene har sakene som bestrider dem, og dagene utenfor datoen har grunnen (EO-U77, #3687)', async () => {
    const sakskode = { kode: 'eo', loepenummer: 1 };
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ...SAKEN,
        sakskode: { kode: 'koe', loepenummer: 17 },
        kontraktsforkortelse: null,
      })
      .mockResolvedValueOnce({
        frister: [
          {
            frist_id: 1,
            nummer: '2',
            navn: 'Overtakelse',
            dato: '2027-03-01',
            dagmulktbelagt: true,
            dato_etter_forlengelsene: '2027-03-11',
            saker_uten_ny_frist: ['s-2'],
            forlengelser: [
              {
                sak_id: 'eo-1',
                sakskode,
                dager: 10,
                erstattes_av: ['s-1', 's-3'],
                bestridt_av: ['s-1'],
              },
            ],
            ikke_tatt_med: [{ sak_id: 'koe-2', sakskode: null, dager: 5, grunnlag: 'avtalt' }],
          },
        ],
        saker_ikke_forstaatt: [],
      });
    const { merking } = await hentKjernesakMedMerking('s-1', 'p-1');
    expect(merking?.fristdatoer).toEqual([
      {
        fristId: 1,
        dato: '2027-03-01',
        dagmulktbelagt: true,
        sakerUtenNyFrist: ['s-2'],
        forlengelser: [
          {
            sakId: 'eo-1',
            sakskode,
            dager: 10,
            erstattesAv: ['s-1', 's-3'],
            bestridtAv: ['s-1'],
          },
        ],
        utenforDatoen: [{ sakId: 'koe-2', sakskode: null, dager: 5, grunnlag: 'avtalt' }],
      },
    ]);
  });

  it('en 403 fra merkingen etter at saken er lest, sier ikke at saken mangler tilgang', async () => {
    vi.mocked(apiFetch).mockImplementation(async (...a: unknown[]) => {
      const sti = String(a[0]);
      if (sti.endsWith('/sakskode')) throw new ApiError(403, 'Mangler rolle.');
      if (sti.includes('kontraktsfrister')) return { frister: [] };
      return SAKEN;
    });
    const feil = await hentKjernesakMedMerking('s-1', 'p-1').catch((e: unknown) => e);
    expect(feil).toBeInstanceOf(ApiError);
    expect((feil as ApiError).status).not.toBe(403);
  });

  it('kontrollsak: en 403 på saken selv står', async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(403, 'Ingen tilgang.'));
    const feil = await hentKjernesakMedMerking('s-1', 'p-1').catch((e: unknown) => e);
    expect((feil as ApiError).status).toBe(403);
  });
});

it('henter det sendte brevet som PDF i prosjektet fra ruta og avviser andre svar', async () => {
  const hent = vi.spyOn(globalThis, 'fetch');
  try {
    hent.mockResolvedValueOnce(
      new Response('brev', { headers: { 'content-type': 'application/pdf' } })
    );
    const pdf = await hentBrevPdf('sak', 'brev-2', 'p-1');
    expect(pdf.type).toBe('application/pdf');
    expect(hent).toHaveBeenCalledWith('/api/kjerne/saker/sak/brev/brev-2', {
      credentials: 'include',
      headers: { 'X-Project-ID': 'p-1' },
    });
    hent.mockResolvedValueOnce(
      new Response('logg inn', { headers: { 'content-type': 'text/html' } })
    );
    await expect(hentBrevPdf('sak', 'brev-2', 'p-1')).rejects.toThrow();
  } finally {
    hent.mockRestore();
  }
});

it('vedlegget slettes i saken og prosjektet det ble lastet opp i (#1653)', async () => {
  vi.mocked(apiFetch).mockReset().mockResolvedValueOnce({ success: true });
  await slettKjernevedlegg('s-1', 'v-1', 'p-1');
  expect(apiFetch).toHaveBeenCalledWith('/api/kjerne/saker/s-1/vedlegg/v-1', {
    method: 'DELETE',
    headers: { 'X-Project-ID': 'p-1' },
  });
});
