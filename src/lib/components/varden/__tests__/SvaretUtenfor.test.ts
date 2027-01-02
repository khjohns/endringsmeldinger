/** Forbeholdet om forholdet (GR-U43, GR-U47, OV-U150 punkt 3, U-9 og D-10 i BF-08). */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { forhold, godta, paaberopt } from '#kjerne/tester/omleggingsforloep.ts';
import { FRISTKRAV } from '#kjerne/tester/brevsak.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  medVederlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Fristsvar from '#lib/components/varden/Fristsvar.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { tomtFristsvar } from '#lib/components/varden/fristsvar.ts';
import { reaktiv } from './reaktiv.svelte.ts';

function kjernesaken(journal: Journalrad[]) {
  return lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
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
}

async function svarskjemaet(journal: Journalrad[], onforholdet?: () => void) {
  const kjernesak = kjernesaken(journal);
  await kjernesak.last();
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
    ...(onforholdet ? { onforholdet } : {}),
  });
  return sendt;
}

const radio = (navn: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name: navn }));
const godkjennHele = async () => {
  await radio(/^Fast sum/);
  await radio('Hele');
};
const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
const kommandoen = (sendt: TilBrevkontrollen[]) => sendt[0]!.kommando;
const brevteksten = (sendt: TilBrevkontrollen[]) => JSON.stringify(sendt[0]!.avsnitt);
const skriv = (felt: HTMLElement, verdi: string) =>
  fireEvent.input(felt, { target: { value: verdi } });

/** Byggherren har lagt til en e-post med svaret (OV-U4). */
const medEposten = skrevet(
  medVederlag,
  'BH',
  {
    type: 'registrert_brev',
    innhold: [{ avsender: 'BH', art: 'svar', spor: 'forhold' }],
    sendt: '2026-10-05',
    korrespondansetype: 'e_post',
    beskrivelse: 'Svar om pelingen',
    dokumentasjon: ['v-1'],
  },
  new Map([['v-1', { vedlegg_id: 'v-1', filnavn: 'svar.pdf', innhold_sha256: '0'.repeat(64) }]])
);

afterEach(cleanup);

describe('informasjonsflaten om forbeholdet (GR-U43, U-9 og D-10 i BF-08)', () => {
  it('sier at det ikke er registrert svar og at brevet får forbeholdet, uten valg som må besvares', async () => {
    const sendt = await svarskjemaet(medVederlag);
    const flaten = screen.getByRole('region', {
      name: 'Det er ikke registrert svar på påberopelsen.',
    });
    expect(flaten).toHaveTextContent(
      'Brevet får et forbehold om at forholdet gir grunnlag for kravet.'
    );
    expect(within(flaten).queryAllByRole('radio')).toEqual([]);
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
  });

  it('brevet uten henvisning har forbeholdet uten setningen om at byggherren ennå ikke har svart (GR-U43)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await godkjennHele();
    await seBrevet();
    expect(brevteksten(sendt)).toMatch(
      /Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet\./
    );
    expect(brevteksten(sendt)).not.toMatch(/ennå ikke svart/);
  });

  it('«Når du sender» sier at det ikke er registrert svar, også når e-posten er lagt til, og ikke at byggherren ikke har svart (GR-U43, oppdragsgiver 19.12)', async () => {
    const sendt = await svarskjemaet(medEposten);
    expect(screen.queryByRole('button', { name: 'Vis til et tidligere svar' })).toBeNull();
    expect(screen.queryByText('Dokumentet med svaret')).toBeNull();
    await godkjennHele();
    await seBrevet();
    const virkningene = sendt[0]!.virkninger.join(' ');
    expect(virkningene).toMatch(/Det er ikke registrert svar på påberopelsen\./);
    expect(virkningene).not.toMatch(/har ikke svart/);
  });

  it('det sammenfoldede forbeholdet sier «Ikke skrevet» som panelet når forbeholdet om forholdet står under «Forholdet» i brevet (GR-U45, #3142)', async () => {
    await svarskjemaet(medVederlag);
    await godkjennHele();
    const hodet = screen.getByRole('button', { name: /^Forbehold/ });
    expect(hodet).toHaveAttribute('aria-expanded', 'false');
    expect(hodet).toHaveAccessibleDescription('Ikke skrevet');
    const panelet = screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!;
    expect(panelet).toHaveTextContent(/Forbehold\s*Ikke skrevet/);
  });

  it('«Gå til forholdet» åpner forholdet (U-9 og U-14 i BF-08)', async () => {
    const tilForholdet = vi.fn();
    await svarskjemaet(medVederlag, tilForholdet);
    await fireEvent.click(screen.getByRole('button', { name: 'Gå til forholdet' }));
    expect(tilForholdet).toHaveBeenCalledOnce();
  });

  it('kontrollsak: med forholdet besvart vises ikke flaten, og kommandoen har ikke feltet', async () => {
    const besvart = skrevet(medGrunnlag, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'forhold',
          gjelder: utledJournal(medGrunnlag, KJERNE).spor.forhold.gjeldendeKrav!.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
          resultat: {},
        },
      ],
    });
    const sendt = await svarskjemaet(
      skrevet(besvart, 'TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 250000 }],
        },
      })
    );
    expect(screen.queryByText('Det er ikke registrert svar på påberopelsen.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Vis til et tidligere svar' })).toBeNull();
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
  });
});

