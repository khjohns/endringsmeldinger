/**
 * Byggherrens forespørsel om antall dager etter punkt 33.6.2 i Varden (BF-47, #2015, VS-U88,
 * OV-U99 punkt 1). Handlingen står under totalentreprenørens varsel etter punkt 33.4 (U-1) og går
 * rett til brevkontrollen (U-2). Brevet er teksten kjernen lager (D-3). Etter sendingen ser begge
 * partene forespørselen med veiledningen (U-7). Har totalentreprenøren krevd dager før
 * forespørselen, sier visningen det i stedet (U-8, OV-U109, OV-U111).
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import type { Part } from '#kjerne/typer.ts';
import { BETEGNELSE, FORESPORSELEN, FRISTEN } from '#lib/components/varden/tekster/index.ts';
import { registrerOppsett, sendBrevet } from './vardenOppsett.ts';

registrerOppsett();

const BE_OM = 'Be om antall dager';

async function aapneFristen(punkt: string, part: Part, endre?: (d: Demosak) => Promise<void>) {
  const demosak = lagDemosak(finnForloep('BF-47')!, punkt, part);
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
  it('U-1, U-2, U-4: «Be om antall dager» står under varselet i brev 2 og går rett til brevkontrollen, som sier hva totalentreprenøren skal svare, uten «Svarer på»', async () => {
    const { kjernesak } = await aapneFristen('bh-skal-be-om-dagene', 'BH');
    await vis(kjernesak);
    const knapp = within(brevraden(2)).getByRole('button', { name: BE_OM });
    await fireEvent.click(knapp);
    const kontrollen = screen.getByRole('region', { name: 'Sending' });
    expect(kontrollen.textContent).toMatch(/Mottaker/);
    expect(kontrollen.textContent).not.toMatch(/Svarer på/);
    const virkningen = kontrollen.querySelector('.virkninger')!;
    expect(virkningen).not.toHaveClass('endelig');
    expect(virkningen.textContent).toContain(FORESPORSELEN.svar);
    expect(virkningen.textContent).toContain(FORESPORSELEN.bareEn);
    // Tittelen og teksten er kjernens (U-3, D-3, LV-U18, LV-U25).
    expect(document.body.textContent).toMatch(/Forespørsel om spesifisert krav/);
    expect(document.body.textContent).toMatch(/angi og begrunne det antall dager/);
    expect(document.body.textContent).not.toMatch(/fastholder/);
    // U-3: uten innsigelser har brevet bare punktet med forespørselen (oppdragsgiver 15.12, #2654).
    expect(punktlinjene()).toEqual(['1. Forespørselen']);
    expect(screen.getByRole('button', { name: 'Send til totalentreprenøren' })).toBeTruthy();
  });

  it('steg 3 og 4: «Tilbake til saken» lagrer ingenting, og sendingen gir kvitteringen, forespørselen med veiledningen i tråden og ingen ny «Be om antall dager» (U-5, U-7, D-2)', async () => {
    const { demosak, kjernesak } = await aapneFristen('bh-skal-be-om-dagene', 'BH');
    const foer = demosak.journal().length;
    await vis(kjernesak);
    await fireEvent.click(within(brevraden(2)).getByRole('button', { name: BE_OM }));
    await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til saken' }));
    await screen.findByRole('list', { name: /^Brevene/ });
    expect(demosak.journal()).toHaveLength(foer);

    await fireEvent.click(within(brevraden(2)).getByRole('button', { name: BE_OM }));
    await sendBrevet('Send til totalentreprenøren');
    expect(await screen.findByText(/Brevet er sendt til totalentreprenøren/)).toBeTruthy();
    await fireEvent.click(await screen.findByRole('button', { name: 'Tilbake til saken' }));
    await screen.findByRole('list', { name: /^Brevene/ });
    expect(kjernesak.utledning?.spor.frist.foresporsler).toHaveLength(1);
    expect(kjernesak.tilbudte.map((h) => h.noekkel)).not.toContain('sende_foresporsel:frist');
    const siden = within(screen.getByRole('main'));
    expect(siden.queryByRole('button', { name: BE_OM })).toBeNull();
    // U-7: sporet har betegnelsen for forespørselen (MM-U30, OV-U125).
    expect(document.body.textContent).toContain(BETEGNELSE.spesifisert_krav_etterspurt);
    expect(siden.getByText(/^Byggherren ba om dagene .*punkt 33\.6\.2 tredje ledd/)).toBeTruthy();
  });

  it('variant B: etter innsigelsen mot varselet står handlingen fortsatt under varselet, og brevet har forbeholdet i punktet «2. Forbehold» (D-3, U-3, LV-U76, LV-U77)', async () => {
    const { kjernesak } = await aapneFristen('bh-skal-be-om-dagene-etter-innsigelsen', 'BH');
    await vis(kjernesak);
    await fireEvent.click(within(brevraden(2)).getByRole('button', { name: BE_OM }));
    expect(document.body.textContent).toMatch(/fastholder/);
    // U-3: én linje for forespørselen og én for forbeholdet (oppdragsgiver 15.12, #2654).
    expect(punktlinjene()).toEqual(['1. Forespørselen', '2. Forbehold']);
  });

  it('U-6: når kjernen ikke lager forespørselen, står hindringen ved «Be om antall dager», og knappen viser til den (MM-U32)', async () => {
    const { kjernesak } = await aapneFristen('bh-skal-be-om-dagene', 'BH');
    await vis(kjernesak, true);
    const knapp = within(brevraden(2)).getByRole('button', { name: BE_OM });
    await fireEvent.click(knapp);
    const melding = await screen.findByText(FORESPORSELEN.kanIkkeLages);
    const id = melding.closest('[id]')!.id;
    expect(knapp.getAttribute('aria-describedby')!.split(' ')).toContain(id);
    expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(brevraden(2).contains(melding)).toBe(true);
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

  it('U-8: et krav om dager lagt til med en dato før forespørselen gir merknaden ved forespørselen for begge partene, og ingen veiledning om virkningen (OV-U109, OV-U111)', async () => {
    const kravFoer = async (d: Demosak) => {
      const { vedlegg_id } = await d.lastOppVedlegg(
        d.sakId,
        new File(['brev'], 'krav.pdf'),
        'demo'
      );
      // Totalentreprenøren legger kravet til, også når saken vises for byggherren.
      const part = d.part;
      d.part = 'TE';
      await d.send(
        d.sakId,
        d.journal().at(-1)!.versjon,
        '',
        {
          type: 'krav',
          spor: 'frist',
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
          sendt: '2026-09-16',
          korrespondansetype: 'brev',
          sendemaate: 'post',
          beskrivelse: 'Brevet ble sendt utenfor løsningen.',
          dokumentasjon: [vedlegg_id],
        },
        'demo'
      );
      d.part = part;
    };
    for (const part of ['TE', 'BH'] as const) {
      const { kjernesak } = await aapneFristen('te-har-mottatt-foresporselen', part, kravFoer);
      expect(kjernesak.utledning?.spor.frist.foresporsler[0]?.kravFoer).not.toBeNull();
      await vis(kjernesak);
      const rad = brevraden(4);
      expect(rad.textContent).toMatch(
        /Forespørselen ble sendt etter at totalentreprenøren hadde sendt et krav om fristforlengelse i totalentreprenørens brev av 16\.\s?september\s2026\. Forespørselen gjelder da bare hvis det kravet ikke angav og begrunnet antall dager etter punkt\s33\.6\.1 \(punkt\s33\.6\.2 første ledd\)\./
      );
      expect(within(screen.getByRole('main')).queryByText(/^Byggherren ba om dagene/)).toBeNull();
      expect(screen.queryByRole('button', { name: /^Svar på forespørselen/ })).toBeNull();
      document.body.innerHTML = '';
    }
  });

  it('U-8, kontrollsak: uten et krav før forespørselen står veiledningen og ingen merknad', async () => {
    const { kjernesak } = await aapneFristen('te-har-mottatt-foresporselen', 'BH');
    await vis(kjernesak);
    expect(brevraden(4).textContent).not.toMatch(/hadde sendt et krav/);
    expect(FRISTEN.kravFoerForesporselen(null)).toMatch(/^Forespørselen ble sendt etter/);
  });
  it('#1905 punkt 3: byggherrens svar på et krav som svarer på forespørselen, spør om forespørselen og ikke om spesifiseringen etter punkt 33.6.1 (KA-U78 siste setning)', async () => {
    // Totalentreprenøren sender kravet med brevteksten, og kjernen knytter det til forespørselen.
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
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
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
    expect(screen.queryByText(/Ble kravet spesifisert i tide\?/)).toBeNull();
  });
});
