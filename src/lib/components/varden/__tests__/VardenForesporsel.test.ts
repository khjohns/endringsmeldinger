/** BF-47 med VS-U163 punkt 4 og 5, VS-U154 og VS-U167. */
import { foresporselsvalg } from '#lib/kjernesak/fristsvar.ts';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import type { Part } from '#kjerne/typer.ts';
import { BETEGNELSE, FORESPORSELEN } from '#lib/components/varden/tekster/index.ts';
import { registrerOppsett, sendBrevet } from './vardenOppsett.ts';

registrerOppsett();

const gjelder = 'Forsinket peling ved fasaden.';
async function fyllUt() {
  const felt = screen.getByRole('textbox', { name: 'Hva gjelder forespørselen?' });
  const se = screen.getByRole('button', { name: 'Se brevet før sending' });
  await fireEvent.input(felt, { target: { value: '   ' } });
  await fireEvent.click(se);
  expect(felt).toHaveAccessibleDescription(/Skriv hva forespørselen gjelder\./);
  expect(screen.getByRole('link', { name: 'Skriv hva forespørselen gjelder.' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Sending' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Send til totalentreprenøren' })).toBeNull();
  await fireEvent.input(felt, { target: { value: gjelder } });
  await fireEvent.click(se);
}
const BE_OM = 'Be om antall dager';

async function aapneFristen(punkt: string, part: Part, endre?: (d: Demosak) => Promise<void>) {
  const sendt = punkt === 'te-har-mottatt-foresporselen';
  const demosak = lagDemosak(
    finnForloep('BF-47')!,
    sendt ? 'bh-skal-be-om-dagene-etter-innsigelsen' : punkt,
    sendt ? 'BH' : part
  );
  if (sendt) {
    const bh = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send: demosak.send,
    });
    await bh.last();
    expect(
      await bh.send({ type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder }),
      bh.feil ?? ''
    ).toBe(true);
    demosak.part = part;
  }
  if (endre) await endre(demosak);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  return { demosak, kjernesak };
}
type Demosak = ReturnType<typeof lagDemosak>;

async function vis(kjernesak: ReturnType<typeof lagKjernesak>, utenBrev = false) {
  // Uten brev fra kjernen kan forespørselen ikke lages (MM-U32). Resten av saken er den ekte.
  const saken = utenBrev
    ? new Proxy(kjernesak, {
        get: (t, k) => (k === 'brev' ? () => null : Reflect.get(t, k, t)),
      })
    : kjernesak;
  render(Vardensak, { kjernesak: saken, spor: 'frist' });
  await screen.findByRole('heading', { level: 1 });
}

/** Raden i brevtråden med brevet nummer `n`. */
const brevraden = (n: number) =>
  screen
    .getAllByRole('listitem')
    .find((li) => li.querySelector('.nr')?.textContent?.trim() === `brev ${n}`)!;

