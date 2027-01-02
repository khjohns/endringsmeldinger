/**
 * Saksbehandlerens side av godkjenningen (BF-56, GFK-U34, #3533): brevkontrollen og kortet i den
 * ekte saksvisningen, med kjernen i minnet og en server for pakkene satt i testen.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';

const api = vi.hoisted(() => ({
  hentSakspakkene: vi.fn(),
  hentFramleggingsgrunnlaget: vi.fn(),
  leggFramBrevet: vi.fn(),
  trekkBrevet: vi.fn(),
}));
vi.mock('#lib/api/godkjenning.ts', async (original) => ({ ...(await original()), ...api }));

import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import type { Framlegging, Handling, Sakspakke } from '#lib/api/godkjenning.ts';
import { BREVFELTENE, type ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Spor } from '#kjerne/typer.ts';
import FramleggingPanel from '../Framlegging.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { merkInnlogget, utkastlager } from '#lib/components/varden/lagredeutkast.ts';
import { registrerOppsett } from '#lib/components/varden/__tests__/vardenOppsett.ts';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { lagSaksgodkjenning } from '../saksgodkjenning.svelte.ts';

registrerOppsett();

const OLA = { id: '00000000-0000-4000-8000-0000000000a1', navn: 'Ola Berg' };
const NINA = { id: '00000000-0000-4000-8000-0000000000a2', navn: 'Nina Solli' };
const LEGG_FRAM = 'Legg fram til godkjenning';

let pakker: Sakspakke[];
const lagre = (k: Framlegging) => {
  pakker.unshift({
    pakke_id: k.kommando_id,
    sak_id: 's',
    brevtittel: 'Svar på påberopelse i sak KOE-17',
    saksbehandler: 'Kari Lund',
    godkjenner: [OLA, NINA].find((g) => g.id === k.godkjenner_id)!.navn,
    lagt_fram: new Date(Date.now() + pakker.length).toISOString(),
    kommentar: k.kommentar,
    verdi: { beloep: 0, frister: [], deler: [] },
    beloep_lagt_fram: 0,
    handling: null,
    venter_paa_deg: false,
    kan_trekkes: true,
    kravendring: null,
    brev: Object.fromEntries(
      Object.entries(k.kommando).filter(([f]) => (BREVFELTENE as readonly string[]).includes(f))
    ) as unknown as ForhaandsvistBrev,
    kommando: Object.fromEntries(
      Object.entries(k.kommando).filter(([f]) => !(BREVFELTENE as readonly string[]).includes(f))
    ),
  });
  return { pakke_id: k.kommando_id };
};
const behandle = (handling: Handling['handling'], h: Partial<Handling> = {}) => {
  pakker[0] = {
    ...pakker[0]!,
    kan_trekkes: false,
    handling: {
      handling,
      av: 'Ola Berg',
      tidspunkt: new Date().toISOString(),
      grunn: null,
      kommentar: null,
      fullmakt: null,
      event_id: null,
      ...h,
    },
  };
};
const avvist = (status: number, error: string, message = 'Meldingen fra serveren.') =>
  new ApiError(status, message, { error });

beforeEach(() => {
  localStorage.clear();
  merkInnlogget('kari');
  pakker = [];
  for (const f of Object.values(api)) f.mockReset();
  api.hentSakspakkene.mockImplementation(async () => ({ godkjenninger: [...pakker] }));
  api.hentFramleggingsgrunnlaget.mockResolvedValue({
    verdi: { beloep: 0, frister: [], deler: [] },
    godkjennere: [OLA, NINA],
    stilling: 'Prosjektleder',
  });
  api.leggFramBrevet.mockImplementation(async (_p, _s, k: Framlegging) => lagre(k));
  api.trekkBrevet.mockImplementation(async () => behandle('trukket', { av: 'Kari Lund' }));
});

function lagSaken(forloep = 'BF-08', steg = 'bh-har-mottatt-paaberopelsen') {
  const demosak = lagDemosak(finnForloep(forloep)!, steg, 'BH');
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'p-1',
    hent: demosak.hent,
    send: demosak.send,
  });
  return { demosak, kjernesak };
}
type Saken = ReturnType<typeof lagSaken>;
async function vis(
  { demosak, kjernesak }: Saken = lagSaken(),
  medGodkjenning = true,
  spor: Spor = 'forhold'
) {
  await kjernesak.last();
  const { unmount } = render(Vardensak, {
    kjernesak,
    spor,
    godkjenning: medGodkjenning
      ? lagSaksgodkjenning({ prosjektId: 'p-1', sakId: demosak.sakId })
      : null,
    utkastlager: (part) => utkastlager('kari', 'p-1', demosak.sakId, part),
  });
  await screen.findByRole('heading', { level: 1 });
  return { demosak, kjernesak, unmount };
}
const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
const overskrift = (name: string | RegExp) => screen.findByRole('heading', { name });

const tekstfeltet = () => screen.getByRole('textbox', { name: /Byggherrens svar|Begrunnelse/ });

/** Et innlegg fra totalentreprenøren, så saken får en ny versjon. */
async function sendInnlegg({ demosak, kjernesak }: Saken) {
  demosak.part = 'TE';
  const te = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'p-1',
    part: 'TE',
    hent: demosak.hent,
    send: demosak.send,
  });
  await te.last();
  const gjelder = kjernesak.utledning!.spor.forhold.gjeldendeKrav!.dokument;
  const innlegg = {
    type: 'innlegg',
    gjelder,
    tittel: 'Innlegg',
    utdypning: 'Mer om forholdet.',
  };
  expect(await te.send(innlegg)).toBe(true);
  demosak.part = 'BH';
}

