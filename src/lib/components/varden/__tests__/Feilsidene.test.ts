/**
 * Feilsidene når innloggingen ikke svarer og når prosjektet ikke kan hentes (#3386): teksten for
 * hvert utfall, og aldri serverens melding (`system.md`, «Meldingene har tre former»).
 */
import { cleanup, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';

const { afterNavigate, refreshAll, getSession, getProject, sidetilstand } = vi.hoisted(() => ({
  afterNavigate: vi.fn(),
  refreshAll: vi.fn(),
  getSession: vi.fn(),
  getProject: vi.fn(),
  sidetilstand: { status: 200, error: null as App.Error | null, data: {} },
}));
vi.mock('$app/state', () => ({ page: sidetilstand }));
vi.mock('$app/navigation', () => ({ afterNavigate, refreshAll }));
vi.mock('#lib/api/auth.ts', () => ({ getSession, logout: vi.fn() }));
vi.mock('#lib/api/projects.ts', () => ({ getProject, listProjects: async () => [] }));

const { load: rot } = await import('../../../../routes/+layout');
const { load: prosjektet } = await import('../../../../routes/[prosjektId]/+layout');
const { default: Rotlayout } = await import('../../../../routes/+layout.svelte');
const { default: Feil } = await import('../../../../routes/+error.svelte');

type Lastet = { user: null; innloggingenSvarerIkke?: boolean };

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('innloggingen svarer ikke', () => {
  it('feilsiden står i stedet for innholdet', async () => {
    getSession.mockRejectedValue(new ApiError(503, 'Innlogging er midlertidig utilgjengelig.'));
    const data = (await rot({ url: new URL('http://x/p1') } as never)) as Lastet;
    expect(data.user).toBeNull();
    render(Rotlayout, {
      data: data as never,
      children: createRawSnippet(() => ({ render: () => '<p>Sakene i prosjektet</p>' })),
    });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Innloggingen er midlertidig utilgjengelig' })
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Prøv igjen' })).toBeVisible();
    expect(screen.queryByText('Sakene i prosjektet')).toBeNull();
  });

  // SvelteKit laster siden når pekeren går over lenken, og beholder resultatet til klikket.
  it.each([
    ['link', true, 1],
    ['enter', true, 0],
    ['link', undefined, 0],
  ])(
    'etter en navigering av typen %s, der innloggingenSvarerIkke er %s, hentes sesjonen på nytt %i ganger',
    (type, innloggingenSvarerIkke, ganger) => {
      render(Rotlayout, {
        data: { user: null, innloggingenSvarerIkke } as never,
        children: createRawSnippet(() => ({ render: () => '<p>Siden</p>' })),
      });
      afterNavigate.mock.calls[0][0]({ type });
      expect(refreshAll).toHaveBeenCalledTimes(ganger);
    }
  );
});

describe('prosjektet kan ikke hentes', () => {
  async function vis(feil: unknown) {
    getProject.mockRejectedValue(feil);
    const kastet = await Promise.resolve(
      prosjektet({ params: { prosjektId: 'p1' }, parent: async () => ({}) } as never)
    ).then(
      () => null,
      (e) => e as { status: number; body: App.Error }
    );
    sidetilstand.status = kastet!.status;
    sidetilstand.error = kastet!.body;
    render(Feil);
    return screen.getByRole('alert');
  }

  it.each([
    [500, 'SERVERENS MELDING', 'Prosjektet kunne ikke hentes', /serveren svarte med en feil/, true],
    [0, NETTFEIL, 'Prosjektet kunne ikke hentes', /Kontroller nettforbindelsen/, true],
    [
      404,
      'SERVERENS MELDING',
      'Prosjektet finnes ikke, eller du har ikke tilgang til det',
      /Kontroller lenken/,
      false,
    ],
    [
      403,
      'SERVERENS MELDING',
      'Prosjektet finnes ikke, eller du har ikke tilgang til det',
      /Kontroller lenken/,
      false,
    ],
  ])('status %i', async (status, melding, tittel, forklaring, kanProeves) => {
    const siden = await vis(new ApiError(status, melding));
    expect(screen.getByRole('heading', { level: 1, name: tittel })).toBeVisible();
    expect(siden).toHaveTextContent(forklaring);
    expect(siden).not.toHaveTextContent('SERVERENS MELDING');
    expect(screen.queryAllByRole('button', { name: 'Prøv igjen' })).toHaveLength(
      kanProeves ? 1 : 0
    );
    expect(screen.getByRole('link', { name: 'Til prosjektene' })).toHaveAttribute('href', '/');
  });
});

it('en adresse uten side sier at siden ikke finnes', () => {
  sidetilstand.status = 404;
  sidetilstand.error = { status: 404, message: 'Not Found' };
  render(Feil);
  expect(screen.getByRole('heading', { level: 1, name: 'Siden finnes ikke' })).toBeVisible();
  expect(screen.queryByText('Not Found')).toBeNull();
});
