/**
 * Utkastene står i saken etter en ny lasting. Forventningene er de fem resultatene i #3465, U-9 i BF-55 og
 * svar 2 i #3344. En ny lasting er en ny saksvisning mot den samme saken og nettleserlagringen.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import { finnForloep, lagDemosak, type Demosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import {
  medGrunnlag,
  medVederlag,
  linje,
  MERKING,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { varselvalgetForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Vardensak from '../Vardensak.svelte';
import { lagretTekst, merkInnlogget, utkastlager } from '../lagredeutkast';
import { HOVEDLINJER, LEGG_TIL, MOTTATT, USENDT, USIKKERT_UTFALL } from '../tekster';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();
beforeEach(() => localStorage.clear());

type Kjernesak = ReturnType<typeof lagKjernesak>;
type Oppsett = Parameters<typeof lagKjernesak>[0];

async function aapne(oppsett: Oppsett, spor: Spor, bruker = 'bruker-a'): Promise<Kjernesak> {
  cleanup();
  merkInnlogget(bruker);
  const kjernesak = lagKjernesak(oppsett);
  await kjernesak.last();
  render(Vardensak, {
    kjernesak,
    spor,
    utkastlager: (part: Part) => utkastlager(bruker, 'demo', 'sak-1', part),
  });
  await screen.findByRole('heading', { level: 1 });
  return kjernesak;
}
const fraDemoen = (d: Demosak, part: Part, send: Oppsett['send'] = d.send): Oppsett => ({
  sakId: d.sakId,
  prosjektId: 'demo',
  part,
  hent: d.hent,
  send,
  lastOppVedlegg: (sak, fil) => d.lastOppVedlegg(sak, fil, 'demo'),
  slettVedlegg: d.slettVedlegg,
});
const trykk = async (navn: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole('button', { name: navn }))[0]!);
const skriv = (navn: string | RegExp, value: string) =>
  fireEvent.input(screen.getByLabelText(navn), { target: { value } });
const radio = (navn: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: navn }));
const FORTSETT = 'Fortsett utkastet';
const harUtkast = () => screen.queryByRole('button', { name: FORTSETT }) !== null;

async function fyllUtKravet() {
  await trykk('Send krav om vederlagsjustering');
  await skriv('Beskrivelse av posten', 'Riving');
  await radio(/^Fast sum/);
  await skriv('Beløpet du krever', '60 000');
  await trykk('Ferdig');
}
async function sendBrevet() {
  await trykk(HOVEDLINJER.seBrevet);
  await fireEvent.click(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
  );
  await trykk('Send til byggherren');
}
/** Utkastet med nøkkelen `key` slik en annen fane skriver det. */
const skrivDer = (key: string, endre: (tekst: string) => string) =>
  localStorage.setItem(
    key,
    lagretTekst(JSON.parse(endre(JSON.stringify(JSON.parse(localStorage.getItem(key)!).utkast))))
  );
const demoen = () => lagDemosak(finnForloep('BF-01')!, 'forholdet-er-godkjent', 'TE');

describe('etter en ny lasting', () => {
  it('står kravet med det totalentreprenøren har fylt ut', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await trykk(FORTSETT);
    const krevd = screen.getByRole('region', { name: /Vederlagsjustering.*pkt\./ });
    expect(within(krevd).getByRole('heading', { level: 4 })).toHaveTextContent(/Riving/);
    expect(krevd).toHaveTextContent(/60\s000/);
  });

  it('står vedlegget som er lastet opp, og det slettes når utkastet forkastes', async () => {
    const d = demoen();
    const slettVedlegg = vi.fn(d.slettVedlegg);
    const oppsett = { ...fraDemoen(d, 'TE'), slettVedlegg };
    await aapne(oppsett, 'vederlag');
    await trykk(LEGG_TIL.tittel);
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('eposten.pdf');
    await aapne(oppsett, 'vederlag');
    await trykk(FORTSETT);
    expect(screen.getByText('eposten.pdf')).toBeVisible();
    await trykk('Avbryt');
    await waitFor(() => expect(slettVedlegg).toHaveBeenCalledOnce());
    await aapne(oppsett, 'vederlag');
    expect(harUtkast()).toBe(false);
  });

  it('ser en annen bruker i den samme nettleseren ikke utkastet, og det står for den som skrev det', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    await aapne(fraDemoen(d, 'TE'), 'vederlag', 'bruker-b');
    expect(harUtkast()).toBe(false);
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    expect(harUtkast()).toBe(true);
  });
});

