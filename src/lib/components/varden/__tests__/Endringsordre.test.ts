/**
 * Skjemaet for endringsordren (BF-06, #3000): byggherren legger til KOE-saker, beskriver
 * endringen, gir postene og velger for hvert krav uten post om det inngår i en post eller avslås,
 * kontrollerer brevet kjernen lager og sender det. Serveren prøver det samme (`server/tester/`),
 * og kjernens regler for utstedelsen og postene står i `kjerne/tester/endringsordre.test.ts` og
 * `kjerne/tester/endringsordreposter.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import Endringsordre from '#lib/components/varden/Endringsordre.svelte';
import {
  kravomtale,
  kravtittel,
  postfeil,
  postkommandoene,
  type KoeISkjemaet,
  type SendEndringsordre,
} from '#lib/components/varden/endringsordre.ts';
import { ENDRINGSORDREN, SENDEFEIL } from '#lib/components/varden/tekster/index.ts';
import type { Saksmerking } from '#lib/kjernesak/brevtekst.ts';
import {
  endringsordreMotNySak,
  kraveneIKoeSaken,
  type SakIProsjektet,
} from '#lib/kjernesak/endringsordre.ts';
import { utstedelse } from '#kjerne/kommandoer/endringsordre.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { sakskodeFra } from '#kjerne/tester/brukerforloep.ts';
import { kjoer, MAALMODELL } from '#kjerne/tester/kjoerer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Sakskode } from '#kjerne/typer.ts';
import {
  fastSum,
  FRISTKRAV,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  vederlagskrav,
  vederlagssvar,
} from '#kjerne/tester/brevsak.ts';

afterEach(cleanup);

const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const EO_3: Sakskode = { kode: 'eo', loepenummer: 3 };
const KOE_18: Sakskode = { kode: 'koe', loepenummer: 18 };
const KOE_19: Sakskode = { kode: 'koe', loepenummer: 19 };
const MERKING: Saksmerking = {
  sakskode: EO_3,
  kontraktsforkortelse: 'K201',
  klokka: { iBasen: '2026-10-20T10:00:00Z', iNettleserenVedLastingen: Date.now() },
};
const BESKRIVELSE = 'Teknisk rom flyttes fra plan U1 til plan 2 i akse C–F.';

/**
 * En KOE-sak med påberopelsen av en endring, som byggherren ikke har svart på, og eventuelt et
 * vederlagskrav med kravposten P1 på 125 000 kr med fast sum og et krav om 20 dagers
 * fristforlengelse for sluttfristen.
 */
function koeSak(
  sakId: string,
  {
    sakskode = KOE_18,
    innhold = PAABEROPELSE.innhold,
    vederlag = false,
    frist = false,
    svaret,
    venterPaaTilbud = [],
  }: {
    sakskode?: Sakskode;
    innhold?: object;
    /** P1 med fast sum, eller kravpostene. */
    vederlag?: boolean | Parameters<typeof vederlagskrav>[0];
    frist?: boolean;
    /** Byggherrens svar på forholdet, og en full godkjenning av vederlagskravet når saken har det. */
    svaret?: { resultat: string; iTide: boolean };
    /** Kravpostene byggherren krever tilbud for. Totalentreprenøren godtar svaret på de andre. */
    venterPaaTilbud?: string[];
  } = {}
): SakIProsjektet {
  const s = sak(undefined, sakskode);
  s.send('TE', { ...PAABEROPELSE, innhold });
  if (Array.isArray(vederlag)) s.send('TE', vederlagskrav(vederlag));
  else if (vederlag) s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
  if (frist) s.send('TE', FRISTKRAV);
  if (svaret) {
    const krav = s.u().spor.forhold.gjeldendeKrav!;
    const v = { resultat: svaret.resultat, grunnlag_varslet_i_tide: svaret.iTide };
    const utregning = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
    s.send('BH', { type: 'brev', svar: [svar('forhold', krav.id, v, utregning)] });
    const beloepet = s.u().spor.vederlag.gjeldendeKrav;
    if (beloepet)
      s.send('BH', {
        type: 'brev',
        svar: [
          vederlagssvar(
            s,
            Object.fromEntries(
              kravposterI(beloepet).map(({ betegnelse: p }) => [
                p,
                venterPaaTilbud.includes(p)
                  ? { aksepterer: false, krever_tilbud: true, varslet_i_tide: true }
                  : { vurdering: 'godkjent', aksepterer: true },
              ])
            )
          ),
        ],
      });
    if (venterPaaTilbud.length)
      s.send('TE', {
        type: 'aksept',
        spor: 'vederlag',
        svar: s.u().spor.vederlag.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      });
  }
  return {
    sakId,
    tittel: 'Endret fundamentering',
    sakskode,
    versjon: s.journal.length,
    journal: s.journal.map((r) => ({ ...r, sak_id: sakId })),
  };
}

const medMerkingen = async () => MERKING;
let hentMerking: () => Promise<Saksmerking> = medMerkingen;
beforeEach(() => void (hentMerking = medMerkingen));

