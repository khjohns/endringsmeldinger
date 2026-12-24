/**
 * Vederlaget og fristen uten varsel eller krav fra totalentreprenøren (BF-51, #2410 steg 4).
 * Kildene er OV-U125 for betegnelsen og hvor den vises, OV-U126 for at byggherren ikke får mer enn
 * tilstanden, OV-U3 for det første kravet og påminnelsen, og U-1–U-6 i BF-51 for visningen.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Part } from '#kjerne/typer.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

afterEach(cleanup);

const LINJE = {
  vederlag:
    'Totalentreprenøren har ikke sendt eller lagt til et varsel eller krav om vederlagsjustering i saken.',
  frist:
    'Totalentreprenøren har ikke sendt eller lagt til et varsel eller krav om fristforlengelse i saken.',
};

async function vis(punkt: string, part: Part, spor: 'forhold' | 'vederlag' | 'frist') {
  const demosak = lagDemosak(finnForloep('BF-51')!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  await screen.findByRole('heading', { level: 1 });
  return kjernesak;
}

/** Hodet på siden for sporet, med betegnelsen og handlingene (U-2). */
const hodet = (tittel: RegExp) =>
  screen.getByRole('heading', { level: 2, name: tittel }).closest('header')!;

describe('et spor uten varsel eller krav (BF-51)', () => {
  it('TE ser betegnelsen og linja i hodet på siden for vederlaget, med det første kravet alene som hovedvalg og varslene i blokken (U-1, U-2, OV-U125, U-6 i BF-52)', async () => {
    await vis('sporene-er-tomme', 'TE', 'vederlag');
    const hode = within(hodet(/^Vederlagsjustering/));
    expect(hode.getByText('Ingen varsel eller krav i saken')).toBeTruthy();
    expect(hode.getByText(LINJE.vederlag)).toBeTruthy();
    const krav = hode.getByRole('button', { name: 'Send krav om vederlagsjustering' });
    expect(krav.className).toContain('primaer');
    expect(hode.queryByRole('button', { name: /^Send varsel/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Oppdater kravet/ })).toBeNull();
    // U-6 i BF-52: alle varslene står i blokken, også varselet etter punkt 34.1.2, og ingen
    // tidslinje før sporet har et varsel, en dato eller en frist.
    const blokken = within(screen.getByRole('region', { name: 'Varsler du kan sende' }));
    expect(blokken.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Send varsel om vederlagsjustering',
      'Send varsel om særskilt vederlagsjustering',
      'Send varsel om justering av enhetsprisene',
      'Send varsel før regningsarbeidet settes i gang',
    ]);
    expect(screen.queryByRole('region', { name: 'Varsler og datoer' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Send krav/ })).toHaveLength(1);
    expect(screen.queryByText('Andre handlinger')).toBeNull();
    // Et varsel sendt på annen måte legges til med «Legg til korrespondanse» (#2591).
    expect(screen.getByRole('button', { name: 'Legg til korrespondanse' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Registrer et varsel/ })).toBeNull();
  });

  it('TE ser det samme i fristen, med varselet om fristforlengelse i blokken (U-1, U-2, U-8 i BF-52)', async () => {
    await vis('sporene-er-tomme', 'TE', 'frist');
    const hode = within(hodet(/^Fristforlengelse/));
    expect(hode.getByText(LINJE.frist)).toBeTruthy();
    expect(hode.getByRole('button', { name: 'Send krav om fristforlengelse' })).toBeTruthy();
    expect(hode.queryByRole('button', { name: /^Send varsel/ })).toBeNull();
    const blokken = within(screen.getByRole('region', { name: 'Varsler du kan sende' }));
    expect(blokken.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Send varsel om fristforlengelse',
    ]);
    expect(screen.queryByRole('region', { name: 'Varsler og datoer' })).toBeNull();
  });

  it('hovedvalget åpner skjemaet for kravet med meldingen om det første kravet under brevtittelen, og «Varselet er gitt før» er unntaket på raden i «Varslene», uten at kravet forlates (U-3 og U-8, OV-U3)', async () => {
    await vis('sporene-er-tomme', 'TE', 'vederlag');
    await fireEvent.click(screen.getByRole('button', { name: 'Send krav om vederlagsjustering' }));
    const skjema = within(await screen.findByRole('form'));
    const hodet = skjema
      .getByRole('heading', { level: 2, name: /^Krav om vederlagsjustering/ })
      .closest('header')!;
    // #3017: hodet sier ikke at kravet er det første.
    expect(hodet).not.toHaveTextContent('Dette er det første kravet');
    expect(
      skjema.queryByRole('heading', { name: 'Varsler om vederlagsjustering i saken' })
    ).toBeNull();
    const raden = within(skjema.getByRole('region', { name: 'Varslene' }).querySelector('li')!);
    expect(raden.getByText('Gis i dette brevet.')).toBeTruthy();
    // #3017: virkningen står når varselet gis i brevet, også uten datoen for klar over forholdet.
    expect(raden.getByText('Kravet kan tapes hvis varselet kommer for sent.')).toBeTruthy();
    await fireEvent.click(
      raden.getByRole('button', {
        name: 'Varselet er gitt før',
        description: 'Varsel om vederlagsjustering',
      })
    );
    expect(raden.getByLabelText('Datoen det ble sendt')).toBeTruthy();
    expect(raden.queryByRole('button', { name: 'Send varselet nå' })).toBeNull();
    expect(
      screen.getByRole('heading', { level: 2, name: /^Krav om vederlagsjustering/ })
    ).toBeTruthy();
  });

  it('i fristen sier hodet ikke at kravet er det første, og varselet har én del etter fristene med «Varselet er gitt før» som unntak (#3019, U-6 i BF-20)', async () => {
    await vis('sporene-er-tomme', 'TE', 'frist');
    await fireEvent.click(screen.getByRole('button', { name: 'Send krav om fristforlengelse' }));
    const skjema = within(await screen.findByRole('form'));
    const hodet = skjema
      .getByRole('heading', { level: 2, name: /^Krav om fristforlengelse/ })
      .closest('header')!;
    // #3019 punkt 6: hodet sier ikke at kravet er det første.
    expect(hodet).not.toHaveTextContent('Dette er det første kravet');
    expect(
      skjema.queryByRole('heading', { name: 'Varsler om fristforlengelse i saken' })
    ).toBeNull();
    expect(
      skjema.queryByRole('button', { name: /^(Registrer|Legg til) et varsel .*som er sendt/ })
    ).toBeNull();
    const fristene = skjema.getByRole('heading', { level: 3, name: 'Fristforlengelse' });
    const varselet = skjema.getByRole('heading', {
      level: 3,
      name: 'Varselet om fristforlengelse',
    });
    expect(
      fristene.compareDocumentPosition(varselet) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(skjema.getByRole('button', { name: 'Varselet er gitt før' })).toBeTruthy();
  });

  it('et påbegynt varsel som skal legges til uten å være fylt ut, blir ikke med når TE åpner kravet fra siden, og kravet er varselet (U-6 og U-13 i BF-20, svar 1 A i #2697)', async () => {
    await vis('sporene-er-tomme', 'TE', 'frist');
    await fireEvent.click(screen.getByRole('button', { name: 'Send varsel om fristforlengelse' }));
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Legg til et varsel du har sendt før' })
    );
    expect(screen.getByLabelText('Datoen det ble sendt')).toBeTruthy();
    await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Send krav om fristforlengelse' })
    );
    expect(await screen.findByLabelText('Antall dager du krever')).toBeTruthy();
    expect(screen.queryByLabelText('Datoen det ble sendt')).toBeNull();
    expect(screen.getByRole('button', { name: 'Varselet er gitt før' })).toBeTruthy();
  });

  it('BH ser betegnelsen og linja uten handlinger i hodet, og ingen frist eller melding (U-5, OV-U126)', async () => {
    await vis('sporene-er-tomme', 'BH', 'vederlag');
    const hode = hodet(/^Vederlagsjustering/);
    expect(within(hode).getByText(LINJE.vederlag)).toBeTruthy();
    expect(within(hode).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Send/ })).toBeNull();
    expect(screen.queryByText(/frist(en)? (er )?oversittet|dager siden/i)).toBeNull();
  });

  it('siden for forholdet viser begge sporene med betegnelsen (U-6, OV-U125)', async () => {
    await vis('sporene-er-tomme', 'BH', 'forhold');
    // Kortet er foldet sammen til leseren åpner det (#2910).
    await fireEvent.click(screen.getByRole('button', { name: 'Tilknyttede krav' }));
    const kortet = within(screen.getByRole('region', { name: 'Tilknyttede krav' }));
    for (const navn of ['Vederlagsjustering', 'Fristforlengelse']) {
      const krav = kortet.getByRole('heading', { level: 3, name: navn }).closest('li')!;
      expect(within(krav).getByText('Ingen varsel eller krav i saken')).toBeTruthy();
    }
  });

  it('når kravet i vederlaget er avgjort, står fristen fortsatt uten varsel eller krav, med det første fristkravet som hovedvalg (U-4, OV-U3)', async () => {
    await vis('fristsporet-er-tomt', 'TE', 'frist');
    const hode = within(hodet(/^Fristforlengelse/));
    expect(hode.getByText('Ingen varsel eller krav i saken')).toBeTruthy();
    expect(hode.getByRole('button', { name: 'Send krav om fristforlengelse' })).toBeTruthy();
  });
});