describe('når et utkast i saken er endret i en annen fane', () => {
  const noekkelen = () => Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
  const melde = (key: string) => dispatchEvent(new StorageEvent('storage', { key }));
  /** Den andre fanen har skrevet i utkastet. */
  function endretDer() {
    const key = noekkelen();
    skrivDer(key, (t) => t.replaceAll('Riving', 'Riving av vegg'));
    melde(key);
  }
  const kontrollert = () => screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
  const forsinket = (d: Demosak) => {
    let ferdig: (feil?: Error) => void = () => {};
    const send: Oppsett['send'] = async (...a) => {
      const feil = await new Promise<Error | undefined>((r) => (ferdig = r));
      if (feil) throw feil;
      return d.send(...a);
    };
    return { send, ferdig: (feil?: Error) => ferdig(feil) };
  };

  it('kan det ikke endres her, og teksten som sto her, vises', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    endretDer();
    expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
    expect(screen.getAllByText('Riving')[0]).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Forkast utkast' })).toBeNull();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await trykk(FORTSETT);
    expect(await screen.findAllByText(/Riving av vegg/)).not.toEqual([]);
  });

  it('kan heller ikke et nytt utkast begynnes her', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    const foer = localStorage.length;
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    endretDer();
    await trykk(LEGG_TIL.tittel);
    expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
    expect(document.querySelector('input[type=file]')).toBeNull();
    expect(localStorage.length).toBe(foer);
  });

  it('sendes ikke brevet fra brevkontrollen her', async () => {
    const d = demoen();
    const send = vi.fn(d.send);
    await aapne(fraDemoen(d, 'TE', send), 'vederlag');
    await fyllUtKravet();
    await trykk(HOVEDLINJER.seBrevet);
    await waitFor(() => expect(kontrollert()).not.toBeNull());
    endretDer();
    expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
    expect(kontrollert()).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('fullføres en sending som er i gang, og teksten fra den andre fanen står', async () => {
    const d = demoen();
    const { send, ferdig } = forsinket(d);
    const kjernesak = await aapne(fraDemoen(d, 'TE', send), 'vederlag');
    await fyllUtKravet();
    await sendBrevet();
    await waitFor(() => expect(kjernesak.sender).toBe(true));
    endretDer();
    ferdig();
    expect(await screen.findByText('Brevet er sendt til byggherren.')).toBeVisible();
    expect(localStorage.getItem(noekkelen())).toMatch(/Riving av vegg/);
  });

  it('kan ikke brevet sendes på nytt herfra når sendingen feilet', async () => {
    const d = demoen();
    const { send, ferdig } = forsinket(d);
    const kjernesak = await aapne(fraDemoen(d, 'TE', send), 'vederlag');
    await fyllUtKravet();
    await sendBrevet();
    await waitFor(() => expect(kjernesak.sender).toBe(true));
    endretDer();
    ferdig(new ApiError(403, 'Ingen tilgang.'));
    expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
    expect(kontrollert()).toBeNull();
    expect(screen.getByText(kjernesak.feil!)).toBeVisible();
  });

  it('slettes ikke vedlegg herfra', async () => {
    const d = demoen();
    const slettVedlegg = vi.fn(d.slettVedlegg);
    const { send, ferdig } = forsinket(d);
    const oppsett = { ...fraDemoen(d, 'TE', send), slettVedlegg };
    await aapne(oppsett, 'vederlag');
    await trykk(LEGG_TIL.tittel);
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('eposten.pdf');
    await waitFor(() => expect(localStorage.getItem(noekkelen())).toMatch(/eposten/));
    const korrespondansen = noekkelen();
    const kjernesak = await aapne(oppsett, 'vederlag');
    await fyllUtKravet();
    await sendBrevet();
    await waitFor(() => expect(kjernesak.sender).toBe(true));
    // Den andre fanen har gått videre fra korrespondansen til et annet utkast med vedlegget.
    const lagret = localStorage.getItem(korrespondansen)!;
    const { id } = JSON.parse(lagret).utkast;
    localStorage.removeItem(korrespondansen);
    localStorage.setItem(korrespondansen.replace(id, 'ny'), lagret.replaceAll(id, 'ny'));
    melde(korrespondansen);
    ferdig();
    await screen.findByText('Brevet er sendt til byggherren.');
    await new Promise((r) => setTimeout(r, 50));
    expect(slettVedlegg).not.toHaveBeenCalled();
  });

  describe('mens korrespondansen legges til herfra', () => {
    async function leggesTil() {
      const d = demoen();
      const { send, ferdig } = forsinket(d);
      await aapne(fraDemoen(d, 'TE'), 'vederlag');
      await fyllUtKravet();
      const kravet = noekkelen();
      const kjernesak = await aapne(fraDemoen(d, 'TE', send), 'vederlag');
      await trykk(LEGG_TIL.tittel);
      await radio('E-post');
      await radio('Totalentreprenøren');
      await skriv('Datoen det ble sendt', '2026-09-28');
      await fireEvent.change(document.querySelector('input[type=file]')!, {
        target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
      });
      await screen.findByText('eposten.pdf');
      await skriv(/Kort beskrivelse/, 'E-posten om rivingen.');
      await fireEvent.change(screen.getByRole('combobox', { name: LEGG_TIL.arten }), {
        target: { value: 'annet' },
      });
      await trykk(/^Legg til i saken|^Legg til$/);
      await waitFor(() => expect(kjernesak.sender).toBe(true));
      skrivDer(kravet, (t) => t.replaceAll('Riving', 'Rydding'));
      melde(kravet);
      return { kjernesak, ferdig };
    }

    it('er utkastet til den borte når den er lagt til, og kravet fra den andre fanen står', async () => {
      const { kjernesak, ferdig } = await leggesTil();
      ferdig();
      await waitFor(() => expect(kjernesak.sender).toBe(false));
      await waitFor(() => expect(JSON.stringify(localStorage)).not.toMatch(/rivingen/));
      expect(JSON.stringify(localStorage)).toMatch(/Rydding/);
    });

    it('vises feilen når den ikke ble lagt til', async () => {
      const { kjernesak, ferdig } = await leggesTil();
      ferdig(new ApiError(403, 'Ingen tilgang.'));
      expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
      expect(screen.getByText(kjernesak.feil!)).toBeVisible();
      expect(screen.getByText('E-posten om rivingen.')).toBeVisible();
    });
  });

  it.each([
    ['etter', true],
    ['før', false],
  ])(
    'står kravet om fristforlengelse når varselet er sendt herfra %s beskjeden fra den andre fanen',
    async (_naar, beskjed) => {
      const d = lagDemosak(finnForloep('BF-51')!, 'sporene-er-tomme', 'TE');
      await aapne(fraDemoen(d, 'TE'), 'vederlag');
      await fyllUtKravet();
      const vederlaget = noekkelen();
      const { send, ferdig } = forsinket(d);
      const kjernesak = await aapne(fraDemoen(d, 'TE', send), 'frist');
      await trykk('Send krav om fristforlengelse');
      await fireEvent.input(await screen.findByLabelText('Antall dager du krever'), {
        target: { value: '12' },
      });
      await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
      await trykk('Send varsel om fristforlengelse');
      await sendBrevet();
      await waitFor(() => expect(kjernesak.sender).toBe(true));
      skrivDer(vederlaget, (t) => t.replaceAll('Riving', 'Rydding'));
      if (beskjed) melde(vederlaget);
      ferdig();
      await waitFor(() => expect(kjernesak.sender).toBe(false));
      await aapne(fraDemoen(d, 'TE'), 'frist');
      await waitFor(() => expect(JSON.stringify(localStorage)).not.toMatch(/sendes/));
      await trykk(FORTSETT);
      expect(
        await screen.findByRole('heading', { level: 2, name: /^Krav om fristforlengelse/ })
      ).toBeVisible();
      expect(screen.getByLabelText('Antall dager du krever')).toHaveValue('12');
    }
  );

  it('kan kravet fortsatt trekkes herfra, for trekket er ikke et utkast', async () => {
    const d = lagDemosak(finnForloep('BF-01')!, 'te-har-mottatt-svaret', 'TE');
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await trykk('Oppdater kravet');
    await waitFor(() => expect(noekkelen()).toBeDefined());
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    const key = noekkelen();
    localStorage.setItem(key, localStorage.getItem(key)!.replace('"endret":', '"endret":1'));
    melde(key);
    await trykk(/^Trekk kravet/);
    await waitFor(() => expect(kontrollert()).not.toBeNull());
  });
});

