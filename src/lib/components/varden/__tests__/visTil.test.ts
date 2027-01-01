/**
 * «Vis til» ved byggherrens tidligere svar (VS-U178 og VS-U180). Forløpene F1, F2 og F6 er fra
 * issue #3659, kommentaren 8254164799.
 */
import '@testing-library/jest-dom/vitest';
import type { Component } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { randomUUID } from 'node:crypto';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { fristkrav, forSent } from '#kjerne/tester/innsigelsestilfeller.ts';
import { medFristen, medFristrad, sak, svar, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  DELVIS,
  dokument,
  dokumentvarslet,
  FAST,
  paaberopt,
  postene,
  REGNING,
  svarVederlag,
  svikt,
  tekst,
  type Sak,
} from '#kjerne/tester/omleggingsforloep.ts';
import type { Data } from '#kjerne/tester/brevsak.ts';
import { varsleneIBrevet } from '#lib/kjernesak/vederlagskrav.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristsvar from '../Fristsvar.svelte';
import KravetOgSvaret from '../KravetOgSvaret.svelte';
import KravetOgSvaretIFristen from '../KravetOgSvaretIFristen.svelte';
import PaaberopelsenOgSvaret from '../PaaberopelsenOgSvaret.svelte';
import Varselbrevsvar from '../Varselbrevsvar.svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';
import { kravetOgSvaretIFristen } from '../fristoversikt';
import { medSetningen, svarISkjemaet } from '../innsigelser';
import { brevene, brevinnholdene } from '../lesing';
import { henvisningssetningen, SVARHISTORIKK } from '../tekster';
import { kravetOgSvaret } from '../vederlagsoversikt';
import { historikkradene } from './svarhistorikken';
import { saken } from './skjemasak';

afterEach(cleanup);

const HOVEDVARSEL = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
const TAPT = { ...DELVIS, hvis_for_sent: 0 };
const INNSIGELSE = { hovedkrav_varslet_i_tide: false };
const ren = (t: string | null) => (t ?? '').replace(/\s+/g, ' ').trim();

async function skjemaet(s: Sak, Skjema: unknown, mer: (k: never) => object = () => ({})) {
  const kjernesak = await saken(s.journal, 'BH');
  const sendt: TilBrevkontrollen[] = [];
  render(Skjema as Component<Record<string, unknown>>, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
    ...mer(kjernesak as never),
  });
  return sendt;
}

/** Byggherrens svar på fristkravet: 10 dager, og 4 når spesifiseringen kom for sent. */
function svarPaaFristen(s: Sak, iTide: boolean, krevd: number, begrunnelse?: string) {
  const krav = s.u().spor.frist.gjeldendeKrav!;
  const ti = krevd === 10 ? 'godkjent' : 'delvis_godkjent';
  const resultat = iTide
    ? { resultat: ti, godkjent_dager: 10 }
    : { resultat: 'delvis_godkjent', godkjent_dager: 4 };
  s.send('BH', {
    type: 'brev',
    svar: [
      {
        ...svar(
          'frist',
          krav.id,
          medFristen({
            frist_varsel_ok: true,
            spesifisert_krav_ok: iTide,
            vilkar_oppfylt: true,
            dager: 10,
            ...(iTide ? {} : { dager_maatte_forstaa: 4 }),
          }),
          medFristrad(resultat, krav),
          null
        ),
        ...(begrunnelse && { utdypninger: { spesifisering: begrunnelse } }),
      },
    ],
  });
}

/** F1: innsigelse mot kravet om 10 dager og ingen mot 12, og så et krav om 14 dager. */
function f1() {
  const s = paaberopt();
  s.send('TE', fristkrav(10));
  svarPaaFristen(s, false, 10);
  s.send('TE', fristkrav(12));
  svarPaaFristen(s, true, 12, 'De to ekstra dagene følger av tegningene vi sendte 4. oktober.');
  s.send('TE', fristkrav(14));
  return s;
}
const SPESIFISERINGEN = { name: 'Ble kravet spesifisert uten ugrunnet opphold?' };
const velg = (gruppe: { name: string }, navn: string) =>
  fireEvent.click(within(screen.getByRole('group', gruppe)).getByRole('radio', { name: navn }));