function aapne(...sakene: SakIProsjektet[]) {
  const send = vi.fn<SendEndringsordre>(async () => ({ sakId: EO_SAK }));
  const onsendt = vi.fn();
  render(Endringsordre, {
    sakId: EO_SAK,
    send,
    hentMerking: () => hentMerking(),
    kandidater: sakene
      .filter((s) => s.sakskode?.kode === 'koe')
      .map((s) => ({ sakId: s.sakId, tittel: s.tittel, sakskode: s.sakskode })),
    hentSak: async (id: string) => sakene.find((s) => s.sakId === id)!,
    onsendt,
    onavbrutt: vi.fn(),
    sakslenke: (sakId: string, spor: string) => `/p/${sakId}?spor=${spor}`,
  });
  return { send, onsendt };
}

async function leggTil(kode: string) {
  await fireEvent.click(screen.getByRole('button', { name: 'Legg til sak' }));
  await fireEvent.click(screen.getByRole('button', { name: new RegExp(kode) }));
  await screen.findByRole('button', { name: `Fjern ${kode}` });
}

async function fyllUt(...koder: string[]) {
  for (const kode of koder.length ? koder : ['KOE-18']) await leggTil(kode);
  await fireEvent.input(screen.getByLabelText('Tittel'), {
    target: { value: 'Flytting av teknisk rom' },
  });
  await fireEvent.input(screen.getByLabelText('Beskrivelse av endringen'), {
    target: { value: BESKRIVELSE },
  });
}

const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

/** Kjernen godtar kommandoen med brevet slik serveren prøver den (MM-U58). */
function provdAvKjernen(kommando: object, ...sakene: SakIProsjektet[]) {
  return utstedelse(
    kommando,
    {
      sakId: EO_SAK,
      aktoerId: 'bh',
      part: 'BH',
      teamId: null,
      sakskode: EO_3,
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      endringsordren: undefined,
      tidspunkt: () => new Date(MERKING.klokka!.iBasen),
      nyId: () => crypto.randomUUID(),
    },
    new Map(sakene.map((s) => [s.sakId, { journal: s.journal, sakskode: s.sakskode }])),
    KJERNE
  );
}

const send = async () => {
  await fireEvent.click(
    screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet og sakene som stenges' })
  );
  await fireEvent.click(screen.getByRole('button', { name: /Send til totalentreprenøren/ }));
};

