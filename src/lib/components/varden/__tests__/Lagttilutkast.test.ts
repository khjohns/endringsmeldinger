/**
 * Utkastene av korrespondanse lagt til i Varden (#3334, OV-U80): hvert spor har sitt eget, og kravet
 * som legges til, er bundet til korrespondansen til det er lagt til eller forkastet. Saken er i
 * minnet, med et krav om vederlagsjustering.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  medVederlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { HOVEDLINJER, LEGG_TIL } from '#lib/components/varden/tekster/index.ts';

const BREVET = { vedlegg_id: 'v-1', filnavn: 'brevet.pdf', innhold_sha256: '0'.repeat(64) };

async function aapneSaken(
  journal: Journalrad[] = medVederlag,
  part: Part = 'TE',
  /** Opplastingen venter på dette, så en fil kan bli ferdig etter at parten har byttet spor. */
  ferdig: Promise<unknown> = Promise.resolve()
) {
  const sendt: Record<string, unknown>[] = [];
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
    send: async (_sak, versjon, _id, kommando) => {
      sendt.push(kommando as Record<string, unknown>);
      return { event_id: 'e-x', leveringsoppdrag: 'l-1', versjon: versjon + 1 };
    },
    lastOppVedlegg: async (_sak, fil) => {
      await ferdig;
      return { ...BREVET, filnavn: fil.name, stoerrelse: 8 };
    },
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'vederlag' });
  await screen.findByRole('button', { name: LEGG_TIL.tittel });
  return { sendt };
}

const SPORET: Record<Exclude<Spor, 'forhold'>, RegExp> = {
  vederlag: /^Vederlagsjustering/,
  frist: /^Fristforlengelse/,
};
const til = (s: keyof typeof SPORET) =>
  fireEvent.click(screen.getAllByRole('button', { name: SPORET[s] })[0]!);
const trykk = async (navn: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole('button', { name: navn }))[0]!);
const leggTil = () => trykk(LEGG_TIL.tittel);
const radio = (navn: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: navn }));
const datoen = () => screen.getByLabelText('Datoen det ble sendt') as HTMLInputElement;
const beskrivelsen = () => screen.getByRole('textbox', { name: /Kort beskrivelse/ });

const beloepet = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: /^Beløpet du krever/ });
async function fyllUt(
  beskrivelse: string,
  dato: string,
  kategori: string | RegExp,
  avsender = 'Totalentreprenøren'
) {
  await radio('E-post');
  await radio(avsender);
  await fireEvent.input(datoen(), { target: { value: dato } });
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
  });
  await screen.findByText('eposten.pdf');
  await fireEvent.input(beskrivelsen(), { target: { value: beskrivelse } });
  await radio(kategori);
}
const dokumentasjonen = new RegExp(`^${LEGG_TIL.merke.dokumentasjon}`);
/** Kravet i saken er sendt før denne datoen, så kravet lagt til blir gjeldende. */
const ETTER_KRAVET = '2026-10-16';
const kravetLeggesTil = () => {
  expect(screen.getAllByRole('button', { name: LEGG_TIL.leggTilKravet }).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: HOVEDLINJER.seBrevet })).toBeNull();
};
const FORTSETT = 'Fortsett utkastet';

