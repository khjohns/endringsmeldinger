/**
 * Utkastet følger saken når den endres, og kan ikke endres mens det sendes eller legges til. Kildene
 * er svarene på spørsmål 52 og 53 i #1065, svarene 24.12 i #3344 og 2.1.2027 i #3670, og S-8 i BF-01.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  linje,
  medGrunnlag,
  medVederlag,
  medVederlagssvar,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { varselvalgetForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Vardensak from '../Vardensak.svelte';
import { HOVEDLINJER, LEGG_TIL, MOTTATT, SAKEN, USIKKERT_UTFALL } from '../tekster';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();
afterEach(cleanup);

/**
 * Saken i minnet. `endre` skriver fra en annen økt og laster saken på nytt. `sending` er journalen på
 * serveren etter at brevet er sendt, og feilen parten får.
 */
async function medJournal(
  start: Journalrad[],
  part: Part,
  spor: Spor,
  opplastingen: Promise<unknown> = Promise.resolve(),
  sending?: (j: Journalrad[], kommando: unknown) => { journal: Journalrad[]; feil?: Error }
) {
  let journal = start;
  const kjernesak = lagKjernesak({
    sakId: 'sak-1',
    prosjektId: 'demo',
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
    send: async (_sak, _versjon, _id, kommando) => {
      const etter = sending!(journal, kommando);
      journal = etter.journal;
      if (etter.feil) throw etter.feil;
      return { event_id: 'h-1', versjon: journal.at(-1)!.versjon };
    },
    lastOppVedlegg: async (_sak, fil) => {
      await opplastingen;
      return {
        vedlegg_id: 'v-1',
        filnavn: fil.name,
        innhold_sha256: '0'.repeat(64),
        stoerrelse: 8,
      };
    },
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  return async (ny: Journalrad[]) => {
    journal = ny;
    await kjernesak.last();
  };
}

/** Saken i demoforløpet. Sendingen venter til `slipp` kalles, og feiler når den får en feil. */
async function medForsinketSending(forloep: string, punkt: string, part: Part, spor: Spor) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  let slipp: (feil?: Error) => void = () => {};
  const venter = new Promise<void>((ja, nei) => (slipp = (feil) => (feil ? nei(feil) : ja())));
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: async (...a) => {
      await venter;
      return demosak.send(...a);
    },
    lastOppVedlegg: (sak, fil) => demosak.lastOppVedlegg(sak, fil, 'demo'),
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  await screen.findByRole('heading', { level: 1 });
  return { slipp, iDag: demosak.klokke().slice(0, 10) };
}

/** Saken i demoforløpet. Brevet lagres, men det første svaret fra serveren kommer ikke fram. */
async function medUsikkertUtfall(forloep: string, punkt: string, part: Part, spor: Spor) {
  const demosak = lagDemosak(finnForloep(forloep)!, punkt, part);
  let svarer = false;
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: async (...a) => {
      const svar = await demosak.send(...a);
      if (svarer) return svar;
      svarer = true;
      throw new ApiError(0, NETTFEIL);
    },
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  await screen.findByRole('heading', { level: 1 });
  return kjernesak;
}

const trykk = async (navn: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole('button', { name: navn }))[0]!);
const tilSporet = (navn: RegExp) =>
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' })).getByRole(
      'button',
      { name: navn }
    )
  );
const radio = (navn: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: navn }));
const beskrivelsen = () => screen.getByRole('textbox', { name: /Kort beskrivelse/ });
const lastOpp = (navn: string) =>
  fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['%PDF-1.4'], navn, { type: 'application/pdf' })] },
  });
/** Utfallet er usikkert, og parten kan gå ut av brevet. */
const usikkert = async () => {
  await screen.findByText(USIKKERT_UTFALL.tittel);
  await waitFor(() => expect(document.querySelector('nav [aria-disabled]')).toBeNull());
};
const FORTSETT = 'Fortsett utkastet';
// jsdom gir ikke egenskapen `inert` videre som attributt.
function sperret(el: HTMLElement): boolean {
  return Boolean(el.inert) || (el.parentElement !== null && sperret(el.parentElement));
}

