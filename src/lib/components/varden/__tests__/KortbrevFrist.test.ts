/**
 * Henvisning etter punkt 33.4 og retting av datoen, fra handling til gjenlesing.
 * VS-U163 punkt 2, VS-U146 punkt 10, 11 og 17 og MM-U50. Knappetekstene er arbeidsvalg.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { FRIST_FULLT, FRISTKRAV, svar, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { dokument, FAST, paaberopt, svikt } from '#kjerne/tester/omleggingsforloep.ts';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { kjentKravvarsel } from '#lib/kjernesak/vederlagskrav.ts';
import { brevene, brevITraaden } from '../lesing';
import { TIDSLINJE, TRAADEN } from '../tekster';
import { tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const visTilFrist = /^Vis til et varsel etter punkt\s33\.4/;
const visTilVederlag = /^Vis til et varsel etter punkt\s34\.1\.2/;
const rettDato = /^Rett datoen for varselet/;
const tredje = 'totalentreprenørens brev av 3. september 2026';
const henvisning =
  /Kravet om fristforlengelse i brev (?:K201-KOE-017-0)?2 av 4\. oktober 2026 ble også varslet i totalentreprenørens brev av 3\. september 2026 \(NS 8407 punkt 33\.4\)\./;
const retting =
  /varselet etter punkt 33\.4 i totalentreprenørens brev av 3\. september 2026 ble sendt 3\. september 2026\. Datoen er feil\. Varselet ble sendt 4\. september 2026\./;

function besvart(medHenvisning: boolean) {
  const s = paaberopt();
  const varsel = dokument(s, '33.4', '2026-09-03');
  s.send(
    'TE',
    medHenvisning
      ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [varsel] } }
      : FRISTKRAV
  );
  const krav = s.krav('frist');
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        krav,
        { ...FRIST_FULLT[0], frist_varsel_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      ),
    ],
  });
  const svaret = s.u().spor.frist.gjeldendeSvar!.id;
  return { s, varsel, krav, svaret };
}

function beggeSpor() {
  const sak = besvart(false);
  const vederlag = dokument(sak.s, '34.1.2', '2026-09-02');
  sak.s.send('TE', vederlagskrav([FAST]));
  return { ...sak, vederlag };
}

const knapp = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const seBrevet = () => knapp('Se brevet før sending');
async function send(vist: Awaited<ReturnType<typeof visSaken>>, navn: string) {
  await fireEvent.click(
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })
  );
  await knapp(navn);
  await waitFor(() => expect(vist.tilServeren).toHaveLength(1));
  return vist.tilServeren[0]!;
}

describe('to krav og to dokumenter i samme sak (VS-U163 punkt 2 og VS-U164)', () => {
  it('TE viser til varselet etter punkt 33.4 for de 20 dagene, uten å endre krav eller svar', async () => {
    const { s, varsel, krav, svaret } = beggeSpor();
    const vist = await visSaken(s.journal, 'TE', 'frist');
    expect(vist.kjernesak.handlinger).toContain('vise_til_varsel:frist');
    expect(screen.queryByRole('button', { name: visTilVederlag })).toBeNull();
    await knapp(visTilFrist);
    await fireEvent.click(screen.getByRole('checkbox', { name: /3\. september 2026/ }));
    expect(tekst(document.body)).toContain('Kontroller datoene');
    await seBrevet();
    const brev = await screen.findByRole('article', {
      name: /^Henvisning til varselet etter punkt\s33\.4/,
    });
    expect(tekst(brev)).toMatch(henvisning);
    expect(tekst(brev)).not.toContain('34.1.2');
    const k = await send(vist, 'Send henvisningen til byggherren');
    expect(k).toMatchObject({ type: 'viser_til_varsel', spor: 'frist', til: [varsel] });
    s.send('TE', k);
    expect(s.krav('frist')).toBe(krav);
    expect(s.u().spor.frist.gjeldendeSvar?.id).toBe(svaret);
  });

  it('TE velger 2. september for punkt 34.1.2, mens dokumentet fra 3. september står uvalgt (VS-U146 punkt 8 og 9)', async () => {
    const { s, vederlag } = beggeSpor();
    const vist = await visSaken(s.journal, 'TE', 'vederlag');
    expect(screen.queryByRole('button', { name: visTilFrist })).toBeNull();
    await knapp(visTilVederlag);
    expect(screen.getByRole('checkbox', { name: /3\. september 2026/ })).not.toBeChecked();
    await fireEvent.click(screen.getByRole('checkbox', { name: /2\. september 2026/ }));
    await seBrevet();
    const brev = await screen.findByRole('article', {
      name: /^Henvisning til varselet etter punkt\s34\.1\.2/,
    });
    expect(tekst(brev)).toContain(
      'ble også varslet i totalentreprenørens brev av 2. september 2026 (NS 8407 punkt 34.1.2).'
    );
    expect(tekst(brev)).not.toContain('33.4');
    const k = await send(vist, 'Send henvisningen til byggherren');
    expect(k).toMatchObject({ type: 'viser_til_varsel', til: [vederlag] });
    expect(k).not.toHaveProperty('spor');
    s.send('TE', k);
    expect(brevene(s.u()).at(-1)?.spor).toEqual(['vederlag']);
  });
});

it('TE kan rette datoen til 4. september, men ikke til 5. oktober, dagen etter kravet (VS-U146 punkt 11 og 17)', async () => {
  const { s, varsel } = besvart(true);
  const vist = await visSaken(s.journal, 'TE', 'frist');
  expect(vist.kjernesak.handlinger).toContain('rette_varseldato:' + varsel.varsel);
  await knapp(rettDato);
  const skriv = (value: string) =>
    fireEvent.input(screen.getByLabelText('Ny dato for når varselet ble sendt'), {
      target: { value },
    });
  await skriv('2026-10-05');
  await seBrevet();
  expect(tekst(document.body)).toMatch(/Datoen er etter kravet i brev 2/i);
  expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  expect(vist.tilServeren).toHaveLength(0);
  await skriv('2026-09-04');
  expect(tekst(document.body)).toContain('Kontroller datoene');
  expect(tekst(document.body)).toMatch(/Svaret i brev 3 gjelder den gamle datoen/);
  await seBrevet();
  const brev = await screen.findByRole('article', {
    name: /^Retting av datoen for varselet etter punkt\s33\.4/,
  });
  expect(tekst(brev)).toMatch(retting);
  const k = await send(vist, 'Send rettingen til byggherren');
  expect(k).toMatchObject({
    type: 'retting_av_varseldato',
    varsel: varsel.varsel,
    til: '2026-09-04',
  });
  s.send('TE', k);
});

describe.each(['henvisning', 'retting'] as const)(
  'etter %s (VS-U146 punkt 11, VS-U163 punkt 2, MM-U50)',
  (art) => {
    const retter = art === 'retting';
    const tittel = retter
      ? 'Retting av datoen for varselet etter punkt 33.4'
      : 'Henvisning til varselet etter punkt 33.4';
    const medBrevet = () => {
      const sak = besvart(retter);
      const { s, varsel } = sak;
      s.send(
        'TE',
        retter
          ? { type: 'retting_av_varseldato', varsel: varsel.varsel, til: '2026-09-04' }
          : { type: 'viser_til_varsel', spor: 'frist', til: [varsel] }
      );
      return sak;
    };

    it('brev 4 står i fristen med punkt 33.4 i tråden og tidslinjen', () => {
      const { s } = medBrevet();
      const alle = brevene(s.u());
      const brev = alle.find((b) => b.nummer === 4)!;
      expect.soft(brev.spor).toEqual(['frist']);
      expect.soft(brevITraaden(alle, 'frist')).toContain(brev);
      expect(brevITraaden(alle, 'vederlag')).not.toContain(brev);
      expect(TIDSLINJE.hva(brev).replaceAll('\u00a0', ' ')).toContain(tittel);
      expect(TRAADEN.hva(brev).replaceAll('\u00a0', ' ')).toContain(tittel);
    });

    it.each(['TE', 'BH'] as const)(
      '%s leser brev 4 og det uendrede svaret i brev 3',
      async (part) => {
        const { s, svaret } = medBrevet();
        const vist = await visSaken(s.journal, part, 'frist');
        const traad = screen.getByRole('list', { name: /^Brevene,/ });
        expect(tekst(traad)).toContain(tittel);
        const les = async (navn: RegExp) => {
          await fireEvent.click(within(traad).getByRole('button', { name: navn }));
          return tekst(await screen.findByTestId('laast-tekst'));
        };
        expect(await les(/varselet etter punkt\s33\.4/i)).toMatch(retter ? retting : henvisning);
        const svarbrev = await les(/Svar på krav om fristforlengelse/);
        expect(svarbrev).toContain('20 dager');
        expect(svarbrev).toContain(
          retter
            ? `Byggherren gjør gjeldende at varselet i ${tredje} kom for sent.`
            : 'Byggherren gjør gjeldende at varselet i brev 2 av 4. oktober 2026 kom for sent.'
        );
        expect(svarbrev).not.toContain(retter ? '4. september 2026' : '3. september 2026');
        if (part === 'TE') {
          await knapp(/^Godta (svaret|avslaget)/);
          const k = await send(vist, 'Send til byggherren');
          expect(k).toMatchObject({ type: 'aksept', spor: 'frist', svar: svaret });
        } else {
          expect(screen.queryByRole('button', { name: visTilFrist })).toBeNull();
          expect(screen.queryByRole('button', { name: rettDato })).toBeNull();
        }
      }
    );
  }
);

it('viser feilen ved varseldatoen etter kravbrevet, og tillater en oppgitt dato samme dag', async () => {
  const s = paaberopt();
  s.send('TE', FRISTKRAV);
  dokument(s, '33.4', '2026-10-04');
  const vist = await visSaken(s.journal, 'TE', 'frist');
  await knapp(visTilFrist);
  const punkt = screen.getByRole('checkbox', { name: /4\. oktober 2026/ });
  await fireEvent.click(punkt);
  const felt = screen.getByLabelText('Datoen varselet ble sendt');
  await seBrevet();
  expect(felt).toHaveAttribute('aria-invalid', 'true');
  expect(felt).toHaveAccessibleDescription(/Datoen er etter kravet i brev 2/i);
  expect(punkt).not.toHaveAttribute('aria-invalid', 'true');
  expect(vist.tilServeren).toHaveLength(0);
  await fireEvent.input(felt, { target: { value: '2026-10-03' } });
  await seBrevet();
  expect(await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeVisible();
});

function likePunkter(medKilde = false) {
  const s = svikt();
  const p = { avsender: 'TE', art: 'varsel', hjemmel: '34.1.2', spor: 'vederlag' };
  const d = s.send('BH', {
    type: 'registrert_brev',
    ...SOM_BREV,
    sendt: '2026-09-03',
    innhold: [{ ...p, avsender: 'BH' }, p, p],
    dokumentasjon: [crypto.randomUUID()],
  });
  const valg = (d.data.innhold as { varsel_id: string }[]).map(({ varsel_id }) => ({
    varsel: varsel_id,
    dokument: d.event_id,
    dato: '2026-09-03',
  }));
  const a = valg[1]!;
  const b = valg[2]!;
  s.send('TE', vederlagskrav([FAST], { viser_til: [b] }));
  s.send(
    'TE',
    medKilde ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [b] } } : FRISTKRAV
  );
  return { s, a, b };
}

it('A3. Henvisningen bruker bare punkt 3 når TE velger det for fristkravet', async () => {
  const { s, b } = likePunkter();
  const vist = await visSaken(s.journal, 'TE', 'frist');
  await knapp(visTilFrist);
  expect(screen.getByRole('checkbox', { name: /punkt\s2 i /i })).not.toBeChecked();
  const valgt = screen.getByRole('checkbox', { name: /punkt\s3 i /i });
  expect(valgt).toHaveAccessibleName(/Varsel om vederlagsjustering/);
  expect(valgt).not.toBeChecked();
  await fireEvent.click(valgt);
  expect(screen.getByLabelText('Datoen varselet ble sendt')).toHaveAccessibleDescription(
    /punkt\s3 i /i
  );
  expect(screen.getByText(/^Fristforlengelsen er også varslet i punkt\s3 i /)).toBeVisible();
  await seBrevet();
  const brev = await screen.findByRole('article', {
    name: /^Henvisning til varselet etter punkt\s33\.4/,
  });
  expect(tekst(brev)).toContain('ble også varslet i punkt 3 i ');
  expect(tekst(brev)).not.toContain('punkt 2 i ');
  const k = await send(vist, 'Send henvisningen til byggherren');
  expect(k).toMatchObject({ type: 'viser_til_varsel', spor: 'frist', til: [b] });
});

it('A3. Rettingen av punkt 3 gjelder bare varselet etter 33.4, også når punkt 2 har samme dato', async () => {
  const { s, a, b } = likePunkter();
  const rad = s.send('TE', { type: 'viser_til_varsel', spor: 'frist', til: [a, b] });
  const [brev] = rad.data.utsagn as { til: { id: string }[] }[];
  const [x, y] = brev!.til;
  expect(y!.id).not.toBe(b.varsel);
  const vist = await visSaken(s.journal, 'TE', 'frist');
  expect(screen.getByRole('button', { name: /^Rett datoen .*33\.4.*punkt\s2\b/ })).toBeVisible();
  await knapp(/^Rett datoen .*33\.4.*punkt\s3\b/);
  expect(screen.getByText(/^Punkt\s3 i .*3\. september 2026/)).toBeVisible();
  await fireEvent.input(screen.getByLabelText('Ny dato for når varselet ble sendt'), {
    target: { value: '2026-09-04' },
  });
  await seBrevet();
  const rett = await screen.findByRole('article', {
    name: /^Retting av datoen for varselet etter punkt\s33\.4/,
  });
  expect(tekst(rett)).toContain('punkt 3 i ');
  expect(tekst(rett)).not.toContain('punkt 2 i ');
  const k = await send(vist, 'Send rettingen til byggherren');
  expect(k).toMatchObject({ type: 'retting_av_varseldato', varsel: y!.id, til: '2026-09-04' });
  s.send('TE', k);
  expect(kjentKravvarsel(s.u(), b.varsel)).toMatchObject({ hjemmel: '34.1.2', dato: b.dato });
  expect(kjentKravvarsel(s.u(), x!.id)).toMatchObject({ hjemmel: '33.4', dato: a.dato });
  expect(kjentKravvarsel(s.u(), y!.id)).toMatchObject({ hjemmel: '33.4', dato: '2026-09-04' });
});

it.each(['TE', 'BH'] as const)(
  'A3. %s ser punkt 3 med rettet dato og leser svaret med opprinnelig dato',
  async (part) => {
    const { s } = likePunkter(true);
    const krav = s.krav('frist');
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          krav,
          { ...FRIST_FULLT[0], frist_varsel_ok: false },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    const [v] = s.u().varsleneVedSvaret[s.u().spor.frist.gjeldendeSvar!.id]!;
    s.send('TE', { type: 'retting_av_varseldato', varsel: v!.varsel, til: '2026-09-04' });
    await visSaken(s.journal, part, 'frist');
    const tidslinje = screen.getByRole('region', { name: 'Varsler og datoer' });
    expect.soft(tekst(tidslinje)).toMatch(/punkt 3 i .*4\. september 2026/);
    expect(tekst(tidslinje)).not.toContain('punkt 2 i ');
    expect
      .soft(tekst(document.body))
      .toMatch(/Varselet etter pkt\. 33\.4, punkt 3 i .*3\. september 2026/);
    const traad = screen.getByRole('list', { name: /^Brevene,/ });
    for (const name of [
      /Svar på krav om fristforlengelse/,
      /Retting av datoen for varselet etter punkt\s33\.4/,
    ]) {
      await fireEvent.click(within(traad).getByRole('button', { name }));
      const brev = tekst(await screen.findByTestId('laast-tekst'));
      expect(brev).toMatch(/punkt 3 i .*3\. september 2026/);
      expect(brev).not.toContain('punkt 2 i ');
      expect(brev.includes('4. september 2026')).toBe(name.source.startsWith('Retting'));
    }
  }
);
