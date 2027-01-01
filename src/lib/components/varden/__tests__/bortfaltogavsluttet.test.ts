/**
 * Sidene når kravet er falt bort eller trukket, og når avslaget på forholdet er godtatt (VS-U146
 * punkt 12 og 20, KA-U88 punkt 13, KA-U92, OV-U144 punkt 3), og standpunktet når byggherren ikke har
 * noen innsigelse. Sakene er skrevet av kjernen.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import { visSaken } from './dokumentsak';
import { leselinjene, standpunkttekst } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  hovedkategori: 'endring',
  underkategori: 'irregulaer_endring',
};
const VEDERLAG: Handling = { handling: 'krav', spor: 'vederlag', belop: 300000 };
const FRIST: Handling = { handling: 'krav', spor: 'frist', dager: 10 };
const svar = (
  resultat: 'godkjent' | 'avslaatt' | 'paalegg_frafalt',
  varslet_i_tide = true
): Handling => ({
  handling: 'brev',
  svar: [{ spor: 'forhold', resultat, varslet_i_tide, utdypning: 'Begrunnelsen.' }],
});
const nyttSvar = (resultat: 'godkjent' | 'avslaatt', varslet_i_tide = true): Handling => ({
  handling: 'revisjon',
  spor: 'forhold',
  resultat,
  varslet_i_tide,
  utdypning: 'Begrunnelsen.',
});
const GODTA: Handling = { handling: 'aksept', spor: 'forhold' };

async function vis(steg: Handling[], spor: Spor, part: Part = 'TE') {
  const bane = minnebane({ sakstittel: 'Fasaden' });
  await kjoer({ id: 'bortfalt', rader: [], start: null, steg, kontroller: [] }, bane);
  await visSaken(await bane.journal(), part, spor);
  await screen.findByRole('heading', { level: 1 });
}

const teksten = () => document.body.textContent!.replace(/\s+/g, ' ');
/** `a` står før `b` på siden. */
const staarFoer = (a: Element, b: Element) =>
  !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const FRAFALLET = [svar('paalegg_frafalt', false), GODTA, nyttSvar('godkjent')];

describe('siden for et krav som er falt bort uten svar', () => {
  it.each([
    ['vederlag', VEDERLAG, 'krav om vederlagsjustering'],
    ['frist', FRIST, 'krav om fristforlengelse'],
  ] as const)(
    '%s: kravet er falt bort, og det nye kravet og varslene står etter kravet og ikke i tråden',
    async (spor, krav, navnet) => {
      await vis([PAABEROPELSE, krav, ...FRAFALLET], spor);
      const kortet = screen.getByRole('heading', { name: 'Kravet og svaret' }).closest('section')!;
      // #3631: Vederlaget viser hva som har skjedd med hver kravpost.
      expect(kortet).toHaveTextContent(
        spor === 'vederlag' ? 'P1 · Falt bort' : 'Kravet er falt bort.'
      );
      expect(teksten()).not.toContain('Byggherren har ikke svart på dette kravet.');
      expect(kortet).not.toHaveTextContent('Totalentreprenøren krever');

      const nytt = screen.getByRole('button', { name: `Send ${navnet}` });
      const varslene = screen.getByRole('region', { name: 'Varsler du kan sende' });
      expect(staarFoer(kortet, nytt)).toBe(true);
      expect(staarFoer(nytt, varslene)).toBe(true);
    }
  );

  it('et trukket krav sier at det er trukket (OV-U144 punkt 3)', async () => {
    await vis([PAABEROPELSE, VEDERLAG, { handling: 'trekk', spor: 'vederlag' }], 'vederlag');
    const kortet = screen.getByRole('heading', { name: 'Kravet og svaret' }).closest('section')!;
    expect(kortet).toHaveTextContent('P1 · Trukket');
    expect(kortet).not.toHaveTextContent('P1 · Falt bort');
    expect(teksten()).not.toContain('Byggherren har ikke svart på dette kravet.');
  });

  it('et krav som står, er fortsatt ubesvart', async () => {
    await vis([PAABEROPELSE, VEDERLAG], 'vederlag');
    expect(teksten()).toContain('Byggherren har ikke svart på dette kravet.');
    expect(teksten()).toContain('Totalentreprenøren krever');
  });
});