const visTil = (rot: HTMLElement = document.body) =>
  within(rot).queryAllByRole('button', { name: /^Vis til/ });
const spesifiseringsfeltet = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: /^Begrunnelse, .*pesifisering/ });

describe('F1: tidligere svar om når dagene ble krevd (§ 33.6.1)', () => {
  it('viser datoen, brevet, standpunktet, kravet og begrunnelsen, uten at noe er satt inn', async () => {
    await skjemaet(f1(), Fristsvar);
    expect(historikkradene()).toEqual([
      ['4. oktober 2026 brev 3', 'For sent', 'Kravet i brev 2'],
      [
        '6. oktober 2026 brev 5',
        'Ingen innsigelse',
        'Kravet i brev 4',
        '«De to ekstra dagene følger av tegningene vi sendte 4. oktober.»',
      ],
    ]);
    // Brevet har ikke noe felt for begrunnelsen før byggherren har svart.
    expect(visTil()).toHaveLength(0);
    await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
    expect(visTil().map((x) => ren(x.textContent))).toEqual([
      'Vis til brev 3 i begrunnelsen',
      'Vis til brev 5 i begrunnelsen',
    ]);
    expect(spesifiseringsfeltet()).toHaveValue('');
    expect(spesifiseringsfeltet()).toHaveAccessibleDescription(
      'Vis til et tidligere brev eller begrunn et nytt standpunkt.'
    );
  });

  it('setter setningen inn én gang etter teksten som står, og byggherren kan endre den', async () => {
    await skjemaet(f1(), Fristsvar);
    await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
    const felt = spesifiseringsfeltet();
    await fireEvent.input(felt, { target: { value: 'Kravet kom tre uker etter pålegget. ' } });
    await fireEvent.click(visTil()[0]!);
    const ventet =
      'Kravet kom tre uker etter pålegget. ' +
      'Byggherren viser til innsigelsen i brev 3 av 4. oktober 2026 mot kravet i brev 2.';
    expect(felt).toHaveValue(ventet);
    expect(felt).toHaveFocus();
    await fireEvent.click(visTil()[0]!);
    expect(felt).toHaveValue(ventet);
    await fireEvent.click(visTil()[1]!);
    expect(felt).toHaveValue(
      `${ventet} Byggherren viser til svaret i brev 5 av 6. oktober 2026 på kravet i brev 4.`
    );
    await fireEvent.input(felt, { target: { value: 'Se brev 3.' } });
    expect(felt).toHaveValue('Se brev 3.');
  });

  describe('når svaret endres etter «Vis til»', () => {
    const SVARET = 'Byggherren viser til svaret i brev 3 av 4. oktober 2026 på kravet i brev 2.';
    const INNSIGELSEN =
      'Byggherren viser til innsigelsen i brev 3 av 4. oktober 2026 mot kravet i brev 2.';
    const medInnsatt = async () => {
      await skjemaet(f1(), Fristsvar);
      await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
      await fireEvent.click(visTil()[0]!);
      expect(spesifiseringsfeltet()).toHaveValue(INNSIGELSEN);
    };

    it('byttes ingenting uten et nytt trykk', async () => {
      await medInnsatt();
      await velg(SPESIFISERINGEN, 'Ja');
      expect(spesifiseringsfeltet()).toHaveValue(INNSIGELSEN);
    });

    it('bytter et nytt trykk den uendrede setningen, og resten av teksten står', async () => {
      await medInnsatt();
      await fireEvent.input(spesifiseringsfeltet(), {
        target: { value: `Foran. ${INNSIGELSEN} Etter.` },
      });
      await velg(SPESIFISERINGEN, 'Ja');
      await fireEvent.click(visTil()[0]!);
      expect(spesifiseringsfeltet()).toHaveValue(`Foran. ${SVARET} Etter.`);
      await velg(SPESIFISERINGEN, 'Nei, dagene begrenses');
      await fireEvent.click(visTil()[0]!);
      expect(spesifiseringsfeltet()).toHaveValue(`Foran. ${INNSIGELSEN} Etter.`);
    });

    it('røres ikke en setning byggherren har skrevet om', async () => {
      await medInnsatt();
      const omskrevet = INNSIGELSEN.replace('viser til', 'opprettholder ikke');
      await fireEvent.input(spesifiseringsfeltet(), { target: { value: omskrevet } });
      await velg(SPESIFISERINGEN, 'Ja');
      await fireEvent.click(visTil()[0]!);
      expect(spesifiseringsfeltet()).toHaveValue(`${omskrevet} ${SVARET}`);
    });
  });

  it('setningen står i brevet, og kommandoen har ikke noe annet om det tidligere svaret', async () => {
    const sendt = await skjemaet(f1(), Fristsvar);
    await velg({ name: 'Ble det varslet uten ugrunnet opphold?' }, 'Ja');
    await velg({ name: 'Er fremdriften hindret av forholdet?' }, 'Ja');
    await velg(SPESIFISERINGEN, 'Ja');
    await fireEvent.input(screen.getByLabelText('Godkjente dager'), { target: { value: '10' } });
    await fireEvent.click(visTil().find((x) => /brev 3/.test(ren(x.textContent)))!);
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(sendt).toHaveLength(1);
    const [nytt] = (sendt[0]!.kommando as { svar: Data[] }).svar;
    const setning = 'Byggherren viser til svaret i brev 3 av 4. oktober 2026 på kravet i brev 2.';
    expect(nytt!.utdypninger).toEqual({ spesifisering: setning });
    expect(JSON.stringify({ ...nytt, utdypninger: null })).not.toMatch(/brev 3|henvis/);
  });
});

