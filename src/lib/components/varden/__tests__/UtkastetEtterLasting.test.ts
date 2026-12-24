/**
 * Utkastene står i saken etter en ny lasting. Forventningene er de fem resultatene i #3465, U-9 i BF-55 og
 * svar 2 i #3344. En ny lasting er en ny saksvisning mot den samme saken og nettleserlagringen.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import { finnForloep, lagDemosak, type Demosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import { medVederlag, linje, MERKING, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Vardensak from '../Vardensak.svelte';
import { merkInnlogget, utkastlager } from '../lagredeutkast';
import { HOVEDLINJER, LEGG_TIL, USENDT } from '../tekster';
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

describe('utkastet i to faner', () => {
  /** Det den andre fanen lagrer. */
  function iDenAndre(endre: (tekst: string) => string, beskjed = true) {
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    const newValue = endre(localStorage.getItem(key)!);
    localStorage.setItem(key, newValue);
    if (beskjed) dispatchEvent(new StorageEvent('storage', { key, newValue }));
  }
  const medNyTekst = (t: string) => t.replaceAll('Riving', 'Riving av vegg');

  it('kan ikke endres i den som ikke har det siste, og teksten der står på siden', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    iDenAndre(medNyTekst);
    expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
    expect(screen.getByText('Riving')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Forkast utkast' })).toBeNull();
    expect(JSON.stringify(localStorage)).toMatch(/Riving av vegg/);
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await trykk(FORTSETT);
    expect(await screen.findAllByText(/Riving av vegg/)).not.toEqual([]);
  });

  it('står med det nye når brevet sendes fra den som ikke har det siste', async () => {
    const d = demoen();
    const kjernesak = await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    await trykk(HOVEDLINJER.seBrevet);
    const kontrollert = await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    iDenAndre(medNyTekst, false);
    await fireEvent.click(kontrollert);
    await trykk('Send til byggherren');
    await screen.findByText('Brevet er sendt til byggherren.');
    expect(JSON.stringify(kjernesak.journal.at(-1)!.data)).not.toMatch(/Riving av vegg/);
    expect(JSON.stringify(localStorage)).toMatch(/Riving av vegg/);
  });

  it('er borte når den andre har sendt eller forkastet det', async () => {
    const d = demoen();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    await fyllUtKravet();
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    expect(harUtkast()).toBe(true);
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    localStorage.removeItem(key);
    dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
    await waitFor(() => expect(harUtkast()).toBe(false));
  });
});

it('vedlegget slettes ikke når et utkast forkastes i en fane og et annet utkast i den andre fanen har det', async () => {
  const d = demoen();
  const slettVedlegg = vi.fn(d.slettVedlegg);
  await aapne({ ...fraDemoen(d, 'TE'), slettVedlegg }, 'vederlag');
  await trykk(LEGG_TIL.tittel);
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['%PDF-1.4'], 'eposten.pdf', { type: 'application/pdf' })] },
  });
  await screen.findByText('eposten.pdf');
  const key = await waitFor(() => {
    const n = Object.keys(localStorage).find((x) => x.startsWith('sak:utkast:'));
    expect(localStorage.getItem(n!)).toMatch(/eposten/);
    return n!;
  });
  // Den andre fanen har gått videre fra korrespondansen til et annet utkast med det samme vedlegget.
  const lagret = JSON.parse(localStorage.getItem(key)!);
  const id = crypto.randomUUID();
  const annen = key.replace(lagret.utkast.id, id);
  const newValue = JSON.stringify({
    ...lagret,
    utkast: { ...lagret.utkast, id, gjelder: 'annet' },
  });
  localStorage.setItem(annen, newValue);
  dispatchEvent(new StorageEvent('storage', { key: annen, newValue }));
  await trykk('Avbryt');
  await new Promise((r) => setTimeout(r, 50));
  expect(slettVedlegg).not.toHaveBeenCalled();
});

it('et utkast med ødelagt innhold hindrer ikke saken i å åpne', async () => {
  const d = demoen();
  await aapne(fraDemoen(d, 'TE'), 'vederlag');
  await fyllUtKravet();
  const noekkel = await waitFor(() => {
    const n = Object.keys(localStorage).find((x) => x.startsWith('sak:utkast:'));
    expect(n).toBeDefined();
    return n!;
  });
  const lagret = JSON.parse(localStorage.getItem(noekkel)!);
  localStorage.setItem(
    noekkel,
    JSON.stringify({ ...lagret, utkast: { ...lagret.utkast, valg: 'ødelagt' } })
  );
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (let lasting = 1; lasting <= 2; lasting++) {
    await aapne(fraDemoen(d, 'TE'), 'vederlag');
    expect(await screen.findByRole('button', { name: USENDT.se })).toBeVisible();
  }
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

  it('når kravet med et varsel gitt før er lagret, men svaret ikke kom fram (VS-U53)', async () => {
    const d = lagDemosak(finnForloep('BF-01')!, 'te-har-mottatt-svaret', 'TE');
    const uteblir: Oppsett['send'] = async (...a) => {
      await d.send(...a);
      throw new ApiError(0, NETTFEIL);
    };
    const kjernesak = await aapne(fraDemoen(d, 'TE', uteblir), 'vederlag');
    const foer = kjernesak.versjon!;
    await trykk('Oppdater kravet');
    await trykk('Legg til kravpost');
    await skriv('Beskrivelse av posten', 'Tetting');
    await radio(/^Enhetspriser/);
    await radio('Justerte');
    await trykk('Ferdig');
    await trykk('Varselet er gitt før');
    await radio('E-post');
    await skriv('Datoen det ble sendt', '2026-09-28');
    await skriv('Kort beskrivelse av varselet', 'Varsel om justerte enhetspriser.');
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'varsel.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('varsel.pdf');
    await sendBrevet();
    await waitFor(() => expect(kjernesak.feil).toMatch(/usikkert/));
    const paaNytt = await aapne(fraDemoen(d, 'TE'), 'vederlag');
    expect(paaNytt.versjon).toBe(foer + 2);
    await waitFor(() => expect(harUtkast()).toBe(false));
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
  localStorage.setItem(key, JSON.stringify(lagret));
  await aapne(fraDemoen(d, 'TE'), 'vederlag');
  await trykk(FORTSETT);
  await waitFor(() => expect(JSON.stringify(localStorage)).not.toMatch(/sendes/));
  expect(JSON.stringify(localStorage)).toMatch(/forbehold om omfanget/);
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
  await trykk(HOVEDLINJER.seBrevet);
  expect(await screen.findByText(/^Det er usikkert om brevet ble lagret/)).toBeVisible();
  expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  nede = false;
  await trykk(HOVEDLINJER.seBrevet);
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
  avbryt();
  await waitFor(() => expect(document.querySelector('.skjemaet')).not.toHaveAttribute('inert'));
  await trykk(HOVEDLINJER.seBrevet);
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
  expect(screen.getByText('Riving')).toBeVisible();
  expect(document.querySelector('main')).not.toHaveTextContent(/60\s000/);
  await trykk('Forkast utkast');
  await fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: /^Forkast/ })
  );
  expect(localStorage.getItem(noekkel)).toBeNull();
});