describe('utkastet som står åpent når saken endres', () => {
  const kravetMed = (j: Journalrad[]) =>
    skrevet(j, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            id: kravposterI(utledJournal(medVederlag, KJERNE).spor.vederlag.gjeldendeKrav!)[0]!.id,
            beskrivelse: 'Kravposten',
            oppgjoersform: 'tilbud',
            beloep: 300000,
          },
        ],
      },
      utdypning: 'Tilbudet er økt.',
    });
  const medHoeyereKrav = kravetMed(medVederlag);

  it('kravet får beløpet fra kravet som ble gjeldende imens (svaret på spørsmål 53 i #1065)', async () => {
    const endre = await medJournal(medVederlag, 'TE', 'vederlag');
    await trykk(/^Oppdater kravet/);
    const beloepene = () => document.querySelector('form')!.textContent!.replace(/\s/g, ' ');
    expect(beloepene()).toContain('250 000');
    await endre(medHoeyereKrav);
    await waitFor(() => expect(beloepene()).toContain('300 000'));
    await trykk(HOVEDLINJER.seBrevet);
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    expect(document.body.textContent!.replace(/\s/g, ' ')).toContain('300 000');
  });

  it('brevet laget før saken ble endret, kan ikke sendes, og utkastet har det nye beløpet (#3352 punkt 1)', async () => {
    const endre = await medJournal(medVederlag, 'TE', 'vederlag');
    await trykk(/^Oppdater kravet/);
    await trykk(HOVEDLINJER.seBrevet);
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    await endre(medHoeyereKrav);
    await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
    await trykk('Send til byggherren');
    await screen.findByText(MOTTATT.sakenEndret);
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
    expect(document.querySelector('form')!.textContent!.replace(/\s/g, ' ')).toContain('300 000');
  });

  it('svaret blir et nytt svar når byggherren har svart imens, og kan sendes (HF-U29, svaret på spørsmål 52 i #1065)', async () => {
    const endre = await medJournal(medVederlag, 'BH', 'vederlag');
    await trykk(/^Svar på kravet/);
    const besvar = async () => {
      for (const navn of [/^Ja$/, /^Fast sum/, /^Hele$/])
        for (const r of screen.queryAllByRole('radio', { name: navn })) await fireEvent.click(r);
    };
    await besvar();
    await endre(medVederlagssvar);
    await trykk(HOVEDLINJER.seBrevet);
    expect(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    ).toBeVisible();
  });

  it('«Svar på kravet» beholder teksten i et påbegynt nytt svar når kravet er avløst av et nytt (svaret på spørsmål 52 i #1065)', async () => {
    const endre = await medJournal(medVederlagssvar, 'BH', 'vederlag');
    await trykk(/^Send nytt svar/);
    await trykk(/^Forbehold/);
    await fireEvent.input(screen.getByRole('textbox', { name: /Forbehold/ }), {
      target: { value: 'FORBEHOLDET' },
    });
    await tilSporet(/^Vederlagsjustering/);
    await endre(kravetMed(medVederlagssvar));
    await trykk(/^Svar på kravet/);
    expect(screen.getByRole('textbox', { name: /Forbehold/ })).toHaveValue('FORBEHOLDET');
    for (const r of screen.queryAllByRole('radio', { name: /^Hele$/ })) await fireEvent.click(r);
    await trykk(HOVEDLINJER.seBrevet);
    expect(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    ).toBeVisible();
  });
});