describe('ødelagt innhold i lagringen hindrer ikke saken i å åpne, og vises som et tidligere utkast', () => {
  type Lagret = { utkast: Record<string, unknown> };
  const endret = (felt: object) => (tekst: string) => {
    const lagret = JSON.parse(tekst) as Lagret;
    return JSON.stringify({ ...lagret, utkast: { ...lagret.utkast, ...felt } });
  };
  it.each<[string, Spor, (tekst: string) => string]>([
    ['valg som ikke er et skjema', 'vederlag', endret({ valg: 'ødelagt' })],
    ['valg uten feltene i skjemaet', 'vederlag', endret({ valg: {} })],
    ['et ukjent skjema', 'vederlag', endret({ art: 'finnes_ikke' })],
    ['ID-en til et annet utkast', 'vederlag', endret({ id: 'en-annen' })],
    ['tekst som ikke lar seg lese', 'forhold', () => '{"format":1,'],
  ])('%s', async (_hva, spor, oedelegg) => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    localStorage.setItem(key, oedelegg(localStorage.getItem(key)!));
    for (let lasting = 1; lasting <= 2; lasting++) {
      await aapne(fraDemoen(d, 'TE'), spor);
      expect(await screen.findByRole('button', { name: USENDT.se })).toBeVisible();
      expect(harUtkast()).toBe(false);
    }
  });

  it('en kopi av utkastet med en annen nøkkel', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    localStorage.setItem(key.replace(/[^:]+$/, 'kopi'), localStorage.getItem(key)!);
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    expect(await screen.findByRole('button', { name: USENDT.se })).toBeVisible();
    expect(harUtkast()).toBe(true);
  });
});