describe('varselet alene og utkastet til kravet (#3223)', () => {
  const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
  const forkast = async () => {
    await fireEvent.click(knapp('Forkast utkast'));
    const dialog = within(await screen.findByRole('dialog'));
    expect(
      dialog.getByText('Det du har fylt ut i varselet, slettes. Det kan ikke gjøres om.')
    ).toBeTruthy();
    await fireEvent.click(dialog.getByRole('button', { name: 'Forkast utkast' }));
  };
  const skrivFristkravet = async () => {
    await vis('sporene-er-tomme', 'TE', 'frist');
    await fireEvent.click(knapp('Send krav om fristforlengelse'));
    await fireEvent.input(await screen.findByLabelText('Antall dager du krever'), {
      target: { value: '12' },
    });
  };
  const tilFristvarselet = async () => {
    await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
    await fireEvent.click(
      await screen.findByRole('button', { name: 'Send varsel om fristforlengelse' })
    );
  };
  const dagene = async () =>
    ((await screen.findByLabelText('Antall dager du krever')) as HTMLInputElement).value;

  it('sendes varselet etter punkt 33.4 alene, står kravet om fristforlengelse', async () => {
    await skrivFristkravet();
    await tilFristvarselet();
    await fireEvent.click(await screen.findByRole('button', { name: 'Se brevet før sending' }));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
    await fireEvent.click(await screen.findByRole('button', { name: 'Fortsett utkastet' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: /^Krav om fristforlengelse/ })
    ).toBeTruthy();
    expect(await dagene()).toBe('12');
  });

  it('forkastes varselet etter punkt 33.4, står kravet med varselet gitt før', async () => {
    await skrivFristkravet();
    await fireEvent.click(knapp('Varselet er gitt før'));
    await fireEvent.input(await screen.findByLabelText('Datoen det ble sendt'), {
      target: { value: '2026-09-18' },
    });
    const datoen = (screen.getByLabelText('Datoen det ble sendt') as HTMLInputElement).value;
    expect(datoen).not.toBe('');
    await tilFristvarselet();
    expect(screen.queryByLabelText('Datoen det ble sendt')).toBeNull();
    await forkast();
    expect(await dagene()).toBe('12');
    expect((screen.getByLabelText('Datoen det ble sendt') as HTMLInputElement).value).toBe(datoen);
  });

  it('er kravet om fristforlengelse tomt, står ikke noe utkast når varselet er forkastet', async () => {
    await vis('sporene-er-tomme', 'TE', 'frist');
    await fireEvent.click(knapp('Send varsel om fristforlengelse'));
    await screen.findByRole('button', { name: 'Se brevet før sending' });
    await forkast();
    expect(await screen.findByText('Utkastet er forkastet.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Fortsett utkastet' })).toBeNull();
  });
});