describe('avslaget på forholdet er godtatt', () => {
  it('siden sier hva det eldre svaret var, og at saken er avsluttet, uten å si om enigheten står', async () => {
    await vis(
      [PAABEROPELSE, svar('avslaatt'), nyttSvar('godkjent'), nyttSvar('avslaatt'), GODTA],
      'forhold'
    );
    const tidligere = within(screen.getByRole('region', { name: 'Det tidligere svaret' }));
    expect(tidligere.getByText('Svaret i brev 3 samsvarte med påberopelsen.')).toBeInTheDocument();
    expect(
      tidligere.getByText('Avslaget i brev 4 er godtatt i brev 5, og saken er avsluttet.')
    ).toBeInTheDocument();
    expect(teksten()).not.toMatch(/Partene er enige om svaret|avviker fra denne enigheten/);
  });

  it('en påberopelse avslaget ikke gjaldt, står ikke som ubesvart (KA-U92)', async () => {
    await vis([PAABEROPELSE, svar('avslaatt'), PAABEROPELSE, GODTA], 'forhold');
    expect(teksten()).toContain('Avslaget i brev 2 er godtatt i brev 4, og saken er avsluttet.');
    expect(teksten()).not.toContain('Byggherren har ikke svart på denne påberopelsen.');
    expect(teksten()).not.toContain('Partene er enige om svaret');
  });

  it('før aksepten står enigheten med det nye svaret (OV-U110)', async () => {
    await vis([PAABEROPELSE, svar('godkjent'), nyttSvar('avslaatt')], 'forhold');
    expect(teksten()).toContain(
      'Partene er enige om svaret i brev 2, fordi det samsvarte med påberopelsen. Brev 3 avviker fra denne enigheten.'
    );
  });
});

describe('uten innsigelse mot varselet', () => {
  it('et internt valg om varselet gjengis ikke som meddelt på siden for forholdet (MM-U60 punkt 7)', async () => {
    await vis([PAABEROPELSE, svar('avslaatt')], 'forhold');
    expect(teksten()).not.toContain('Byggherren har ingen innsigelse mot varselet');
    expect(teksten()).not.toMatch(/godkjenner at .* i tide/);
  });

  it('siden for forholdet sier at byggherren ikke har noen innsigelse', async () => {
    await vis([PAABEROPELSE, svar('avslaatt', false), nyttSvar('avslaatt')], 'forhold');
    expect(teksten()).toContain(
      'Byggherren har ingen innsigelse mot varselet etter punkt 32.2 i brev 1.'
    );
    expect(teksten()).not.toMatch(/godkjenner at .* i tide/);
  });

  const rettidig = (hjemmel: string) =>
    ({ art: 'rettidighet', id: 's', gjelder: 'P', hjemmel, iTide: true }) as never;
  it.each([
    [rettidig('33.4'), 'Byggherren har ingen innsigelse mot varselet etter punkt 33.4'],
    [rettidig('34.3.3'), 'Byggherren har ingen innsigelse mot varselet etter punkt 34.3.3'],
    [
      rettidig('33.6.2'),
      'Byggherren har ingen innsigelse mot svaret på forespørselen etter punkt 33.6.2',
    ],
    [
      { art: 'spesifisering', id: 's', iTide: true } as never,
      'Byggherren har ingen innsigelse mot når kravet om antall dager ble spesifisert (punkt 33.6.1)',
    ],
  ])('standpunktet til vederlaget og fristen: %#', (s, tekst) => {
    expect(standpunkttekst(s, false).replace(/\u00a0/g, ' ')).toBe(tekst);
  });

  it('raden for kravposten sier det i kortform', () => {
    const linjer = leselinjene(
      [{ standpunkt: rettidig('34.3.3') }] as never,
      { id: 'P' } as never,
      () => ''
    );
    expect(linjer.map((l) => l.replace(/\u00a0/g, ' '))).toEqual([
      'Ingen innsigelse mot varselet etter punkt 34.3.3',
    ]);
  });
});