it('en opplasting som går, lagres ikke med utkastet', async () => {
  const d = lagDemosak(finnForloep('BF-01')!, 'te-har-mottatt-svaret', 'TE');
  let ferdig = () => {};
  const lastOppVedlegg: Oppsett['lastOppVedlegg'] = async (sak, fil) => {
    await new Promise<void>((r) => (ferdig = r));
    return d.lastOppVedlegg(sak, fil, 'demo');
  };
  await aapne({ ...fraDemoen(d, 'TE'), lastOppVedlegg }, 'forhold');
  await trykk('Oppdater påberopelse');
  const key = await waitFor(() => {
    const n = Object.keys(localStorage).find((x) => x.startsWith('sak:utkast:'));
    expect(n).toBeDefined();
    return n!;
  });
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
  });
  await screen.findByText(/eposten\.pdf/);
  await new Promise((r) => setTimeout(r, 20));
  expect(localStorage.getItem(key)).not.toMatch(/eposten/);
  ferdig();
  await waitFor(() => expect(localStorage.getItem(key)).toMatch(/eposten/));
});

it('utkastet følger ikke med når parten får den andre kontraktssiden i den åpne siden', async () => {
  const d = demoen();
  let part: Part = 'TE';
  const hent: Oppsett['hent'] = async (...a) => ({ ...(await d.hent!(...a)), part });
  const kjernesak = await aapne({ ...fraDemoen(d, 'TE'), part: undefined, hent }, 'vederlag');
  await fyllUtKravet();
  await trykk(HOVEDLINJER.seBrevet);
  await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
  part = 'BH';
  await kjernesak.last();
  expect(kjernesak.part).toBe('BH');
  await waitFor(() =>
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull()
  );
  expect(screen.queryAllByText(/Riving/)).toEqual([]);
  expect(harUtkast()).toBe(false);
  part = 'TE';
  await kjernesak.last();
  await waitFor(() => expect(harUtkast()).toBe(true));
});

