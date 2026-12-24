/**
 * Siden for en ny sak og utkastet i nettleseren (#1508, #3465): teksten parten har skrevet, går ikke tapt
 * uten beskjed når siden lastes på nytt eller utkastet er endret i en annen fane.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Utfylling } from '../nysak';
import { merkInnlogget } from '../lagredeutkast';
import { NYSAK, USENDT } from '../tekster';
import { nySakUtkast } from '../utkastet';
import { etterFeiletForsoek } from '../ventende';

const goto = vi.hoisted(() => vi.fn());
vi.mock('$app/state', () => ({
  page: {
    params: { prosjektId: 'p-1' },
    url: new URL('http://lokal/p-1/ny'),
    state: {},
    data: { user: { id: 'bruker-a' } },
  },
}));
vi.mock('$app/navigation', () => ({ goto, beforeNavigate: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: () => '/p-1' }));
const NySakSiden = (await import('../../../../routes/[prosjektId]/ny/+page.svelte')).default;

const utfylling = (beskrivelse: string): Utfylling => ({
  forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
  tittel: 'Teglforblending på fasaden',
  beskrivelse,
  dato: '2026-09-15',
  endringsordre: '',
  vedlegg: [],
});
const IDENE = { sakId: 'sak-1', kommandoId: 'kommando-1' };
const lagret = () => nySakUtkast('bruker-a', 'p-1').les()?.utfylling.beskrivelse;
const tittelen = () => screen.findByLabelText<HTMLInputElement>(NYSAK.sakstittel);
/** Den andre fanen lagrer utkastet til en ny sak. */
function iDenAndre(beskrivelse: string) {
  const utkastet = nySakUtkast('bruker-a', 'p-1');
  utkastet.les();
  utkastet.lagre({ ...IDENE, utfylling: utfylling(beskrivelse) });
  const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
  dispatchEvent(new StorageEvent('storage', { key }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  goto.mockClear();
  merkInnlogget('bruker-a');
});
afterEach(cleanup);

it('teksten som er rettet etter en avvist sending, står etter en ny lasting', async () => {
  etterFeiletForsoek(
    'bruker-a',
    'p-1',
    { ...IDENE, utkast: utfylling('Teksten som ble avvist.') },
    'avvist'
  );
  iDenAndre('Teksten som er rettet.');
  render(NySakSiden);
  await tittelen();
  expect(screen.getByDisplayValue('Teksten som er rettet.')).toBeVisible();
  expect(lagret()).toBe('Teksten som er rettet.');
});

it('er utkastet lagret her, går siden til sakslisten når det er endret i en annen fane', async () => {
  iDenAndre('Teglforblendingen er pålagt.');
  render(NySakSiden);
  await tittelen();
  iDenAndre('Teglforblendingen er pålagt i møte.');
  await waitFor(() => expect(goto).toHaveBeenCalledWith('/p-1'));
});

it('står teksten på siden når den ikke er lagret, fordi forholdet ikke er valgt', async () => {
  render(NySakSiden);
  await fireEvent.input(await tittelen(), { target: { value: 'Ny port i akse 4' } });
  iDenAndre('Teglforblendingen er pålagt.');
  expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
  const teksten = within(screen.getByRole('region', { name: NYSAK.tittel }));
  expect(teksten.getByText('Ny port i akse 4')).toBeVisible();
  expect(goto).not.toHaveBeenCalled();
});
