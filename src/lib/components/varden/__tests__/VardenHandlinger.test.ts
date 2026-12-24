import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak, type Demosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Demoforloep from '#lib/components/brukerforlop/Demoforloep.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { SMAL } from '#lib/components/varden/medie.svelte.ts';
import { registrerOppsett, BF, START, demopanel } from './vardenOppsett.ts';

registrerOppsett();

/** Forbeholdet i vederlagskravet er foldet sammen til TE åpner det (#2910). */
const aapneForbeholdet = async () => {
  const knappen = screen.queryByRole('button', { name: /^Forbehold/ });
  if (knappen?.getAttribute('aria-expanded') === 'false') await fireEvent.click(knappen);
};

describe('Varden med brukerforløpet BF-01', () => {
  it.each([
    ['bh-har-mottatt-vederlagskravet', 'BH'],
    ['te-har-mottatt-svaret', 'TE'],
    ['te-har-godtatt-svaret', 'TE'],
  ] as const)(
    'ved %s får %s i Varden alle handlingene kjernen tilbyr i vederlagssporet unntatt innsigelsen',
    async (punkt, part) => {
      let kjernesak: ReturnType<typeof lagKjernesak> | null = null;
      render(Demoforloep, {
        forloep: START,
        punkt,
        onpunkt: () => {},
        onstart: (_: Demosak, k: ReturnType<typeof lagKjernesak>) => {
          kjernesak = k;
        },
      });
      const radio = demopanel().getByRole('radio', { name: part });
      if (radio.getAttribute('aria-checked') !== 'true') await fireEvent.click(radio);
      await screen.findByRole('heading', { name: BF.tittel, level: 1 });
      // Handlingene kjernen gir vederlagssporet (`tilbudte` i `kjerne/kommandoer/handlinger.ts`).
      const tilbudt = kjernesak!.tilbudte
        .filter((h) => h.spor === 'vederlag')
        .map((h) => h.noekkel);
      const iVarden = [...document.querySelectorAll('[data-handling]')].map(
        (e) => e.getAttribute('data-handling')!
      );
      // Primærhandlingen og aksepten ved brevet har ikke `data-handling`.
      if (
        screen.queryByRole('button', { name: /^Godta svaret/ }) &&
        !iVarden.includes('godta:vederlag')
      )
        iVarden.push('godta:vederlag');
      if (screen.queryByRole('button', { name: 'Svar på kravet' })) iVarden.push('svare:vederlag');
      // VS-U138: kravet er varselet etter punkt 34.1.2, og svaret på det står ved brevet.
      if (screen.queryByRole('button', { name: 'Svar på varselet om vederlagsjustering' }))
        iVarden.push(tilbudt.find((n) => /^svare:(?!vederlag$)/.test(n))!);
      if (
        screen.queryByRole('button', { name: 'Oppdater kravet' }) &&
        !iVarden.includes('krav:vederlag')
      )
        iVarden.push('krav:vederlag');
      // Et varsel sendt på annen måte legges til med «Legg til korrespondanse» (#2591).
      const leggTil = screen.queryByRole('button', { name: 'Legg til korrespondanse' });
      expect(leggTil).toBeTruthy();
      const registrert = tilbudt.filter((n) => n.startsWith('varsle:'));
      expect(iVarden.filter((n) => n.startsWith('varsle:'))).toEqual([]);
      expect([...iVarden, ...registrert].sort()).toEqual([...tilbudt].sort());
    }
  );

  it('etter avslaget av forholdet er primærhandlingen for TE «Oppdater påberopelse», og godta og trekk står synlige under (oppdragsgiver 06.11, #1631, #1649)', async () => {
    const demosak = lagDemosak(finnForloep('BF-04')!, 'forholdet-er-avslaatt', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'forhold' });
    // Handlingen står ved brevet den svarer på, byggherrens svar (U-16 i BF-44, #1898).
    const primaer = await screen.findByRole('button', { name: 'Oppdater påberopelse' });
    const raden = within(primaer.closest('li')!);
    expect(raden.getByRole('heading', { level: 4 }).textContent).toMatch(/^Svar på forholdet/);
    expect(primaer).not.toHaveAttribute('aria-describedby');
    expect(raden.getByRole('button', { name: 'Godta avslaget' })).toBeTruthy();
    // Bare trekket står nederst, uten overskrift (#2477).
    const nederst = [...document.querySelectorAll('li[data-handling]')].map((r) =>
      r.getAttribute('data-handling')
    );
    expect(nederst).toEqual(['trekke:forhold']);
    expect(screen.getByRole('button', { name: /^Trekk saken/ })).toBeTruthy();
    expect(screen.queryByText('Andre handlinger')).toBeNull();
    expect(screen.queryByRole('button', { name: /Ta stilling/ })).toBeNull();
  });

  it('etter svaret på vederlagskravet har TE «Oppdater kravet» og «Godta svaret» med lik vekt, uten å si at tilbudet avslås (#1631, U-6 og D-6 i BF-44, MM-U34 punkt 1, oppdragsgiver 18.12 i #3087)', async () => {
    const demosak = lagDemosak(finnForloep('BF-04')!, 'te-har-mottatt-svaret', 'TE');
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await screen.findByRole('list', { name: 'Brevene, nyeste først' });
    const kortet = within(screen.getByRole('main'));
    const primaer = kortet.getByRole('button', { name: 'Oppdater kravet' });
    // «Oppdater kravet» og «Godta svaret» har lik vekt (oppdragsgiver 18.12 i #3087).
    expect(primaer.className).toContain('knapp-sekundaer');
    expect(kortet.getByRole('button', { name: /^Godta svaret/ }).className).toContain(
      'knapp-sekundaer'
    );
    expect(primaer).not.toHaveAttribute('aria-describedby');
    expect(kortet.getByRole('button', { name: /^Godta svaret/ })).toBeTruthy();
    await fireEvent.click(primaer);
    await aapneForbeholdet();
    expect(screen.getByRole('textbox', { name: /^Forbehold/ })).toHaveAccessibleDescription(
      'Skriv forbehold som ikke står andre steder i skjemaet.'
    );
    expect(document.body.textContent).not.toMatch(/avslår tilbudet/);
  });

  /** BF-04 etter svaret, der kjernen ikke gir noe brev for aksepten. Resten av saken er den ekte. */
  async function medAkseptSomIkkeLages() {
    const demosak = lagDemosak(finnForloep('BF-04')!, 'te-har-mottatt-svaret', 'TE');
    const ekte = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'TE',
      hent: demosak.hent,
      send: demosak.send,
    });
    await ekte.last();
    return new Proxy(ekte, {
      get: (t, k) => (k === 'brev' ? () => null : Reflect.get(t, k, t)),
    });
  }

  it('når kjernen ikke lager aksepten, står hindringen ved knappen med fokus, og «Godta svaret» viser til den (MM-U32, #2130)', async () => {
    render(Vardensak, { kjernesak: await medAkseptSomIkkeLages(), spor: 'vederlag' });
    await screen.findByRole('list', { name: 'Brevene, nyeste først' });
    const godta = within(screen.getByRole('main')).getByRole('button', { name: /^Godta svaret/ });
    await fireEvent.click(godta);
    const hindringen = await screen.findByText('Aksepten kan ikke lages nå.');
    await vi.waitFor(() => expect(document.activeElement).toBe(hindringen.closest('[tabindex]')));
    expect(godta.getAttribute('aria-describedby')!.split(' ')).toContain(
      hindringen.closest('[id]')!.id
    );
    expect(screen.queryByRole('region', { name: 'Sending' })).toBeNull();
  });

  it('på smal skjerm med brevet lukket står hindringen også, og hver knapp som viser til den, viser til en melding som står (#2149)', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q === SMAL,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(Vardensak, { kjernesak: await medAkseptSomIkkeLages(), spor: 'vederlag' });
    const traaden = await screen.findByRole('list', { name: 'Brevene, nyeste først' });
    // Smalt: brevene åpnes i raden, og ingen står åpen.
    expect(traaden.querySelector('[aria-expanded="true"]')).toBeNull();
    expect(traaden.querySelector('[aria-expanded="false"]')).not.toBeNull();
    await fireEvent.click(
      within(screen.getByRole('main')).getByRole('button', { name: /^Godta svaret/ })
    );
    const hindringen = await screen.findByText('Aksepten kan ikke lages nå.');
    const id = hindringen.closest('[id]')!.id;
    const viserTil = [...document.querySelectorAll('[aria-describedby]')].filter((e) =>
      e.getAttribute('aria-describedby')!.split(' ').includes(id)
    );
    expect(viserTil.map((e) => e.textContent!.trim())).toEqual([
      expect.stringMatching(/^Godta svaret/),
    ]);
    expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
  });
});
