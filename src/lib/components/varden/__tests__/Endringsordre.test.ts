/**
 * Skjemaet for endringsordren (BF-06, #3000): byggherren legger til KOE-saker, beskriver
 * endringen, kontrollerer brevet kjernen lager og sender det. Serveren prøver det samme
 * (`server/tester/`), og kjernens regler for utstedelsen står i `kjerne/tester/endringsordre.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import Endringsordre from '#lib/components/varden/Endringsordre.svelte';
import type { KoeISkjemaet, SendEndringsordre } from '#lib/components/varden/endringsordre.ts';
import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
import { utstedelse } from '#kjerne/kommandoer/endringsordre.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Sakskode } from '#kjerne/typer.ts';
import { KLAR_OVER, PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';

afterEach(cleanup);

const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const EO_3: Sakskode = { kode: 'eo', loepenummer: 3 };
const KOE_18: Sakskode = { kode: 'koe', loepenummer: 18 };
const MERKING: Saksmerking = {
  sakskode: EO_3,
  kontraktsforkortelse: 'K201',
  klokka: { iBasen: '2026-10-20T10:00:00Z', iNettleserenVedLastingen: Date.now() },
};
const BESKRIVELSE = 'Teknisk rom flyttes fra plan U1 til plan 2 i akse C–F.';

/** En KOE-sak med påberopelsen av en endring, som byggherren ikke har svart på. */
function koeSak(
  sakId: string,
  innhold: Record<string, unknown> = PAABEROPELSE.innhold
): KoeISkjemaet {
  const s = sak(undefined, KOE_18);
  s.send('TE', { ...PAABEROPELSE, innhold });
  return {
    sakId,
    tittel: 'Endret fundamentering',
    sakskode: KOE_18,
    versjon: s.journal.length,
    journal: s.journal.map((r) => ({ ...r, sak_id: sakId })),
  };
}

function aapne(saken: KoeISkjemaet, kravUtenSvar: ('vederlag' | 'frist')[] = []) {
  const send = vi.fn<SendEndringsordre>(async () => ({ sakId: EO_SAK }));
  const onsendt = vi.fn();
  render(Endringsordre, {
    sakId: EO_SAK,
    send,
    hentMerking: async () => MERKING,
    kandidater: [
      { sakId: saken.sakId, tittel: saken.tittel, sakskode: saken.sakskode, kravUtenSvar },
    ],
    hentSak: async () => saken,
    onsendt,
    onavbrutt: vi.fn(),
  });
  return { send, onsendt };
}

async function fyllUt() {
  await fireEvent.click(screen.getByRole('button', { name: 'Legg til sak' }));
  await fireEvent.click(screen.getByRole('button', { name: /KOE-18/ }));
  await screen.findByRole('button', { name: 'Fjern KOE-18' });
  await fireEvent.input(screen.getByLabelText('Tittel'), {
    target: { value: 'Flytting av teknisk rom' },
  });
  await fireEvent.input(screen.getByLabelText('Beskrivelse av endringen'), {
    target: { value: BESKRIVELSE },
  });
  await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
}

const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

describe('skjemaet for endringsordren (BF-06, #3000)', () => {
  it('U-29 og MM-U32: uten tittel, beskrivelse og svar om konsekvensene står det som mangler, og ingenting sendes', async () => {
    const { send } = aapne(koeSak('koe-a'));
    await seBrevet();
    const liste = await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(within(liste).getByText('Skriv tittelen.')).toBeTruthy();
    expect(within(liste).getByText('Beskriv endringen.')).toBeTruthy();
    expect(within(liste).getByText('Svar på om endringen har konsekvenser.')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  // Kilde: EO-U49 punkt 1, 5, 8 og 19 (brevet omfatter saken, er enig i forholdet som ikke er
  // besvart, og saken lukkes), MM-U58 (brevet byggherren så, er det som sendes) og EO-U25
  // (versjonen skjemaet leste).
  it('EO-U49 punkt 5, 8, 9 og 19: brevet omfatter KOE-saken og sier at byggherren er enig i forholdet, brevkontrollen sier at saken lukkes og hvilket krav endringsordren ikke svarer på, og sendingen har brevet og versjonen', async () => {
    const saken = koeSak('koe-a');
    // Linja i sakslisten sier at et vederlagskrav står i saken (`kravet_staar`).
    const { send, onsendt } = aapne(saken, ['vederlag']);
    await fyllUt();
    await seBrevet();
    await screen.findByRole('checkbox', {
      name: 'Jeg har kontrollert brevet og sakene som lukkes',
    });
    expect(screen.getByText(/Byggherren er enig i forholdet i sak KOE-18/)).toBeTruthy();
    expect(screen.getByText(/KOE-18 lukkes\./)).toBeTruthy();
    // U-28 i BF-06 og EO-U49 punkt 9: kravet endringsordren ikke svarer på, står før sendingen.
    expect(
      screen.getByText(
        'Endringsordren svarer ikke på kravet om vederlagsjustering i KOE-18. Saken lukkes likevel.'
      )
    ).toBeTruthy();
    await fireEvent.click(
      screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet og sakene som lukkes' })
    );
    await fireEvent.click(screen.getByRole('button', { name: /Send til totalentreprenøren/ }));
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith(EO_SAK));

    const forsoek = send.mock.calls[0][0];
    expect(forsoek.sakId).toBe(EO_SAK);
    expect(forsoek.versjoner).toEqual([{ sak_id: 'koe-a', versjon: saken.versjon }]);
    expect(forsoek.kommando).toMatchObject({
      type: 'utstede_endringsordre',
      sakstittel: 'Flytting av teknisk rom',
      omfatter: ['koe-a'],
      beskrivelse: BESKRIVELSE,
      konsekvenser: { sha: false, kvalitet: false, annet: false },
    });
    // Kjernen godtar kommandoen med brevet slik serveren prøver den (MM-U58).
    const prøvd = utstedelse(
      forsoek.kommando,
      {
        sakId: EO_SAK,
        aktoerId: 'bh',
        part: 'BH',
        teamId: null,
        sakskode: EO_3,
        kontraktsforkortelse: 'K201',
        kontraktsfrister: [],
        tidspunkt: () => new Date(MERKING.klokka!.iBasen),
        nyId: () => crypto.randomUUID(),
      },
      new Map([['koe-a', { journal: saken.journal, sakskode: KOE_18 }]]),
      KJERNE
    );
    expect(prøvd.godtatt, JSON.stringify(prøvd)).toBe(true);
  });

  // Kilde: OV-U127 punkt 4 (endringsordren for svikt kommer med postene) og EO-U49 punkt 8.
  it('OV-U127 punkt 4: en KOE-sak om svikt gir kjernens avvisning ved sakene, og brevkontrollen åpnes ikke', async () => {
    const { send } = aapne(
      koeSak('koe-b', { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER })
    );
    await fyllUt();
    await seBrevet();
    const liste = await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(within(liste).getByText(/gjelder svikt eller et annet forhold/)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /kontrollert brevet/ })).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
