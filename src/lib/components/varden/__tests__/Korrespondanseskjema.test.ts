/**
 * Skjemaet for et dokument som legges til i saken (OV-U150 punkt 1 og 2, OV-U153, OV-U131), med kjernen
 * i minnet: det vanlige tilfellet med ett punkt, flere punkter, filen, og rettingen ved å legge
 * dokumentet til på nytt.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { medGrunnlag, medVederlag } from '#lib/kjernesak/__tests__/provejournal.ts';
import { formfeil } from '#kjerne/kommandoer/kommando.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import Korrespondanseskjema from '#lib/components/varden/Korrespondanseskjema.svelte';
import { utfyltFra, type Lagttilvalg } from '#lib/components/varden/korrespondansen.ts';
import { LEGG_TIL } from '#lib/components/varden/tekster/index.ts';
import { FILEN, medEposten, saken, tekst } from './dokumentsak.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import { utkastgrensen } from './utkastgrensen.ts';

afterEach(cleanup);

async function skjemaet(
  journal: Journalrad[],
  part: Part,
  spor: Spor,
  utfylt?: (
    u: NonNullable<Awaited<ReturnType<typeof saken>>['kjernesak']['utledning']>
  ) => Lagttilvalg,
  send?: () => Promise<void>
) {
  const { kjernesak, tilServeren } = await saken(journal, part, send);
  let lagtTil = 0;
  const u = kjernesak.utledning!;
  render(Korrespondanseskjema, {
    kjernesak,
    grense: utkastgrensen(kjernesak),
    u,
    spor,
    ...(utfylt ? { valg: reaktiv(utfylt(u)) } : {}),
    onlagttil: () => (lagtTil += 1),
    onavbryt: () => {},
  });
  return { tilServeren, lagtTil: () => lagtTil };
}

type Omraade = Pick<typeof screen, 'getByRole'>;
const radio = (navn: string | RegExp, i: Omraade = screen) =>
  fireEvent.click(i.getByRole('radio', { name: navn }));
const velg = (navn: string | RegExp, verdi: string, i: Omraade = screen) =>
  fireEvent.change(i.getByRole('combobox', { name: navn }), { target: { value: verdi } });
const skriv = (felt: HTMLElement, verdi: string) =>
  fireEvent.input(felt, { target: { value: verdi } });
const leggTil = () => fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTil }));
const punkt = (n: number) => within(screen.getByRole('group', { name: LEGG_TIL.punkt(n) }));
const manglene = () => [...document.querySelectorAll('a[href^="#"]')].map((a) => tekst(a));

/** Fyller ut det som gjelder hele dokumentet: et brev per post. */
async function fyllUt({ fil = true } = {}) {
  await radio('Brev');
  await radio('Per post');
  await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
  if (fil) {
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'brevet.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('brevet.pdf');
  }
  await skriv(screen.getByRole('textbox', { name: /Kort beskrivelse/ }), '  Brevet om pelingen. ');
}
const DOKUMENTET = {
  type: 'registrert_brev',
  sendt: '2026-10-05',
  korrespondansetype: 'brev',
  sendemaate: 'post',
  beskrivelse: 'Brevet om pelingen.',
  dokumentasjon: [FILEN.vedlegg_id],
};

