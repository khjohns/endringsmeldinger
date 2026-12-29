/**
 * Informasjonsflaten og henvisningen til svaret utenfor løsningen i byggherrens svar på vederlag og
 * frist mens påberopelsen av forholdet ikke er besvart (GR-U34 punkt 1, 3 og 6, GR-U43, GR-U44,
 * U-9 og D-10 i BF-08), med kjernen i minnet.
 */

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
import { tomtSvar as tomtVederlagssvar } from '#lib/components/varden/kommandoer.ts';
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

async function svarskjemaet(
  journal: Journalrad[],
  valg?: Record<string, unknown>,
  onforholdet?: () => void
) {
  const kjernesak = kjernesaken(journal);
  await kjernesak.last();
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    ...(valg ? { valg: valg as never } : {}),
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

const visTil = () => screen.getByRole('button', { name: 'Vis til et tidligere svar' });
const fjern = () => screen.getByRole('button', { name: 'Fjern henvisningen' });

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

  it('«Når du sender» sier at det ikke er registrert svar, også med henvisningen, og ikke at byggherren ikke har svart (GR-U43, oppdragsgiver 19.12)', async () => {
    const sendt = await svarskjemaet(medEposten);
    await fireEvent.click(visTil());
    await radio(/^Svar om pelingen/);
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
    await svarskjemaet(medVederlag, undefined, tilForholdet);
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

describe('henvisningen til et tidligere svar (GR-U44, GR-U34 punkt 6, U-9 i BF-08)', () => {
  it('«Vis til et tidligere svar» åpner feltene med brevet for påberopelsen, og uten utfylling har brevet forbeholdet', async () => {
    const sendt = await svarskjemaet(medVederlag);
    const lenken = visTil();
    lenken.focus();
    await fireEvent.click(lenken);
    // WCAG 2.4.3 og 4.1.2: samme knapp, med fokuset og tilstanden (design-review).
    expect(fjern()).toBe(lenken);
    expect(lenken).toHaveFocus();
    expect(lenken).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByText(/^Vis til svaret du har gitt på påberopelsen i brev 1 av/)
    ).toBeVisible();
    // #3082 punkt 6: typen dokument står i knapperaden.
    const typen = screen.getByRole('group', { name: 'Typen dokument' });
    expect(typen).toHaveClass('knapperad');
    expect(
      within(typen)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Brev', 'E-post', 'Annet dokument']);
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
  });

  it('en henvisning som bare er halvt utfylt, gir en mangel og ikke forbeholdet i stillhet (GR-U44)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await fireEvent.click(visTil());
    await radio('E-post');
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.queryByRole('link', { name: 'Velg typen dokument.' })).toBeNull();
    for (const mangel of [
      'Oppgi datoen svaret ble sendt.',
      'Oppgi en kort beskrivelse av dokumentet.',
    ])
      expect(screen.getByRole('link', { name: mangel })).toBeVisible();
  });

  it('«Fjern henvisningen» tar henvisningen ut av brevet og tømmer feltene, og brevet har forbeholdet (oppdragsgiver 19.12)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await fireEvent.click(visTil());
    await radio('E-post');
    await fireEvent.click(fjern());
    expect(screen.queryByRole('group', { name: 'Typen dokument' })).toBeNull();
    await fireEvent.click(visTil());
    expect(screen.getByRole('radio', { name: 'E-post' })).not.toBeChecked();
    await fireEvent.click(fjern());
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
  });

  it('typen, datoen og beskrivelsen av et dokument som ikke er lagt til, gir henvisningen i brevet (GR-U34 punkt 6)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await fireEvent.click(visTil());
    await radio('E-post');
    await skriv(screen.getByLabelText('Datoen svaret ble sendt'), '2026-10-05');
    await skriv(screen.getByLabelText(/^Kort beskrivelse av dokumentet/), 'Svar fra prosjektleder');
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt).svart_utenfor_loesningen).toEqual({
      dokumenttype: 'e_post',
      dato: '2026-10-05',
      identifikasjon: 'Svar fra prosjektleder',
    });
    expect(brevteksten(sendt)).toMatch(
      /For byggherrens standpunkt til totalentreprenørens påberopelse av irregulær endring i brev .* vises det til byggherrens e-post av 5\. oktober 2026\./
    );
  });

  it('et dokument byggherren har sagt noe i, kan velges, og kommandoen viser til den (GR-U34 punkt 6)', async () => {
    const sendt = await svarskjemaet(medEposten);
    await fireEvent.click(visTil());
    await radio(/^Svar om pelingen/);
    expect(screen.queryByRole('group', { name: 'Typen dokument' })).toBeNull();
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt).svart_utenfor_loesningen).toEqual({
      korrespondanse: medEposten.at(-1)!.event_id,
    });
    expect(brevteksten(sendt)).toMatch(/vises det til byggherrens e-post av 5\. oktober 2026\./);
  });

  it('henvisningen og dokumentet står når byggherren går tilbake fra brevkontrollen', async () => {
    const kjernesak = kjernesaken(medVederlag);
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    await fireEvent.click(visTil());
    await radio('Brev');
    await skriv(screen.getByLabelText('Datoen svaret ble sendt'), '2026-10-05');
    await skriv(screen.getByLabelText(/^Kort beskrivelse av dokumentet/), 'Brev fra prosjektleder');
    await godkjennHele();
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
    await fireEvent.click(await screen.findByRole('link', { name: 'Tilbake til utkastet' }));
    expect(fjern()).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Brev' })).toBeChecked();
    expect(screen.getByLabelText('Datoen svaret ble sendt')).toHaveValue('2026-10-05');
  });

  it('en henvisning fra utkastet på en tidligere versjon av påberopelsen står ikke (GR-U34 punkt 7, U-9 i BF-08)', async () => {
    const svaret = {
      paaberopelse: 'en-tidligere-versjon',
      aapen: true,
      dokument: '',
      dokumenttype: 'e_post',
      dato: '2026-10-05',
      identifikasjon: 'Svar på brev 1',
    };
    const sendt = await svarskjemaet(
      medVederlag,
      reaktiv({ ...tomtVederlagssvar(), svaretUtenfor: svaret })
    );
    expect(visTil()).toBeVisible();
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
  });
});