/** Linjene i «Punktene i brevet» i brevkontrollen, med overskriftene kjernen skriver (U-3). */
const punktlinjene = () =>
  within(screen.getByRole('list', { name: 'Punktene i brevet' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent?.trim());

describe('Byggherrens forespørsel om antall dager i Varden (BF-47)', () => {
  it('U-1, U-2, U-4: «Be om antall dager» står under varselet i brev 2 og krever tema før brevkontrollen, som sier hva totalentreprenøren skal svare, uten «Svarer på»', async () => {
    const { kjernesak } = await aapneFristen('bh-skal-be-om-dagene', 'BH');
    await vis(kjernesak);
    const knapp = within(brevraden(2)).getByRole('button', { name: BE_OM });
    await fireEvent.click(knapp);
    await fyllUt();
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    expect(kontrollen.textContent).toMatch(/Mottaker/);
    expect(kontrollen.textContent).not.toMatch(/Svarer på/);
    const virkningen = kontrollen.querySelector('.virkninger')!;
    expect(virkningen).not.toHaveClass('endelig');
    expect(virkningen.textContent).toContain(FORESPORSELEN.svar);
    expect(virkningen.textContent).toMatch(
      /så lenge totalentreprenøren ikke har fremmet krav etter punkt.33\.6\.1/
    );
    expect(screen.getByTestId('laast-tekst')).toHaveTextContent(gjelder);
    // Tittelen og teksten er kjernens (U-3, D-3, LV-U18, LV-U25).
    expect(document.body.textContent).toMatch(/Forespørsel om spesifisert krav/);
    expect(document.body.textContent).toMatch(/angi og begrunne det antall dager/);
    expect(document.body.textContent).not.toMatch(/fastholder/);
    // U-3: uten innsigelser har brevet bare punktet med forespørselen (oppdragsgiver 15.12, #2654).
    expect(punktlinjene()).toEqual(['1 Forespørselen']);
    expect(screen.getByRole('button', { name: 'Send til totalentreprenøren' })).toBeTruthy();
  });

  it('steg 3 og 4: «Tilbake til utkastet» sender ingenting, og sendingen gir kvitteringen, forespørselen med veiledningen i tråden og ny «Be om antall dager» (VS-U163 punkt 4)', async () => {
    const { demosak, kjernesak } = await aapneFristen('bh-skal-be-om-dagene', 'BH');
    const foer = demosak.journal().length;
    await vis(kjernesak);
    await fireEvent.click(within(brevraden(2)).getByRole('button', { name: BE_OM }));
    await fyllUt();
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til utkastet' }));
    expect(screen.getByRole('textbox', { name: 'Hva gjelder forespørselen?' })).toHaveValue(
      gjelder
    );
    expect(demosak.journal()).toHaveLength(foer);

    await fyllUt();
    await sendBrevet('Send til totalentreprenøren');
    expect(await screen.findByText(/Brevet er sendt til totalentreprenøren/)).toBeTruthy();
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
    await screen.findByRole('list', { name: /^Brevene/ });
    expect(kjernesak.utledning?.spor.frist.foresporsler).toHaveLength(1);
    expect(kjernesak.tilbudte.map((h) => h.noekkel)).toContain('sende_foresporsel:frist');
    const siden = within(screen.getByRole('main'));
    expect(siden.getByRole('button', { name: BE_OM })).toBeVisible();
    // U-7: sporet har betegnelsen for forespørselen (MM-U30, OV-U125).
    expect(document.body.textContent).toContain(BETEGNELSE.spesifisert_krav_etterspurt);
    expect(siden.getByText(/^Byggherren ba om dagene .*punkt 33\.6\.2 tredje ledd/)).toBeTruthy();
  });

  it('variant B: etter innsigelsen mot varselet står handlingen fortsatt under varselet, og brevet nevner ikke innsigelsen når byggherren ikke skriver om den (D-3, VS-U181)', async () => {
    const { kjernesak } = await aapneFristen('bh-skal-be-om-dagene-etter-innsigelsen', 'BH');
    await vis(kjernesak);
    await fireEvent.click(within(brevraden(2)).getByRole('button', { name: BE_OM }));
    await fyllUt();
    expect(screen.getByTestId('laast-tekst').textContent).not.toMatch(/fastholder|innsigelse/);
    expect(punktlinjene()).toEqual(['1 Forespørselen']);
  });

  it('U-6: når kjernen ikke lager forespørselen, står hindringen ved knappen i skjemaet, og knappen viser til den (MM-U32)', async () => {
    const { kjernesak } = await aapneFristen('bh-skal-be-om-dagene', 'BH');
    await vis(kjernesak, true);
    await fireEvent.click(within(brevraden(2)).getByRole('button', { name: BE_OM }));
    await fyllUt();
    const melding = await screen.findByText('Forespørselen kan ikke lages nå');
    const id = melding.closest('[id]')!.id;
    const knapp = screen.getByRole('button', { name: 'Se brevet før sending' });
    expect(knapp.getAttribute('aria-describedby')!.split(' ')).toContain(id);
  });

  it('steg 5: totalentreprenøren ser forespørselen med veiledningen og «Svar på forespørselen om dagene» (U-7, BF-45 U-9)', async () => {
    const { kjernesak } = await aapneFristen('te-har-mottatt-foresporselen', 'TE');
    await vis(kjernesak);
    const rad = brevraden(4);
    expect(rad.textContent).toMatch(/Forespørsel om spesifisert krav/);
    expect(within(rad).getByText(/^Byggherren ba om dagene/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Svar på forespørselen/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: BE_OM })).toBeNull();
  });

  it('U-8, kontrollsak: uten et krav før forespørselen står veiledningen og ingen merknad', async () => {
    const { kjernesak } = await aapneFristen('te-har-mottatt-foresporselen', 'BH');
    await vis(kjernesak);
    expect(brevraden(4).textContent).not.toMatch(/hadde sendt et krav/);
  });
  it('#1905 punkt 3: byggherrens svar på et krav som svarer på forespørselen, spør om forespørselen og om spesifiseringen etter punkt 33.6.1 (VS-U154)', async () => {
    const svarPaaForesporselen = async (d: Demosak) => {
      const te = lagKjernesak({
        sakId: d.sakId,
        prosjektId: 'demo',
        part: 'TE',
        hent: d.hent,
        send: d.send,
      });
      const part = d.part;
      d.part = 'TE';
      await te.last();
      const sendt = await te.send({
        type: 'krav',
        spor: 'frist',
        innhold: {
          svarer_paa: foresporselsvalg(te.utledning!).map((f) => f.valg),
          frister: [{ navn: 'Sluttfristen', dager: 20 }],
        },
        utdypning: 'Pelingen tar fire uker lenger.',
      });
      d.part = part;
      expect(sendt, te.feil ?? '').toBe(true);
    };
    const { kjernesak } = await aapneFristen(
      'te-har-mottatt-foresporselen',
      'BH',
      svarPaaForesporselen
    );
    expect(kjernesak.utledning?.spor.frist.foresporsler[0]?.svar).not.toBeNull();
    await vis(kjernesak);
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    expect(screen.getByText(/Kom svaret på forespørselen om dagene i tide\?/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Nei, dagene begrenses' })).toBeEnabled();
  });
});
