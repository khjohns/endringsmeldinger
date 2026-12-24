/**
 * Fokus når en part går ut av et skjema, brevkontrollen eller kvitteringen i Varden. Kilden er
 * #3301 og WCAG 2.4.3: fokus faller ikke til `body` når det som hadde det, forsvinner.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '../Vardensak.svelte';
import { LEGG_TIL, NYSAK } from '../tekster';
import { aapne, bhSvarerIVarden, registrerOppsett, START } from './vardenOppsett';

registrerOppsett();

/** Tastaturet har fokus på det som trykkes, og jsdom flytter det ikke ved `click`. */
async function trykk(rolle: 'button' | 'link', navn: string | RegExp) {
  const elementet = await screen.findByRole(rolle, { name: navn });
  elementet.focus();
  await fireEvent.click(elementet);
}
const sporsiden = () => screen.getByRole('heading', { name: /^Vederlagsjustering/, level: 2 });

describe('fokus ut av skjemaene i Varden (#3301)', () => {
  it('går til overskriften på siden for sporet etter «Tilbake til vederlagsjusteringen»', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await trykk('button', 'Svar på kravet');
    await trykk('link', 'Tilbake til vederlagsjusteringen');
    await waitFor(() => expect(sporsiden()).toHaveFocus());
  });

  it('går til kvitteringen etter sendingen, og til overskriften etter «Tilbake til saken»', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await bhSvarerIVarden();
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await trykk('button', 'Send til totalentreprenøren');
    const kvitteringen = await screen.findByText('Brevet er sendt til totalentreprenøren.');
    await waitFor(() => expect(kvitteringen.closest('[role="status"]')).toHaveFocus());
    await trykk('button', 'Tilbake til saken');
    await waitFor(() => expect(sporsiden()).toHaveFocus());
  });

  it('går til skjemaet for korrespondansen, og til overskriften når parten avbryter det', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await trykk('button', LEGG_TIL.tittel);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: LEGG_TIL.tittel })).toHaveFocus()
    );
    await trykk('button', 'Avbryt');
    await waitFor(() => expect(sporsiden()).toHaveFocus());
  });

  it('blir på fanen når parten går ut av skjemaet ved å velge et spor', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await trykk('button', 'Svar på kravet');
    await trykk('button', /^Fristforlengelse/);
    expect(screen.queryByRole('form')).toBeNull();
    const fanene = within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' }));
    expect(fanene.getByRole('button', { name: /^Fristforlengelse/ })).toHaveFocus();
  });

  it('går til kvitteringen når parten kommer til saken fra skjemaet for ny sak', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
    });
    render(Vardensak, { kjernesak, kvittering: NYSAK.kvittering });
    await kjernesak.last();
    await waitFor(() => expect(document.querySelector('[data-leveringen]')).toHaveFocus());
    expect(document.activeElement).toHaveTextContent(NYSAK.kvittering);
  });

  it('flyttes ikke av en sak som åpnes uten kvittering', async () => {
    aapne('bh-har-mottatt-vederlagskravet');
    await screen.findByRole('button', { name: 'Svar på kravet' });
    expect(document.body).toHaveFocus();
  });
});
