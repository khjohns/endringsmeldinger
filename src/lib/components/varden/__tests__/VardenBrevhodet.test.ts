import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Avsnitt, Brevhode, Rammetekst } from '#kjerne/typer.ts';
import { rammetekst } from '#kjerne/frosset/brevhode.ts';
import { lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { ApiError } from '#lib/api/client.ts';
import type { Journallinje } from '#lib/api/kjerne.ts';
import { SAKEN } from '#lib/components/varden/tekster/saken.ts';
import {
  registrerOppsett,
  START,
  BEGRUNNELSE,
  bhSvarerIVarden,
  sendBrevet,
} from './vardenOppsett.ts';

registrerOppsett();

const kontrakt = {
  prosjekt: 'Dagens prosjekt',
  byggherre: 'Dagens byggherre',
  entreprenoer: 'Dagens totalentreprenør',
};

const frossetHode: Brevhode = {
  prosjektnavn: 'Frosset prosjekt',
  kontraktsnavn: 'Frosset kontrakt',
  websak_saksnummer: '26/12345',
  avsender: {
    organisasjon: 'Frosset entreprenør',
    navn: 'Per Moen',
    // LV-U103: et brev i format 4 har opplysningene om avsenderen frosset med hodet.
    opplysninger: {
      organisasjonsnummer: '987654321',
      organisasjonsform: null,
      forretningsadresse: null,
      postadresse: { adresse: 'Postboks 9', postnummer: '0101', poststed: 'OSLO' },
      epost: null,
      telefon: null,
    },
  },
  mottaker: { organisasjon: 'Frosset byggherre', navn: 'Kari Lund', stilling: 'Prosjektleder' },
  kopi: [{ navn: 'Anne Berg', organisasjon: 'Byggherre KF' }],
};

/** Ordene rundt brevteksten slik kjernen fryser dem med hodet `hode` (LV-U100). */
const frossetRamme = (rad: Journallinje, hode: Brevhode): Rammetekst =>
  rammetekst(
    hode,
    rad.aktor_rolle,
    rad.data.merking as string,
    (rad.data.deres_ref as string[] | undefined) ?? [],
    '2. oktober 2026'
  );

describe('brevhodet i et sendt brev (LV-U90, #1173)', () => {
  async function visSaken(endre: (rad: Journallinje) => void) {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const hent: typeof demosak.hent = async (...a) => {
      const sak = await demosak.hent(...a);
      endre(sak.journal.at(-1)!);
      return {
        ...sak,
        merking: {
          ...sak.merking!,
          brevhode: { ...frossetHode, prosjektnavn: 'Prosjekt for nye brev' },
        },
      };
    };
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, kontrakt, spor: 'vederlag' });
  }

  async function visSendtBrev(endre: (rad: Journallinje) => void) {
    await visSaken(endre);
    return within(await screen.findByRole('region', { name: 'Brevet' }));
  }

  it('viser avsender, mottaker, prosjekt, navn og kopi slik de ble frosset (LV-U88 punkt 5 og LV-U90)', async () => {
    const panel = await visSendtBrev((rad) => {
      // LV-U103: opplysningene om avsenderen står i et brev i format 4.
      rad.format = 4;
      rad.data = { ...rad.data, brevhode: frossetHode, rammetekst: frossetRamme(rad, frossetHode) };
    });
    const brev = panel.getByRole('article');
    const felt = within(brev);
    const hode = brev.querySelector('header')!;
    expect(hode.querySelector('.avsender')).toHaveTextContent(
      /Frosset entreprenør\s*Totalentreprenøren/
    );
    expect(hode.querySelector('.mottaker')).toHaveTextContent(
      /Frosset byggherre\s*v\/ Kari Lund\s*Byggherren/
    );
    expect(felt.queryByRole('img')).toBeNull();
    expect(felt.getByRole('heading', { level: 2 }).previousElementSibling).toHaveTextContent(
      'Prosjekt: Frosset prosjekt'
    );
    // LV-U25, svar A 11.12 i #2857: hilsenen står over navnet.
    const hilsen = felt.getByTestId('laast-tekst').nextElementSibling;
    expect(hilsen).toHaveTextContent('Med vennlig hilsen');
    expect(hilsen?.nextElementSibling).toHaveTextContent('Per Moen');
    expect(felt.getByRole('list', { name: 'Kopi' })).toHaveTextContent('Anne Berg, Byggherre KF');
    expect(felt.getByTestId('deres-ref').previousElementSibling).toHaveTextContent(
      'Deres ref. (saksnr.):'
    );
    expect(felt.getByTestId('deres-ref')).toHaveTextContent('26/12345');
    expect(felt.getByTestId('vaar-ref')).toHaveTextContent('K201-KOE-017-03');
    // LV-U102 og LV-U103: bunnteksten har avsenderens frosne postadresse mellom avsenderen og
    // referansen.
    const [, adressen] = brev.querySelectorAll('footer > p');
    expect([...adressen.children].map((e) => e.textContent)).toEqual(['Postboks 9', '0101 OSLO']);
    expect(brev).not.toHaveTextContent(
      /Dagens|Prosjekt for nye brev|Frosset kontrakt|Prosjektleder/
    );
  });

  it('viser ordene rundt brevteksten slik de ble frosset, ikke ordene i dag (LV-U100)', async () => {
    const panel = await visSendtBrev((rad) => {
      const ramme = frossetRamme(rad, frossetHode);
      rad.format = 4;
      rad.data = {
        ...rad.data,
        brevhode: frossetHode,
        rammetekst: {
          ...ramme,
          mottaker: [{ tekst: 'Til byggherren' }],
          deres: { ...ramme.deres, etikett: 'Deres referanse:' },
          dato: { etikett: 'Datert:', verdier: ['1. oktober 2026'] },
          prosjekt: 'Gjelder prosjekt: Frosset prosjekt',
          hilsen: 'Vennlig hilsen',
          kopi: { etikett: 'Kopi til:', verdier: ['Anne Berg (Byggherre KF)'] },
        },
      };
    });
    const brev = panel.getByRole('article');
    const felt = within(brev);
    // Forventningene i Vitest, og ikke i jest-dom, så en feil er en AssertionError.
    expect(brev.querySelector('.mottaker')?.textContent?.trim()).toBe('Til byggherren');
    expect(felt.getByTestId('deres-ref').previousElementSibling?.textContent).toBe(
      'Deres referanse:'
    );
    expect(brev.querySelector('.dato')).toHaveTextContent(/Datert:\s*1. oktober 2026/);
    expect(brev).toHaveTextContent('Gjelder prosjekt: Frosset prosjekt');
    expect(felt.getByTestId('laast-tekst').nextElementSibling).toHaveTextContent(
      /^Vennlig hilsen$/
    );
    expect(felt.getByRole('list', { name: 'Kopi' })).toHaveTextContent('Anne Berg (Byggherre KF)');
    expect(brev).toHaveTextContent('Kopi til:');
    expect(brev).not.toHaveTextContent(/Med vennlig hilsen|Dato:|Deres ref\./);
  });

  it('et format 2-brev uten brevhodet gjør saken ikke forstått, og brevet vises ikke (LV-U88, MM-U2, #2558)', async () => {
    await visSaken((rad) => {
      rad.data = { ...rad.data };
      delete rad.data.brevhode;
      delete rad.data.rammetekst;
    });
    expect(await screen.findByText(SAKEN.ikkeForstaatt)).toBeVisible();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('viser et eldre brev med referansene det hadde (MM-U50)', async () => {
    const panel = await visSendtBrev((rad) => {
      rad.format = 1;
      rad.data = structuredClone(rad.data);
      delete rad.data.brevhode;
      delete rad.data.rammetekst;
      delete rad.data.tittelopplysninger;
      delete rad.data.traadtittel;
      for (const avsnitt of rad.data.brevtekst as Avsnitt[]) delete avsnitt.oppbygning;
    });
    expect(panel.getByRole('article')).toBeVisible();
    expect(panel.getByTestId('vaar-ref')).toHaveTextContent('K201-KOE-017-03');
    expect(panel.getByRole('article')).not.toHaveTextContent(/Dagens|Prosjekt for nye brev/);
  });
});

describe('underskriften i skjemaet (LV-U90, #2701)', () => {
  async function aapneSvaret(brevhode: Brevhode | undefined) {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const hent: typeof demosak.hent = async (...a) => {
      const sak = await demosak.hent(...a);
      return { ...sak, merking: { ...sak.merking!, brevhode } };
    };
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send: demosak.send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, kontrakt, spor: 'vederlag' });
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    return within(screen.getByRole('form'));
  }

  it('slutter med hilsenen og navnet brevet har på plassen til underskriften, uten organisasjon (LV-U25, #2857)', async () => {
    const skjemaet = await aapneSvaret({
      ...frossetHode,
      avsender: { organisasjon: 'Byggherre KF', navn: 'Kari Lund' },
    });
    expect(skjemaet.getByText('Kari Lund')).toBeInTheDocument();
    expect(skjemaet.getByText('Med vennlig hilsen')).toBeInTheDocument();
    expect(skjemaet.queryByText('Dagens byggherre')).toBeNull();
  });

  it('har ingen underskrift når brevhodet ikke har et navn, som brevet', async () => {
    const skjemaet = await aapneSvaret({
      ...frossetHode,
      avsender: { organisasjon: 'Byggherre KF', navn: null },
    });
    expect(skjemaet.queryByText('Med vennlig hilsen')).toBeNull();
    expect(skjemaet.queryByText('Dagens byggherre')).toBeNull();
    expect(skjemaet.queryByText('Byggherren')).toBeNull();
  });
});