describe('et utkast som er sendt, er borte', () => {
  it('når brevet er sendt', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    await sendBrevet();
    await screen.findByText('Brevet er sendt til byggherren.');
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    expect(harUtkast()).toBe(false);
  });

  it.each([
    ['er borte når brevet ble lagret', true],
    ['står når brevet ikke ble lagret', false],
  ])('når svaret ikke kom fram: utkastet %s', async (_utfall, lagres) => {
    const d = demoen();
    const send: Oppsett['send'] = async (...a) => {
      if (lagres) await d.send(...a);
      throw new ApiError(0, NETTFEIL);
    };
    const kjernesak = await aapne(fraDemoen(d, 'TE', send), 'vederlag');
    await fyllUtKravet();
    await sendBrevet();
    await waitFor(() => expect(kjernesak.feil).toMatch(/usikkert/));
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await waitFor(() => expect(harUtkast()).toBe(!lagres));
  });
});

it('utkastet står når en kollega har sendt et likt brev, og det egne ikke kom fram', async () => {
  const d = demoen();
  let kollegaen = async () => {};
  const faller: Oppsett['send'] = async (sak, versjon, _id, kommando, prosjekt) => {
    kollegaen = async () =>
      void (await d.send!(sak, versjon, crypto.randomUUID(), kommando, prosjekt));
    throw new ApiError(0, NETTFEIL);
  };
  const kjernesak = await aapne(fraDemoen(d, 'TE', faller), 'vederlag');
  await fyllUtKravet();
  await sendBrevet();
  await waitFor(() => expect(kjernesak.feil).toMatch(/usikkert/));
  await kollegaen();
  await aapne(fraDemoen(d, 'TE'), 'vederlag');
  await trykk(FORTSETT);
  await waitFor(() => expect(JSON.stringify(localStorage)).not.toMatch(/sendes/));
});

// Kilde: #3748, det samme forløpet som i `Utkastetisaken.test.ts`, etter en ny lasting.
it.each([
  ['står når brevet ikke er lagret', false],
  ['er tømt når brevet er lagret og utkastet er endret siden (#3466)', true],
])('varselvalget og datoen %s', async (_, lagres) => {
  const krav = (j: Journalrad[], post: object) =>
    skrevet(j, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            beskrivelse: 'Nedsatt produktivitet',
            saerskilt: 'produktivitet',
            oppgjoersform: 'tilbud',
            ...post,
          },
        ],
      },
      utdypning: 'Begrunnelsen til kollegaen.',
    });
  const foer = krav(medGrunnlag, { beloep: 40000 });
  const gjeldende = utledJournal(foer, KJERNE).spor.vederlag.gjeldendeKrav!;
  const [{ id }] = kravposterI(gjeldende);
  let journal = foer;
  let sendinger = 0;
  const oppsett: Oppsett = {
    sakId: 'sak-1',
    prosjektId: 'demo',
    part: 'TE',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'TE',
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
      if (!sendinger++) {
        if (lagres) journal = skrevet(journal, 'TE', kommando);
        throw new ApiError(0, NETTFEIL);
      }
      if (!lagres) throw new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' });
      return { event_id: 'h-1', versjon: journal.at(-1)!.versjon };
    },
  };
  const FELTET = /^Når ble totalentreprenøren klar over at utgiftene ville påløpe\?/;
  await aapne(oppsett, 'vederlag');
  await trykk(/^Oppdater kravet/);
  await trykk(/^Endre P1/);
  const raden = document.querySelector<HTMLElement>('li[id*="varselrad-"][id$="-34.1.3"]')!;
  await fireEvent.click(within(raden).getByRole('button', { name: 'Endre' }));
  await fireEvent.click(within(raden).getByRole('checkbox', { name: /^Dette brevet/ }));
  await skriv(FELTET, '2026-09-28');
  await sendBrevet();
  await screen.findByText(USIKKERT_UTFALL.tittel);
  if (lagres) {
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    const { utkast } = JSON.parse(localStorage.getItem(key)!);
    utkast.valg.poster[0].beloep = '45 000';
    localStorage.setItem(key, lagretTekst(utkast));
  } else
    journal = krav(journal, {
      id,
      beloep: 50000,
      varsler: varselvalgetForKravposten(utledJournal(foer, KJERNE), {
        saerskilt: 'produktivitet',
      })[0]!.varslene.map((x) => ({ hjemmel: '34.1.3', ...x.valg })),
    });
  await aapne(oppsett, 'vederlag');
  await trykk(FORTSETT);
  await waitFor(() => expect(JSON.stringify(localStorage)).not.toMatch(/sendes/));
  await trykk(/^Endre P1/);
  if (lagres) expect(screen.queryByLabelText(FELTET)).toBeNull();
  else expect(screen.getByLabelText(FELTET)).toHaveValue('2026-09-28');
});