describe('utkastet når brevet er lagret, men svaret ikke kom fram', () => {
  it.each([
    ['er utkastet borte når det er uendret', null],
    ['står kravposten én gang når beskrivelsen er endret', 'Riving av vegg'],
  ])('og saken er lastet på nytt, %s (#3466)', async (_navn, ny) => {
    const kjernesak = await medUsikkertUtfall('BF-01', 'forholdet-er-godkjent', 'TE', 'vederlag');
    await trykk('Send krav om vederlagsjustering');
    const skriv = (navn: string, value: string) =>
      fireEvent.input(screen.getByLabelText(navn, { exact: true }), { target: { value } });
    await skriv('Beskrivelse av posten', 'Riving');
    await radio(/^Fast sum/);
    await skriv('Beløpet du krever', '60 000');
    await trykk('Ferdig');
    await trykk(HOVEDLINJER.seBrevet);
    await fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
    );
    await trykk('Send til byggherren');
    await usikkert();
    await tilSporet(/^Vederlagsjustering/);
    await trykk(FORTSETT);
    if (ny) {
      await trykk(/^Endre P1/);
      await skriv('Beskrivelse av posten', ny);
      await trykk('Ferdig');
      // Et brev som bare er åpnet, er ikke det som kan være lagret.
      await trykk(HOVEDLINJER.seBrevet);
      await tilSporet(/^Vederlagsjustering/);
      await trykk(FORTSETT);
    }
    await kjernesak.last();
    if (!ny) {
      expect(await screen.findByText('Brevet er sendt til byggherren.')).toBeVisible();
      expect(screen.queryByRole('button', { name: FORTSETT })).toBeNull();
      return;
    }
    const krevd = screen.getByRole('region', { name: /Vederlagsjustering.*pkt\./ });
    await waitFor(() =>
      expect(
        within(krevd)
          .getAllByRole('heading', { level: 4 })
          .map((x) => x.textContent!.trim().replace(/\s+/g, ' '))
      ).toEqual([`P1 ${ny}`])
    );
    expect(krevd.textContent).not.toMatch(/120\s000/);
  });
});

