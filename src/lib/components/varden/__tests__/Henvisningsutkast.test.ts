import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/svelte';
import { FRISTKRAV, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { dokument, FAST, paaberopt } from '#kjerne/tester/omleggingsforloep.ts';
import { tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

it('TE beholder valget og datoen i fristutkastet når de også skriver en henvisning for vederlag (#3629, VS-U163 punkt 2 og VS-U164)', async () => {
  const s = paaberopt();
  dokument(s, '33.4', '2026-09-03');
  dokument(s, '34.1.2', '2026-09-02');
  s.send('TE', FRISTKRAV);
  s.send('TE', vederlagskrav([FAST]));
  await visSaken(s.journal, 'TE', 'frist');

  const knapp = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }));
  const til = (name: RegExp) =>
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' })).getByRole(
        'button',
        { name }
      )
    );
  const tredje = () => screen.getByRole('checkbox', { name: /3\. september 2026/ });
  const dato = () => screen.getByLabelText('Datoen varselet ble sendt');
  await knapp(/^Vis til et varsel etter punkt\s33\.4/);
  await fireEvent.click(tredje());
  await fireEvent.input(dato(), { target: { value: '2026-09-04' } });
  await til(/^Vederlagsjustering/);
  await knapp(/^Vis til et varsel etter punkt\s34\.1\.2/);
  expect(tredje()).not.toBeChecked();
  await fireEvent.click(screen.getByRole('checkbox', { name: /2\. september 2026/ }));

  await til(/^Fristforlengelse/);
  await knapp('Fortsett utkastet');
  expect(tredje()).toBeChecked();
  expect(dato()).toHaveValue('2026-09-04');
  await knapp('Se brevet før sending');
  const brev = await screen.findByRole('article', {
    name: /^Henvisning til varselet etter punkt\s33\.4/,
  });
  expect(tekst(brev)).toContain(
    'ble også varslet i totalentreprenørens brev av 4. september 2026 (NS 8407 punkt 33.4).'
  );
});