describe('F6: tidligere svar om flere kravposter (§ 34.1.2)', () => {
  const f6 = () => {
    const s = svikt();
    s.send('TE', HOVEDVARSEL);
    const tak = { ...FAST, beskrivelse: 'Tak' };
    s.send('TE', vederlagskrav([FAST, tak]));
    const [p1, p2] = postene(s);
    svarVederlag(s, { P1: TAPT, P2: TAPT }, INNSIGELSE);
    svarVederlag(s, { P1: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' }, P2: TAPT }, INNSIGELSE);
    s.send('TE', { type: 'trekk', spor: 'vederlag' }, true);
    s.send('TE', vederlagskrav([{ ...tak, id: p2!.id }]));
    svarVederlag(s, { P2: TAPT }, INNSIGELSE);
    s.send(
      'TE',
      vederlagskrav([
        { ...FAST, id: p1!.id },
        { ...tak, id: p2!.id },
      ])
    );
    return s;
  };

  it('viser hvilke kravposter hvert svar gjaldt, og hvilken innsigelsen ikke gjaldt', async () => {
    await skjemaet(f6(), Vederlagssvar);
    const rader = historikkradene();
    expect(rader.map((x) => x.slice(1, 4))).toEqual([
      ['For sent', 'Kravet i brev 3, P1 og P2'],
      ['For sent', 'Kravet i brev 3, P2', 'Innsigelsen gjaldt ikke P1.'],
      ['For sent', 'Kravet i brev 7'],
    ]);
  });

  it('setningen sier hvilken kravpost innsigelsen gjaldt', () => {
    const setningene = svarISkjemaet(f6().u()).map((x) => henvisningssetningen(x, true));
    expect(setningene.map((x) => x.replace(/ av \d+\. oktober 2026/, ''))).toEqual([
      'Byggherren viser til innsigelsen i brev 4 mot kravet i brev 3 for P1 og P2.',
      'Byggherren viser til innsigelsen i brev 5 mot kravet i brev 3 for P2. Innsigelsen gjaldt ikke P1.',
      'Byggherren viser til innsigelsen i brev 8 mot kravet i brev 7.',
    ]);
  });

  it('uten innsigelse nå sier avgrensningen at innsigelsen sto i det tidligere svaret', () => {
    expect(henvisningssetningen(svarISkjemaet(f6().u())[1]!, false)).toMatch(
      /^Byggherren viser til svaret i brev 5 av .+ på kravet i brev 3 for P2\. Innsigelsen i svaret gjaldt ikke P1\.$/
    );
  });
});

describe('begrunnelsen for innsigelsen etter punkt 34.1.3', () => {
  const HOVED = { name: 'Har du en innsigelse mot varselet?' };
  const SAERSKILT = { name: /særskilt vederlagsjustering \(punkt.34\.1\.3\)/ } as never as {
    name: string;
  };
  /** Feltet har navnet brevet gir punktet, så ID-en skiller det fra feltet for kravposten. */
  const feltet = () =>
    document.querySelector<HTMLTextAreaElement>('textarea[id$="-begrunnelse-P1:34.1.3"]');
  const saken3413 = () => {
    const f = forSent('34.1.3');
    f.nyVersjon();
    return f.s as Sak;
  };
  const besvarResten = async () => {
    await velg(HOVED, 'Ingen innsigelse');
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Hele' }));
  };
  const seBrevet = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

  it('står også uten innsigelse når brevet har punktet, så teksten fra før byttet er synlig', async () => {
    const sendt = await skjemaet(saken3413(), Vederlagssvar);
    await besvarResten();
    await velg(SAERSKILT, 'Varselet kom for sent');
    await fireEvent.input(feltet()!, { target: { value: 'Skrevet før byttet.' } });
    await velg(SAERSKILT, 'Ingen innsigelse');
    expect(feltet()).toBeVisible();
    expect(feltet()).toHaveValue('Skrevet før byttet.');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(JSON.stringify(sendt[0]!.kommando)).toContain('Skrevet før byttet.');
  });

  it('har brevet ikke punktet, står ikke feltet, og teksten følger ikke med', async () => {
    // Uten en tidligere innsigelse er svaret «Ingen innsigelse» taust (MM-U60 punkt 7).
    const s = paaberopt();
    s.send('TE', vederlagskrav([{ ...FAST, saerskilt: 'produktivitet' }]));
    const sendt = await skjemaet(s, Vederlagssvar);
    await fireEvent.click(screen.getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Hele' }));
    const legg = screen.queryByRole('button', { name: /34\.1\.3/ });
    if (legg) await fireEvent.click(legg);
    await velg(SAERSKILT, 'Varselet kom for sent');
    await fireEvent.input(
      screen.getByLabelText(/hvis innsigelsen etter punkt.34\.1\.3 fører frem/),
      {
        target: { value: '1000' },
      }
    );
    await fireEvent.input(feltet()!, { target: { value: 'Skrevet før byttet.' } });
    await velg(SAERSKILT, 'Ingen innsigelse');
    expect(feltet()).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(JSON.stringify(sendt[0]!.kommando)).not.toContain('Skrevet før byttet.');
  });

  it('«Vis til» sier hvilken bestemmelse og kravpost svaret gjaldt', async () => {
    await skjemaet(saken3413(), Vederlagssvar);
    await besvarResten();
    await velg(SAERSKILT, 'Varselet kom for sent');
    const boks = feltet()!.closest('.varselet') as HTMLElement;
    await fireEvent.click(visTil(boks)[0]!);
    expect(feltet()!.value).toMatch(
      /^Byggherren viser til innsigelsen etter punkt 34\.1\.3 i brev \d av \d+\. oktober 2026 mot kravet i brev \d for P1 Nedsatt produktivitet\.$/
    );
  });
});

describe('varselet i et dokument har datoen det hadde da byggherren svarte (VS-U146 punkt 10 og 11, MM-U50)', () => {
  it('setningen har datoen totalentreprenøren oppga i kravet, som svarbrevet', () => {
    const s = paaberopt();
    const [a, b] = ['Transport', 'Bergkvalitet'].map((om) =>
      dokument(s, '34.3.3', '2026-10-01', om)
    );
    s.send(
      'TE',
      vederlagskrav([
        {
          beskrivelse: 'Graving',
          oppgjoersform: 'enhetspriser',
          justert: true,
          enhetspris: '100 kr per enhet',
          anslag: 150000,
          varsler: [{ ...a!, dato: '2026-09-28' }, b!].map((v) => ({ hjemmel: '34.3.3', ...v })),
        },
      ])
    );
    const svarbrev = svarVederlag(s, {
      P1: {
        aksepterer: true,
        godtar_justering: true,
        varslet_i_tide: false,
        mot_varslene: [a!.varsel],
      },
    });
    expect(ren(tekst(svarbrev)), 'kontrollsak').toContain('brev av 28. september 2026');
    const setningen = henvisningssetningen(svarISkjemaet(s.u())[0]!, true);
    expect(setningen).toMatch(
      /Innsigelsen gjaldt varselet i .*brev av 28\. september 2026 om «Transport»\.$/
    );
  });

  it('lista har datoen som var rettet før svaret', () => {
    const [x] = svarISkjemaet(dokumentvarslet(true).s.u());
    expect(ren(SVARHISTORIKK.linje(x!, true))).toContain('brev av 2. oktober 2026');
  });

  it('en retting etter svaret endrer ikke datoen', () => {
    const { s, d } = dokumentvarslet(false);
    s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-10-02' });
    const [x] = svarISkjemaet(s.u());
    expect(ren(SVARHISTORIKK.linje(x!, true))).toContain('brev av 1. oktober 2026');
  });
});

describe('to varsler i samme dokument eller brev', () => {
  const toVarsler = () => {
    const s = paaberopt();
    const rad = s.send('TE', {
      type: 'send_varsel',
      varsler: ['rigg_og_drift', 'produktivitet'].map((utgifter) => ({
        hjemmel: '34.1.3',
        utgifter,
        gjelder: 'Graving',
      })),
    });
    const ider = (rad.data.utsagn as { id: string }[]).map((x) => x.id);
    s.send('BH', {
      type: 'brev',
      svar: ider.map((id) => svar('vederlag', id, { varslet_i_tide: false }, {}, null)),
    });
    return { s, ider };
  };

  it('setningene skiller de to varslene etter 34.1.3', () => {
    const setningene = svarISkjemaet(toVarsler().s.u()).map((x) => henvisningssetningen(x, true));
    expect(setningene[0]).toMatch(/ mot varselet .*i brev 2 om rigg og drift .*«Graving»\.$/);
    expect(setningene[1]).toMatch(
      / mot varselet .*i brev 2 om nedsatt produktivitet .*«Graving»\.$/
    );
  });

  it('i svaret på flere varsler settes setningen inn bare ved varselet knappen står ved', async () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([REGNING]));
    svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: false } });
    s.send('TE', {
      type: 'send_varsel',
      varsler: ['Graving', 'Fjernvarme'].map((arbeid) => ({ hjemmel: '34.4', arbeid })),
    });
    const foerste = s.u().spor.vederlag.kravpostvarsler.at(-2)!.id;
    await skjemaet(s, Varselbrevsvar, (k: never) => {
      const kjernesak = k as Awaited<ReturnType<typeof saken>>;
      return { varslene: varsleneIBrevet(kjernesak.utledning!, kjernesak.tilbudte, foerste)! };
    });
    const [a, b] = screen
      .getAllByRole('heading', { name: /^\d\. Varselet/ })
      .map((x) => x.closest('section')!);
    for (const x of [a!, b!])
      await fireEvent.click(within(x).getByRole('radio', { name: 'Varselet kom for sent' }));
    await fireEvent.click(visTil(b!)[0]!);
    expect(within(b!).getByRole('textbox', { name: /^Begrunnelse/ })).toHaveValue(
      `Byggherren viser til innsigelsen etter punkt 34.4 i brev 3 av ${ren(historikkradene(b!)[0]![0]!).replace(/ brev.*/, '')} mot kravet i brev 2 for ${postene(s)[0]!.betegnelse} ${postene(s)[0]!.beskrivelse}.`
    );
    expect(within(a!).getByRole('textbox', { name: /^Begrunnelse/ })).toHaveValue('');
  });

  it('en innsigelse mot ett av to varsler i samme dokument sier punktet det står i', () => {
    const s = paaberopt();
    s.send('TE', {
      type: 'registrert_brev',
      innhold: ['Betong', 'Tak'].map((gjelder) => ({
        avsender: 'TE',
        art: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.1.3',
        gjelder,
      })),
      sendt: '2026-10-01',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    const rad = s.journal.at(-1)!;
    const varsler = (rad.data.innhold as { varsel_id: string }[]).map((x) => ({
      hjemmel: '34.1.3',
      varsel: x.varsel_id,
      dokument: rad.event_id,
      dato: '2026-10-01',
    }));
    s.send('TE', vederlagskrav([{ ...FAST, saerskilt: 'produktivitet', varsler }]));
    svarVederlag(s, {
      P1: {
        ...DELVIS,
        saerskilt_varslet_i_tide: false,
        saerskilt_mot_varslene: [varsler[1]!.varsel],
        begrenset_beloep: 1000,
      },
    });
    const [x] = svarISkjemaet(s.u());
    expect(henvisningssetningen(x!, true)).toMatch(
      /Innsigelsen gjaldt varselet i punkt 2 i .+ om .*«Tak»\.$/
    );
  });
});