describe('utkastet når kravet har fått en ny versjon mens brevet sto i brevkontrollen (svaret på spørsmål 53 i #1065, #3740)', () => {
  const FELTET = /^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/;
  const kontrollert = { name: 'Jeg har kontrollert brevet' };
  type Innhold = Record<string, unknown>;
  const krav = (j: Journalrad[], spor: 'vederlag' | 'frist', innhold: Innhold) =>
    skrevet(j, 'TE', { type: 'krav', spor, innhold, utdypning: 'Begrunnelsen til kollegaen.' });

  const saerskilt = { beskrivelse: 'Nedsatt produktivitet', saerskilt: 'produktivitet' };
  const fastSum = (beloep: number) => ({ oppgjoersform: 'tilbud', beloep });
  const medSaerskilt = krav(medGrunnlag, 'vederlag', {
    kravposter: [{ ...saerskilt, ...fastSum(40000) }],
  });
  const gjeldende = utledJournal(medSaerskilt, KJERNE).spor.vederlag.gjeldendeKrav!;
  const id = kravposterI(gjeldende)[0]!.id;
  const fraKollegaen = krav(medSaerskilt, 'vederlag', {
    kravposter: [
      {
        ...saerskilt,
        ...fastSum(50000),
        id,
        varsler: varselvalgetForKravposten(utledJournal(medSaerskilt, KJERNE), {
          saerskilt: 'produktivitet',
        })[0]!.varslene.map((x) => ({ hjemmel: '34.1.3', ...x.valg })),
      },
    ],
  });

  const versjonskonflikt = () =>
    new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' });
  /** Totalentreprenøren oppgir når utgiftene ble kjent, og at brevet selv er varselet. */
  async function medVarselet(svaret?: Parameters<typeof medJournal>[4]) {
    const oppsett = await medJournal(medSaerskilt, 'TE', 'vederlag', undefined, svaret);
    await trykk(/^Oppdater kravet/);
    await trykk(/^Endre P1/);
    const raden = document.querySelector<HTMLElement>('li[id*="varselrad-"][id$="-34.1.3"]')!;
    await fireEvent.click(within(raden).getByRole('button', { name: 'Endre' }));
    await fireEvent.click(within(raden).getByRole('checkbox', { name: /^Dette brevet/ }));
    await fireEvent.input(screen.getByLabelText(FELTET), { target: { value: '2026-09-28' } });
    await trykk(HOVEDLINJER.seBrevet);
    await screen.findByRole('checkbox', kontrollert);
    return oppsett;
  }
  const send = async () => {
    await fireEvent.click(screen.getByRole('checkbox', kontrollert));
    await trykk('Send til byggherren');
  };

  it('står varselvalget og datoen i kravposten når serveren avviser brevet', async () => {
    await medVarselet(() => ({ journal: fraKollegaen, feil: versjonskonflikt() }));
    await send();
    await screen.findByText(MOTTATT.sakenEndret);
    expect(screen.getByLabelText(FELTET)).toHaveValue('2026-09-28');
  });

  // Kilde: #3748. Steg 3 og 4 i forløpet der.
  it('står varselvalget og datoen når serveren svarer at brevet med usikkert utfall ikke er lagret', async () => {
    let feil: Error = new ApiError(0, NETTFEIL);
    const endre = await medVarselet((journal) => ({ journal, feil }));
    await send();
    await usikkert();
    await tilSporet(/^Vederlagsjustering/);
    await trykk(FORTSETT);
    await endre(fraKollegaen);
    expect(sperret(screen.getByLabelText(FELTET))).toBe(true);
    feil = versjonskonflikt();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: SAKEN.proevIgjen })).toBeVisible()
    );
    await trykk(SAKEN.proevIgjen);
    await waitFor(() => expect(sperret(screen.getByLabelText(FELTET))).toBe(false));
    expect(screen.queryByRole('button', { name: SAKEN.proevIgjen })).toBeNull();
    expect(document.body).not.toHaveFocus();
    expect(screen.getByLabelText(FELTET)).toHaveValue('2026-09-28');
    await trykk(HOVEDLINJER.seBrevet);
    expect(await screen.findByRole('checkbox', kontrollert)).toBeVisible();
  });

  it('er varselvalget og datoen tømt når serveren svarer at brevet er lagret, og utkastet er endret siden (#3466)', async () => {
    let lagret: Journalrad[] = [];
    const endre = await medVarselet((j, kommando) =>
      lagret.length
        ? { journal: j }
        : {
            journal: (lagret = skrevet(j, 'TE', kommando)),
            feil: new ApiError(0, NETTFEIL),
          }
    );
    await send();
    await usikkert();
    await tilSporet(/^Vederlagsjustering/);
    await trykk(FORTSETT);
    await trykk(/^Forbehold/);
    await fireEvent.input(screen.getByRole('textbox', { name: /Forbehold/ }), {
      target: { value: 'Vi tar forbehold.' },
    });
    expect(screen.getByLabelText(FELTET)).toHaveValue('2026-09-28');
    await endre(lagret);
    await waitFor(() => expect(screen.queryByLabelText(FELTET)).toBeNull());
    expect(screen.getByRole('textbox', { name: /Forbehold/ })).toHaveValue('Vi tar forbehold.');
  });

  it('står varselvalget og datoen når totalentreprenøren går ut av brevet uten å sende det', async () => {
    const endre = await medVarselet();
    await endre(fraKollegaen);
    await tilSporet(/^Vederlagsjustering/);
    await trykk(FORTSETT);
    expect(screen.getByLabelText(FELTET)).toHaveValue('2026-09-28');
  });

  it('står dagene, fristen som er lagt til, og begrunnelsen i fristkravet når serveren avviser brevet', async () => {
    const frist = (dager: number) => ({ navn: 'Tett bygg', dager });
    const foer = krav(medGrunnlag, 'frist', { frister: [frist(10)] });
    await medJournal(foer, 'TE', 'frist', undefined, (j) => ({
      journal: krav(j, 'frist', { frister: [frist(12), { navn: 'Prøvedrift', dager: 5 }] }),
      feil: versjonskonflikt(),
    }));
    await trykk(/^Oppdater kravet/);
    const skriv = (navn: string | RegExp, value: string) =>
      fireEvent.input(screen.getByLabelText(navn), { target: { value } });
    await trykk(/^Endre Tett bygg/);
    await skriv('Antall dager du krever', '8');
    await trykk('Ferdig');
    await trykk('Legg til frist');
    await skriv('Navnet i kontrakten', 'Prøvedrift');
    await skriv('Antall dager du krever', '7');
    await trykk('Ferdig');
    await fireEvent.input(screen.getByRole('textbox', { name: 'Begrunnelse' }), {
      target: { value: 'Min begrunnelse.' },
    });
    await trykk(HOVEDLINJER.seBrevet);
    await screen.findByRole('checkbox', kontrollert);
    await send();
    await screen.findByText(MOTTATT.sakenEndret);
    expect(screen.getByRole('textbox', { name: 'Begrunnelse' })).toHaveValue('Min begrunnelse.');
    for (const [navn, dager] of [
      ['Tett bygg', '8'],
      ['Prøvedrift', '7'],
    ]) {
      const knappene = screen.getAllByRole('button', { name: new RegExp(`^Endre ${navn}`) });
      expect(knappene).toHaveLength(1);
      await fireEvent.click(knappene[0]!);
      expect(screen.getByLabelText('Antall dager du krever')).toHaveValue(dager);
      await trykk('Ferdig');
    }
  });
});

