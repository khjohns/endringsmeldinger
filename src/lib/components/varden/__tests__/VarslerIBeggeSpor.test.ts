/** KO-40. Varsler uten krav i en eksisterende sak (VS-U127, VS-U146 punkt 8 og M5). */
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const paaberopt = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    klar_over_forholdet: '2026-09-25',
  },
  utdypning: 'Fjell der grunnundersøkelsen viste løsmasser.',
});

const knapp = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
async function beggeVarslene(journal = paaberopt) {
  const s = await visSaken(journal, 'TE', 'vederlag');
  await knapp('Send varsel om vederlagsjustering');
  await knapp('Legg til et varsel');
  await fireEvent.click(screen.getByRole('radio', { name: /^Varsel om fristforlengelse/ }));
  await knapp('Ferdig');
  return s;
}

async function send(til: string) {
  await fireEvent.click(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
  );
  await knapp(`Send til ${til}`);
}

it('KO-40 gir ett brev med begge varsler og ett svar fra hvert spor (#3638, VS-U127, VS-U163)', async () => {
  const s = await beggeVarslene();
  expect(screen.queryByText(/^Er årsaken til at fremdriften hindres/)).toBeNull();
  await knapp('Se brevet før sending');
  const brev = await screen.findByRole('article', {
    name: 'Varsel om vederlagsjustering og fristforlengelse i sak KOE-17',
  });
  expect(tekst(document.body)).toContain('Kravet kan tapes hvis varselet kommer for sent.');
  expect(tekst(document.body)).toContain('Hvert varsel står som et eget avsnitt i brevet.');
  expect(tekst(brev)).toContain(
    'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.'
  );
  expect(tekst(brev)).toContain(
    'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt 33.4.'
  );
  await send('byggherren');
  await waitFor(() => expect(s.tilServeren).toHaveLength(1));
  expect(s.tilServeren[0]?.type).toBe('send_varsel');
  expect(s.tilServeren[0]?.varsler).toEqual([{ hjemmel: '34.1.2' }, { hjemmel: '33.4' }]);
  let journal = skrevet(paaberopt, 'TE', s.tilServeren[0]);
  for (const [spor, navn, hjemmel] of [
    ['vederlag', 'vederlagsjustering', '34.1.2'],
    ['frist', 'fristforlengelse', '33.4'],
  ] as const) {
    cleanup();
    const bh = await visSaken(journal, 'BH', spor);
    const traad = within(await screen.findByRole('list', { name: 'Brevene, nyeste først' }));
    expect(traad.getByText('Varsel om vederlagsjustering og fristforlengelse')).toBeInTheDocument();
    await knapp(`Svar på varselet om ${navn}`);
    await fireEvent.click(screen.getByRole('radio', { name: 'Varselet kom for sent' }));
    await knapp('Se brevet før sending');
    await send('totalentreprenøren');
    await waitFor(() => expect(bh.tilServeren).toHaveLength(1));
    const gjelder = bh.kjernesak.utledning!.spor[spor].varsler[hjemmel]!.id;
    expect(bh.tilServeren[0]).toMatchObject({
      type: 'brev',
      svar: [{ spor, gjelder, vurderinger: { varslet_i_tide: false } }],
    });
    journal = skrevet(journal, 'BH', bh.tilServeren[0]);
  }
});

it('viser tidligere varsler og beholder svaret om årsaken i utkastet (VS-U163 punkt 1)', async () => {
  const tidligere = skrevet(paaberopt, 'TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '33.4' }],
  });
  const s = await beggeVarslene(tidligere);
  expect(screen.getByText('Varsel om fristforlengelse er gitt i brev 2.')).toBeInTheDocument();
  expect(screen.getByText(/^Er årsaken til at fremdriften hindres/)).toBeInTheDocument();
  await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
  await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
  await knapp('Fortsett utkastet');
  expect(screen.getByRole('radio', { name: 'Nei' })).toBeChecked();
  expect(screen.getByText(/^Vi foreslår at du oppretter en ny sak/)).toBeInTheDocument();
  await knapp('Se brevet før sending');
  await send('byggherren');
  await waitFor(() =>
    expect(s.tilServeren).toMatchObject([
      {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.1.2' }, { hjemmel: '33.4' }],
      },
    ])
  );
});

it('mangler arbeidet på én rad, holdes også fristvarselet tilbake til raden er rettet (VS-U127)', async () => {
  const s = await beggeVarslene();
  await knapp('Endre varsel om vederlagsjustering');
  expect(screen.queryByRole('radio', { name: /^Varsel om fristforlengelse/ })).toBeNull();
  await fireEvent.click(screen.getByRole('radio', { name: /^Varsel før regningsarbeidet/ }));
  await knapp('Se brevet før sending');
  expect(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' })).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  expect(s.tilServeren).toHaveLength(0);
  await fireEvent.input(screen.getByLabelText('Arbeidet varselet gjelder'), {
    target: { value: 'Peling' },
  });
  await knapp('Se brevet før sending');
  await send('byggherren');
  await waitFor(() => expect(s.tilServeren).toHaveLength(1));
  expect(s.tilServeren[0]?.varsler).toEqual([
    { hjemmel: '34.4', arbeid: 'Peling' },
    { hjemmel: '33.4' },
  ]);
});

it('viser risikoen etter 33.4 også når TE fjerner vederlagsvarselet (#3638)', async () => {
  const s = await beggeVarslene();
  await knapp('Endre varsel om vederlagsjustering');
  await knapp('Fjern varsel om vederlagsjustering');
  await knapp('Se brevet før sending');
  await screen.findByRole('article', {
    name: 'Varsel om vederlagsjustering og fristforlengelse i sak KOE-17',
  });
  expect(tekst(document.body)).not.toContain('Hvert varsel står som et eget avsnitt i brevet.');
  expect(tekst(document.body)).toContain('Varselet etter punkt 33.4 sendes i dag.');
  expect(tekst(document.body)).toContain('Kravet kan tapes hvis varselet kommer for sent.');
  await send('byggherren');
  await waitFor(() => expect(s.tilServeren).toHaveLength(1));
  expect(s.tilServeren[0]?.varsler).toEqual([{ hjemmel: '33.4' }]);
});