beforeEach(() => {
  // jsdom har ikke den modale dialogen.
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
    this: HTMLDialogElement
  ) {
    this.setAttribute('open', '');
  });
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (
    this: HTMLDialogElement
  ) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('utkastet av korrespondansen i hvert spor (#3334)', () => {
  it('utkastet i vederlaget står når korrespondanse åpnes og avbrytes i fristen', async () => {
    await aapneSaken();
    await leggTil();
    await fyllUt('Avklaring om pelingen.', ETTER_KRAVET, dokumentasjonen);
    await til('frist');
    await leggTil();
    expect(beskrivelsen()).toHaveValue('');
    await trykk(LEGG_TIL.avbryt);
    await til('vederlag');
    await leggTil();
    expect(beskrivelsen()).toHaveValue('Avklaring om pelingen.');
    expect(datoen()).toHaveValue(ETTER_KRAVET);
    expect(screen.getByText('eposten.pdf')).toBeInTheDocument();
  });

  it('en fil som er ferdig lastet opp etter bytte av spor, står i utkastet den ble valgt i', async () => {
    let bliFerdig = () => {};
    await aapneSaken(medVederlag, 'TE', new Promise<void>((ja) => (bliFerdig = ja)));
    await leggTil();
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
    });
    await til('frist');
    await leggTil();
    bliFerdig();
    await new Promise((ja) => setTimeout(ja, 20));
    expect(screen.queryByText('eposten.pdf')).toBeNull();
    await til('vederlag');
    await leggTil();
    expect(await screen.findByText('eposten.pdf')).toBeInTheDocument();
  });

  it('et krav som legges til, står som krav lagt til når korrespondanse åpnes og avbrytes i fristen, og sendes med datoen (OV-U80)', async () => {
    const { sendt } = await aapneSaken();
    await leggTil();
    await fyllUt('Kravet om pelingen.', ETTER_KRAVET, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    kravetLeggesTil();
    await til('frist');
    await leggTil();
    await trykk(LEGG_TIL.avbryt);
    await til('vederlag');
    await trykk(FORTSETT);
    kravetLeggesTil();
    await trykk(LEGG_TIL.leggTilKravet);
    await vi.waitFor(() => expect(sendt).toHaveLength(1));
    expect(sendt[0]).toMatchObject({
      type: 'krav',
      spor: 'vederlag',
      sendt: ETTER_KRAVET,
      beskrivelse: 'Kravet om pelingen.',
    });
  });

  it('siden viser utkastet av korrespondansen, og kravet som legges til, med korrespondansen det står i (#3334)', async () => {
    await aapneSaken();
    await leggTil();
    await fyllUt('Kravet om pelingen.', ETTER_KRAVET, LEGG_TIL.merke.krav);
    await til('frist');
    expect(document.querySelectorAll('.merke-utkast').length).toBeGreaterThan(0);
    await til('vederlag');
    const utkastet = () => within(screen.getByRole('region', { name: 'Utkast' }));
    expect(
      utkastet().getByRole('heading', {
        name: /^Legg til korrespondanse: totalentreprenørens e-post av 16\.\s+oktober\s+2026$/,
      })
    ).toBeInTheDocument();
    await trykk(FORTSETT);
    await trykk(LEGG_TIL.gaaVidere);
    await til('vederlag');
    expect(
      utkastet().getByRole('heading', {
        name: /^Krav om vederlagsjustering i totalentreprenørens e-post av 16\.\s+oktober\s+2026$/,
      })
    ).toBeInTheDocument();
  });

  it('«Endre korrespondansen» og «Avbryt» gir tilbake kravet som legges til, og et eget krav åpnes tomt ved siden av (OV-U80)', async () => {
    await aapneSaken();
    await leggTil();
    await fyllUt('Kravet om pelingen.', ETTER_KRAVET, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await trykk(LEGG_TIL.endre);
    expect(beskrivelsen()).toHaveValue('Kravet om pelingen.');
    await trykk(LEGG_TIL.avbryt);
    kravetLeggesTil();
    await til('vederlag');
    await trykk(/^Oppdater kravet|^Krev /);
    expect(screen.getAllByRole('button', { name: HOVEDLINJER.seBrevet }).length).toBeGreaterThan(0);
    await til('vederlag');
    // TEs eget utkast står først, også når det er åpnet sist eller først.
    const kortene = () =>
      screen
        .getAllByRole('region', { name: 'Utkast' })
        .map((k) => within(k).getByRole('heading').textContent!.includes('e-post'));
    expect(kortene()).toEqual([false, true]);
    await fireEvent.click(
      within(screen.getAllByRole('region', { name: 'Utkast' })[1]!).getByRole('button', {
        name: FORTSETT,
      })
    );
    await til('vederlag');
    expect(kortene()).toEqual([false, true]);
    // Kvitteringen skiller TEs eget utkast fra kravet som legges til.
    await fireEvent.click(
      within(
        screen
          .getByRole('heading', { name: 'Krav om vederlagsjustering' })
          .closest<HTMLElement>('section')!
      ).getByRole('button', { name: FORTSETT })
    );
    await trykk('Forkast utkast');
    await fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Forkast utkast' })
    );
    expect(
      await screen.findByText(
        /^Utkastet til kravet er forkastet\. Utkastet til kravet i totalentreprenørens e-post av 16\.\s+oktober\s+2026 står\.$/
      )
    ).toBeInTheDocument();
  });

  it('et annet krav i sporet kan ikke legges til før det første er lagt til eller forkastet, og utkastene står (MM-U32)', async () => {
    await aapneSaken();
    await leggTil();
    await fyllUt('Det første.', ETTER_KRAVET, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await til('vederlag');
    await leggTil();
    await fyllUt('Det andre.', ETTER_KRAVET, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    const overskriften = await screen.findByText(
      /^Du holder på å legge til kravet i totalentreprenørens e-post av 16\.\s+oktober\s+2026$/
    );
    // Lenken står til slutt i meldingen (system.md, «Meldingene har tre former», #3386).
    expect(overskriften.nextElementSibling).toHaveTextContent(
      /^Legg til eller forkast det først\. Det du har fylt ut her, blir stående\. Fortsett utkastet til kravet$/
    );
    expect(beskrivelsen()).toHaveValue('Det andre.');
    await trykk('Fortsett utkastet til kravet');
    kravetLeggesTil();
    await trykk('Forkast utkast');
    await trykk(LEGG_TIL.avbrudd.nei);
    expect(
      await screen.findByText(
        /^Utkastet til kravet i totalentreprenørens e-post av 16\.\s+oktober\s+2026 er forkastet\.$/
      )
    ).toBeInTheDocument();
    await trykk(FORTSETT);
    expect(beskrivelsen()).toHaveValue('Det andre.');
    await trykk(LEGG_TIL.gaaVidere);
    kravetLeggesTil();
  });

  it('«Rett registreringen» lar utkastet av ny korrespondanse stå (U-12 i BF-49)', async () => {
    const medDokumentasjon = skrevet(
      medVederlag,
      'TE',
      {
        type: 'registrert_brev',
        spor: ['vederlag'],
        sendt: '2026-10-05',
        korrespondansetype: 'e_post',
        beskrivelse: 'Eldre e-post.',
        dokumentasjon: ['v-1'],
      },
      new Map([['v-1', BREVET]])
    );
    await aapneSaken(medDokumentasjon);
    await leggTil();
    await fyllUt('Avklaring om pelingen.', ETTER_KRAVET, dokumentasjonen);
    await til('vederlag');
    await trykk(/^Eldre e-post/);
    await trykk(/^Rett registreringen/);
    expect(beskrivelsen()).toHaveValue('Eldre e-post.');
    await trykk(LEGG_TIL.avbryt);
    await trykk(FORTSETT);
    expect(beskrivelsen()).toHaveValue('Avklaring om pelingen.');
  });

  it('TEs påbegynte krav står for seg når et krav legges til, også når det forkastes (svaret på spørsmål 52 i #1065)', async () => {
    await aapneSaken();
    await trykk(/^Oppdater kravet/);
    await trykk('Endre P1');
    await fireEvent.input(beloepet(), { target: { value: '310000' } });
    await til('vederlag');
    await leggTil();
    await fyllUt('Kravet om pelingen.', ETTER_KRAVET, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await trykk('Endre P1');
    expect(beloepet().value.replace(/\s/g, ' ')).toBe('250 000');
    await trykk('Forkast utkast');
    await trykk(LEGG_TIL.avbrudd.nei);
    await screen.findByText(/er forkastet\.$/);
    await trykk(FORTSETT);
    expect(screen.getAllByText(/310\s000 kr/).length).toBeGreaterThan(0);
  });
});

describe('partens eget utkast når kravet eller svaret lagt til er blitt gjeldende', () => {
  /** Saken i minnet, der kjernen skriver det som legges til. `iDag` er klokka i den. */
  async function sakenIMinnet(
    punkt: string,
    part: Part,
    spor: Spor = 'vederlag',
    /** Venter før serveren svarer, og feiler lastingen etterpå når den gir `true`. */
    foerSvaret: () => Promise<boolean | void> = async () => {}
  ) {
    let feiler = false;
    const demosak = lagDemosak(finnForloep('BF-01')!, punkt, part);
    const kjernesak = lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: 'demo',
      part,
      hent: async (...a) => {
        if (!feiler) return demosak.hent(...a);
        feiler = false;
        throw new Error('Saken ble ikke lastet.');
      },
      send: async (...a) => {
        const svar = await demosak.send(...a);
        feiler = (await foerSvaret()) === true;
        return svar;
      },
      lastOppVedlegg: (sak, fil) => demosak.lastOppVedlegg(sak, fil, 'demo'),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor });
    await screen.findByRole('heading', { level: 1 });
    return { kjernesak, iDag: demosak.klokke().slice(0, 10) };
  }

  const besvar = async () => {
    for (const navn of [/^Ja$/, /^Fast sum/, /^Hele$/])
      for (const r of screen.queryAllByRole('radio', { name: navn })) await fireEvent.click(r);
  };
  const erBesvart = () => screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked);

  it('TEs påbegynte krav følger kravet lagt til, sier hvilket brev det er oppdatert med, og kan sendes (svaret på spørsmål 53 i #1065)', async () => {
    const { iDag } = await sakenIMinnet('bh-har-mottatt-vederlagskravet', 'TE');
    await trykk(/^Oppdater kravet/);
    await til('vederlag');
    await leggTil();
    await fyllUt('Kravet i e-posten.', iDag, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await trykk('Legg til kravpost');
    await fireEvent.input(screen.getByRole('textbox', { name: /Beskrivelse av posten/ }), {
      target: { value: 'Montering' },
    });
    await radio(/^Fast sum/);
    await fireEvent.input(beloepet(), { target: { value: '30000' } });
    await trykk(LEGG_TIL.leggTilKravet);
    await screen.findByText(LEGG_TIL.lagtTil.krav);
    await trykk(FORTSETT);
    expect(
      screen.getByText(/^Utkastet er oppdatert med kravet i totalentreprenørens e-post av .*\d$/)
        .nextElementSibling
    ).toHaveTextContent(/^Det du selv har skrevet eller endret, står\.$/);
    expect(screen.getAllByText('Montering').length).toBeGreaterThan(0);
    await trykk(HOVEDLINJER.seBrevet);
    expect(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    ).toBeTruthy();
  });

  it('byggherrens påbegynte svar står for seg, og er et nytt svar når svaret lagt til er gjeldende (svaret på spørsmål 52 i #1065, HF-U29)', async () => {
    const { iDag, kjernesak } = await sakenIMinnet('bh-har-mottatt-vederlagskravet', 'BH');
    await trykk(/^Svar på kravet/);
    await besvar();
    await til('vederlag');
    await leggTil();
    await fyllUt('Svaret i e-posten.', iDag, LEGG_TIL.merke.svar, 'Byggherren');
    await trykk(LEGG_TIL.gaaVidere);
    expect(erBesvart()).toBe(false);
    await besvar();
    await trykk(LEGG_TIL.leggTilSvaret);
    await screen.findByText(LEGG_TIL.lagtTil.svar);
    const svaret = kjernesak.utledning!.spor.vederlag.gjeldendeSvar!;
    expect(svaret).not.toBeNull();
    await trykk(FORTSETT);
    expect(erBesvart()).toBe(true);
    await trykk(HOVEDLINJER.seBrevet);
    expect(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    ).toBeTruthy();
  });

  it('byggherrens påbegynte svar står også når saken ikke ble lastet på nytt etter at svaret ble lagt til', async () => {
    const { iDag, kjernesak } = await sakenIMinnet(
      'bh-har-mottatt-vederlagskravet',
      'BH',
      'vederlag',
      async () => true
    );
    await trykk(/^Svar på kravet/);
    await besvar();
    await til('vederlag');
    await leggTil();
    await fyllUt('Svaret i e-posten.', iDag, LEGG_TIL.merke.svar, 'Byggherren');
    await trykk(LEGG_TIL.gaaVidere);
    await besvar();
    await trykk(LEGG_TIL.leggTilSvaret);
    // Kilde: formen oppdragsgiver valgte 23.12 (#3380, #3386): første setning er overskrift, og
    // samme melding sier at siden ikke er oppdatert.
    const overskrift = await screen.findByText('Svaret er lagt til');
    expect(overskrift.closest('[role="status"]')).toHaveTextContent(
      'Siden er ikke oppdatert, så svaret vises ikke her ennå.'
    );
    await kjernesak.last();
    await trykk(FORTSETT);
    expect(erBesvart()).toBe(true);
    await trykk(HOVEDLINJER.seBrevet);
    expect(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    ).toBeTruthy();
  });

  it('bytter parten spor før serveren svarer, er det utkastet i sporet det ble lagt til i, som er borte', async () => {
    let svar: (() => void) | null = null;
    const { iDag } = await sakenIMinnet(
      'bh-har-mottatt-vederlagskravet',
      'TE',
      'vederlag',
      () => new Promise<void>((ja) => (svar = ja))
    );
    await til('frist');
    await leggTil();
    await fyllUt('Kravet om fristforlengelse.', iDag, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await til('vederlag');
    await leggTil();
    await fyllUt('Kravet om vederlagsjustering.', iDag, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await trykk(LEGG_TIL.leggTilKravet);
    await til('frist');
    await vi.waitFor(() => expect(svar).not.toBeNull());
    svar!();
    await screen.findByText(LEGG_TIL.lagtTil.krav);
    expect(screen.getByRole('button', { name: FORTSETT })).toBeInTheDocument();
    await til('vederlag');
    expect(screen.queryByRole('button', { name: FORTSETT })).toBeNull();
  });

  it('en påbegynt endring av korrespondansen står når parten går til et annet spor og fortsetter', async () => {
    const { iDag } = await sakenIMinnet('bh-har-mottatt-vederlagskravet', 'TE');
    await leggTil();
    await fyllUt('Kravet i e-posten.', iDag, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await trykk(LEGG_TIL.endre);
    await fireEvent.input(beskrivelsen(), { target: { value: 'Rettet beskrivelse.' } });
    await til('frist');
    await til('vederlag');
    await trykk(FORTSETT);
    expect(beskrivelsen()).toHaveValue('Rettet beskrivelse.');
    await trykk(LEGG_TIL.gaaVidere);
    kravetLeggesTil();
  });

  it('et varsel om fristforlengelse TE ikke har fylt ut, står ikke når kravet er lagt til', async () => {
    const { iDag } = await sakenIMinnet('bh-har-mottatt-vederlagskravet', 'TE', 'frist');
    await trykk('Send varsel om fristforlengelse');
    await til('frist');
    await leggTil();
    await fyllUt('Kravet om fristforlengelse.', iDag, LEGG_TIL.merke.krav);
    await trykk(LEGG_TIL.gaaVidere);
    await radio(/^2 Overtakelse/);
    await fireEvent.input(screen.getByLabelText('Antall dager du krever'), {
      target: { value: '12' },
    });
    await trykk(LEGG_TIL.leggTilKravet);
    await screen.findByText(LEGG_TIL.lagtTil.krav);
    expect(screen.queryByRole('button', { name: FORTSETT })).toBeNull();
  });
});