const fritekst = 'Vi viser til e-posten fra prosjektlederen om pelingen.';
async function skrivForbehold() {
  await fireEvent.click(screen.getByRole('button', { name: /^Forbehold/ }));
  await skriv(screen.getByRole('textbox', { name: /Forbehold/ }), fritekst);
}

it('eget forbehold står etter en tur til brevkontrollen (GR-U47)', async () => {
  const kjernesak = kjernesaken(medVederlag);
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'vederlag' });
  await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
  await skrivForbehold();
  await godkjennHele();
  await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
  await fireEvent.click(await screen.findByRole('link', { name: 'Tilbake til utkastet' }));
  expect(screen.getByRole('textbox', { name: /Forbehold/ })).toHaveValue(fritekst);
});

describe('flaten i svaret på fristkravet (GR-U43, GR-U47, U-9 i BF-08)', () => {
  const medFristkrav = skrevet(medGrunnlag, 'TE', {
    type: 'krav',
    spor: 'frist',
    innhold: {
      frister: [
        { nummer: '5', navn: 'Mekanisk ferdigstillelse', dager: 25 },
        { navn: 'Sluttfristen', dager: 10 },
      ],
    },
    utdypning: 'Pelingen tar fire uker lenger.',
  });

  it.each([false, true])(
    'VS-U168. Forbehold ved nytt krav når 32.2 er godtatt = %s',
    async (godtatt) => {
      const s = paaberopt();
      forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
      if (godtatt) godta(s, 'forhold');
      s.send('TE', FRISTKRAV);
      await fristskjemaet(undefined, s.journal);
      expect(screen.getByRole('group', { name: /Ble det varslet/ })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Vis til et tidligere svar' })).toBeNull();
      expect(!!screen.queryByText('Det er ikke registrert svar på påberopelsen.')).toBe(godtatt);
    }
  );

  async function fristskjemaet(onforholdet?: () => void, journal = medFristkrav) {
    const kjernesak = kjernesaken(journal);
    await kjernesak.last();
    const sendt: TilBrevkontrollen[] = [];
    render(Fristsvar, {
      kjernesak,
      u: kjernesak.utledning!,
      valg: reaktiv(tomtFristsvar()),
      onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
      onforkast: () => {},
      ...(onforholdet ? { onforholdet } : {}),
    });
    return sendt;
  }
  const ja = (spoersmaal: string) =>
    fireEvent.click(
      within(screen.getByRole('group', { name: spoersmaal })).getByRole('radio', { name: 'Ja' })
    );
  const svarPaaFristen = async () => {
    await ja('Ble det varslet uten ugrunnet opphold?');
    await ja('Er fremdriften hindret av forholdet?');
    await ja('Ble kravet spesifisert uten ugrunnet opphold?');
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn dagene som gjenstår' }));
  };

  it('brevet uten henvisning har forbeholdet, og «Gå til forholdet» åpner forholdet', async () => {
    const tilForholdet = vi.fn();
    const sendt = await fristskjemaet(tilForholdet);
    expect(screen.getByText('Det er ikke registrert svar på påberopelsen.')).toBeVisible();
    await svarPaaFristen();
    const panelet = screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!;
    expect(panelet, 'GR-U34').toHaveTextContent(/^Punktene i brevet\s*Forholdet\s*Står i brevet/);
    await seBrevet();
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
    expect(brevteksten(sendt)).toMatch(
      /Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet\./
    );
    expect(brevteksten(sendt)).not.toMatch(/ennå ikke svart/);
    expect(sendt[0]!.virkninger.join(' ')).toMatch(/Det er ikke registrert svar på påberopelsen\./);
    expect(sendt[0]!.virkninger.join(' ')).not.toMatch(/har ikke svart/);
    await fireEvent.click(screen.getByRole('button', { name: 'Gå til forholdet' }));
    expect(tilForholdet).toHaveBeenCalledOnce();
  });

  it('friteksten står i tillegg til forbeholdet om forholdet (GR-U47)', async () => {
    const sendt = await fristskjemaet();
    expect(screen.queryByRole('button', { name: 'Vis til et tidligere svar' })).toBeNull();
    await svarPaaFristen();
    await skrivForbehold();
    await seBrevet();
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
    expect(brevteksten(sendt)).toContain(fritekst);
    expect(brevteksten(sendt)).toContain(
      'Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.'
    );
  });
});