it('utkastet står med det nye når parten har endret det etter en sending som var lagret', async () => {
  const d = demoen();
  const uteblir: Oppsett['send'] = async (...a) => {
    await d.send(...a);
    throw new ApiError(0, NETTFEIL);
  };
  const kjernesak = await aapne(fraDemoen(d, 'TE', uteblir), 'vederlag');
  await fyllUtKravet();
  await sendBrevet();
  await waitFor(() => expect(kjernesak.feil).toMatch(/usikkert/));
  const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
  const lagret = JSON.parse(localStorage.getItem(key)!);
  lagret.utkast.valg.forbehold = 'Vi tar forbehold om omfanget.';
  localStorage.setItem(key, lagretTekst(lagret.utkast));
  await aapne(fraDemoen(d, 'TE'), 'vederlag');
  await trykk(FORTSETT);
  await waitFor(() => expect(JSON.stringify(localStorage)).not.toMatch(/sendes/));
  expect(JSON.stringify(localStorage)).toMatch(/forbehold om omfanget/);
});

it('er brevet ikke lagret, står skjemaet med det parten har skrevet og grunnen', async () => {
  const d = demoen();
  let kollegaen = async () => {};
  const faller: Oppsett['send'] = async (sak, versjon, _id, kommando, prosjekt) => {
    kollegaen = async () =>
      void (await d.send!(sak, versjon, crypto.randomUUID(), kommando, prosjekt));
    throw new ApiError(0, NETTFEIL);
  };
  const kjernesak = await aapne(fraDemoen(d, 'TE', faller), 'vederlag');
  await fyllUtKravet();
  await sendBrevet();
  await waitFor(() => expect(kjernesak.feil).toMatch(/usikkert/));
  await kollegaen();
  let nede = true;
  const ustabil: Oppsett['send'] = async (...a) => {
    if (nede) throw new ApiError(0, NETTFEIL);
    return d.send(...a);
  };
  await aapne(fraDemoen(d, 'TE', ustabil), 'vederlag');
  await trykk(FORTSETT);
  await screen.findByText(USIKKERT_UTFALL.tittel);
  nede = false;
  await trykk(USIKKERT_UTFALL.proevIgjen);
  expect(await screen.findByText(MOTTATT.sakenEndret)).toBeVisible();
  expect(document.querySelector<HTMLElement>('.skjemaet')!.inert).toBe(false);
  expect(screen.getAllByText('Riving')[0]).toBeVisible();
});