describe('skjemaet for endringsordren (BF-06, #3000)', () => {
  it.each([
    ['kommer svaret på en eldre forhåndsvisning sist', false],
    ['går byggherren tilbake mens nummeret hentes etter avvisningen', true],
  ])('%s, står brevet byggherren ba om sist', async (_, avvist) => {
    const sendt = aapne(koeSak('koe-a')).send;
    sendt.mockRejectedValueOnce(
      new ApiError(409, 'Nummeret er tatt.', { error: 'LOEPENUMMER_TATT' })
    );
    await fyllUt();
    if (avvist) {
      await seBrevet();
      await screen.findByRole('region', { name: 'Sending' });
    }
    const svar: (() => void)[] = [];
    hentMerking = () =>
      new Promise((gi) =>
        svar.push(() => gi({ ...MERKING, sakskode: { kode: 'eo', loepenummer: 4 } }))
      );
    if (avvist) {
      await send();
      await vi.waitFor(() => expect(svar).toHaveLength(1));
      await fireEvent.click(await screen.findByRole('button', { name: /^Tilbake til/ }));
    } else await seBrevet();
    await fireEvent.input(screen.getByLabelText('Beskrivelse av endringen'), {
      target: { value: 'Den nye beskrivelsen.' },
    });
    await seBrevet();
    svar[1]!();
    await screen.findByText('Den nye beskrivelsen.');
    svar[0]!();
    await new Promise((r) => setTimeout(r));
    expect(screen.getByText('Den nye beskrivelsen.')).toBeVisible();
    await send();
    await vi.waitFor(() => expect(sendt).toHaveBeenCalledTimes(avvist ? 2 : 1));
    expect(JSON.stringify(sendt.mock.lastCall)).toContain('Den nye beskrivelsen.');
  });

  // Kilde: 8 A i #3670 og LV-U46.
  describe('når brevet er avvist fordi nummeret er tatt', () => {
    const tatt = () => new ApiError(409, 'Nummeret er tatt.', { error: 'LOEPENUMMER_TATT' });
    /** Brevet er avvist én gang, og hver henting av nummeret venter til `svar[i](nummeret)`. */
    async function avvistBrev() {
      const sendt = aapne(koeSak('koe-a')).send;
      sendt.mockRejectedValueOnce(tatt());
      await fyllUt();
      await seBrevet();
      await screen.findByRole('region', { name: 'Sending' });
      const svar: ((loepenummer: number) => void)[] = [];
      hentMerking = () =>
        new Promise((gi) =>
          svar.push((loepenummer) => gi({ ...MERKING, sakskode: { kode: 'eo', loepenummer } }))
        );
      await send();
      await vi.waitFor(() => expect(svar).toHaveLength(1));
      return { sendt, svar };
    }

    it('vises avvisningen med en gang, også mens det nye nummeret hentes', async () => {
      await avvistBrev();
      expect(await screen.findByText('Nummeret er tatt.')).toBeVisible();
      expect(screen.queryByRole('button', { name: /Sender/ })).toBeNull();
      expect(screen.getByRole('button', { name: /^Tilbake til/ })).toBeVisible();
    });

    it('erstatter ikke et sent nummer fra den første avvisningen brevet etter den andre', async () => {
      const { sendt, svar } = await avvistBrev();
      sendt.mockRejectedValueOnce(tatt());
      await send();
      await vi.waitFor(() => expect(svar).toHaveLength(2));
      svar[1]!(5);
      expect(await screen.findByText(SENDEFEIL.nyttNummer)).toBeVisible();
      svar[0]!(4);
      await new Promise((r) => setTimeout(r));
      await send();
      await vi.waitFor(() => expect(sendt).toHaveBeenCalledTimes(3));
      expect(sendt.mock.lastCall![0].kommando).toMatchObject({
        merking: expect.stringContaining('5'),
      });
    });

    it('endrer ikke et sent nummer brevet som er sendt på nytt med ukjent utfall', async () => {
      const { sendt, svar } = await avvistBrev();
      sendt.mockRejectedValueOnce(new ApiError(0, NETTFEIL));
      const brevet = screen.getByRole('article').textContent;
      await send();
      await screen.findByText(ENDRINGSORDREN.usikkert.tittel);
      svar[0]!(4);
      await new Promise((r) => setTimeout(r));
      expect(screen.getByRole('article')).toHaveTextContent(/EO-3/);
      expect(screen.queryByText(/ikke sendt/)).toBeNull();
      expect(brevet).toMatch(/ikke sendt/);
    });
  });

  it('byggherren blir i brevkontrollen mens endringsordren sendes', async () => {
    const sendt = aapne(koeSak('koe-a')).send;
    sendt.mockImplementation(() => new Promise(() => {}));
    await fyllUt();
    await seBrevet();
    await screen.findByRole('region', { name: 'Sending' });
    await send();
    await screen.findByRole('button', { name: /Sender/ });
    expect(screen.queryByRole('button', { name: /^Tilbake til/ })).toBeNull();
    expect(screen.getByRole('checkbox', { name: /^Jeg har kontrollert brevet/ })).toBeDisabled();
  });

  // Kilde: U-28 og U-29 i BF-06, og punkt 1 i #3745.
  describe('brevkontrollen viser virkningene av brevet som sendes, også når byggherren endrer skjemaet mens nummeret hentes', () => {
    /** Byggherren ber om brevet, og `endre` skjer før nummeret kommer. */
    async function seBrevetOg(endre: () => Promise<unknown>) {
      let gi = () => {};
      hentMerking = () => new Promise((svar) => (gi = () => svar(MERKING)));
      await seBrevet();
      await endre();
      gi();
      await screen.findByRole('region', { name: 'Sending' });
    }

    it('en sak som fjernes, står i virkningene og bekreftelsen når brevet omfatter den', async () => {
      const sendt = aapne(koeSak('koe-a')).send;
      await fyllUt();
      await seBrevetOg(() => fireEvent.click(screen.getByRole('button', { name: 'Fjern KOE-18' })));
      expect(screen.getByText(/KOE-18 stenges\./)).toBeVisible();
      await send();
      await vi.waitFor(() => expect(sendt).toHaveBeenCalled());
      expect(sendt.mock.calls[0][0].kommando).toMatchObject({ omfatter: ['koe-a'] });
    });

    it('et avslag som velges bort, står i virkningene når brevet har det', async () => {
      aapne(koeSak('koe-a', { frist: true }));
      await fyllUt();
      await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut F1' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Fjern posten' }));
      const svar = { name: 'Svar på KOE-18 Fristforlengelse' };
      await fireEvent.click(screen.getByRole('button', svar));
      await fireEvent.click(screen.getByRole('radio', { name: /^Avslå kravet/ }));
      await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      await seBrevetOg(async () => {
        await fireEvent.click(
          screen.getByRole('button', {
            name: ENDRINGSORDREN.endreValget('KOE-18 Fristforlengelse'),
          })
        );
        await fireEvent.click(screen.getByRole('radio', { name: /^Gi kravet en egen post/ }));
        await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      });
      expect(
        screen.getByText('Endringsordren avslår kravet om fristforlengelse i KOE-18.')
      ).toBeVisible();
    });
  });

  it('fokus går til tittelen i skjemaet etter «Tilbake» i brevkontrollen (WCAG 2.4.3, #3301)', async () => {
    aapne(koeSak('koe-a'));
    await fyllUt();
    await seBrevet();
    await screen.findByRole('region', { name: 'Sending' });
    const tilbake = screen.getByRole('button', { name: /^Tilbake til/ });
    tilbake.focus();
    await fireEvent.click(tilbake);
    await vi.waitFor(() => expect(document.activeElement).toHaveClass('tittel'));
  });

  it('U-29 og MM-U32: uten tittel og beskrivelse står det som mangler, og ingenting sendes', async () => {
    const { send } = aapne(koeSak('koe-a'));
    await seBrevet();
    const liste = await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(within(liste).getByText('Skriv tittelen.')).toBeTruthy();
    expect(within(liste).getByText('Beskriv endringen.')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  // Kilde: EO-U49 punkt 1, 5, 8 og 19 (brevet omfatter saken, er enig i forholdet som ikke er
  // besvart, og saken lukkes), MM-U58 (brevet byggherren så, er det som sendes) og EO-U25
  // (versjonen skjemaet leste).
  it('EO-U49 punkt 5, 8 og 19: brevet omfatter KOE-saken uten krav og sier at byggherren er enig i forholdet, brevkontrollen sier at saken stenges, og sendingen har brevet og versjonen', async () => {
    const saken = koeSak('koe-a');
    const { send: sendt, onsendt } = aapne(saken);
    await fyllUt();
    await seBrevet();
    await screen.findByRole('checkbox', {
      name: 'Jeg har kontrollert brevet og sakene som stenges',
    });
    expect(screen.getByText(/Byggherren er enig i forholdet i sak KOE-18/)).toBeTruthy();
    expect(screen.getByText(/KOE-18 stenges\./)).toBeTruthy();
    await send();
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith(EO_SAK));

    const forsoek = sendt.mock.calls[0][0];
    expect(forsoek.sakId).toBe(EO_SAK);
    expect(forsoek.versjoner).toEqual([{ sak_id: 'koe-a', versjon: saken.versjon }]);
    expect(forsoek.kommando).toMatchObject({
      type: 'utstede_endringsordre',
      sakstittel: 'Flytting av teknisk rom',
      omfatter: ['koe-a'],
      beskrivelse: BESKRIVELSE,
    });
    expect(forsoek.kommando).not.toHaveProperty('poster');
    const prøvd = provdAvKjernen(forsoek.kommando, saken);
    expect(prøvd.godtatt, JSON.stringify(prøvd)).toBe(true);
  });

  // Kilde: EO-U49 punkt 69 (hvert krav inngår i en post eller avslås, og uten et valg stopper
  // sendingen og sier hvilke krav som mangler), punkt 70 og designdelen («avslår», ikke
  // «avvises»), og U-19 i BF-06 (én post per kravpost og per sak for fristen).
  it('EO-U49 punkt 69 og 70: et krav uten post stopper brevet og står i det som mangler; avslått står det i brevkontrollen, og kommandoen har posten og avslaget', async () => {
    const saken = koeSak('koe-a', { vederlag: true, frist: true });
    const { send: sendt, onsendt } = aapne(saken);
    await fyllUt();
    // U-19: én post for kravposten og én for fristen når saken legges til.
    expect(screen.getByRole('button', { name: 'Fyll ut V1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fyll ut F1' })).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut V1' }));
    await fireEvent.input(screen.getByLabelText(/^Beløp/), { target: { value: '100000' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut F1' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Fjern posten' }));

    await seBrevet();
    const liste = await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(
      within(liste).getByText(
        'Velg en post for kravet om fristforlengelse i KOE-18, eller avslå det.'
      )
    ).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /kontrollert brevet/ })).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Svar på KOE-18 Fristforlengelse' }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Avslå kravet/ }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await seBrevet();
    await screen.findByRole('checkbox', { name: /kontrollert brevet/ });
    expect(
      screen.getByText('Endringsordren avslår kravet om fristforlengelse i KOE-18.')
    ).toBeTruthy();
    // Punkt 69 og 70: et krav står ikke uten svar etter sendingen.
    expect(screen.queryByText(/Saken lukkes likevel/)).toBeNull();
    await send();
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith(EO_SAK));

    const kommando = sendt.mock.calls[0][0].kommando;
    expect(kommando.poster).toEqual([
      {
        spor: 'vederlag',
        gjelder: [expect.any(String)],
        oppgjoersform: 'tilbud',
        beloep: 100000,
      },
    ]);
    expect(kommando.avslag).toEqual([{ gjelder: expect.any(String) }]);
    const prøvd = provdAvKjernen(kommando, saken);
    expect(prøvd.godtatt, JSON.stringify(prøvd)).toBe(true);
  });

  // Kilde: system.md, «En post i panelet åpner posten og flytter fokus til første felt», og
  // «Ferdig» som åpner neste som ikke er fylt ut, som i `Postliste` (#2862).
  it('«Svar» setter fokus på første svarvalg, og «Ferdig» åpner neste krav uten post og uten avslag', async () => {
    const a = koeSak('koe-a', { frist: true });
    const b = koeSak('koe-b', { sakskode: KOE_19, frist: true });
    aapne(a, b);
    await fyllUt('KOE-18', 'KOE-19');
    for (let i = 0; i < 2; i++) {
      await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut F1' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Fjern posten' }));
    }

    await fireEvent.click(screen.getByRole('button', { name: 'Svar på KOE-18 Fristforlengelse' }));
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('radio', { name: /^Gi kravet en egen post/ })
      )
    );
    await fireEvent.click(screen.getByRole('radio', { name: /^Avslå kravet/ }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));

    await vi.waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 4, name: /KOE-19 Fristforlengelse/ })
      ).toBeTruthy()
    );
    expect(screen.queryByRole('heading', { level: 4, name: /KOE-18/ })).toBeNull();
  });

  // Kilde: EO-U49 punkt 69 (avslaget er byggherrens svar på kravet) og system.md («En post i
  // panelet åpner posten … som «Endre»»).
  it('et avslått krav som åpnes fra panelet, står med «Avslå kravet» valgt', async () => {
    aapne(koeSak('koe-a', { frist: true }), koeSak('koe-b', { sakskode: KOE_19, frist: true }));
    await fyllUt('KOE-18', 'KOE-19');
    for (let i = 0; i < 2; i++) {
      await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut F1' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Fjern posten' }));
    }
    await fireEvent.click(screen.getByRole('button', { name: 'Svar på KOE-18 Fristforlengelse' }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Avslå kravet/ }));
    // «Ferdig» åpner KOE-19, så valget i skjemaet gjelder nå det kravet.
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await screen.findByRole('heading', { level: 4, name: /KOE-19 Fristforlengelse/ });

    await fireEvent.click(screen.getByRole('link', { name: /KOE-18 Fristforlengelse/ }));
    await vi.waitFor(() =>
      expect(
        (screen.getByRole('radio', { name: /^Avslå kravet/ }) as HTMLInputElement).checked
      ).toBe(true)
    );
  });

  // Kilde: MM-U32 (det som mangler, med lenke til feltet).
  it('når saken fjernes, forsvinner det som manglet i postene dens fra oppsummeringen', async () => {
    aapne(koeSak('koe-a', { vederlag: true }));
    await fyllUt();
    await seBrevet();
    const liste = await screen.findByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(within(liste).getByText(/V1/)).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Fjern KOE-18' }));
    expect(screen.queryByText(/V1/)).toBeNull();
  });

  // Kilde: oppdragsgiver 19.12 i #3143 (punkt 3 og 4 i svaret på skjermbildene).
  it('en post som ikke er fylt ut, har «Fyll ut», den åpne posten lenker til kravet i saken, og en utfylt post har «Endre»', async () => {
    aapne(koeSak('koe-a', { vederlag: true }));
    await fyllUt();
    expect(screen.queryByRole('button', { name: 'Endre V1' })).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut V1' }));
    const lenken = screen.getByRole('link', { name: /^Kravet i KOE-18/ });
    expect(lenken.textContent).toBe('Kravet i KOE-18 (åpnes i ny fane)');
    expect(lenken.getAttribute('href')).toBe('/p/koe-a?spor=vederlag');
    expect(lenken.getAttribute('target')).toBe('_blank');
    await fireEvent.input(screen.getByLabelText(/^Beløp/), { target: { value: '100000' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));

    expect(screen.getByRole('button', { name: 'Endre V1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Fyll ut V1' })).toBeNull();
  });

  // Kilde: EO-U49 punkt 23 (et utsagn kan gjelde kravene i flere saker, og et krav inngår i én
  // post) og `#samling` i skissen versjon 12 (posten kravet sto i, fjernes).
  it('EO-U49 punkt 23: fristkravene i to saker samles i F1, F2 fjernes, og kommandoen har én post om fristen for begge kravene', async () => {
    const a = koeSak('koe-a', { frist: true });
    const b = koeSak('koe-b', { sakskode: KOE_19, frist: true });
    const { send: sendt, onsendt } = aapne(a, b);
    await fyllUt('KOE-18', 'KOE-19');
    expect(screen.getByRole('button', { name: 'Fyll ut F2' })).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut F1' }));
    await fireEvent.click(screen.getByRole('checkbox', { name: /^KOE-19 Fristforlengelse/ }));
    expect(screen.getByLabelText(/Antall dager fristen forlenges for kravene samlet/)).toBeTruthy();
    await fireEvent.input(screen.getByLabelText(/Antall dager/), { target: { value: '12' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    expect(screen.queryByRole('button', { name: 'Fyll ut F2' })).toBeNull();

    await seBrevet();
    await screen.findByRole('checkbox', { name: /kontrollert brevet/ });
    await send();
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith(EO_SAK));
    const kommando = sendt.mock.calls[0][0].kommando;
    expect(kommando.poster).toEqual([
      {
        spor: 'frist',
        gjelder: [expect.any(String), expect.any(String)],
        frister: [{ navn: 'Sluttfristen', dager: 12 }],
      },
    ]);
    const prøvd = provdAvKjernen(kommando, a, b);
    expect(prøvd.godtatt, JSON.stringify(prøvd)).toBe(true);
  });

  // Kilde: EO-U43 (en post kan gjøres opp etter justerte enhetspriser etter punkt 34.3.2), med
  // valgene i kravskjemaet (`Oppgjoersfelt`).
  it('EO-U43: en post med justerte enhetspriser krever valget av enhetsprisene, og kommandoen har oppgjørsformen og justeringen', async () => {
    const saken = koeSak('koe-a', { vederlag: true });
    const { send: sendt, onsendt } = aapne(saken);
    await fyllUt();
    await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut V1' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Enhetspriser' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    expect(
      screen.getByText('Velg om enhetsprisene i V1 er kontraktens eller justerte.')
    ).toBeTruthy();
    await fireEvent.click(screen.getByRole('radio', { name: 'Justerte' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));

    await seBrevet();
    await screen.findByRole('checkbox', { name: /kontrollert brevet/ });
    await send();
    await vi.waitFor(() => expect(onsendt).toHaveBeenCalledWith(EO_SAK));
    const kommando = sendt.mock.calls[0][0].kommando;
    expect(kommando.poster).toEqual([
      {
        spor: 'vederlag',
        gjelder: [expect.any(String)],
        oppgjoersform: 'enhetspriser',
        justert: true,
      },
    ]);
    const prøvd = provdAvKjernen(kommando, saken);
    expect(prøvd.godtatt, JSON.stringify(prøvd)).toBe(true);
  });

  // Kilde: EO-U49 punkt 19 (EO-U47): en sak om svikt kan tas med uten post, med den faste teksten.
  it('en sak med en kravpost for rigg og drift kan ikke legges til, og grunnen står i skjemaet før brevet lages', async () => {
    const s = sak(undefined, KOE_18);
    s.send('TE', PAABEROPELSE);
    s.send(
      'TE',
      vederlagskrav([
        { beskrivelse: 'Rigg', saerskilt: 'rigg_og_drift', beloep: 200000, pns: '1.2' },
      ])
    );
    aapne({ ...koeSak('koe-a'), versjon: s.journal.length, journal: s.journal });
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til sak' }));
    await fireEvent.click(screen.getByRole('button', { name: /KOE-18/ }));
    expect(
      await screen.findByText(/har en kravpost for rigg og drift i forlenget byggetid/)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Fjern KOE-18' })).toBeNull();
  });

  it('EO-U49 punkt 19: en KOE-sak om svikt uten krav tas med, brevet har den faste teksten, og brevkontrollen åpnes', async () => {
    aapne(
      koeSak('koe-b', {
        innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
      })
    );
    await fyllUt();
    await fireEvent.click(screen.getByRole('radio', { name: 'Ja' }));
    await seBrevet();
    await screen.findByRole('checkbox', { name: /kontrollert brevet/ });
    expect(
      screen.getByText(
        /Endringsordren innebærer ikke at byggherren mener forholdet er en endring\./
      )
    ).toBeTruthy();
  });

  // EO-U80 og EO-U86, og advarselen oppdragsgiver ba om 1.1.2027 (#3639).
  it.each([
    [
      'godkjent',
      false,
      false,
      'I KOE-18 har byggherren en innsigelse etter punkt 32.2. Endringsordren sier at byggherren er enig i forholdet.',
    ],
    [
      'godkjent',
      false,
      true,
      'I KOE-18 har byggherren en innsigelse etter punkt 32.2. Svaret på kravet om vederlagsjustering gjelder bare hvis forholdet gir grunnlag for kravet. Endringsordren sier at byggherren er enig i forholdet. Da faller vilkåret bort.',
    ],
    [
      'avslaatt',
      true,
      false,
      'I KOE-18 har byggherren avslått forholdet. Endringsordren sier at byggherren er enig i forholdet.',
    ],
    ['godkjent', true, false, null],
  ])(
    'skjemaet sier at endringsordren er et nytt svar når byggherren har svart «%s» (varslet i tide: %s, betinget sammenfall: %s)',
    async (resultat, iTide, betinget, melding) => {
      aapne(koeSak('koe-18', { vederlag: betinget, svaret: { resultat, iTide } }));
      await leggTil('KOE-18');
      if (melding) expect(screen.queryByText(melding)).not.toBeNull();
      else expect(screen.queryByText(/enig i forholdet/)).toBeNull();
      await fireEvent.click(screen.getByRole('button', { name: 'Fjern KOE-18' }));
      expect(screen.queryByText(/enig i forholdet/)).toBeNull();
    }
  );

  it('har svarene på begge kravene vilkåret, nevner skjemaet begge', () => {
    expect(
      ENDRINGSORDREN.nyttSvar('KOE-18', { svaret: 'avslag', betinget: ['vederlag', 'frist'] })
    ).toBe(
      'I KOE-18 har byggherren avslått forholdet. Svarene på kravene om vederlagsjustering og fristforlengelse gjelder bare hvis forholdet gir grunnlag for dem. Endringsordren sier at byggherren er enig i forholdet. Da faller vilkåret bort.'
    );
  });

  // OV-U115 punkt 25: en kravpost som venter på tilbud, er ikke med i enigheten.
  it.each([
    [['P1'], true],
    [['P1', 'P2'], false],
  ])(
    'skjemaet nevner vilkåret for svaret når %j venter på tilbud og P1 og P2 er krevd: %s',
    async (venterPaaTilbud, nevnt) => {
      aapne(
        koeSak('koe-18', {
          vederlag: [
            { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' },
            nevnt
              ? fastSum('Betong', 100000)
              : { beskrivelse: 'Betong', oppgjoersform: 'regningsarbeid' },
          ],
          svaret: { resultat: 'godkjent', iTide: false },
          venterPaaTilbud,
        })
      );
      await leggTil('KOE-18');
      expect(
        screen.getByText(/Endringsordren sier at byggherren er enig i forholdet\./)
      ).toBeTruthy();
      expect(screen.queryAllByText(/Da faller vilkåret bort\./)).toHaveLength(nevnt ? 1 : 0);
    }
  );

  // MM-U2: kjernen sier ikke hva forholdet er i en sak den ikke forstår.
  it.each([
    ['en sak om svikt', 'svikt', true],
    ['en sak om en endring', 'endring', false],
    ['ingen annen sak', null, false],
  ])(
    'en sak kjernen ikke forstår, teller ikke med når skjemaet har den sammen med %s, og brevet lages ikke',
    async (_, kategori, spoerres) => {
      const ukjent = koeSak('koe-c', { sakskode: KOE_19 });
      ukjent.journal.push({
        ...ukjent.journal.at(-1)!,
        event_id: crypto.randomUUID(),
        event_type: 'ukjent_type',
        versjon: ukjent.journal.length + 1,
      });
      const andre = kategori
        ? [
            koeSak(
              'koe-b',
              kategori === 'svikt'
                ? {
                    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
                  }
                : {}
            ),
          ]
        : [];
      aapne(...andre, ukjent);
      await fyllUt(...andre.map(() => 'KOE-18'), 'KOE-19');
      const gruppen = screen.queryByRole('group', { name: /Pålegger endringsordren/ });
      expect(gruppen !== null).toBe(spoerres);
      if (spoerres) await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
      await seBrevet();
      expect(
        (await screen.findAllByText(/Sak KOE-19 har hendelser denne versjonen ikke kan tolke/))
          .length
      ).toBeGreaterThan(0);
      expect(screen.queryByRole('checkbox', { name: /kontrollert brevet/ })).toBeNull();
    }
  );

  it('EO-U71: gjelder ingen av sakene en endring, må byggherren svare på om endringsordren pålegger en, og nei gir brevet uten pålegg', async () => {
    const svikt = koeSak('koe-b', {
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    const { send } = aapne(svikt);
    expect(screen.queryByRole('group', { name: /Pålegger endringsordren/ })).toBeNull();
    await fyllUt();
    for (const navn of ['Ja', 'Nei'])
      expect(screen.getByRole<HTMLInputElement>('radio', { name: navn }).checked).toBe(false);
    await seBrevet();
    await fireEvent.click(
      await screen.findByRole('link', {
        name: 'Svar på om endringsordren også pålegger en endring.',
      })
    );
    const spoersmaalet = screen.getByRole('group', { name: /Pålegger endringsordren/ });
    expect(document.activeElement).toBe(spoersmaalet);
    expect(spoersmaalet.dataset.fraLista).toBe('');

    await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
    expect(screen.getByLabelText('Byggherrens beskrivelse')).toBeTruthy();
    expect(screen.queryByText('pkt.')).toBeNull();
    await seBrevet();
    await fireEvent.click(await screen.findByRole('checkbox', { name: /kontrollert brevet/ }));
    expect(screen.queryByText(/Byggherren pålegger/)).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: /Send til totalentreprenøren/ }));
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    const { kommando } = send.mock.calls[0][0];
    expect(kommando).toMatchObject({ paalegger_endring: false });
    expect(provdAvKjernen(kommando, svikt)).toMatchObject({ godtatt: true });
  });

  /** KOE-18, som krever 200 000 kr og bestrider EO-1 på 150 000 kr, og EO-1 (bevis-saken F-3699-1). */
  async function bestridelsen(paalegg: boolean): Promise<SakIProsjektet[]> {
    const forloep = MAALMODELL.forlop.find((f) => f.id === 'F-3699-1')!;
    const baner = forloep.saker!.map(({ kode, tittel }) => {
      const sakskode = sakskodeFra(kode);
      return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
    });
    const steg = forloep.steg
      .slice(0, 5)
      .map((s) => (s.sak === 'EO-1' ? { ...s, paalegger_endring: paalegg } : s));
    await kjoer({ ...forloep, steg, kontroller: [] }, minnebane(), { saker: baner });
    return Promise.all(
      ['KOE-18', 'EO-1'].map(async (kode) => {
        const i = forloep.saker!.findIndex((s) => s.kode === kode);
        const journal = await baner[i].journal();
        const sakskode = sakskodeFra(kode);
        const { tittel } = forloep.saker![i];
        return { sakId: journal[0].sak_id, tittel, sakskode, versjon: journal.length, journal };
      })
    );
  }
  const fyllUtPosten = async () => {
    await fireEvent.click(screen.getByRole('button', { name: 'Fyll ut V1' }));
    await fireEvent.input(screen.getByLabelText('Beløp'), { target: { value: '180000' } });
  };

  it('EO-U87: for en sak som bestrider en endringsordre uten pålegg, svarer byggherren på om den nye pålegger en endring, og brevet sier at forholdet ikke er en endring', async () => {
    const [koe, eo] = await bestridelsen(false);
    const { send: sendt } = aapne(koe, eo);
    await fyllUt();
    await fyllUtPosten();
    await seBrevet();
    expect(
      await screen.findByRole('link', {
        name: 'Svar på om endringsordren også pålegger en endring.',
      })
    ).toBeTruthy();
    await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
    await seBrevet();
    await vi.waitFor(() =>
      expect(
        screen.queryByText(
          /påberoper totalentreprenøren endringsordre EO-1\. .*Endringsordren innebærer ikke at byggherren mener forholdet er en endring\./
        )
      ).not.toBeNull()
    );
    expect(screen.queryByText(/Byggherren pålegger totalentreprenøren/)).toBeNull();
    await send();
    await vi.waitFor(() => expect(sendt).toHaveBeenCalledTimes(1));
    expect(sendt.mock.calls[0][0].kommando).toMatchObject({ paalegger_endring: false });
  });

  it('EO-U87: hadde endringsordren saken bestrider, et pålegg, spør ikke skjemaet, og brevet har pålegget', async () => {
    const [koe, eo] = await bestridelsen(true);
    aapne(koe, eo);
    await fyllUt();
    await fyllUtPosten();
    expect(screen.queryByRole('group', { name: /Pålegger endringsordren/ })).toBeNull();
    await seBrevet();
    await vi.waitFor(() =>
      expect(screen.queryByText(/Byggherren pålegger totalentreprenøren/)).not.toBeNull()
    );
    expect(screen.getByText(/Posten erstatter V1 i endringsordre EO-1/)).toBeTruthy();
  });

  it('MM-U32: svaret om pålegget fjerner ikke at beskrivelsen mangler', async () => {
    aapne(
      koeSak('koe-b', {
        innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
      })
    );
    await leggTil('KOE-18');
    await seBrevet();
    expect(await screen.findByRole('link', { name: 'Beskriv endringen.' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
    expect(screen.getByRole('link', { name: 'Beskriv det endringsordren gjelder.' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Svar på om/ })).toBeNull();
  });

  it('EO-U71: spørsmålet og svaret forsvinner når en sak om en endring legges til', async () => {
    aapne(
      koeSak('koe-b', {
        innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
      }),
      koeSak('koe-c', { sakskode: KOE_19 })
    );
    await leggTil('KOE-18');
    await fireEvent.click(screen.getByRole('radio', { name: 'Nei' }));
    await leggTil('KOE-19');
    expect(screen.queryByRole('radio', { name: 'Nei' })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Fjern KOE-19' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Nei' }).checked).toBe(false);
  });
});

describe('postene i kommandoen fra skjemaet for endringsordren (#3000)', () => {
  const fristsak = (frist: Record<string, unknown>): KoeISkjemaet => ({
    sakId: 'koe-a',
    tittel: 'Endret fundamentering',
    sakskode: KOE_18,
    versjon: 3,
    journal: [],
    kravene: [
      {
        noekkel: 'fristkravet',
        sakId: 'koe-a',
        gjelder: 'fristkravet',
        spor: 'frist',
        frister: [
          {
            noekkel: 'f',
            betegnelse: 'F4 Ferdigstillelse',
            krevd: 10,
            navn: 'Ferdigstillelse',
            ...frist,
          },
        ],
        enighet: null,
      },
    ],
  });

  // Kilde: `POSTFRIST_I_KOMMANDOEN` i kjernen: en registrert frist har bare ID-en og dagene, og
  // kjernen fyller inn nummeret og navnet fra fristtabellen (EO-U49 punkt 21, KA-U79).
  it('EO-U49 punkt 21: en registrert frist står med ID-en og dagene, og en frist som ikke er registrert, med nummeret og navnet', () => {
    const post = { id: 'p', spor: 'frist' as const, kravene: ['fristkravet'], dager: { f: '8' } };
    const registrert = postkommandoene({ poster: [post], avslag: [] }, [
      fristsak({ frist_id: 4, nummer: 'F4' }),
    ]);
    expect(registrert.poster[0]).toEqual({
      spor: 'frist',
      gjelder: ['fristkravet'],
      frister: [{ frist_id: 4, dager: 8 }],
    });
    const angitt = postkommandoene({ poster: [post], avslag: [] }, [fristsak({ nummer: '7' })]);
    expect(angitt.poster[0]).toMatchObject({
      frister: [{ nummer: '7', navn: 'Ferdigstillelse', dager: 8 }],
    });
  });

  // Kilde: OV-U152: den særskilte vederlagsjusteringen kan stå i flere kravposter, og byggherren
  // svarer for hver av dem.
  it('OV-U152: to kravposter krevd særskilt står med hver sin betegnelse, og kjernen tar postene og avslaget', () => {
    const s = sak(undefined, KOE_18);
    s.send('TE', PAABEROPELSE);
    const saerskilt = (beskrivelse: string, beloep: number) => ({
      ...fastSum(beskrivelse, beloep),
      saerskilt: 'produktivitet',
    });
    s.send('TE', vederlagskrav([saerskilt('Betong', 120000), saerskilt('Armering', 80000)]));
    const lest: SakIProsjektet = {
      sakId: 'koe-a',
      tittel: 'Endret fundamentering',
      sakskode: KOE_18,
      versjon: s.journal.length,
      journal: s.journal.map((r) => ({ ...r, sak_id: 'koe-a' })),
    };
    const kravene = kraveneIKoeSaken(lest.sakId, lest.journal, 'sak KOE-18');
    if (!Array.isArray(kravene)) throw new Error(kravene.melding);
    const sakene: KoeISkjemaet[] = [{ ...lest, kravene }];
    expect(kravene.map((k) => kravtittel(k, sakene))).toEqual([
      'KOE-18 P1 · Betong',
      'KOE-18 P2 · Armering',
    ]);
    expect(kravomtale(kravene[1]!, sakene)).toBe('kravposten P2 i KOE-18');

    const { poster, avslag } = postkommandoene(
      {
        poster: [
          {
            id: 'p',
            spor: 'vederlag',
            kravene: [kravene[0]!.noekkel],
            form: 'tilbud',
            justert: null,
            beloep: '100 000',
            overslag: '',
          },
        ],
        avslag: [kravene[1]!.noekkel],
      },
      sakene
    );
    const brev = endringsordreMotNySak(
      {
        type: 'utstede_endringsordre',
        sakstittel: 'Flytting av teknisk rom',
        omfatter: [lest.sakId],
        beskrivelse: BESKRIVELSE,
        poster,
        avslag,
      },
      EO_SAK,
      MERKING,
      new Map([[lest.sakId, { journal: lest.journal, sakskode: lest.sakskode }]]),
      new Map()
    );
    expect(brev).not.toHaveProperty('avvisning');
  });

  // Kilde: `VEDERLAG_I_POSTEN.overslag` i kjernen godtar bare et overslag over 0 kr (punkt 24).
  it('punkt 24: et overslag på 0 kr står i det som mangler i posten, og et tomt overslag gjør det ikke', () => {
    const post = (overslag: string) => ({
      id: 'p',
      spor: 'vederlag' as const,
      kravene: [],
      form: 'regningsarbeid' as const,
      justert: null,
      beloep: '',
      overslag,
    });
    expect(postfeil(post('0'), [], 'V1')).toEqual({
      felt: 'overslag',
      tekst: 'Overslaget i V1 må være over 0 kr. La feltet stå tomt uten overslag.',
    });
    expect(postfeil(post(''), [], 'V1')).toBeNull();
    expect(postfeil(post('120 000'), [], 'V1')).toBeNull();
  });
});
