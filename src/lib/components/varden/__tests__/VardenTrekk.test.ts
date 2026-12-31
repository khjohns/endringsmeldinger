/**
 * Totalentreprenørens trekk av påberopelsen eller hele kravet (#2013, KA-U51, OV-U99 punkt 1).
 * Handlingen går rett til brevkontrollen, som sier hva som trekkes, og brevet er
 * teksten kjernen lager. Etter trekket tilbyr sporet ingen handling.
 */
import { erTrukket } from '#lib/kjernesak/kontekst.svelte.ts';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import type { Spor } from '#kjerne/typer.ts';
import { TREKKET } from '#lib/components/varden/tekster/index.ts';
import { registrerOppsett, sendBrevet } from './vardenOppsett.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { medGrunnlag, medVederlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { tekst, visSaken } from './dokumentsak.ts';

registrerOppsett();

async function aapneSaken(punkt: string, spor: Spor, utenBrev = false) {
  const demosak = lagDemosak(finnForloep('BF-04')!, punkt, 'TE');
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  // Uten brev fra kjernen kan trekket ikke lages (MM-U32, #2130). Resten av saken er den ekte.
  const saken = utenBrev
    ? new Proxy(kjernesak, {
        get: (t, k) => (k === 'brev' ? () => null : Reflect.get(t, k, t)),
      })
    : kjernesak;
  render(Vardensak, { kjernesak: saken, spor });
  await screen.findByRole('heading', { level: 1 });
  return { demosak, kjernesak };
}

/** Handlingene kjernen tilbyr i sporet, og knappene og radene siden viser for dem. */
function handlingeneISporet(kjernesak: ReturnType<typeof lagKjernesak>, spor: Spor) {
  return {
    tilbudt: kjernesak.tilbudte.filter((h) => h.spor === spor).map((h) => h.noekkel),
    rader: [...document.querySelectorAll('[data-handling]')].map((e) =>
      e.getAttribute('data-handling')
    ),
  };
}

/** Etter sendingen står kvitteringen med brevet, og saken åpnes fra den. */
async function tilbakeTilSaken() {
  await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
  await screen.findByRole('list', { name: /^Brevene/ });
}

describe('Totalentreprenørens trekk i Varden (#2013)', () => {
  it('«Trekk saken» går til brevkontrollen, som sier hva som trekkes og at trekket ikke kan gjøres om, uten å kalle det et avkall, med kjernens brevtekst (KA-U97, KA-U51 punkt 4, T-6 i BF-08)', async () => {
    const { kjernesak } = await aapneSaken('forholdet-er-avslaatt', 'forhold');
    await fireEvent.click(screen.getByRole('button', { name: /^Trekk saken/ }));
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    const virkningen = kontrollen.querySelector('.virkninger')!;
    expect(virkningen).toHaveClass('endelig');
    expect(virkningen.textContent).toMatch(/Du trekker påberopelsen av forholdet i brev 1\./);
    expect(virkningen.textContent).toMatch(
      /Trekket kan ikke gjøres om, og saken avsluttes\. Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak\./
    );
    // Brevet er teksten kjernen lager (KA-U51 punkt 2).
    expect(document.body.textContent).toMatch(
      /Totalentreprenøren trekker sitt krav i .*Trekket opphever ikke et pålegg/
    );
    expect(document.body.textContent).not.toMatch(/avkall/i);
    expect(screen.getByRole('link', { name: 'Tilbake til saken' })).toBeTruthy();
    await sendBrevet('Send til byggherren');
    await tilbakeTilSaken();
    expect(erTrukket(kjernesak.utledning!, 'forhold')).toBe(true);
    // Forholdet tas bare opp igjen i en ny sak (VS-U146 punkt 20). Kjernen tilbyr fortsatt
    // korrigeringen av datoen i påberopelsen (MM-U59 punkt 10), som står ved datoen.
    const { tilbudt, rader } = handlingeneISporet(kjernesak, 'forhold');
    expect(tilbudt.filter((n) => !n.startsWith('korrigere:'))).toEqual([]);
    expect(rader).toEqual([]);
    const siden = within(screen.getByRole('main'));
    expect(siden.queryByRole('button', { name: /^Trekk saken/ })).toBeNull();
    expect(siden.queryByRole('button', { name: /^Godta/ })).toBeNull();
    expect(siden.getByRole('note')).toHaveTextContent(
      /^Påberopelsen er trukket i brev \d+, og saken er avsluttet\. Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak\.$/
    );
    // Etter trekket kommer det ingen krav i saken, så tomtilstanden sier ikke «ennå».
    expect(
      siden.getByText('Ingen krav om vederlagsjustering eller fristforlengelse.')
    ).toBeTruthy();
  });

  it('«Trekk kravet» etter byggherrens svar sier at trekket omfatter hele kravet, også det byggherren har godkjent, og etter trekket tilbys bare et nytt krav og varslene i vederlaget (KA-U97, OV-U144, D-6 i BF-44)', async () => {
    const { kjernesak } = await aapneSaken('te-har-mottatt-svaret', 'vederlag');
    await fireEvent.click(screen.getByRole('button', { name: /^Trekk kravet/ }));
    const virkningen = screen
      .getByRole('region', { name: 'Sending' })
      .querySelector('.virkninger')!;
    expect(virkningen).toHaveClass('endelig');
    expect(virkningen.textContent).toMatch(/Du trekker kravet om vederlagsjustering i brev \d+\./);
    expect(virkningen.textContent).toMatch(
      /Trekket omfatter hele kravet, også det byggherren har godkjent\./
    );
    expect(virkningen.textContent).toMatch(/Trekket kan ikke gjøres om\./);
    // Et nytt krav kan sendes etter trekket (OV-U144 punkt 3).
    expect(document.body.textContent).not.toMatch(/tas opp igjen/);
    expect(document.body.textContent).toMatch(
      /Totalentreprenøren trekker kravet om justering av vederlaget i /
    );
    expect(document.body.textContent).not.toMatch(/avkall/i);
    await sendBrevet('Send til byggherren');
    await tilbakeTilSaken();
    expect(erTrukket(kjernesak.utledning!, 'vederlag')).toBe(true);
    // Et nytt krav og et nytt varsel kan sendes i sporet (OV-U144 punkt 3).
    const { tilbudt, rader } = handlingeneISporet(kjernesak, 'vederlag');
    expect(tilbudt).toContain('krav:vederlag');
    expect(rader).toContain('krav:vederlag');
    for (const n of [...tilbudt, ...rader]) expect(n).toMatch(/^(krav|varsle|sende_varsel):/);
    const siden = within(screen.getByRole('main'));
    expect(siden.queryByRole('button', { name: /^Trekk kravet/ })).toBeNull();
    expect(siden.queryByRole('button', { name: 'Oppdater kravet' })).toBeNull();
    expect(siden.queryByRole('button', { name: /^Godta/ })).toBeNull();
  });

  it('når kjernen ikke lager trekket, står hindringen ved «Trekk kravet» nederst, ikke ved byggherrens svar, og knappen viser til den (MM-U32)', async () => {
    await aapneSaken('te-har-mottatt-svaret', 'vederlag', true);
    const trekk = screen.getByRole('button', { name: /^Trekk kravet/ });
    await fireEvent.click(trekk);
    const melding = await screen.findByText(TREKKET.kanIkkeLages);
    const id = melding.closest('[id]')!.id;
    expect(trekk.getAttribute('aria-describedby')!.split(' ')).toContain(id);
    expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    // Hindringen står i samme blokk som knappen nederst.
    expect(melding.closest('.andre')!.contains(trekk)).toBe(true);
    expect(melding.closest('li')).toBeNull();
  });

  it('kravene trekket av påberopelsen omfatter, nevner det byggherren har godkjent bare når et av dem er besvart (KA-U51 punkt 4)', () => {
    const brev = (nummer: number) => ({
      id: `b${nummer}`,
      nummer,
      registrert: '2026-10-01',
      omtale: null,
      art: 'krav' as const,
    });
    expect(TREKKET.ogKravene([{ spor: 'vederlag', brev: brev(3), besvart: false }])).toBe(
      'Trekket omfatter også kravet om vederlagsjustering i brev 3.'
    );
    expect(
      TREKKET.ogKravene([
        { spor: 'vederlag', brev: brev(3), besvart: true },
        { spor: 'frist', brev: brev(5), besvart: false },
      ])
    ).toBe(
      'Trekket omfatter også kravet om vederlagsjustering i brev 3 og kravet om fristforlengelse i brev 5, med det byggherren har godkjent.'
    );
  });
});