describe('parten blir i skjemaet mens korrespondansen legges til (svaret 2.1.2027, 8 A i #3670)', () => {
  async function leggTilDokumentasjonen(iDag: string) {
    await trykk(LEGG_TIL.tittel);
    await radio('E-post');
    await radio('Totalentreprenøren');
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: iDag },
    });
    await lastOpp('eposten.pdf');
    await screen.findByText('eposten.pdf');
    await fireEvent.input(beskrivelsen(), { target: { value: 'Avklaringen.' } });
    await fireEvent.change(screen.getByRole('combobox', { name: LEGG_TIL.arten }), {
      target: { value: 'annet' },
    });
    await trykk(LEGG_TIL.leggTil);
  }

  it('dokumentet kan ikke endres mens det legges til, men kan det når det feiler', async () => {
    const { slipp, iDag } = await medForsinketSending(
      'BF-01',
      'te-har-mottatt-svaret',
      'TE',
      'vederlag'
    );
    await leggTilDokumentasjonen(iDag);
    await tilSporet(/^Fristforlengelse/);
    expect(sperret(beskrivelsen())).toBe(true);
    slipp(new Error('Nettet er nede.'));
    await waitFor(() => expect(sperret(beskrivelsen())).toBe(false));
    expect(beskrivelsen()).toHaveValue('Avklaringen.');
    expect(await screen.findByText(/^Brevet ble ikke sendt/)).toBeVisible();
  });
});

describe('det parten har skrevet, står når utkastet åpnes en annen vei (S-8 i BF-01)', () => {
  it('beskrivelsen og vedlegget i den første påberopelsen står før forholdet er valgt', async () => {
    await medJournal([opprettet], 'TE', 'vederlag');
    await fireEvent.input(await screen.findByRole('textbox', { name: /^Beskrivelse/ }), {
      target: { value: 'Pålegget om peling.' },
    });
    await lastOpp('pålegget.pdf');
    await screen.findByText('pålegget.pdf');
    await tilSporet(/^Fristforlengelse/);
    await tilSporet(/kontraktsforhold|Forhold|Ikke/i);
    await trykk(FORTSETT);
    expect(screen.getByRole('textbox', { name: /^Beskrivelse/ })).toHaveValue(
      'Pålegget om peling.'
    );
    expect(screen.getByText('pålegget.pdf')).toBeVisible();
  });

  it('vedlegget i den første påberopelsen står når opplastingen ble ferdig på en annen side', async () => {
    let ferdig = () => {};
    await medJournal([opprettet], 'TE', 'vederlag', new Promise<void>((ja) => (ferdig = ja)));
    await screen.findByRole('textbox', { name: /^Beskrivelse/ });
    await lastOpp('pålegget.pdf');
    await tilSporet(/^Fristforlengelse/);
    ferdig();
    await vi.waitFor(() => Promise.resolve());
    await tilSporet(/kontraktsforhold|Forhold|Ikke/i);
    await trykk(FORTSETT);
    expect(await screen.findByText('pålegget.pdf')).toBeVisible();
  });
});
