/**
 * Spørsmålet om svaret utenfor løsningen i byggherrens svar på vederlaget mens påberopelsen av
 * forholdet ikke er besvart (OV-U45, GR-U34 punkt 1 og 6, U-9 og D-10 i BF-08), med kjernen i
 * minnet.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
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
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { tomtSvar as tomtVederlagssvar } from '#lib/components/varden/kommandoer.ts';

async function svarskjemaet(journal: Journalrad[], valg?: Record<string, unknown>) {
  const kjernesak = lagKjernesak({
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
  await kjernesak.last();
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    ...(valg ? { valg: valg as never } : {}),
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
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
    sendt: '2026-10-05',
    korrespondansetype: 'e_post',
    beskrivelse: 'Svar om pelingen',
    dokumentasjon: ['v-1'],
  },
  new Map([['v-1', { vedlegg_id: 'v-1', filnavn: 'svar.pdf', innhold_sha256: '0'.repeat(64) }]])
);

afterEach(cleanup);

describe('spørsmålet om svaret utenfor løsningen (OV-U45, U-9 og D-10 i BF-08)', () => {
  it('står uten forhåndsvalg med brevet for påberopelsen, og brevet lages ikke uten svar', async () => {
    const sendt = await svarskjemaet(medVederlag);
    const spoersmaal = screen.getByRole('group', {
      name: /^Har du allerede svart utenfor løsningen på påberopelsen i brev 1 av/,
    });
    expect(spoersmaal).toBeVisible();
    // To korte svar står som knapperad (#3067).
    expect(spoersmaal.querySelector('.spor')).not.toBeNull();
    expect(screen.getByRole('radio', { name: 'Nei, ikke på brev 1' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Ja, på brev 1' })).not.toBeChecked();
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Svar på om du allerede har svart utenfor løsningen.' })
    ).toBeVisible();
  });

  it('«nei» står i kommandoen, og brevet har forbeholdet (GR-U34 punkt 3)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await radio('Nei, ikke på brev 1');
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt).svart_utenfor_loesningen).toBe(false);
    expect(brevteksten(sendt)).toMatch(
      /Byggherren har ennå ikke svart på totalentreprenørens påberopelse/
    );
  });

  it('det sammenfoldede forbeholdet sier «Står i brevet» som panelet når brevet får forbeholdet om forholdet uten egen tekst (GR-U34 punkt 3, #3142)', async () => {
    await svarskjemaet(medVederlag);
    await radio('Nei, ikke på brev 1');
    await godkjennHele();
    const hodet = screen.getByRole('button', { name: /^Forbehold/ });
    expect(hodet).toHaveAttribute('aria-expanded', 'false');
    expect(hodet).toHaveAccessibleDescription('Står i brevet');
    const panelet = screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!;
    expect(panelet).toHaveTextContent(/Forbehold\s*Står i brevet/);
  });

  it('«ja» med et dokument som ikke er lagt til krever typen, datoen og beskrivelsen, og brevet har henvisningen (GR-U34 punkt 6)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await radio('Ja, på brev 1');
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    for (const mangel of [
      'Velg typen dokument.',
      'Oppgi datoen svaret ble sendt.',
      'Oppgi en kort beskrivelse av dokumentet.',
    ])
      expect(screen.getByRole('link', { name: mangel })).toBeVisible();
    // #3082 punkt 6: typen dokument står i knapperaden.
    const typen = screen.getByRole('group', { name: 'Typen dokument' });
    expect(typen).toHaveClass('knapperad');
    expect(
      within(typen)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Brev', 'E-post', 'Annet dokument']);
    await radio('E-post');
    await skriv(screen.getByLabelText('Datoen svaret ble sendt'), '2026-10-05');
    await skriv(screen.getByLabelText(/^Kort beskrivelse av dokumentet/), 'Svar fra prosjektleder');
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

  it('korrespondanse fra byggherren i saken kan velges, og kommandoen viser til den (GR-U34 punkt 6)', async () => {
    const sendt = await svarskjemaet(medEposten);
    await radio('Ja, på brev 1');
    await radio(/^Svar om pelingen/);
    expect(screen.queryByRole('group', { name: 'Typen dokument' })).toBeNull();
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt).svart_utenfor_loesningen).toEqual({
      korrespondanse: medEposten.at(-1)!.event_id,
    });
    expect(brevteksten(sendt)).toMatch(/vises det til byggherrens e-post av 5\. oktober 2026\./);
  });

  it('svaret og dokumentet står når byggherren går tilbake fra brevkontrollen', async () => {
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => ({
        versjon: medVederlag.at(-1)!.versjon,
        part: 'BH',
        visning: null as never,
        journal: medVederlag.map(linje),
        leveringsoppdrag: [],
        catenda_lenke: null,
        sakskode: null,
        kontraktsforkortelse: null,
        kan_foreslaa_sakskode: false,
        merking: MERKING,
      }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
    await radio('Ja, på brev 1');
    await radio('Brev');
    await skriv(screen.getByLabelText('Datoen svaret ble sendt'), '2026-10-05');
    await skriv(screen.getByLabelText(/^Kort beskrivelse av dokumentet/), 'Brev fra prosjektleder');
    await godkjennHele();
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
    await fireEvent.click(await screen.findByRole('link', { name: 'Tilbake til utkastet' }));
    expect(screen.getByRole('radio', { name: 'Ja, på brev 1' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Brev' })).toBeChecked();
    expect(screen.getByLabelText('Datoen svaret ble sendt')).toHaveValue('2026-10-05');
  });

  it('et svar fra utkastet på en tidligere versjon av påberopelsen står ikke (GR-U34 punkt 7, U-9 i BF-08)', async () => {
    const svaret = {
      paaberopelse: 'en-tidligere-versjon',
      svart: true,
      dokument: '',
      dokumenttype: 'e_post',
      dato: '2026-10-05',
      identifikasjon: 'Svar på brev 1',
    };
    const sendt = await svarskjemaet(medVederlag, {
      ...tomtVederlagssvar(),
      svaretUtenfor: svaret,
    });
    expect(screen.getByRole('radio', { name: 'Ja, på brev 1' })).not.toBeChecked();
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
  });

  it('kontrollsak: med forholdet besvart stilles ikke spørsmålet, og kommandoen har ikke feltet', async () => {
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
    expect(screen.queryByRole('radio', { name: /^Nei, ikke på brev/ })).toBeNull();
    await godkjennHele();
    await seBrevet();
    expect(kommandoen(sendt)).not.toHaveProperty('svart_utenfor_loesningen');
  });
});