describe('utkastet til varslene alene og utkastet til kravet i vederlaget (#3228)', () => {
  const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
  const KRAVET = 'Krav om vederlagsjustering';
  const VARSELET = 'Varsel';
  const utkastet = (tittel: string) =>
    screen
      .queryAllByRole('region', { name: 'Utkast' })
      .find((x) => within(x).queryByRole('heading', { name: tittel }));
  const fortsett = (tittel: string) =>
    fireEvent.click(within(utkastet(tittel)!).getByRole('button', { name: 'Fortsett utkastet' }));
  const forkast = async (kvittering: string) => {
    await fireEvent.click(knapp('Forkast utkast'));
    const dialog = within(await screen.findByRole('dialog'));
    await fireEvent.click(dialog.getByRole('button', { name: 'Forkast utkast' }));
    await screen.findByText(kvittering);
  };
  const arbeidet = async () =>
    ((await screen.findByLabelText('Arbeidet varselet gjelder')) as HTMLInputElement).value;

  async function skrivBegge() {
    await vis('sporene-er-tomme', 'TE', 'vederlag');
    await fireEvent.click(knapp('Send varsel før regningsarbeidet settes i gang'));
    await fireEvent.click(await screen.findByRole('button', { name: /^Endre varsel før/ }));
    await fireEvent.input(screen.getByLabelText('Arbeidet varselet gjelder'), {
      target: { value: 'Graving ved kum 9' },
    });
    await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
    await fireEvent.click(await screen.findByRole('button', { name: /^Send krav om vederlags/ }));
    await fireEvent.input(await screen.findByLabelText('Beskrivelse av posten'), {
      target: { value: 'Graving ved kum 4' },
    });
  }

  const sendKravet = async () => {
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.input(screen.getByLabelText('Beløpet du krever'), {
      target: { value: '10 000' },
    });
    await fireEvent.click(knapp('Se brevet før sending'));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
  };

  it('forkastes kravet, står utkastet til varslene', async () => {
    await skrivBegge();
    await forkast('Utkastet til kravet er forkastet.');
    expect(utkastet(KRAVET)).toBeUndefined();
    await fortsett(VARSELET);
    await fireEvent.click(await screen.findByRole('button', { name: /^Endre varsel før/ }));
    expect(await arbeidet()).toBe('Graving ved kum 9');
  });

  it('forkastes varslene, står utkastet til kravet', async () => {
    await skrivBegge();
    await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
    await fortsett(VARSELET);
    await screen.findByRole('heading', { name: 'Varslene i brevet' });
    await forkast('Utkastet til varselet er forkastet.');
    expect(utkastet(VARSELET)).toBeUndefined();
    await fortsett(KRAVET);
    expect((await screen.findAllByText(/Graving ved kum 4/)).length).toBeGreaterThan(0);
  });

  it('sendes kravet, står utkastet til varslene, og totalentreprenøren kan forkaste det (oppdragsgiver 22.12)', async () => {
    await skrivBegge();
    await sendKravet();
    expect(utkastet(KRAVET)).toBeUndefined();
    await fortsett(VARSELET);
    await screen.findByRole('heading', { name: 'Varslene i brevet' });
    await forkast('Utkastet er forkastet.');
    expect(utkastet(VARSELET)).toBeUndefined();
  });

  it('trekkes kravet, står utkastet til varselet, fordi det kan sendes på nytt i sporet (OV-U144)', async () => {
    await skrivBegge();
    await sendKravet();
    const sporet = () => knapp(/^Vederlagsjustering/);
    expect(within(sporet()).queryAllByText('Utkast').length).toBeGreaterThan(0);
    await fireEvent.click(knapp(/^Trekk kravet/));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
    expect(utkastet(VARSELET)).toBeDefined();
    expect(within(sporet()).queryAllByText('Utkast').length).toBeGreaterThan(0);
  });

  it('trekkes saken, så varselet ikke kan sendes, står utkastet med grunnen (svaret 24.12 i #3344)', async () => {
    await skrivBegge();
    await sendKravet();
    await fireEvent.click(knapp(/^Forholdet|Forholdet/));
    await fireEvent.click(await screen.findByRole('button', { name: /^Trekk saken/ }));
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await fireEvent.click(knapp('Send til byggherren'));
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
    await fireEvent.click(knapp(/^Vederlagsjustering/));
    await fireEvent.click(within(utkastet(VARSELET)!).getByRole('button', { name: 'Se utkastet' }));
    expect(
      screen.getByText(/har trukket påberopelsen, så varselet kan ikke sendes\./)
    ).toBeVisible();
  });
});