describe('ett punkt', () => {
  it('sporet er det skjemaet er åpnet fra, og dokumentet legges til med avsenderen og hva det er (OV-U150 punkt 2)', async () => {
    const { tilServeren, lagtTil } = await skjemaet(medVederlag, 'TE', 'vederlag');
    // Ett punkt har verken nummer eller «Fjern punktet».
    expect(screen.queryByRole('heading', { name: LEGG_TIL.punkt(1) })).toBeNull();
    expect(screen.queryByRole('button', { name: LEGG_TIL.fjernPunktNavn(1) })).toBeNull();
    await fyllUt();
    await radio('Totalentreprenøren');
    await velg(LEGG_TIL.arten, 'krav');
    await leggTil();
    expect(tilServeren).toEqual([
      { ...DOKUMENTET, innhold: [{ avsender: 'TE', art: 'krav', spor: 'vederlag' }] },
    ]);
    expect(formfeil(tilServeren[0])).toEqual([]);
    await waitFor(() => expect(lagtTil()).toBe(1));
  });

  it('et varsel har bestemmelsen i stedet for sporet, også fra et annet spor (VS-U146 punkt 8)', async () => {
    const { tilServeren } = await skjemaet(medGrunnlag, 'TE', 'vederlag');
    await fyllUt();
    await radio('Totalentreprenøren');
    await velg(LEGG_TIL.arten, 'varsel');
    expect(screen.queryByRole('group', { name: LEGG_TIL.gjelder })).toBeNull();
    await leggTil();
    expect(tilServeren).toEqual([]);
    expect(manglene()).toContain(LEGG_TIL.punktMangler.hjemmel);
    await radio(/^Varsel om fristforlengelse/);
    await leggTil();
    expect(tilServeren[0]!.innhold).toEqual([
      { avsender: 'TE', art: 'varsel', hjemmel: '33.4', spor: 'frist' },
    ]);
    expect(formfeil(tilServeren[0])).toEqual([]);
  });

  it('det som gjelder hele saken, har ikke noe spor', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'BH', 'vederlag');
    await fyllUt();
    await radio('Byggherren');
    await velg(LEGG_TIL.arten, 'annet');
    await radio('Hele saken');
    await leggTil();
    expect(tilServeren[0]!.innhold).toEqual([{ avsender: 'BH', art: 'annet' }]);
  });

  it('det som mangler, står øverst i rekkefølgen feltene har, og ingenting legges til (MM-U32)', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await leggTil();
    expect(tilServeren).toEqual([]);
    expect(manglene()).toEqual([
      'Velg hva du legger til.',
      'Oppgi datoen dokumentet ble sendt.',
      'Legg ved dokumentet.',
      'Velg hvem som har sagt det.',
      'Velg hva det er.',
      'Beskriv dokumentet.',
    ]);
    expect(screen.getByRole('combobox', { name: LEGG_TIL.arten })).toHaveAccessibleDescription(
      LEGG_TIL.punktMangler.art
    );
  });

  it('uten fil legges ingenting til, og hjelpeteksten sier at et referat eller notat kan lastes opp (OV-U153)', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'TE', 'vederlag');
    await fyllUt({ fil: false });
    await radio('Totalentreprenøren');
    await velg(LEGG_TIL.arten, 'krav');
    await leggTil();
    expect(tilServeren).toEqual([]);
    expect(manglene()).toEqual(['Legg ved dokumentet.']);
    expect(screen.getByText(/laster du opp et referat eller et notat/)).toBeInTheDocument();
  });

  it('skjemaet sier at bare et brev endrer det som er krevd, svart og godtatt, og har stempelet «Utkast · ikke lagt til» (OV-U150 punkt 1, #2947)', async () => {
    await skjemaet(medVederlag, 'TE', 'vederlag');
    expect(screen.getByText(LEGG_TIL.dokumentasjon)).toBeInTheDocument();
    expect(screen.getAllByText(LEGG_TIL.utkast).length).toBeGreaterThan(0);
  });
});

describe('når dokumentet ikke blir lagt til', () => {
  it('står årsaken ved knappen med fokus, og skjemaet står utfylt', async () => {
    const { lagtTil } = await skjemaet(medVederlag, 'TE', 'vederlag', undefined, async () => {
      throw new Error('Nettet er nede.');
    });
    await fyllUt();
    await radio('Totalentreprenøren');
    await velg(LEGG_TIL.arten, 'krav');
    await leggTil();
    const knappen = screen.getByRole('button', { name: LEGG_TIL.leggTil });
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute('id', expect.stringMatching(/hindring$/))
    );
    expect(knappen).toHaveAccessibleDescription(tekst(document.activeElement));
    expect(screen.getByRole('combobox', { name: LEGG_TIL.arten })).toHaveValue('krav');
    expect(lagtTil()).toBe(0);
  });
});

describe('det punktet svarer på', () => {
  const krav = medVederlag.at(-1)!;

  it('er et av brevene fra den andre parten, med datoen det ble sendt; kontrollsak: partens egne brev står ikke der', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'BH', 'vederlag');
    // Uten avsenderen vet ikke skjemaet hvem den andre parten er.
    expect(screen.queryByRole('combobox', { name: new RegExp(LEGG_TIL.svarerPaa) })).toBeNull();
    await fyllUt();
    await radio('Totalentreprenøren');
    expect(
      screen.queryByRole('combobox', { name: new RegExp(`^${LEGG_TIL.svarerPaa.slice(0, -1)}`) })
    ).toBeNull();
    await radio('Byggherren');
    await velg(LEGG_TIL.arten, 'svar');
    await velg(new RegExp(`^${LEGG_TIL.svarerPaa.slice(0, -1)}`), krav.event_id);
    await leggTil();
    expect(tilServeren[0]!.innhold).toEqual([
      {
        avsender: 'BH',
        art: 'svar',
        spor: 'vederlag',
        svarer_paa: { hendelse: krav.event_id, dato: '2026-10-16' },
      },
    ]);
  });

  it('følger ikke med når avsenderen byttes til parten som sendte brevet', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'BH', 'vederlag');
    await fyllUt();
    await radio('Byggherren');
    await velg(LEGG_TIL.arten, 'annet');
    await velg(new RegExp(`^${LEGG_TIL.svarerPaa.slice(0, -1)}`), krav.event_id);
    await radio('Totalentreprenøren');
    await leggTil();
    expect(tilServeren[0]!.innhold).toEqual([{ avsender: 'TE', art: 'annet', spor: 'vederlag' }]);
  });
});

