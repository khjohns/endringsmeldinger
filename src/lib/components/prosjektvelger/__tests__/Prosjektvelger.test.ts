/**
 * Prosjektvelgeren (#2966). Kildene er designvalgene 15.12 i issuet og prototypen
 * `docs/design/prototyper/solfar/index.html#prosjekter`. Listen kommer fra serveren og er
 * mocket her; tilgangen til prosjektene prøves i serveren, ikke i denne testen.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import type { Project } from '#lib/types/project.ts';

const listProjects = vi.hoisted(() => vi.fn());
const getProject = vi.hoisted(() => vi.fn());
const goto = vi.hoisted(() => vi.fn());
const logout = vi.hoisted(() => vi.fn());
vi.mock('#lib/api/projects.ts', () => ({ listProjects, getProject }));
vi.mock('#lib/api/auth.ts', () => ({ logout }));
vi.mock('$app/navigation', () => ({ goto }));

const { default: Velger } = await import('../../../../routes/+page.svelte');
const { load: prosjektLoad } = await import('../../../../routes/[prosjektId]/+layout.ts');
const { default: Prosjektlayout } = await import('../../../../routes/[prosjektId]/+layout.svelte');

const INGRID = { id: 'bruker-a', email: 'a@example.no', name: 'Ingrid Berg' };
const ANDRE = { id: 'bruker-b', email: 'b@example.no', name: 'Ola Nordmann' };

function prosjekt(
  id: string,
  name: string,
  { description = '', forkortelse = '', aktiv = true } = {}
): Project {
  return {
    id,
    organisasjon_id: 'org',
    name,
    description,
    settings: forkortelse ? { contract: { kontraktsforkortelse: forkortelse } } : {},
    created_at: '2026-01-01',
    is_active: aktiv,
  };
}

const SJU = [
  prosjekt('p-fjord', 'Fjordbyen skole', {
    description: 'Ny barneskole og flerbrukshall',
    forkortelse: 'K201',
  }),
  prosjekt('p-okern', 'Økern idrettspark', { forkortelse: 'K301' }),
  prosjekt('p-bjerke', 'Bjerke helsehus', { description: 'Rehabilitering av hovedbygg' }),
  prosjekt('p-aker', 'Aker brygge'),
  prosjekt('p-nord', 'Nordenga barnehage', { forkortelse: 'K105' }),
  prosjekt('p-vestli', 'Vestli sykehjem', { forkortelse: 'K106', aktiv: false }),
  prosjekt('p-lille', 'Lilleaker skole', { forkortelse: 'K202' }),
];
const ATTE = [...SJU, prosjekt('p-stovner', 'Stovner bad', { description: 'Nytt basseng' })];

async function aapne(prosjekter: Project[] | Error, bruker = INGRID) {
  if (prosjekter instanceof Error) listProjects.mockRejectedValueOnce(prosjekter);
  else listProjects.mockResolvedValueOnce(prosjekter);
  const vist = render(Velger, { props: { data: { user: bruker } } });
  await waitFor(() => expect(screen.queryByText('Henter prosjekter …')).not.toBeInTheDocument());
  return vist;
}

const radnavn = (liste: HTMLElement) =>
  within(liste)
    .getAllByRole('link')
    .map((a) => a.querySelector('.navn')?.firstChild?.textContent?.trim());

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('prosjektvelgeren', () => {
  it('#3048: banneret er fjordutsnittet fra pakken og er dekorativt', async () => {
    const { container } = await aapne(SJU);
    const banner = container.querySelector('img.banner')!;
    expect(banner).toHaveAttribute('alt', '');
    expect(banner.getAttribute('srcset')).toMatch(/fjord-1100.*1100w.*fjord-2172.*2172w/);
    expect(screen.getByRole('heading', { level: 1, name: 'Velg prosjekt' })).toBeInTheDocument();
  });

  it('#2966: uten prosjekter står tom liste uten søk', async () => {
    await aapne([]);
    expect(screen.getByRole('heading', { name: 'Ingen prosjekter ennå' })).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mangler du et prosjekt?' })).toBeInTheDocument();
  });

  it('#2966: ett prosjekt åpnes direkte og erstatter forsiden i historikken', async () => {
    listProjects.mockResolvedValueOnce([prosjekt('p-eneste', 'Eneste prosjekt')]);
    render(Velger, { props: { data: { user: INGRID } } });
    await waitFor(() => expect(goto).toHaveBeenCalledWith('/p-eneste', { replace: true }));
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('#2966 valg 5 og 8: sju prosjekter står alfabetisk uten søk, med de inaktive nederst (DL-U17, designdelen)', async () => {
    await aapne(SJU);
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByText('7 prosjekter')).toBeInTheDocument();
    const [aktive, inaktive] = screen.getAllByRole('list');
    expect(radnavn(aktive)).toEqual([
      'Aker brygge',
      'Bjerke helsehus',
      'Fjordbyen skole',
      'Lilleaker skole',
      'Nordenga barnehage',
      'Økern idrettspark',
    ]);
    expect(screen.getByRole('heading', { name: 'Inaktive' })).toBeInTheDocument();
    expect(radnavn(inaktive)).toEqual(['Vestli sykehjem']);
    expect(screen.getByRole('link', { name: /Fjordbyen skole/ })).toHaveAttribute(
      'href',
      '/p-fjord'
    );
    expect(screen.getByText('K201 · Ny barneskole og flerbrukshall')).toBeInTheDocument();
    expect(screen.getByText('K301')).toBeInTheDocument();
    expect(screen.getByText('Rehabilitering av hovedbygg')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aker brygge' }).querySelector('.under')).toBeNull();
  });

  it('#2966: en prosjekt-ID med tegn som må kodes, gir samme lenke i listen og ved Enter', async () => {
    const spesiell = prosjekt('p #1?', 'Spesielt prosjekt');
    await aapne([...ATTE.slice(0, 7), spesiell]);
    expect(screen.getByRole('link', { name: 'Spesielt prosjekt' })).toHaveAttribute(
      'href',
      '/p%20%231%3F'
    );
    const sok = screen.getByRole('searchbox', { name: 'Søk i prosjekter' });
    await fireEvent.input(sok, { target: { value: 'spesielt' } });
    await fireEvent.keyDown(sok, { key: 'Enter' });
    expect(goto).toHaveBeenCalledWith('/p%20%231%3F');
  });

  it('#2966 valg 8: uten inaktive prosjekter står ingen overskrift for dem', async () => {
    await aapne(SJU.filter((p) => p.is_active));
    expect(screen.queryByRole('heading', { name: 'Inaktive' })).toBeNull();
  });

  it('#2966 valg 3: fra åtte prosjekter søker feltet i navn, kontraktsforkortelse og beskrivelse', async () => {
    await aapne(ATTE);
    const sok = screen.getByRole('searchbox', { name: 'Søk i prosjekter' });

    await fireEvent.input(sok, { target: { value: 'k20' } });
    expect(screen.getByText('2 av 8 prosjekter')).toBeInTheDocument();
    expect(radnavn(screen.getByRole('list'))).toEqual(['Fjordbyen skole', 'Lilleaker skole']);

    await fireEvent.input(sok, { target: { value: 'BASSENG' } });
    expect(screen.getByText('1 av 8 prosjekter')).toBeInTheDocument();
    await fireEvent.keyDown(sok, { key: 'Enter' });
    expect(goto).toHaveBeenCalledWith('/p-stovner');

    await fireEvent.input(sok, { target: { value: 'økern' } });
    expect(radnavn(screen.getByRole('list'))).toEqual(['Økern idrettspark']);
  });

  it('#2966 valg 3: Enter åpner ingenting når søket har flere treff', async () => {
    await aapne(ATTE);
    const sok = screen.getByRole('searchbox', { name: 'Søk i prosjekter' });
    await fireEvent.input(sok, { target: { value: 'skole' } });
    await fireEvent.keyDown(sok, { key: 'Enter' });
    expect(goto).not.toHaveBeenCalled();
  });

  it('#2966: søk uten treff kan nullstilles, og fokus går tilbake til søkefeltet', async () => {
    await aapne(ATTE);
    const sok = screen.getByRole('searchbox', { name: 'Søk i prosjekter' });
    await fireEvent.input(sok, { target: { value: 'finnes ikke' } });
    expect(screen.getByRole('heading', { name: 'Ingen treff' })).toBeInTheDocument();
    expect(screen.getByText('0 av 8 prosjekter')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Nullstill søk' }));
    expect(sok).toHaveValue('');
    expect(sok).toHaveFocus();
    expect(screen.getByText('8 prosjekter')).toBeInTheDocument();
  });

  it('#2966 valg 4: sist åpnet står først med merket, også når prosjektet er avsluttet', async () => {
    localStorage.setItem('termino:sist-aapnet:bruker-a', 'p-vestli');
    await aapne(SJU);
    const [aktive] = screen.getAllByRole('list');
    expect(radnavn(aktive)[0]).toBe('Vestli sykehjem');
    expect(within(aktive).getAllByRole('link')[0]).toHaveTextContent('Sist åpnet');
    expect(screen.getAllByText('Sist åpnet')).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'Inaktive' })).toBeNull();
  });

  it('#2966 valg 4: en lagret ID som ikke er i listen fra serveren, legger ikke til et prosjekt', async () => {
    localStorage.setItem('termino:sist-aapnet:bruker-a', 'p-uten-tilgang');
    await aapne(SJU);
    expect(screen.queryByText('Sist åpnet')).toBeNull();
    expect(
      screen.getAllByRole('link', { name: /./ }).map((a) => a.getAttribute('href'))
    ).not.toContain('/p-uten-tilgang');
    expect(screen.getByText('7 prosjekter')).toBeInTheDocument();
  });

  it('#2966 valg 4: etter bytte av konto vises ikke forrige brukers sist åpnet', async () => {
    localStorage.setItem('termino:sist-aapnet:bruker-a', 'p-okern');
    await aapne(SJU, ANDRE);
    expect(screen.queryByText('Sist åpnet')).toBeNull();
    expect(radnavn(screen.getAllByRole('list')[0])[0]).toBe('Aker brygge');
  });

  it('#2966: feil ved henting kan prøves igjen, og fokus går til overskriften', async () => {
    await aapne(new Error('nett'));
    expect(
      screen.getByRole('heading', { name: 'Prosjektene kunne ikke hentes' })
    ).toBeInTheDocument();
    listProjects.mockResolvedValueOnce(SJU);
    await fireEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    await waitFor(() => expect(screen.getByText('7 prosjekter')).toBeInTheDocument());
    expect(listProjects).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  });

  it('#2966 valg 6: brukermenyen har initialene og navnet i det tilgjengelige navnet, og lukkes når fokus går ut av den', async () => {
    await aapne(SJU);
    const knapp = screen.getByRole('button', { name: 'IB Brukermeny for Ingrid Berg' });
    expect(knapp).toHaveAttribute('aria-expanded', 'false');
    await fireEvent.click(knapp);
    expect(knapp).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Logget inn med Catenda')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Om Termino' })).toHaveAttribute('href', '/om-termino');
    await fireEvent.click(screen.getByRole('button', { name: 'Logg ut' }));
    expect(logout).toHaveBeenCalledOnce();

    await fireEvent.focusOut(screen.getByRole('button', { name: 'Logg ut' }), {
      relatedTarget: screen.getAllByRole('link', { name: /Fjordbyen/ })[0],
    });
    expect(knapp).toHaveAttribute('aria-expanded', 'false');
    await fireEvent.click(knapp);
    await fireEvent.keyDown(document, { key: 'Escape' });
    expect(knapp).toHaveAttribute('aria-expanded', 'false');
    expect(knapp).toHaveFocus();
  });

  it('#2966: utloggingen som feiler, sier fra i menyen', async () => {
    logout.mockRejectedValueOnce(new Error('nett'));
    await aapne(SJU);
    await fireEvent.click(screen.getByRole('button', { name: 'IB Brukermeny for Ingrid Berg' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Logg ut' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Kunne ikke logge ut. Prøv igjen.');
  });
});

describe('sist åpnet fra prosjektet', () => {
  const kjorLoad = (prosjektId: string) =>
    prosjektLoad({
      params: { prosjektId },
      parent: async () => ({ user: INGRID }),
    } as unknown as Parameters<typeof prosjektLoad>[0]);

  const vis = (bruker: typeof INGRID | null, prosjekt: Project | null) =>
    render(Prosjektlayout, {
      props: {
        data: { user: bruker, project: prosjekt },
        children: createRawSnippet(() => ({ render: () => '<p></p>' })),
      },
    });

  it('#2966 valg 4: et prosjekt som vises, lagres under brukerens ID', () => {
    vis(INGRID, SJU[0]);
    expect(localStorage.getItem('termino:sist-aapnet:bruker-a')).toBe('p-fjord');
    expect(localStorage.getItem('termino:sist-aapnet:bruker-b')).toBeNull();
  });

  it('#2966 valg 4: uten innlogget bruker lagres ingenting', () => {
    vis(null, SJU[0]);
    expect(localStorage.length).toBe(0);
  });

  it('#2966 valg 4: forhåndslasting ved hover lagrer ikke prosjektet', async () => {
    getProject.mockResolvedValueOnce(SJU[1]);
    await kjorLoad('p-okern');
    expect(localStorage.length).toBe(0);
  });
});

describe('prosjektnavnet i topplinja etter antallet prosjekter (#2987 valg 2)', () => {
  const kjorLoad = () =>
    prosjektLoad({
      params: { prosjektId: 'p-fjord' },
      parent: async () => ({ user: INGRID }),
    } as unknown as Parameters<typeof prosjektLoad>[0]) as Promise<{ flereProsjekter: boolean }>;

  it('#2987: med ett prosjekt er det ikke flere prosjekter å bytte til', async () => {
    getProject.mockResolvedValueOnce(SJU[0]);
    listProjects.mockResolvedValueOnce([SJU[0]]);
    expect((await kjorLoad()).flereProsjekter).toBe(false);
  });

  it('#2987: med to prosjekter er det et prosjekt å bytte til', async () => {
    getProject.mockResolvedValueOnce(SJU[0]);
    listProjects.mockResolvedValueOnce(SJU.slice(0, 2));
    expect((await kjorLoad()).flereProsjekter).toBe(true);
  });

  it('#2987: når listen ikke kan hentes, står lenken til prosjektvelgeren', async () => {
    getProject.mockResolvedValueOnce(SJU[0]);
    listProjects.mockRejectedValueOnce(new Error('nett'));
    expect((await kjorLoad()).flereProsjekter).toBe(true);
  });
});