describe('flaten i svaret på fristkravet (GR-U43, GR-U44, U-9 i BF-08)', () => {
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
    'VS-U168. Henvisning ved nytt krav når 32.2 er godtatt = %s',
    async (godtatt) => {
      const s = paaberopt();
      forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
      if (godtatt) godta(s, 'forhold');
      s.send('TE', FRISTKRAV);
      await fristskjemaet(undefined, s.journal);
      expect(screen.getByRole('group', { name: /Ble det varslet/ })).toBeVisible();
      expect(!!screen.queryByRole('button', { name: 'Vis til et tidligere svar' })).toBe(godtatt);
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
    await fireEvent.click(screen.getByRole('button', { name: 'Godkjenn alle dagene' }));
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

  it('henvisningen gir henvisningssetningen i brevet', async () => {
    const sendt = await fristskjemaet();
    await fireEvent.click(visTil());
    await radio('Brev');
    await skriv(screen.getByLabelText('Datoen svaret ble sendt'), '2026-10-05');
    await skriv(screen.getByLabelText(/^Kort beskrivelse av dokumentet/), 'Brev fra prosjektleder');
    await svarPaaFristen();
    await seBrevet();
    expect(kommandoen(sendt).svart_utenfor_loesningen).toEqual({
      dokumenttype: 'brev',
      dato: '2026-10-05',
      identifikasjon: 'Brev fra prosjektleder',
    });
    expect(brevteksten(sendt)).toMatch(/vises det til byggherrens brev av 5\. oktober 2026\./);
  });
});