describe('flere punkter', () => {
  it('et møtereferat kan ha et krav fra totalentreprenøren og et svar fra byggherren (OV-U150 punkt 2)', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'BH', 'vederlag');
    await fyllUt();
    await radio('Totalentreprenøren');
    await velg(LEGG_TIL.arten, 'krav');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTilPunkt }));
    expect(screen.getByRole('heading', { name: LEGG_TIL.punkt(2) })).toHaveFocus();
    await leggTil();
    expect(tilServeren).toEqual([]);
    expect(manglene()).toEqual([
      'Punkt 2: velg hvem som har sagt det.',
      'Punkt 2: velg hva det er.',
    ]);
    await radio('Byggherren', punkt(2));
    await velg(LEGG_TIL.arten, 'svar', punkt(2));
    await radio('Fristforlengelse', punkt(2));
    await leggTil();
    expect(tilServeren[0]!.innhold).toEqual([
      { avsender: 'TE', art: 'krav', spor: 'vederlag' },
      { avsender: 'BH', art: 'svar', spor: 'frist' },
    ]);
    expect(formfeil(tilServeren[0])).toEqual([]);
  });

  it('«Fjern punktet» tar bort punktet det står ved, og de andre står', async () => {
    const { tilServeren } = await skjemaet(medVederlag, 'BH', 'vederlag');
    await fyllUt();
    await radio('Totalentreprenøren');
    await velg(LEGG_TIL.arten, 'krav');
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.leggTilPunkt }));
    await radio('Byggherren', punkt(2));
    await velg(LEGG_TIL.arten, 'svar', punkt(2));
    await fireEvent.click(screen.getByRole('button', { name: LEGG_TIL.fjernPunktNavn(1) }));
    expect(screen.getByRole('button', { name: LEGG_TIL.leggTilPunkt })).toHaveFocus();
    await leggTil();
    expect(tilServeren[0]!.innhold).toEqual([{ avsender: 'BH', art: 'svar', spor: 'vederlag' }]);
  });
});

describe('dokumentet lagt til på nytt (OV-U17, OV-U150 punkt 2)', () => {
  it('skjemaet er utfylt, og punktene beholder ID-en, så et brev som viser til varselet, fortsatt gjør det', async () => {
    const krav = medVederlag.at(-1)!.event_id;
    const journal = medEposten(medVederlag, 'TE', [
      { avsender: 'TE', art: 'varsel', hjemmel: '33.4', gjelder: 'Pelingen' },
      {
        avsender: 'BH',
        art: 'svar',
        spor: 'vederlag',
        svarer_paa: { hendelse: krav, dato: '2026-10-16' },
      },
    ]);
    const { tilServeren } = await skjemaet(journal, 'TE', 'vederlag', (u) =>
      utfyltFra(u.dokumentene[0]!, undefined)
    );
    expect(screen.getByRole('heading', { name: LEGG_TIL.tittelPaaNytt })).toBeInTheDocument();
    expect(screen.getByText(FILEN.filnavn)).toBeInTheDocument();
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-06');
    await leggTil();
    const foer = (journal.at(-1)!.data as { innhold: { id: string }[] }).innhold;
    expect(tilServeren).toEqual([
      {
        type: 'registrert_brev',
        innhold: [
          {
            id: foer[0]!.id,
            avsender: 'TE',
            art: 'varsel',
            hjemmel: '33.4',
            spor: 'frist',
            gjelder: 'Pelingen',
          },
          {
            id: foer[1]!.id,
            avsender: 'BH',
            art: 'svar',
            spor: 'vederlag',
            svarer_paa: { hendelse: krav, dato: '2026-10-16' },
          },
        ],
        sendt: '2026-10-06',
        korrespondansetype: 'e_post',
        beskrivelse: 'E-posten om pelingen',
        dokumentasjon: [FILEN.vedlegg_id],
        retter: journal.at(-1)!.event_id,
      },
    ]);
  });
});

describe('samme korrespondanse (OV-U131)', () => {
  it('står når motparten har lagt til et dokument der en av avsenderne har sagt noe; kontrollsak: ikke når ingen av dem har det', async () => {
    const journal = medEposten(medVederlag, 'BH', [
      { avsender: 'TE', art: 'krav', spor: 'vederlag' },
    ]);
    const { tilServeren } = await skjemaet(journal, 'TE', 'vederlag');
    await fyllUt();
    await radio('Byggherren');
    await velg(LEGG_TIL.arten, 'krav');
    expect(screen.queryByRole('radio', { name: /^E-posten om pelingen/ })).toBeNull();
    await radio('Totalentreprenøren');
    await radio(/^E-posten om pelingen.*Sendt 5\. oktober 2026 ifølge byggherren\.$/);
    await leggTil();
    expect(tilServeren[0]).toMatchObject({ samme_korrespondanse: journal.at(-1)!.event_id });
  });
});