it('en tekst uten setningen får den etter det som står, og ellers står teksten uendret', () => {
  expect(medSetningen('', 'B.')).toBe('B.');
  expect(medSetningen('A.\n', 'B.')).toBe('A. B.');
  expect(medSetningen('A. B. C.', 'B.')).toBe('A. B. C.');
  expect(medSetningen('A. b. C.', 'B.', 'b.')).toBe('A. B. C.');
});

describe('de tidligere svarene på saken', () => {
  const utfellingen = () => screen.getByRole('button', { name: /tidligere svar/ });

  it.each(['TE', 'BH'] as const)(
    'står bak en utfelling ved standpunktet i fristen, for %s',
    async (part) => {
      const s = f1();
      svarPaaFristen(s, false, 14);
      const u = (await saken(s.journal, part)).utledning!;
      const alle = brevene(u);
      render(KravetOgSvaretIFristen, {
        k: kravetOgSvaretIFristen(u, alle)!,
        u,
        alle,
        fristtabell: { datoer: [], sakslenke: null } as never,
      });
      const knapp = utfellingen();
      expect(ren(knapp.textContent)).toBe('2 tidligere svar etter punkt 33.6.1');
      expect(knapp).toHaveAttribute('aria-expanded', 'false');
      const innholdet = document.getElementById(knapp.getAttribute('aria-controls')!)!;
      expect(innholdet).not.toBeVisible();
      await fireEvent.click(knapp);
      expect(innholdet).toBeVisible();
      expect(within(innholdet).getAllByRole('listitem')).toHaveLength(2);
      expect(visTil()).toHaveLength(0);
      expect(knapp.closest('dl > div')).toHaveTextContent(/Spesifiseringen av kravet.*For sent/);
    }
  );

  it('står også når det nye kravet ikke er besvart', async () => {
    const u = (await saken(f1().journal, 'TE')).utledning!;
    const alle = brevene(u);
    render(KravetOgSvaretIFristen, {
      k: kravetOgSvaretIFristen(u, alle)!,
      u,
      alle,
      fristtabell: { datoer: [], sakslenke: null } as never,
    });
    expect(ren(utfellingen().textContent)).toBe('2 tidligere svar etter punkt 33.6.1');
  });

  it('i vederlaget viser utfellingen svarene før det gjeldende', async () => {
    const s = svikt();
    s.send('TE', HOVEDVARSEL);
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(s, { P1: TAPT }, INNSIGELSE);
    svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: true });
    const u = (await saken(s.journal, 'TE')).utledning!;
    const alle = brevene(u);
    render(KravetOgSvaret, { k: kravetOgSvaret(u, alle)!, u, alle });
    expect(ren(utfellingen().textContent)).toBe('1 tidligere svar etter punkt 34.1.2');
    expect(utfellingen().closest('dl > div')).toHaveTextContent('Ingen innsigelse');
  });

  it('i forholdet står svarene ved standpunktet om varselet', async () => {
    const s = sak();
    const { PAABEROPELSE } = await import('#kjerne/tester/brevsak.ts');
    const { forhold } = await import('#kjerne/tester/omleggingsforloep.ts');
    s.send('TE', PAABEROPELSE);
    for (const iTide of [false, true])
      forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: iTide });
    const u = (await saken(s.journal, 'TE')).utledning!;
    render(PaaberopelsenOgSvaret, {
      u,
      alle: brevene(u),
      innhold: brevinnholdene(u),
      sporvisning: null as never,
    });
    expect(ren(utfellingen().textContent)).toBe('1 tidligere svar etter punkt 32.2');
  });
});