async function tilBrevet() {
  await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
}
async function skrivAvslaget() {
  await fireEvent.click(await screen.findByRole('button', { name: 'Svar på påberopelsen' }));
  await fireEvent.click(await screen.findByRole('radio', { name: 'Ingen innsigelse' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Avslår' }));
  await fireEvent.input(await waitFor(tekstfeltet), {
    target: { value: 'Tegningene kom i tide.' },
  });
  await tilBrevet();
}
async function skrivForbeholdet() {
  await fireEvent.click(screen.getByRole('button', { name: /^Forbehold/ }));
  await fireEvent.input(await screen.findByRole('textbox', { name: /^Forbehold/ }), {
    target: { value: 'Forutsatt at tegningene leveres.' },
  });
}
/** Setningene under «Når brevet er sendt». */
const virkningene = async () =>
  [...(await overskrift('Når brevet er sendt')).parentElement!.querySelectorAll('p')].map((p) =>
    p.textContent!.replace(/\s+/g, ' ')
  );
async function leggFram(navn = 'Ola Berg') {
  await fireEvent.click(await screen.findByRole('radio', { name: new RegExp(navn) }));
  await fireEvent.click(knapp(LEGG_FRAM));
}

describe('framleggingen', () => {
  it('viser fullmakten og brevet med begge underskriverne, og sender ingenting til totalentreprenøren (U-15, GFK-U34)', async () => {
    const { demosak } = await vis();
    const foer = demosak.journal().length;
    await skrivAvslaget();
    expect(
      await overskrift('Godkjenneren må ha fullmakt til å godkjenne avslaget')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send til totalentreprenøren' })).toBeNull();
    const arket = screen.getByRole('article');
    expect(arket).toHaveTextContent('Utkast · ikke sendt');
    expect(arket).toHaveTextContent(
      /Utarbeidet av.*Prosjektleder.*Godkjent av\s*Settes ved godkjenning/
    );
    await fireEvent.input(screen.getByRole('textbox', { name: /Kommentar til godkjenneren/ }), {
      target: { value: ' Se på begrunnelsen. ' },
    });
    await leggFram();

    expect(await overskrift('Svar på påberopelse er til godkjenning hos Ola Berg')).toBeVisible();
    expect(screen.getByText('Ingenting er sendt til totalentreprenøren.')).toBeVisible();
    expect(screen.getByText('Brevet er lagt fram for Ola Berg')).toBeVisible();
    expect(demosak.journal()).toHaveLength(foer);
    const kropp = api.leggFramBrevet.mock.calls[0]![2] as Framlegging;
    expect(kropp).toMatchObject({
      godkjenner_id: OLA.id,
      kommentar: 'Se på begrunnelsen.',
      stilling: 'Prosjektleder',
    });
    // Serveren avviser et annet brev enn det kjernen lager for saksbehandleren (LV-U2).
    expect(JSON.stringify(kropp.kommando)).not.toContain('Settes ved godkjenning');
    expect(kropp.kommando.brevtekst).toBeDefined();
  });

  it('svaret med en endringsordre og et forbehold sier at valgene avgjør, i skjemaet og før det legges fram (KA-U87)', async () => {
    await vis();
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på påberopelsen' }));
    await fireEvent.click(await screen.findByRole('radio', { name: 'Ingen innsigelse' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Enig. Svaret er en endringsordre' }));
    const setningene = [
      'Svaret er en endringsordre.',
      'Valgene avgjør om svaret stemmer med påberopelsen, også når begrunnelsen har et forbehold. Kravene om vederlag og frist står for seg.',
    ];
    expect(screen.getByText(setningene.join(' '))).toBeVisible();
    await skrivForbeholdet();
    await tilBrevet();
    expect(await virkningene()).toEqual(setningene);
  });

  it('svaret som godkjenner hele vederlagskravet med et forbehold, sier hva det gjør, før det legges fram (KA-U87)', async () => {
    await vis(lagSaken('BF-01', 'bh-har-mottatt-vederlagskravet'), true, 'vederlag');
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Ingen innsigelse' }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Hele/ }));
    await skrivForbeholdet();
    await tilBrevet();
    expect(await virkningene()).toEqual([
      'Valgene avgjør om svaret stemmer med kravet, også når begrunnelsen har et forbehold.',
      'Svaret samsvarer med totalentreprenørens krav om vederlagsjustering. Totalentreprenøren trenger ikke å godta svaret.',
    ]);
  });

  it('uten en valgt godkjenner legges ingenting fram, og fokus går til valget', async () => {
    await vis();
    await skrivAvslaget();
    await screen.findByRole('radio', { name: 'Ola Berg' });
    await fireEvent.click(knapp(LEGG_FRAM));
    expect(await screen.findByText('Velg godkjenneren.')).toBeVisible();
    expect(api.leggFramBrevet).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Ola Berg' })).toHaveFocus());
  });

  it('uten godkjenning, som i demoruta, sendes svaret direkte', async () => {
    await vis(lagSaken(), false);
    await skrivAvslaget();
    expect(
      await screen.findByRole('button', { name: 'Send til totalentreprenøren' })
    ).toBeVisible();
    expect(api.hentFramleggingsgrunnlaget).not.toHaveBeenCalled();
  });

  it('når ingen kan velges, sier siden hvorfor og hvem som kan legge til en person (U-25)', async () => {
    api.hentFramleggingsgrunnlaget.mockResolvedValue({
      verdi: { beloep: 0, frister: [], deler: [] },
      godkjennere: [],
      stilling: null,
    });
    await vis();
    await skrivAvslaget();
    expect(await screen.findByText('Ingen kan velges som godkjenner')).toBeVisible();
    expect(screen.queryByRole('button', { name: LEGG_FRAM })).toBeNull();
  });

  it('en annen avvisning gir grunnen fra serveren, og brevet kan legges fram igjen', async () => {
    api.leggFramBrevet.mockRejectedValue(avvist(403, 'PAKKE_NEKTET'));
    await vis();
    await skrivAvslaget();
    await leggFram();
    expect(await screen.findByRole('alert')).toHaveTextContent('Meldingen fra serveren.');
    expect(knapp(LEGG_FRAM)).toBeEnabled();
  });

  it('en godkjenner som ikke lenger er med, må erstattes av en annen (DL-U17)', async () => {
    api.leggFramBrevet.mockRejectedValue(avvist(422, 'GODKJENNER_IKKE_I_TEAM'));
    await vis();
    await skrivAvslaget();
    await leggFram();
    expect(await screen.findByText(/er ikke lenger med i byggherrens team/)).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Ola Berg' })).not.toBeChecked();
  });

  it('når svaret fra serveren ikke kommer fram, sendes det samme forsøket på nytt med samme ID', async () => {
    api.leggFramBrevet.mockRejectedValueOnce(new ApiError(0, NETTFEIL));
    await vis();
    await skrivAvslaget();
    await leggFram();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vi vet ikke om brevet ble lagt fram'
    );
    await fireEvent.click(knapp(LEGG_FRAM));
    await overskrift(/er til godkjenning hos Ola Berg/);
    const [foerste, andre] = api.leggFramBrevet.mock.calls.map((k) => k[2].kommando_id);
    expect(andre).toBe(foerste);
  });

  it('når bare svaret gikk tapt, viser saken at brevet er lagt fram', async () => {
    api.leggFramBrevet.mockImplementationOnce(async (_p, _s, k: Framlegging) => {
      lagre(k);
      throw new ApiError(0, NETTFEIL);
    });
    await vis();
    await skrivAvslaget();
    await leggFram();
    expect(await overskrift(/er til godkjenning hos Ola Berg/)).toBeVisible();
    expect(api.leggFramBrevet).toHaveBeenCalledOnce();
  });

  it('er saken endret, går saksbehandleren tilbake til utkastet med beskjed om det (GFK-U7)', async () => {
    const { demosak, kjernesak } = await vis();
    await skrivAvslaget();
    api.leggFramBrevet.mockImplementationOnce(async () => {
      await sendInnlegg({ demosak, kjernesak });
      throw avvist(409, 'VERSJONSKONFLIKT');
    });
    await leggFram();
    expect(
      await screen.findByText(/^Brevet ble ikke lagt fram, fordi saken er endret/)
    ).toBeVisible();
    expect(await waitFor(tekstfeltet)).toHaveValue('Tegningene kom i tide.');
  });

  it.each(['frist', 'vederlag'])(
    'et brev om forholdet og vederlaget venter når svaret på %s legges fram (GFK-U40)',
    async (spor) => {
      const { kjernesak, demosak } = lagSaken();
      await kjernesak.last();
      const godkjenning = lagSaksgodkjenning({ prosjektId: 'p-1', sakId: demosak.sakId });
      const vederlag = { spor: 'vederlag', gjelder: 'k' };
      lagre({
        kommando_id: 'samlet',
        expected_version: kjernesak.versjon!,
        kommando: { type: 'brev', svar: [{ spor: 'forhold', gjelder: 'p' }, vederlag] },
        godkjenner_id: NINA.id,
        stilling: null,
        kommentar: null,
      });
      await godkjenning.hent();
      render(FramleggingPanel, {
        kjernesak,
        godkjenning,
        versjon: kjernesak.versjon,
        forrige: null,
        kommando: { type: 'brev', svar: [spor === 'frist' ? { spor, gjelder: 'f' } : vederlag] },
        onleggerfram: vi.fn(),
        onlagtfram: vi.fn(),
        onendret: vi.fn(),
        ontilsaken: vi.fn(),
      });
      await screen.findByRole('radio', { name: /Ola Berg/ });
      if (spor === 'frist') expect(knapp(LEGG_FRAM)).toBeEnabled();
      else {
        expect(
          screen.getByText(/Et annet brev i saken er til godkjenning hos Nina Solli/)
        ).toBeVisible();
        expect(screen.queryByRole('button', { name: LEGG_FRAM })).toBeNull();
      }
    }
  );

  it('venter teamet alt på et brev i saken, sier siden hvem som har det (SVAR_VENTER_ALT)', async () => {
    await vis();
    await skrivAvslaget();
    api.leggFramBrevet.mockImplementationOnce(async (_p, _s, k: Framlegging) => {
      lagre({ ...k, kommando_id: 'en-annen', godkjenner_id: NINA.id });
      throw avvist(409, 'SVAR_VENTER_ALT');
    });
    await leggFram();
    expect(
      await screen.findByText('Et annet brev i saken er til godkjenning hos Nina Solli')
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: LEGG_FRAM })).toBeNull();
    await fireEvent.click(knapp('Se brevet som venter'));
    expect(await overskrift(/er til godkjenning hos Nina Solli/)).toBeVisible();
  });
});

describe('kortet på saken', () => {
  async function lagtFram(saken = lagSaken()) {
    const vist = await vis(saken);
    await skrivAvslaget();
    await leggFram();
    await overskrift(/er til godkjenning hos Ola Berg/);
    return vist;
  }
  /** Saken åpnes på nytt i den samme nettleseren. */
  async function paaNytt({ demosak, kjernesak, unmount }: Awaited<ReturnType<typeof vis>>) {
    unmount();
    return vis({ demosak, kjernesak });
  }

  it('brevet kan tas tilbake, og utkastet fortsetter der det var (resultat 4 i #3533)', async () => {
    await lagtFram();
    expect(screen.queryByRole('button', { name: 'Fortsett utkastet' })).toBeNull();
    await fireEvent.click(knapp('Ta brevet tilbake'));
    expect(await overskrift('Svar på påberopelse er et utkast igjen')).toBeVisible();
    expect(screen.getByText(/^Kari Lund tok brevet tilbake fra Ola Berg/)).toHaveTextContent(
      'Ingenting er sendt til totalentreprenøren.'
    );
    const historikken = within(screen.getByRole('region', { name: 'Godkjenningen' }));
    expect(historikken.getAllByRole('listitem')).toHaveLength(2);
    await fireEvent.click(knapp('Fortsett utkastet'));
    expect(await waitFor(tekstfeltet)).toHaveValue('Tegningene kom i tide.');
  });

  it('et returnert brev kan rettes og legges fram på nytt for den samme (U-14, U-15)', async () => {
    const vist = await lagtFram();
    behandle('returnert', { grunn: 'endres', kommentar: 'Skriv datoen.' });
    await paaNytt(vist);
    expect(await overskrift('Svar på påberopelse er returnert fra Ola Berg')).toBeVisible();
    expect(screen.getByText('«Skriv datoen.»', { selector: 'section > blockquote' })).toBeVisible();
    await fireEvent.click(knapp('Rett brevet'));
    await fireEvent.input(await waitFor(tekstfeltet), {
      target: { value: 'Tegningene kom 1. mars.' },
    });
    await tilBrevet();
    expect(await overskrift('Returnert fra Ola Berg')).toBeVisible();
    expect(await screen.findByRole('radio', { name: 'Ola Berg' })).toBeChecked();
    await fireEvent.click(knapp(LEGG_FRAM));
    expect(await overskrift(/er til godkjenning hos Ola Berg/)).toBeVisible();
    expect(screen.queryByRole('heading', { name: /er returnert/ })).toBeNull();
    expect(pakker).toHaveLength(2);
  });

  it('mangler godkjenneren fullmakten, legges det samme brevet fram for en annen, også av en kollega uten utkastet (U-14)', async () => {
    const vist = await lagtFram();
    behandle('returnert', { grunn: 'fullmakt' });
    localStorage.clear();
    merkInnlogget('kollega');
    await paaNytt(vist);
    expect(await overskrift('Ola Berg har svart at fullmakten mangler')).toBeVisible();
    await fireEvent.click(knapp('Velg en annen godkjenner'));
    const ola = await screen.findByRole('radio', { name: /Ola Berg/ });
    expect(ola).not.toBeChecked();
    expect(screen.getByText('Svarte at fullmakten mangler')).toBeVisible();
    expect((await virkningene())[0]).toMatch(/^Svarene på vederlag og frist gjelder subsidiært\./);
    await leggFram('Nina Solli');
    expect(await overskrift(/er til godkjenning hos Nina Solli/)).toBeVisible();
    expect(pakker[0]!.kommando).toEqual(pakker[1]!.kommando);
  });

  it('er en dato i påberopelsen endret etter en retur uten fullmakt, vurderes svaret på nytt og legges ikke rett fram for en annen (GFK-U49)', async () => {
    const vist = await lagtFram();
    behandle('returnert', { grunn: 'fullmakt' });
    pakker[0] = { ...pakker[0]!, kravendring: { spor: 'forhold', varsel: false, hva: 'ny_dato' } };
    await paaNytt(vist);
    expect(await overskrift('Ola Berg har svart at fullmakten mangler')).toBeVisible();
    expect(screen.getByText(/har endret en dato for påberopelsen/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Velg en annen godkjenner' })).toBeNull();
    await fireEvent.click(knapp('Rett brevet'));
    expect(await waitFor(tekstfeltet)).toBeVisible();
  });

  it('en kollega ser at utkastet ikke er i nettleseren', async () => {
    const vist = await lagtFram();
    behandle('trukket', { av: 'Kari Lund' });
    localStorage.clear();
    merkInnlogget('kollega');
    await paaNytt(vist);
    expect(await overskrift('Svar på påberopelse er tatt tilbake')).toBeVisible();
    expect(screen.getByText(/^Utkastet er ikke i denne nettleseren\. Kari Lund/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Fortsett utkastet' })).toBeNull();
  });

  it('ble brevet sendt før det ble tatt tilbake, sier siden det (D-11)', async () => {
    await lagtFram();
    api.trekkBrevet.mockImplementationOnce(async () => {
      behandle('godkjent');
      throw avvist(409, 'PAKKE_LUKKET');
    });
    await fireEvent.click(knapp('Ta brevet tilbake'));
    expect(await screen.findByText(/^Brevet er alt sendt\. /)).toBeVisible();
    expect(
      screen.getByText(/Ola Berg godkjente brevet .*, før det ble tatt tilbake/)
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ta brevet tilbake' })).toBeNull();
  });

  it('når tilbaketrekkingen avvises, står brevet og grunnen', async () => {
    await lagtFram();
    api.trekkBrevet.mockRejectedValueOnce(avvist(403, 'PAKKE_NEKTET', 'Du har ikke tilgang.'));
    await fireEvent.click(knapp('Ta brevet tilbake'));
    expect(
      await screen.findByText('Brevet ble ikke tatt tilbake. Du har ikke tilgang.')
    ).toBeVisible();
    expect(knapp('Ta brevet tilbake')).toBeEnabled();
  });

  it('utkastet fjernes når brevet er godkjent, men ikke når det er endret siden', async () => {
    const vist = await lagtFram();
    const lageret = () => utkastlager('kari', 'p-1', vist.demosak.sakId, 'BH')!.les();
    expect(lageret()).toHaveLength(1);
    behandle('godkjent');
    await paaNytt(vist);
    await waitFor(() => expect(lageret()).toHaveLength(0));
  });

  it('er påberopelsen trukket mens brevet venter, sier kortet at det må tas tilbake (GFK-U7)', async () => {
    const vist = await lagtFram();
    pakker[0] = { ...pakker[0]!, kravendring: { spor: 'forhold', varsel: false, hva: 'trukket' } };
    await paaNytt(vist);
    expect(await overskrift('Svar på påberopelse kan ikke sendes slik det er')).toBeVisible();
    expect(
      screen.getByText(
        /^Totalentreprenøren har trukket påberopelsen etter at Kari Lund la fram brevet/
      )
    ).toBeVisible();
    expect(knapp('Ta brevet tilbake')).toBeEnabled();
  });

  it('er teksten i brevet endret mens det venter, sier kortet det til saksbehandleren', async () => {
    const vist = await lagtFram();
    pakker[0] = { ...pakker[0]!, brev: { ...pakker[0]!.brev!, brevtittel: 'En annen tittel' } };
    await paaNytt(vist);
    expect(await screen.findByText(/Teksten i brevet er derfor en annen nå/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Til brevet' })).toBeInTheDocument();
    expect(knapp('Ta brevet tilbake')).toBeEnabled();
  });

  it('en rettet tekst står når framleggingen av den ble avvist og den første pakken blir godkjent', async () => {
    const vist = await lagtFram();
    behandle('returnert', { grunn: 'fullmakt' });
    const andre = await paaNytt(vist);
    await fireEvent.click(knapp(/^Svar på påberopelsen/));
    await fireEvent.input(await waitFor(tekstfeltet), { target: { value: 'Rettet tekst.' } });
    await tilBrevet();
    api.leggFramBrevet.mockRejectedValueOnce(avvist(403, 'PAKKE_NEKTET'));
    await leggFram('Nina Solli');
    await screen.findByRole('alert');
    await paaNytt(andre);
    // Det rettede utkastet åpnes, ikke brevet som ble returnert.
    await fireEvent.click(await screen.findByRole('button', { name: 'Velg en annen godkjenner' }));
    expect(await waitFor(tekstfeltet)).toHaveValue('Rettet tekst.');
  });

  it('er saken lastet på nytt siden brevet ble laget, legges det ikke fram', async () => {
    const { kjernesak, demosak } = await vis();
    await skrivAvslaget();
    await screen.findByRole('radio', { name: 'Ola Berg' });
    await sendInnlegg({ kjernesak, demosak });
    await kjernesak.last();
    expect(
      await screen.findByText(/^Brevet ble ikke lagt fram, fordi saken er endret/)
    ).toBeVisible();
    expect(api.leggFramBrevet).not.toHaveBeenCalled();
  });

  it('en ny henting av fullmakten som feiler, viser feilen i stedet for den gamle fullmakten', async () => {
    await vis();
    await skrivAvslaget();
    api.leggFramBrevet.mockRejectedValue(avvist(422, 'GODKJENNER_IKKE_I_TEAM'));
    api.hentFramleggingsgrunnlaget.mockRejectedValueOnce(avvist(503, 'X', 'Catenda svarer ikke.'));
    api.hentFramleggingsgrunnlaget.mockRejectedValue(avvist(503, 'X', 'Catenda svarer ikke.'));
    await leggFram();
    expect(await screen.findByText('Catenda svarer ikke.')).toBeVisible();
    expect(screen.queryByRole('button', { name: LEGG_FRAM })).toBeNull();
  });

  it('svaret tilbys ikke mens brevet venter', async () => {
    await lagtFram();
    expect(screen.queryByRole('button', { name: /^Svar på påberopelsen/ })).toBeNull();
  });

  it.each(['vederlag', 'frist'])(
    'svaret på vederlagskravet tilbys på begge sidene bare når det ikke venter et svar i vederlaget: %s (GFK-U40)',
    async (spor) => {
      const saken = lagSaken('BF-04', 'bh-har-mottatt-vederlagskravet');
      lagre({
        kommando_id: 'venter',
        expected_version: 1,
        kommando: { type: 'brev', svar: [{ spor, gjelder: 'et varsel' }] },
        godkjenner_id: OLA.id,
        stilling: null,
        kommentar: null,
      });
      await vis(saken);
      await screen.findByRole('list', { name: 'Brevene i saken, nyeste først' });
      await screen.findByRole('button', { name: /^Ta brevet tilbake/ });
      const sperret = spor === 'vederlag';
      const lenkene = () =>
        screen.queryAllByRole('button', { name: 'Gå til siden for vederlagsjusteringen' });
      expect(lenkene()).toHaveLength(sperret ? 0 : 1);
      await fireEvent.click(screen.getByRole('button', { name: /^Vederlagsjustering/ }));
      await waitFor(() =>
        expect(screen.queryAllByRole('button', { name: 'Svar på kravet' })).toHaveLength(
          sperret ? 0 : 1
        )
      );
    }
  );

  it('en som ikke er godkjenneren, kan åpne brevet mens det venter, også når kontrakten er inaktiv (GFK-U48)', async () => {
    const { demosak, kjernesak, unmount } = await lagtFram();
    const lenken = () => screen.getByRole('link', { name: 'Til brevet' });
    expect(lenken()).toHaveAttribute(
      'href',
      expect.stringContaining(`/godkjenning/${pakker[0]!.pakke_id}`)
    );
    unmount();
    vi.spyOn(kjernesak, 'kontraktAktiv', 'get').mockReturnValue(false);
    await vis({ demosak, kjernesak });
    await overskrift(/er til godkjenning hos Ola Berg/);
    expect(lenken()).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ta brevet tilbake' })).toBeNull();
  });

  it.each([
    [3000, 0, 'Brevet krever nå fullmakt til 3 000 kr, før 0 kr.'],
    [null, 3000, 'Brevet krever nå ubegrenset fullmakt, før 3 000 kr.'],
    [0, null, 'Brevet krever nå fullmakt til å godkjenne brevet, før ubegrenset fullmakt.'],
  ])(
    'er fullmakten endret til %s fra %s, sier kortet det med merket (U-27, GFK-U43)',
    async (beloep, lagtFramMed, teksten) => {
      const vist = await lagtFram();
      expect(screen.queryByText('Endret')).toBeNull();
      const [p] = pakker as [Sakspakke];
      pakker[0] = { ...p, verdi: { ...p.verdi, beloep }, beloep_lagt_fram: lagtFramMed };
      await paaNytt(vist);
      const linjen = (await screen.findByText('Endret')).closest('p')!;
      expect(linjen.textContent!.replace(/\s+/g, ' ').trim()).toBe(
        `Endret ${teksten} Ola Berg må bekrefte den nye fullmakten. Du trenger ikke gjøre noe.`
      );
    }
  );

  it('i en inaktiv kontrakt ber ikke kortet godkjenneren om å bekrefte en endret fullmakt (DL-U17 punkt 10)', async () => {
    const { demosak, kjernesak, unmount } = await lagtFram();
    pakker[0] = { ...pakker[0]!, beloep_lagt_fram: 3000, venter_paa_deg: true };
    unmount();
    vi.spyOn(kjernesak, 'kontraktAktiv', 'get').mockReturnValue(false);
    await vis({ demosak, kjernesak });
    await overskrift(/er til godkjenning hos deg/);
    expect(screen.queryByText(/må bekrefte/)).toBeNull();
  });

  it('godkjenneren har veien tilbake til brevet (U-10)', async () => {
    const vist = await lagtFram();
    pakker[0] = { ...pakker[0]!, venter_paa_deg: true, kan_trekkes: false };
    await paaNytt(vist);
    await overskrift('Svar på påberopelse er til godkjenning hos deg');
    expect(screen.getByRole('link', { name: 'Til brevet' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ta brevet tilbake' })).toBeNull();
  });

  it('kan ikke godkjenningen hentes, sier siden at et brev kan vente', async () => {
    api.hentSakspakkene.mockRejectedValueOnce(new ApiError(0, NETTFEIL));
    await vis();
    expect(await screen.findByText(/^Godkjenningen kunne ikke hentes/)).toBeVisible();
    await fireEvent.click(knapp('Prøv igjen'));
    await waitFor(() => expect(screen.queryByText(/^Godkjenningen kunne ikke hentes/)).toBeNull());
  });
});