describe('aksepten av avslaget på forholdet i brevkontrollen (VS-U146 punkt 20)', () => {
  const NY_SAK = 'Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak.';
  it.each([
    ['uten krav i saken', 'forholdet-er-avslaatt', `Saken avsluttes. ${NY_SAK}`],
    [
      'med krav i saken',
      'te-har-mottatt-svaret',
      `Saken avsluttes, og kravene i saken faller bort. ${NY_SAK}`,
    ],
  ])('%s sier den at saken avsluttes', async (_navn, punkt, setningen) => {
    await aapneSaken(punkt, 'forhold');
    await fireEvent.click(await screen.findByRole('button', { name: 'Godta avslaget' }));
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    expect(within(kontrollen).getByText(setningen)).toBeVisible();
  });
});

describe('aksepten av innsigelsen etter punkt 32.2 i brevkontrollen (VS-U146 punkt 12)', () => {
  const besvart = (journal: Journalrad[], vurderinger: Record<string, unknown>) =>
    skrevet(journal, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: utledJournal(journal, KJERNE).spor.forhold.gjeldendeKrav!.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { grunnlag_varslet_i_tide: false, ...vurderinger },
          resultat: {},
          utdypning: 'Byggherren mottok ikke noe varsel.',
        },
      ],
    });
  async function virkningen(journal: Journalrad[], knapp: string) {
    await visSaken(journal, 'TE', 'forhold');
    await fireEvent.click(await screen.findByRole('button', { name: knapp }));
    return tekst(screen.getByRole('region', { name: 'Sending' }).querySelector('.virkninger'));
  }
  const AAPEN = 'saken er fortsatt åpen.';

  it.each([
    ['med krav i saken', medVederlag, `Kravene i saken faller bort, men ${AAPEN}`],
    ['uten krav i saken', medGrunnlag, `Saken er fortsatt åpen.`],
  ])('%s sier den hva som skjer med kravene og saken', async (_navn, journal, setningen) => {
    const vist = await virkningen(
      besvart(journal, { resultat: 'godkjent', mener_om_varselet: 'mangler' }),
      'Godta svaret'
    );
    expect(vist).toContain(setningen);
    expect(vist).toContain('at varselet etter punkt 32.2 mangler.');
    expect(vist).not.toMatch(/subsidiære beløpet|avsluttes/);
  });

  it('kontrollsak: er forholdet også avslått, sier den at saken avsluttes', async () => {
    const vist = await virkningen(
      besvart(medVederlag, { resultat: 'avslaatt', mener_om_varselet: 'for_sent' }),
      'Godta avslaget'
    );
    expect(vist).toContain('Saken avsluttes, og kravene i saken faller bort.');
    expect(vist).not.toContain(AAPEN);
  });
});