describe('brevhodet og en avvist sending (A2b i #1497)', () => {
  it('brevkontrollen viser Vår ref. og Deres ref. som kjernen fryser, og etter en avvist sending lages brevet på nytt mot saken slik den er lastet (LV-U2, LV-U49, U-4 og D-5 i BF-07, MM-U58)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    const forhaandsvistHode = {
      ...frossetHode,
      prosjektnavn: 'Prosjekt fra forhåndsvisningen',
      avsender: { organisasjon: 'Byggherre fra forhåndsvisningen', navn: 'Ida Lund' },
      mottaker: {
        organisasjon: 'Entreprenør fra forhåndsvisningen',
        navn: 'Jon Moen',
        stilling: null,
      },
    };
    // Driften retter kontraktsforkortelsen mens brevet står i brevkontrollen (D-2 i BF-07).
    let forkortelse = 'K201';
    const hent: typeof demosak.hent = async (...a) => {
      const sak = await demosak.hent(...a);
      return {
        ...sak,
        merking: sak.merking && {
          ...sak.merking,
          kontraktsforkortelse: forkortelse,
          brevhode: {
            ...forhaandsvistHode,
            websak_saksnummer: forkortelse === 'K201' ? '26/12345' : '26/67890',
          },
        },
      };
    };
    const send = vi.fn().mockImplementationOnce(async () => {
      forkortelse = 'K202';
      throw new ApiError(400, 'Vår ref. (merkingen) har endret seg siden forhåndsvisningen.', {
        error: 'REGELBRUDD',
        rule: 'ANNEN_BREVTEKST',
      });
    });
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent,
      send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, kontrakt });
    const avsnitt = await bhSvarerIVarden();
    const brev = screen.getByRole('article', {
      name: 'Svar på krav om vederlagsjustering i sak KOE-17',
    });
    const brevtittel = brev.getAttribute('aria-label');
    // LV-U102: avsenderen står øverst til venstre og logoen øverst til høyre, i samme rad.
    expect(
      within(brev).getByRole('img', { name: 'Oslo kommune' }).closest('.topp')
    ).toHaveTextContent('Byggherre fra forhåndsvisningen');
    expect(brev).toHaveTextContent('Entreprenør fra forhåndsvisningen');
    expect(brev).toHaveTextContent('v/ Jon Moen');
    expect(brev).toHaveTextContent('Prosjekt: Prosjekt fra forhåndsvisningen');
    expect(
      within(brev).getByTestId('laast-tekst').nextElementSibling?.nextElementSibling
    ).toHaveTextContent('Ida Lund');
    expect(brev).not.toHaveTextContent('Dagens');
    const versjon = kjernesak.versjon;
    const krav = demosak.journal().at(-1)!;
    // Svaret er brev 4 i saken: påberopelsen, svaret på den og kravet er brev 1–3 (G-5).
    expect(screen.getByTestId('vaar-ref').previousElementSibling).toHaveTextContent(
      'Vår ref. (saksnr.):'
    );
    expect(screen.getByTestId('vaar-ref')).toHaveTextContent(/K201-KOE-017-04\s*26\/12345/);
    // Svaret viser til TEs krav med merkingen kjernen frøs på det (LV-U49).
    expect(screen.getByTestId('deres-ref').textContent!.trim()).toBe(krav.data.merking);

    await sendBrevet('Send til totalentreprenøren');
    await vi.waitFor(() =>
      expect(screen.getByTestId('vaar-ref')).toHaveTextContent(/K202-KOE-017-04\s*26\/67890/)
    );
    // Det nye brevet kontrolleres på nytt før det kan sendes (LV-U2).
    expect(
      (screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }) as HTMLInputElement)
        .checked
    ).toBe(false);
    expect(kjernesak.versjon).toBe(versjon);
    expect(send).toHaveBeenCalledTimes(1);
    const kommando = send.mock.calls[0][3];
    expect(kommando).toMatchObject({
      brevtittel,
      brevhode: forhaandsvistHode,
      merking: 'K201-KOE-017-04',
      deres_ref: [krav.data.merking],
    });
    expect(kommando.brevtekst.flatMap((tekst: string) => tekst.split('\n\n'))).toEqual(
      expect.arrayContaining(avsnitt.filter((tekst) => tekst !== BEGRUNNELSE))
    );
  });

  it('har saken fått en ny versjon når sendingen avvises, lukkes brevkontrollen med en melding, og brevet sendes ikke på nytt (oppdragsgiver 07.11, punkt 2 i #1596)', async () => {
    const demosak = lagDemosak(START, 'bh-har-mottatt-vederlagskravet', 'BH');
    // En annen i byggherrens team sender det samme svaret først, så saken får en ny versjon.
    const send = vi
      .fn<typeof demosak.send>()
      .mockImplementationOnce(async (sak, versjon, _id, kommando, prosjekt) => {
        await demosak.send(sak, versjon, 'annen-kommando', kommando, prosjekt);
        throw new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' });
      });
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part: 'BH',
      hent: demosak.hent,
      send,
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak });
    await bhSvarerIVarden();
    const foer = kjernesak.versjon;

    await sendBrevet('Send til totalentreprenøren');
    await vi.waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull()
    );
    expect(kjernesak.versjon).not.toBe(foer);
    expect(screen.getByText(/saken er endret siden du åpnet kontrollen av brevet/)).toBeTruthy();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