it('brevet sendes ikke på nytt mens serveren ikke svarer på om det er lagret', async () => {
  const d = demoen();
  const uteblir: Oppsett['send'] = async (...a) => {
    await d.send(...a);
    throw new ApiError(0, NETTFEIL);
  };
  const foerste = await aapne(fraDemoen(d, 'TE', uteblir), 'vederlag');
  await fyllUtKravet();
  await sendBrevet();
  await waitFor(() => expect(foerste.feil).toMatch(/usikkert/));
  let nede = true;
  const ustabil: Oppsett['send'] = async (...a) => {
    if (nede) throw new ApiError(0, NETTFEIL);
    return d.send(...a);
  };
  const kjernesak = await aapne(fraDemoen(d, 'TE', ustabil), 'vederlag');
  const versjonen = kjernesak.versjon;
  await trykk(FORTSETT);
  expect(await screen.findByText(USIKKERT_UTFALL.tittel)).toBeVisible();
  expect(document.querySelector('.skjemaet')).toBeNull();
  expect(screen.queryByText(/ikke sendt/)).toBeNull();
  nede = false;
  await trykk(USIKKERT_UTFALL.proevIgjen);
  expect(await screen.findByText('Brevet er sendt til byggherren.')).toBeVisible();
  expect(harUtkast()).toBe(false);
  await kjernesak.last();
  expect(kjernesak.versjon).toBe(versjonen);
});

it('et lagret krav sendes ikke på nytt når parten åpner utkastet mens serveren blir spurt, og kallet feiler', async () => {
  const d = demoen();
  const uteblir: Oppsett['send'] = async (...a) => {
    await d.send(...a);
    throw new ApiError(0, NETTFEIL);
  };
  const foerste = await aapne(fraDemoen(d, 'TE', uteblir), 'vederlag');
  await fyllUtKravet();
  await sendBrevet();
  await waitFor(() => expect(foerste.feil).toMatch(/usikkert/));
  let avbryt = () => {};
  const foersteSvar = new Promise<never>((_, nei) => {
    avbryt = () => nei(new ApiError(0, NETTFEIL));
  });
  let kall = 0;
  const tregt: Oppsett['send'] = (...a) => (kall++ ? d.send(...a) : foersteSvar);
  const kjernesak = await aapne(fraDemoen(d, 'TE', tregt), 'vederlag');
  const versjonen = kjernesak.versjon;
  await trykk(FORTSETT);
  expect(kall).toBe(1);
  expect(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' }, { timeout: 3000 }),
    'brevet vises mens serveren lar vente på seg'
  ).toBeVisible();
  avbryt();
  await screen.findByText(USIKKERT_UTFALL.tittel);
  await trykk(USIKKERT_UTFALL.proevIgjen);
  expect(await screen.findByText('Brevet er sendt til byggherren.')).toBeVisible();
  expect(harUtkast()).toBe(false);
  await kjernesak.last();
  expect(kjernesak.versjon).toBe(versjonen);
});

describe('når det første forsøket ble lagret etter en ny lasting', () => {
  /** Saken åpnet på nytt med utkastet i, før `lagre` lagrer brevet fra det første forsøket. */
  async function sendtFoerLastingen(send?: Oppsett['send']) {
    const d = demoen();
    let lagre = async () => {};
    const uteblir: Oppsett['send'] = async (...a) => {
      lagre = async () => void (await d.send(...a));
      throw new ApiError(0, NETTFEIL);
    };
    const foerste = await aapne(fraDemoen(d, 'TE', uteblir), 'vederlag');
    await fyllUtKravet();
    await sendBrevet();
    await waitFor(() => expect(foerste.feil).toMatch(/usikkert/));
    const kjernesak = await aapne(fraDemoen(d, 'TE', send), 'vederlag');
    expect(harUtkast()).toBe(true);
    return { d, kjernesak, lagre: () => lagre() };
  }

  it('sendes ikke kravet på nytt', async () => {
    const { kjernesak, lagre } = await sendtFoerLastingen();
    await trykk(FORTSETT);
    await lagre();
    const versjonen = kjernesak.versjon! + 1;
    await sendBrevet();
    expect(await screen.findByText('Brevet er sendt til byggherren.')).toBeVisible();
    expect(harUtkast()).toBe(false);
    expect(kjernesak.versjon).toBe(versjonen);
  });

  it('er utkastet borte når saken hentes på nytt', async () => {
    const { kjernesak, lagre } = await sendtFoerLastingen();
    await lagre();
    await kjernesak.last();
    await waitFor(() => expect(harUtkast()).toBe(false));
  });

  it('er utkastet borte når saken hentes etter at et nytt forsøk ble avvist av en annen grunn', async () => {
    const { d, kjernesak, lagre } = await sendtFoerLastingen(async () => {
      throw new ApiError(403, 'Ingen tilgang.');
    });
    await trykk(FORTSETT);
    await lagre();
    await sendBrevet();
    await waitFor(() => expect(kjernesak.feil).not.toBeNull());
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await waitFor(() => expect(harUtkast()).toBe(false));
  });
});

describe('byggherrens svar når kravet er endret mens siden var lukket (U-9 i BF-55)', () => {
  const post = kravposterI(utledJournal(medVederlag, KJERNE).spor.vederlag.gjeldendeKrav!)[0]!;
  const nyttKrav = skrevet(medVederlag, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          id: post.id,
          beskrivelse: post.beskrivelse,
          oppgjoersform: 'tilbud',
          beloep: post.beloep! + 1000,
        },
      ],
    },
  });
  const oppsett = (journal: typeof medVederlag): Oppsett => ({
    sakId: 'sak-1',
    prosjektId: 'demo',
    part: 'BH',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  const hele = () => screen.getByRole('radio', { name: /^Hele/ });

  it('et eldre svar med påbegynt henvisning bevarer teksten for kopiering (GR-U47, #3153)', async () => {
    await aapne(oppsett(medVederlag), 'vederlag');
    await trykk('Svar på kravet');
    await fireEvent.click(hele());
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    const { utkast } = JSON.parse(localStorage.getItem(key)!);
    utkast.valg.forbehold = 'Vi tar forbehold om omfanget.';
    utkast.valg.svaretUtenfor = {
      aapen: true,
      paaberopelse: 'tidligere',
      dokument: null,
      dokumenttype: null,
      dato: '',
      identifikasjon: 'E-post fra prosjektlederen',
    };
    localStorage.setItem(key, lagretTekst(utkast));
    await aapne(oppsett(medVederlag), 'vederlag');
    expect(harUtkast()).toBe(false);
    await trykk(USENDT.se);
    expect(screen.getByText('E-post fra prosjektlederen')).toBeVisible();
    expect(screen.getByText(utkast.valg.forbehold)).toBeVisible();
    expect(JSON.parse(localStorage.getItem(key)!).utkast).toEqual(utkast);
  });

  it('må byggherren velge «Hele» på nytt, og skjemaet sier hva som er endret', async () => {
    await aapne(oppsett(medVederlag), 'vederlag');
    await trykk('Svar på kravet');
    await fireEvent.click(hele());
    await aapne(oppsett(medVederlag), 'vederlag');
    await trykk(FORTSETT);
    expect(hele()).toBeChecked();
    expect(screen.queryByText(/siden du begynte på svaret/)).toBeNull();

    await aapne(oppsett(nyttKrav), 'vederlag');
    await trykk(FORTSETT);
    expect(hele()).not.toBeChecked();
    expect(
      screen.getByText(
        /^Totalentreprenøren har endret kravet fra .* siden du begynte på svaret\. Se over svaret\.$/
      )
    ).toBeVisible();
    await fireEvent.click(hele());
    await aapne(oppsett(nyttKrav), 'vederlag');
    await trykk(FORTSETT);
    expect(hele()).toBeChecked();
  });
});

it('et utkast fra et eldre skjema viser bare teksten, og kan forkastes (svar 2 i #3344)', async () => {
  const d = demoen();
  await aapne(fraDemoen(d, 'TE'), 'vederlag');
  await fyllUtKravet();
  const noekkel = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
  const lagret = JSON.parse(localStorage.getItem(noekkel)!);
  localStorage.setItem(noekkel, JSON.stringify({ ...lagret, format: 0 }));

  await aapne(fraDemoen(d, 'TE'), 'vederlag');
  expect(harUtkast()).toBe(false);
  await trykk(USENDT.se);
  expect(screen.getByText(/^Skjemaet er endret siden du begynte på utkastet/)).toBeVisible();
  expect(screen.getAllByText('Riving')[0]).toBeVisible();
  expect(document.querySelector('main')).not.toHaveTextContent(/60\s000/);
  await trykk('Forkast utkast');
  await fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: /^Forkast/ })
  );
  expect(localStorage.getItem(noekkel)).toBeNull();
});
