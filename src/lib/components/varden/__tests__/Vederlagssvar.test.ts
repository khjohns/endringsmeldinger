/**
 * Spørsmålet om varselet etter punkt 34.1.2 i byggherrens svar på vederlagskravet (#1842), med
 * kjernen i minnet. Kilden er OV-U15 og D-6 i BF-14. Svikt er kontrollsaken.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import { svar, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  paaberopt,
  FAST,
  FULLT,
  nyPaaberopelseEtterInnsigelsen,
  postene,
  REGNING,
  svarVederlag,
  toEnhetsprisvarsler,
  varsle,
} from '#kjerne/tester/omleggingsforloep.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  medVederlag,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Vederlagssvar from '#lib/components/varden/Vederlagssvar.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { UBESVART_FORHOLD } from '#lib/components/varden/tekster/svaret.ts';
import { tomPost, tomtSvar, vederlagssvaret } from '#lib/components/varden/kommandoer.ts';

const svikt = skrevet(
  skrevet([opprettet], 'TE', {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'grunnforhold',
      klar_over_forholdet: '2026-10-01',
    },
    utdypning: 'Leire der rapporten sa fjell.',
  }),
  'TE',
  {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 250000 }],
    },
    utdypning: 'Tilbudet gjelder pumpingen.',
  }
);

// Irregulær endring der byggherren har avslått forholdet, og totalentreprenøren så krever vederlag.
const avslaatt = skrevet(
  skrevet(medGrunnlag, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'forhold',
        gjelder: utledJournal(medGrunnlag, KJERNE).spor.forhold.gjeldendeKrav!.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
        resultat: {},
        utdypning: 'Svaret på forholdet.',
      },
    ],
  }),
  'TE',
  {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 250000 }],
    },
    utdypning: 'Tilbudet gjelder pelingen.',
  }
);

async function svarskjemaet(journal: Journalrad[], erstatter?: string) {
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
    ...(erstatter ? { valg: reaktiv({ ...tomtSvar(), erstatter }) } : {}),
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
const seBrevet = async () => {
  return fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
};
/** Spørsmålet om varselet etter punkt 34.1.2. */
const spoersmaalet = () => document.querySelector<HTMLElement>('fieldset[id$="-itide"]');
/** Spørsmålet om varselet etter punkt 34.3.3 eller 34.4 for kravposten. */
const omVarselet = (post: string) =>
  document.querySelector<HTMLElement>(`fieldset[id$="-varsel-${post}"]`)!;
const omSaerskiltVarsel = (post: string) =>
  document.querySelector<HTMLElement>(`fieldset[id$="-saerskilt-${post}"]`)!;
/** Svarene på spørsmålet om varselet (VS-U146 punkt 14). */
const FIRE_SVAR = ['Ingen innsigelse', 'Kom for sent', 'Mangler', 'Begge'];
const svarene = (gruppe: HTMLElement) =>
  within(gruppe)
    .getAllByRole('radio')
    .map((r) => r.closest('label')!.textContent!.trim());
const vurderingen = (sendt: { kommando: Record<string, unknown> }[]) =>
  (sendt[0]!.kommando as { svar: { vurderinger: Record<string, unknown> }[] }).svar[0]!.vurderinger;

afterEach(cleanup);

describe('varselet etter punkt 34.1.2 i byggherrens svar (#1842)', () => {
  it('ved endring etter punkt 34.1.1 spør skjemaet ikke om varselet, og brevet kan lages uten svaret (OV-U15, D-6)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    expect(spoersmaalet()).toBeNull();
    await godkjennHele();
    await seBrevet();
    expect(screen.queryByText('Svar på om du har en innsigelse mot varselet.')).toBeNull();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).not.toHaveProperty('hovedkrav_varslet_i_tide');
  });

  it('en tidligere innsigelse etter 34.1.2 krever et valg også ved endring (VS-U178)', async () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(s, { P1: FULLT }, { hovedkrav_varslet_i_tide: false });
    const sendt = await svarskjemaet(s.journal, s.u().spor.vederlag.gjeldendeSvar!.id);
    const gruppe = spoersmaalet()!;
    expect(gruppe).toHaveAccessibleDescription(/Brev 3 av .+: For sent\./);
    for (const x of within(gruppe).getAllByRole('radio')) expect(x).not.toBeChecked();
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Svar på om du har en innsigelse mot varselet.' })
    ).toBeInTheDocument();
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(sendt[0]!.kommando).toMatchObject({
      type: 'revisjon',
      svar: { vurderinger: { hovedkrav_varslet_i_tide: true } },
    });
  });

  it('ved svikt spør skjemaet om varselet, og svaret står i kommandoen (OV-U15, kontrollsak)', async () => {
    const sendt = await svarskjemaet(svikt);
    expect(spoersmaalet()).toBeInTheDocument();
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Svar på om du har en innsigelse mot varselet.' })
    ).toBeInTheDocument();
    await radio('Ingen innsigelse');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toMatchObject({ hovedkrav_varslet_i_tide: true });
  });

  it('ved svikt står «Ingen innsigelse» uten en innsigelse fra før ikke i brevet, og punktet om varselet har ikke noe felt for begrunnelsen (VS-U108, #2736)', async () => {
    await svarskjemaet(svikt);
    await radio('Ingen innsigelse');
    expect(screen.queryByRole('textbox', { name: /Varselet om vederlagsjustering/ })).toBeNull();
  });

  it('kontrollsak: ved svikt står «Varselet kom for sent» i brevet, og punktet om varselet får begrunnelse før beløpet er besvart (VS-U108, #2190)', async () => {
    await svarskjemaet(svikt);
    await radio('Varselet kom for sent');
    expect(
      screen.getByRole('textbox', { name: /Varselet om vederlagsjustering/ })
    ).toBeInTheDocument();
  });

  it('ved endring etter punkt 34.1.1 med forholdet avslått står avslaget fortsatt under «Gjelder hvis» i skjemaet (OV-U33, OV-U15)', async () => {
    await svarskjemaet(avslaatt);
    expect(spoersmaalet()).toBeNull();
    const gjelderHvis = document.querySelector('[id$="-form-P1-forutsetninger"]');
    expect(gjelderHvis?.textContent).toMatch(/avslaget av forholdet i brev 2/);
  });

  it.each([true, false])(
    'etter en ny påberopelse har skjemaet forbeholdet og ikke den gamle innsigelsen, nytt krav = %s (GR-U34 punkt 14, #3706)',
    async (nyttKrav) => {
      await svarskjemaet(nyPaaberopelseEtterInnsigelsen(nyttKrav).journal);
      expect(screen.getByText(UBESVART_FORHOLD.forbeholdet)).toBeVisible();
      expect(document.body).not.toHaveTextContent('punkt 32.2');
    }
  );
});

describe('det som mangler, er det kjernen sier er påkrevd og ubesvart (#2025)', () => {
  const manglene = () =>
    within(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }))
      .getAllByRole('link')
      .map((l) => l.textContent);

  it('uten noe besvart står varselet, oppgjørsformen og beløpet (punkt 34.1.2, 34.2.2 og KA-U66)', async () => {
    await svarskjemaet(svikt);
    await seBrevet();
    expect(manglene()).toEqual([
      'Svar på om du har en innsigelse mot varselet.',
      'Velg oppgjørsformen.',
      'Velg hvor mye av beløpet du godkjenner.',
    ]);
  });

  it('en delvis godkjenning uten beløpet ber om beløpet du godkjenner (KA-U42)', async () => {
    await svarskjemaet(svikt);
    await radio('Ingen innsigelse');
    await radio(/^Fast sum/);
    await radio('Deler');
    await seBrevet();
    expect(manglene()).toEqual(['Skriv beløpet du godkjenner.']);
  });

  it('beløpet du godkjenner får sifrene gruppert når feltet mister fokus, og leses som et gyldig beløp (#2708)', async () => {
    await svarskjemaet(svikt);
    await radio('Ingen innsigelse');
    await radio(/^Fast sum/);
    await radio('Deler');
    const felt = screen.getByLabelText('Beløpet du godkjenner') as HTMLInputElement;
    await fireEvent.input(felt, { target: { value: '75000' } });
    expect(felt.value).toBe('75000');
    await fireEvent.blur(felt);
    expect(felt.value).toBe('75\u00a0000');
    await fireEvent.input(felt, { target: { value: '75000,29' } });
    await fireEvent.blur(felt);
    expect(felt.value).toBe('75\u00a0000,29');
    await fireEvent.input(felt, { target: { value: '75000' } });
    await fireEvent.blur(felt);
    await seBrevet();
    expect(screen.queryByRole('group', { name: 'Dette mangler før brevet kan lages:' })).toBeNull();
    await waitFor(() =>
      expect(document.body.textContent!.replace(/\u00a0/g, ' ')).toContain('75 000 kr')
    );
  });

  it('et beløp som ikke kan leses, står som parten skrev det når feltet mister fokus (#2708, OV-U58)', async () => {
    await svarskjemaet(svikt);
    await radio('Ingen innsigelse');
    await radio(/^Fast sum/);
    await radio('Deler');
    const felt = screen.getByLabelText('Beløpet du godkjenner') as HTMLInputElement;
    await fireEvent.input(felt, { target: { value: '75000,125' } });
    await fireEvent.blur(felt);
    expect(felt.value).toBe('75000,125');
    // Over det et tall i JavaScript holder nøyaktig, ville grupperingen runde beløpet av.
    await fireEvent.input(felt, { target: { value: '12345678901234567' } });
    await fireEvent.blur(felt);
    expect(felt.value).toBe('12345678901234567');
  });

  const toKravposter = () =>
    skrevet(svikt.slice(0, -1), 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: 250000 },
          { beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep: 100000 },
        ],
      },
      utdypning: 'Tilbud om pumping og peling.',
    });

  it.each(['ubesvart', 'Ingen innsigelse'])(
    '«Ferdig» på en besvart kravpost åpner neste ubesvarte kravpost med varselet %s (#2862)',
    async (varsel) => {
      await svarskjemaet(toKravposter());
      if (varsel !== 'ubesvart') await radio(varsel);
      await godkjennHele();
      await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      const formen = screen.getByRole('group', { name: /oppgjørsform/i });
      expect(formen.closest('li')?.textContent).toMatch(/P2\s+Peling/);
      expect(formen).toBeVisible();
      expect(formen).toHaveFocus();
    }
  );

  it('P2 får fokus på «Endre» etter «Ferdig» og på avkrysningen når unntaket er åpent (#2862, #3631)', async () => {
    await svarskjemaet(toKravposter());
    await radio('Varselet kom for sent');
    await godkjennHele();
    const ferdig = screen.getByRole('button', { name: 'Ferdig' });
    ferdig.focus();
    await fireEvent.click(ferdig);
    const p2 = screen.getByRole('group', { name: /oppgjørsform/i }).closest('li')!;
    expect(p2.textContent).toMatch(/P2\s+Peling/);
    const endre = within(p2).getByRole('button', { name: 'Endre' });
    expect(endre).toBeVisible();
    expect(endre).toHaveFocus();

    await fireEvent.click(endre);
    expect(screen.getByLabelText(/^Beløpet du godkjenner hvis innsigelsen/)).toHaveFocus();
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Svar på P2' }));
    const unntak = screen.getByRole('checkbox', { name: /gjelder ikke kravposten/ });
    expect(unntak).toBeVisible();
    expect(unntak).toHaveFocus();
  });

  it('lenken til en lukket kravpost åpner den og fokuserer valggruppen (#2183)', async () => {
    await svarskjemaet(toKravposter());
    await seBrevet();
    const lenke = screen.getByRole('link', { name: /^P2: Velg oppgjørsformen/ });
    const id = lenke.getAttribute('href')!.slice(1);
    expect(document.getElementById(id)).toBeNull();
    await fireEvent.click(lenke);
    expect(document.getElementById(id)).toHaveFocus();
    // Ringen gjelder fokuset fra lista, ikke et klikk i gruppen (review av #2205).
    await vi.waitFor(() => expect(document.getElementById(id)).toHaveAttribute('data-fra-lista'));
    document.getElementById(id)!.blur();
    expect(document.getElementById(id)).not.toHaveAttribute('data-fra-lista');
  });
});

describe('vilkåret i punktene ved skjemaet (#2182, svar B 19.11)', () => {
  it('standpunktene etter innsigelsen om varselet begynner med vilkåret i klarspråk, uten lagnavnet fra brevet', async () => {
    await svarskjemaet(svikt);
    await radio('Varselet kom for sent');
    await godkjennHele();
    const punktene = screen.getByRole('region', { name: 'Punktene i brevet' });
    const linjer = [...punktene.querySelectorAll('.status')].map((p) =>
      [...p.children].map((c) => c.textContent!.replaceAll('\u00a0', ' '))
    );
    const vilkaaret =
      'Hvis innsigelsen om at varselet etter punkt 34.1.2 kom for sent ikke fører frem';
    expect(linjer.slice(0, 5)).toEqual([
      // Forbeholdet om forholdet som ikke er besvart (GR-U45).
      ['Står i brevet'],
      ['Du gjør gjeldende at varselet etter punkt 34.1.2 kom for sent'],
      // VS-U164: beløpet hvis innsigelsen fører frem, er 0 når byggherren ikke skriver noe annet.
      ['Kravet er tapt hvis innsigelsen fører frem'],
      [vilkaaret, 'Du godkjenner fast sum totalentreprenøren tilbyr'],
      // LV-U78: oppgjørsformen og beløpet står i samme punkt og lag, under ett vilkår.
      ['Vederlagsjustering: du godkjenner 250 000 kr av 250 000 kr'],
    ]);
    expect(punktene.textContent).not.toMatch(/Prinsipalt|Subsidiært/);
  });
});

describe('innsigelsen mot varselet for kravposten fra et tidligere svar (VS-U146 punkt 12 og 14, #2177, #2309)', () => {
  /**
   * Byggherren har gjort gjeldende i brev 3 at varselet for kravposten kom for sent, og
   * totalentreprenøren har sendt et nytt krav med samme kravpost. Kravet er varselet for posten.
   * Etter punkt 34.4 sier brev 3 at totalentreprenøren ikke varslet før arbeidet ble igangsatt, og
   * skjemaet sier det samme (LV-U109).
   */
  const etterInnsigelsen = (post: Record<string, unknown>, svaret: Record<string, unknown>) => {
    const krav = (foer: Record<string, unknown> = {}) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [{ ...foer, beskrivelse: 'Pumping', ...post }] },
      utdypning: 'Kravet.',
    });
    const medKrav = skrevet(medGrunnlag, 'TE', krav());
    const u = utledJournal(medKrav, KJERNE);
    const k = u.spor.vederlag.gjeldendeKrav!;
    const { id, varsler } = kravposterI(k)[0]!;
    const [{ hjemmel, id: varsel }] = varsler!;
    const vurderinger = { kravposter: [{ gjelder: id, ...svaret }] };
    const r = regnUtSvar(
      'vederlag',
      vurderinger,
      { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    const medSvaret = skrevet(medKrav, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: k.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger,
          resultat: { resultat: r.resultat, godkjent_beloep: r.godkjent_beloep },
        },
      ],
    });
    return skrevet(medSvaret, 'TE', krav({ id, varsler: [{ hjemmel, varsel }] }));
  };
  const regning = { oppgjoersform: 'regningsarbeid' };
  const justert = {
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  /** Den tidligere innsigelsen over spørsmålet om varselet for kravposten. */
  const tidligere = () =>
    document
      .querySelector('[id$="-varsel-P1-foer"]')
      ?.textContent.replace(/[^\S\u00a0]+/g, ' ')
      .trim();
  const valgene = () => within(omVarselet('P1')).getAllByRole('radio');
  const punktene = () =>
    screen.getByRole('region', { name: 'Punktene i brevet' }).textContent ?? '';
  const postvurderingen = (sendt: TilBrevkontrollen[]) =>
    (vurderingen(sendt).kravposter as Record<string, unknown>[])[0];

  it('etter punkt 34.4 viser skjemaet innsigelsen, og byggherren velger den på nytt (VS-U146 punkt 12)', async () => {
    const sendt = await svarskjemaet(
      etterInnsigelsen(regning, { aksepterer: true, varslet_i_tide: false })
    );
    expect(tidligere()).toContain(
      'Brev 3 av 16. oktober 2026: For sent. Kravet i brev 2, P1 Pumping.'
    );
    for (const x of valgene()) expect(x).not.toBeChecked();
    await radio(/^Regningsarbeid, krevd/);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    await radio('Varselet kom for sent');
    await seBrevet();
    expect(postvurderingen(sendt)).toMatchObject({ varslet_i_tide: false });
  });

  it('etter punkt 34.4 angir «Ingen innsigelse» det nye standpunktet (VS-U178)', async () => {
    const sendt = await svarskjemaet(
      etterInnsigelsen(regning, { aksepterer: true, varslet_i_tide: false })
    );
    await radio('Ingen innsigelse');
    expect(screen.queryByText(/^Du gir opp innsigelsen\./)).toBeNull();
    await radio(/^Regningsarbeid, krevd/);
    expect(punktene()).toMatch(/Du har ingen innsigelse mot varselet etter punkt.34\.4/);
    expect(punktene()).not.toMatch(/gir opp|frafalt|kom i tide/);
    await seBrevet();
    expect(postvurderingen(sendt)).toMatchObject({ varslet_i_tide: true });
  });

  it('kontrollsak: etter punkt 34.4 uten en innsigelse fra før gir «Ingen innsigelse» ikke opp noe', async () => {
    await svarskjemaet(etterInnsigelsen(regning, { aksepterer: true, varslet_i_tide: true }));
    expect(tidligere()).toBeUndefined();
    await radio('Ingen innsigelse');
    expect(screen.queryByText(/^Du gir opp innsigelsen/)).toBeNull();
  });

  it('tidligere svar om manglende varsel skilles fra nytt standpunkt (VS-U178)', async () => {
    await svarskjemaet(
      etterInnsigelsen(justert, {
        aksepterer: true,
        varslet_i_tide: false,
        mener_om_varselet: 'mangler',
        godtar_justering: true,
      })
    );
    await radio('Ingen innsigelse');
    await radio(/^Justerte enhetspriser, krevd/);
    expect
      .soft(tidligere())
      .toContain('Brev 3 av 16. oktober 2026: Mangler. Kravet i brev 2, P1 Pumping.');
    expect(punktene().replaceAll('\u00a0', ' ')).toContain(
      'Du har ingen innsigelse mot varselet etter punkt 34.3.3'
    );
  });

  it('etter punkt 34.3.3 står det tidligere svaret over spørsmålet, og «Ingen innsigelse» vises i panelet (VS-U178)', async () => {
    const sendt = await svarskjemaet(
      etterInnsigelsen(justert, {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
      })
    );
    expect(tidligere()).toContain(
      'Brev 3 av 16. oktober 2026: For sent. Kravet i brev 2, P1 Pumping.'
    );
    for (const x of valgene()) expect(x).not.toBeChecked();
    await radio('Ingen innsigelse');
    await radio(/^Justerte enhetspriser, krevd/);
    expect(punktene()).toContain('Du har ingen innsigelse mot varselet etter punkt\u00a034.3.3');
    expect(punktene()).not.toContain('kom i tide');
    await seBrevet();
    expect(postvurderingen(sendt)).toMatchObject({ varslet_i_tide: true });
  });

  it('TK-57: panelet nevner bare A når innsigelsen er avgrenset til A (VS-U178)', async () => {
    const { s, a } = toEnhetsprisvarsler(false);
    svarVederlag(s, {
      P1: { aksepterer: true, godtar_justering: true, varslet_i_tide: false },
    });
    const erstatter = s.u().spor.vederlag.gjeldendeSvar!.id;
    const sendt = await svarskjemaet(s.journal, erstatter);
    await radio(/^Justerte enhetspriser, krevd/);
    await radio('Varslene kom for sent');
    await fireEvent.click(screen.getByRole('checkbox', { name: /Transport/ }));
    expect(screen.getByRole('checkbox', { name: /Bergkvalitet/ })).not.toBeChecked();
    const panelet = screen.getByRole('region', { name: 'Punktene i brevet' });
    await seBrevet();
    expect(sendt[0]?.kommando).toMatchObject({
      type: 'revisjon',
      erstatter,
      svar: { vurderinger: { kravposter: [{ mot_varslene: [a.varsel] }] } },
    });
    expect(panelet).toHaveTextContent(/Du gjør gjeldende at varselet .*kom for sent .«Transport»/);
    expect(panelet).not.toHaveTextContent(/gir opp innsigelsen .*Transport/i);
    expect(panelet).not.toHaveTextContent(/Bergkvalitet|gir opp/i);
  });

  it('etter punkt 34.3.3 er et internt valg uten innsigelse ikke meddelt i et svar på kravet (MM-U60 punkt 7)', async () => {
    await svarskjemaet(
      etterInnsigelsen(justert, {
        aksepterer: true,
        varslet_i_tide: true,
        godtar_justering: true,
      })
    );
    expect(screen.queryByText('Byggherrens tidligere svar')).toBeNull();
    expect(tidligere()).toBeUndefined();
    expect(valgene()).toHaveLength(4);
    for (const x of valgene()) expect(x).not.toBeChecked();
  });
});

describe('innsigelsen mot varselet for en annen kravpost (VS-U146 punkt 12)', () => {
  const POSTEN = {
    '34.4': { oppgjoersform: 'regningsarbeid' },
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
  } as const;
  type Bestemmelsen = keyof typeof POSTEN;

  /** Byggherren har gjort innsigelsen gjeldende for P1 i brev 4, og P2 er ny med det samme varselet. */
  const medNyKravpost = (hjemmel: Bestemmelsen) => {
    const justering = hjemmel === '34.3.3' ? { godtar_justering: true } : {};
    const varslet = skrevet(medGrunnlag, 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel, arbeid: 'Graving og spunting' }],
    });
    const varsel = utledJournal(varslet, KJERNE).spor.vederlag.kravpostvarsler[0]!.id;
    const krav = (poster: { id?: string; beskrivelse: string }[]) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: poster.map((x) => ({
          ...x,
          ...POSTEN[hjemmel],
          varsler: [{ hjemmel, varsel }],
        })),
      },
      utdypning: 'Kravet.',
    });
    const medKrav = skrevet(varslet, 'TE', krav([{ beskrivelse: 'Graving' }]));
    const u = utledJournal(medKrav, KJERNE);
    const k = u.spor.vederlag.gjeldendeKrav!;
    const id = kravposterI(k)[0]!.id;
    const vurderinger = {
      kravposter: [{ gjelder: id, aksepterer: true, varslet_i_tide: false, ...justering }],
    };
    const { resultat, godkjent_beloep } = regnUtSvar(
      'vederlag',
      vurderinger,
      { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    const svaret = {
      spor: 'vederlag',
      gjelder: k.id,
      regelversjon: KJERNE.regler.versjon,
      vurderinger,
      resultat: { resultat, godkjent_beloep },
    };
    return skrevet(
      skrevet(medKrav, 'BH', { type: 'brev', svar: [svaret] }),
      'TE',
      krav([{ id, beskrivelse: 'Graving' }, { beskrivelse: 'Spunting' }])
    );
  };
  const aapneP2 = () => fireEvent.click(screen.getByRole('button', { name: /^Svar på P2/ }));

  it('TK-57: P2 har ingen innsigelse i «Punktene i brevet» (VS-U178)', async () => {
    const s = paaberopt();
    const hjemmel = '34.4';
    const [a] = varsle(s, hjemmel, 'Graving');
    const [c] = varsle(s, hjemmel, 'Sprenging');
    for (const { varsel } of [a!, c!])
      s.send('BH', {
        type: 'brev',
        svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
      });
    const post = { ...REGNING, varsler: [{ hjemmel, ...a }] };
    s.send('TE', vederlagskrav([post]));
    svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: false } });
    s.send(
      'TE',
      vederlagskrav([
        { ...post, id: postene(s)[0]!.id },
        { ...REGNING, beskrivelse: 'Pigging', varsler: [...post.varsler, { hjemmel, ...c }] },
      ])
    );
    await svarskjemaet(s.journal);
    await radio('Varselet kom for sent');
    await radio(/^Regningsarbeid, krevd/);
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await radio('Ingen innsigelse');
    await radio(/^Regningsarbeid, krevd/);

    const panelet = screen.getByRole('region', { name: 'Punktene i brevet' });
    expect.soft(panelet).not.toHaveTextContent('gjelder ikke P2');
    expect
      .soft(panelet)
      .toHaveTextContent('Du har ingen innsigelse mot varselet etter punkt 34.4 for P2');
    expect(omVarselet('P2').closest('li')).not.toHaveTextContent('Du gir opp innsigelsen.');
  });

  it.each(['34.4', '34.3.3'] as const)(
    'etter punkt %s spør skjemaet om en innsigelse for P2 uten forhåndsvalg, og viser innsigelsen for P1',
    async (hjemmel) => {
      await svarskjemaet(medNyKravpost(hjemmel));
      await aapneP2();
      const gruppen = omVarselet('P2');
      expect(gruppen).toHaveAccessibleDescription(
        expect.stringMatching(
          /Brev 4 av 16\. oktober 2026: For sent\. Kravet i brev \d, P1 Graving\./
        )
      );
      expect(svarene(gruppen)).toEqual(FIRE_SVAR);
      for (const x of within(gruppen).getAllByRole('radio')) expect(x).not.toBeChecked();
    }
  );
});

describe('nytt svar på kravet (`revidere:vederlag`, #2365)', () => {
  const besvart = skrevet(
    svikt,
    'BH',
    vederlagssvaret(
      {
        ...tomtSvar(),
        omVarselet: 'ingen',
        poster: { P1: { ...tomPost(), form: 'godtar', beloep: 'deler', delbeloep: '200 000' } },
      },
      utledJournal(svikt, KJERNE),
      KJERNE.regler
    )
  );

  it('knappen ved svaret åpner svarskjemaet med svaret det erstatter fylt ut, og viser brevet med det forrige svaret (HF-U29, prototypen `forholdssvar.html`)', async () => {
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => ({
        versjon: besvart.at(-1)!.versjon,
        part: 'BH',
        visning: null as never,
        journal: besvart.map(linje),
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
    expect(kjernesak.handlinger).toContain('revidere:vederlag');
    await fireEvent.click(await screen.findByRole('button', { name: /^Send nytt svar/ }));
    expect(
      await screen.findByRole('button', { name: 'Se brevet før sending' })
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Fast sum/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Deler' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Ingen innsigelse' })).toBeChecked();
    expect(screen.queryByText(/ikke tilgjengelig ennå/)).toBeNull();
  });

  /** BH har godkjent 200 000 kr i brev 3 og godkjenner `beloep` i et nytt svar (S-1 i #2014). */
  async function nyttSvar(beloep: string) {
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => ({
        versjon: besvart.at(-1)!.versjon,
        part: 'BH',
        visning: null as never,
        journal: besvart.map(linje),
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
    await fireEvent.click(await screen.findByRole('button', { name: /^Send nytt svar/ }));
    await screen.findByRole('button', { name: 'Se brevet før sending' });
    await fireEvent.input(screen.getByLabelText('Beløpet du godkjenner'), {
      target: { value: beloep },
    });
    await fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
    const kontrollen = await screen.findByRole('region', { name: 'Sending' });
    return kontrollen.textContent!.replace(/\u00a0/g, ' ');
  }

  it('et lavere beløp enn i brev 3: brevkontrollen viser det tidligere svaret, uten bestemmelse for en fast sum (HF-U29 punkt 8, HF-U31)', async () => {
    const tekst = await nyttSvar('150 000');
    expect(tekst).toContain('Svaret godkjenner 150 000 kr, mot 200 000 kr i brev 3.');
    expect(tekst).not.toMatch(/34\.3\.3 annet ledd/);
  });

  it('et høyere beløp enn i brev 3: brevkontrollen sier ingenting om det tidligere svaret (kontrollsak)', async () => {
    const tekst = await nyttSvar('210 000');
    expect(tekst).not.toMatch(/mot 200 000 kr i brev 3/);
  });
});

describe('begrunnelsen for punktet for kravposten (LV-U71, LV-U78)', () => {
  const feltet = () => screen.queryByRole('textbox', { name: /^Begrunnelse.*P1/s });

  it('når byggherren mener en annen oppgjørsform og ikke svarer på beløpet, har punktet for posten et felt for begrunnelsen, og teksten står i brevet', async () => {
    const sendt = await svarskjemaet(medVederlag);
    await radio('Regningsarbeid');
    expect(screen.queryByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' })).toBeNull();
    await fireEvent.input(feltet()!, { target: { value: 'Mengdene er usikre.' } });
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(JSON.stringify(sendt[0]!.kommando)).toContain('Mengdene er usikre.');
  });

  it('kontrollsak: uten svar på oppgjørsformen har posten ikke et felt for begrunnelsen ennå', async () => {
    await svarskjemaet(medVederlag);
    expect(feltet()).toBeNull();
  });
});

/** Kravet med en særskilt kravpost P2, som også er varselet etter § 34.1.3 (OV-U152, VS-U146 punkt 8). */
const medPosten = (post: Record<string, unknown>, foer = medGrunnlag) =>
  skrevet(foer, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep: 150000 },
        {
          beskrivelse: 'Nedsatt produktivitet',
          saerskilt: 'produktivitet',
          varsler: [{ hjemmel: '34.1.3', kravet: true, klar_over_utgiftene: '2026-10-10' }],
          ...post,
        },
      ],
    },
    utdypning: 'Kravet gjelder pelingen og den nedsatte produktiviteten.',
  });
const medSaerskilt = medPosten({ oppgjoersform: 'tilbud', beloep: 40000 });
const aapneSaerskilt = () => fireEvent.click(screen.getByRole('button', { name: 'Svar på P2' }));
/** Svarene i kravposten som er åpen. */
const iSaerskilt = () => within(omSaerskiltVarsel('P2').closest('li')!);
const saerskiltVarsel = (navn: string) =>
  fireEvent.click(within(omSaerskiltVarsel('P2')).getByRole('radio', { name: navn }));

describe('svaret på en særskilt kravpost etter punkt 34.1.3 (#2422, VS-U5, OV-U152)', () => {
  const HVIS_3413 = /^Beløpet du godkjenner hvis innsigelsen etter punkt\s34\.1\.3 fører frem/;
  const skriv = (etikett: RegExp, verdi: string) =>
    fireEvent.input(iSaerskilt().getByRole('textbox', { name: etikett }), {
      target: { value: verdi },
    });
  const svarPaaKravposten = async () => {
    await godkjennHele();
    await aapneSaerskilt();
  };
  const formen = (navn: string | RegExp) =>
    fireEvent.click(iSaerskilt().getByRole('radio', { name: navn }));
  const saerskiltvurderingen = (sendt: TilBrevkontrollen[]) =>
    (vurderingen(sendt).kravposter as Record<string, unknown>[])[1]!;
  const manglene = () =>
    within(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }))
      .getAllByRole('link')
      .map((l) => l.textContent!.replaceAll('\u00a0', ' '));

  it('skjemaet spør om varselet, og spørsmålet viser til datoen totalentreprenøren oppgir (VS-U146 punkt 17)', async () => {
    await svarskjemaet(medSaerskilt);
    await aapneSaerskilt();
    const datoene = omSaerskiltVarsel('P2')
      .getAttribute('aria-describedby')!
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(datoene.join(' ')).toMatch(
      /Klar over utgiftene\s*10\. oktober 2026\s*oppgitt av totalentreprenøren i brev 2/
    );
  });

  // OV-U106: byggherren tar stilling til oppgjørsformen for den særskilte posten som for en
  // annen kravpost (kravet i #1306).
  it('med fast sum godkjent for posten lages brevet med varselet for sent og beløpet hvis innsigelsen fører frem (OV-U106, VS-U165)', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen(/^Fast sum/);
    await saerskiltVarsel('Varselet kom for sent');
    await skriv(HVIS_3413, '10 000');
    await formen('Deler');
    await skriv(/^Beløpet du godkjenner(?! hvis)/, '30 000');
    // BL-20: innsigelsen har sin egen begrunnelse, og feltet står ved spørsmålet og ikke sist også.
    const begrunnelsene = [...document.querySelectorAll('textarea[id*="-begrunnelse-P2"]')];
    expect(begrunnelsene.map((f) => f.id.split('-begrunnelse-')[1])).toEqual(['P2:34.1.3', 'P2']);
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(saerskiltvurderingen(sendt)).toMatchObject({
      aksepterer: true,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: 10000,
      vurdering: 'delvis',
      godkjent_beloep: 30000,
    });
  });

  it('uten fast sum for posten spør skjemaet ikke om beløpene, og brevet lages med innsigelsen uten beløp (OV-U106, KA-U72, VS-U148)', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen('Regningsarbeid');
    await saerskiltVarsel('Varselet kom for sent');
    expect(iSaerskilt().queryByRole('textbox', { name: /^Beløpet du godkjenner/ })).toBeNull();
    expect(iSaerskilt().queryByRole('radio', { name: 'Deler' })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const v = saerskiltvurderingen(sendt);
    expect(v).toMatchObject({
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      saerskilt_varslet_i_tide: false,
    });
    expect(Object.keys(v)).not.toContain('vurdering');
    expect(Object.keys(v)).not.toContain('begrenset_beloep');
  });

  it('posten etter enhetspriser besvares med standpunktet til beregningsregelen og uten beløp (OV-U106, kravet i #1306)', async () => {
    const sendt = await svarskjemaet(medPosten({ oppgjoersform: 'enhetspriser', anslag: 40000 }));
    await svarPaaKravposten();
    expect(iSaerskilt().getByText(/krever kontraktens enhetspriser, anslag 40\s000/)).toBeTruthy();
    await formen(/^Enhetspriser, krevd/);
    await saerskiltVarsel('Ingen innsigelse');
    expect(iSaerskilt().queryByRole('radio', { name: 'Hele' })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(saerskiltvurderingen(sendt)).toMatchObject({
      aksepterer: true,
      saerskilt_varslet_i_tide: true,
    });
    expect(Object.keys(saerskiltvurderingen(sendt))).not.toContain('godkjent_beloep');
  });

  it('for posten etter regningsarbeid kan byggherren kreve spesifisert tilbud uten å mene en annen oppgjørsform (OV-U106, KA-U69, KA-U71)', async () => {
    const sendt = await svarskjemaet(
      medPosten({ oppgjoersform: 'regningsarbeid', kostnadsoverslag: 40000 })
    );
    await svarPaaKravposten();
    await fireEvent.click(
      iSaerskilt().getByRole('checkbox', { name: /^Krev spesifisert tilbud for P2/ })
    );
    await saerskiltVarsel('Ingen innsigelse');
    await fireEvent.click(
      within(omVarselet('P2')).getByRole('radio', { name: 'Ingen innsigelse' })
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(saerskiltvurderingen(sendt)).toMatchObject({ aksepterer: false, krever_tilbud: true });
    // Kontrollsak: når byggherren godtar regningsarbeidet, spør skjemaet ikke om tilbudet.
    await formen(/^Regningsarbeid, krevd/);
    expect(iSaerskilt().queryByRole('checkbox')).toBeNull();
  });

  it('uten innsigelse har varselet ikke feltet for beløpet hvis innsigelsen fører frem (VS-U165)', async () => {
    await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen(/^Fast sum/);
    await saerskiltVarsel('Ingen innsigelse');
    expect(iSaerskilt().queryByRole('textbox', { name: HVIS_3413 })).toBeNull();
  });

  it('med innsigelsen mot varselet etter punkt 34.1.2 står varselet etter punkt 34.1.3 under «Gjelder hvis» (OV-U89 punkt 12, Codex-reviewet av #2439)', async () => {
    await svarskjemaet(medPosten({ oppgjoersform: 'tilbud', beloep: 40000 }, svikt.slice(0, -1)));
    await aapneSaerskilt();
    const gjelderHvis = () =>
      document.querySelector('[id$="-saerskilt-P2-forutsetninger"]')?.textContent ?? '';
    const hovedvarselet = (navn: string) =>
      fireEvent.click(within(spoersmaalet()!).getByRole('radio', { name: navn }));
    await hovedvarselet('Varselet kom for sent');
    await saerskiltVarsel('Varselet kom for sent');
    expect(gjelderHvis()).toMatch(/innsigelsen om at varselet etter punkt\s34\.1\.2 kom for sent/);
    // Kontrollsak: uten innsigelsen etter § 34.1.2 er varselet ikke betinget.
    await hovedvarselet('Ingen innsigelse');
    expect(gjelderHvis()).toBe('');
  });

  it('uten svar på posten sier oppsummeringen hva som mangler i den, i skjemaets rekkefølge, og brevet lages ikke', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(manglene()).toEqual([
      'P2: Svar på om du har en innsigelse mot varselet etter punkt 34.1.3.',
      'P2: Velg oppgjørsformen.',
      'P2: Velg hvor mye av beløpet du godkjenner.',
    ]);
  });

  it('et beløp hvis innsigelsen fører frem over beløpet byggherren godkjenner, avvises ved feltet (VS-U146 punkt 15, VS-U165)', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen(/^Fast sum/);
    await saerskiltVarsel('Varselet kom for sent');
    await skriv(HVIS_3413, '35 000');
    await formen('Deler');
    await skriv(/^Beløpet du godkjenner(?! hvis)/, '30 000');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(manglene()).toEqual([
      'P2: Beløpet er høyere enn beløpet du godkjenner under. Endre ett av beløpene.',
    ]);
  });
});

describe('knapperaden, den dempede henvisningen og datoene som rader (#3016)', () => {
  const seksjonen = (slutt: string) =>
    document.querySelector(`[id$="${slutt}"]`)!.closest<HTMLElement>('section')!;

  it('overskriften har ikke henvisningen, som står dempet ved siden av og i navnet på seksjonen', async () => {
    await svarskjemaet(svikt);
    const varselet = seksjonen('-sp-varsel');
    expect(within(varselet).getByRole('heading', { level: 3 })).toHaveTextContent(
      /^Varselet om vederlagsjustering$/
    );
    expect(varselet).toHaveAccessibleName(/^Varselet om vederlagsjustering pkt\.\s34\.1\.2$/);
    const posten = seksjonen('-sp-post');
    expect(within(posten).getByRole('heading', { level: 3 }).textContent).not.toMatch(/punkt/);
    expect(posten).toHaveAccessibleName(/pkt\.\s34\.1\.2$/);
  });

  it('varselet etter punkt 34.1.2 spør om en innsigelse, med de fire svarene (VS-U146 punkt 14)', async () => {
    await svarskjemaet(svikt);
    const gruppe = within(seksjonen('-sp-varsel')).getByRole('group', {
      name: 'Har du en innsigelse mot varselet?',
    });
    expect(svarene(gruppe)).toEqual(FIRE_SVAR);
  });

  it('oppgjørsformen har bare formen i knappen, tilbudet merket med beløpet, og ingen linje om tilbudet', async () => {
    await svarskjemaet(svikt);
    const posten = within(seksjonen('-sp-post'));
    const gruppe = posten.getByRole('group', { name: 'Oppgjørsform' });
    const knappene = within(gruppe).getAllByRole('radio');
    expect(knappene).toHaveLength(4);
    expect(knappene[0]).toHaveAccessibleName(
      /^Fast sum, totalentreprenørens tilbud, 250\s000\skr$/
    );
    expect(knappene[1]).toHaveAccessibleName('Enhetspriser');
    expect(knappene[2]).toHaveAccessibleName('Justerte enhetspriser');
    expect(knappene[3]).toHaveAccessibleName('Regningsarbeid');
    expect(knappene.filter((k) => (k as HTMLInputElement).checked)).toEqual([]);
    expect(posten.queryByText(/^Totalentreprenøren tilbyr/)).toBeNull();
    expect(
      within(posten.getByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' }))
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Hele', 'Deler', 'Ingenting']);
  });

  it('datoene ved varselet står som rader med navn, dato og kilde, og tiden brukt i kalenderdager', async () => {
    await svarskjemaet(svikt);
    const rader = [...seksjonen('-sp-varsel').querySelectorAll('dl .rad')].map((r) =>
      r.textContent!.replace(/\s+/g, ' ').trim()
    );
    expect(rader[0]).toMatch(
      /^Klar over forholdet 1\. oktober 2026 oppgitt av totalentreprenøren i brev \d+$/
    );
    expect(rader.at(-1)).toMatch(/^Tid brukt \d+ kalenderdager$/);
  });

  it('med samme vilkår for oppgjørsformen og beløpet i den særskilte kravposten står «Gjelder hvis» én gang, og beløpet viser til det (KA-U72)', async () => {
    await svarskjemaet(medSaerskilt);
    await aapneSaerskilt();
    await saerskiltVarsel('Varselet kom for sent');
    const form = iSaerskilt().getByRole('group', { name: 'Oppgjørsform' });
    const vilkaaret = form.getAttribute('aria-describedby')!.split(' ')[0]!;
    expect(document.getElementById(vilkaaret)?.textContent).toMatch(/punkt\s34\.1\.3 kom for sent/);
    expect(document.querySelectorAll('[id$="-beloep-P2-forutsetninger"]')).toHaveLength(0);
    expect(
      iSaerskilt()
        .getByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' })
        .getAttribute('aria-describedby')
    ).toContain(vilkaaret);
  });

  it('i den særskilte kravposten står varselet før oppgjørsformen, med de fire svarene (VS-U146 punkt 14)', async () => {
    await svarskjemaet(medSaerskilt);
    await aapneSaerskilt();
    const gruppene = iSaerskilt().getAllByRole('group');
    const form = iSaerskilt().getByRole('group', { name: 'Oppgjørsform' });
    expect(gruppene.indexOf(omSaerskiltVarsel('P2'))).toBeLessThan(gruppene.indexOf(form));
    expect(svarene(omSaerskiltVarsel('P2'))).toEqual(FIRE_SVAR);
  });
});

describe('svaret etter en innsigelse mot varselet etter punkt 34.1.2 i et tidligere svar (#3015)', () => {
  it('sier skjemaet for svaret på det nye kravet at byggherren har gjort innsigelsen gjeldende', async () => {
    const gjelder = utledJournal(svikt, KJERNE).spor.vederlag.gjeldendeKrav!;
    const post = kravposterI(gjelder)[0]!.id;
    const vurderinger = {
      hovedkrav_varslet_i_tide: false,
      kravposter: [
        { gjelder: post, vurdering: 'godkjent', godkjent_beloep: 250000, aksepterer: true },
      ],
    };
    const r = regnUtSvar(
      'vederlag',
      vurderinger,
      { krav: gjelder, paaberopelse: utledJournal(svikt, KJERNE).spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    const besvart = skrevet(svikt, 'BH', {
      type: 'brev',
      svar: [
        {
          spor: 'vederlag',
          gjelder: gjelder.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger,
          resultat: { resultat: r.resultat, godkjent_beloep: r.godkjent_beloep },
        },
      ],
    });
    const nyttKrav = skrevet(besvart, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { id: post, beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 260000 },
        ],
      },
      utdypning: 'Kravet er oppdatert.',
    });
    await svarskjemaet(nyttKrav);
    expect(document.querySelector('[id$="-itide-foer"]')?.textContent).toMatch(
      /Brev \d+ av .+: For sent\. Kravet i brev \d+/
    );
  });
});

describe('varselet når kravposten skifter oppgjørsform (VS-U96 punkt 2 og 22, #3411)', () => {
  const REGNINGSARBEID = { oppgjoersform: 'regningsarbeid' };
  const JUSTERT = {
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  const VARSELET_FOER_OPPSTART = 'varselet om regningsarbeid (punkt\u00a034.4)';
  /** P1 viser til et varsel før oppstart, og har `post` i neste kravversjon. */
  function medVarselet(post: Record<string, unknown>, sammeVarsel = false) {
    let journal = skrevet(medGrunnlag, 'TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Pumping' }],
    });
    const varsel = utledJournal(journal, KJERNE).spor.vederlag.kravpostvarsler[0]!.id;
    const krev = (p: Record<string, unknown>) => {
      const foer = utledJournal(journal, KJERNE).spor.vederlag.gjeldendeKrav;
      const id = foer ? { id: kravposterI(foer)[0]!.id } : {};
      journal = skrevet(journal, 'TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: { kravposter: [{ ...id, beskrivelse: 'Pumping', ...p }] },
        utdypning: 'Kravet gjelder pumpingen.',
      });
    };
    krev({ ...REGNINGSARBEID, varsler: [{ hjemmel: '34.4', varsel }] });
    krev({ ...post, ...(sammeVarsel ? { varsler: [{ hjemmel: '34.4', varsel }] } : {}) });
    return journal;
  }
  /** Teksten i skjemaet uten tidslinja, som viser varselet uansett oppgjørsform (U-10 i BF-52). */
  const skjemateksten = () => {
    const kopien = document.body.cloneNode(true) as HTMLElement;
    kopien.querySelector('section[aria-label="Tidslinje"]')!.remove();
    return kopien.textContent!;
  };

  it('kontrollsak: med samme oppgjørsform står varselet kravposten viser til', async () => {
    await svarskjemaet(medVarselet(REGNINGSARBEID, true));
    await radio(/^Regningsarbeid/);
    expect(skjemateksten()).toContain(VARSELET_FOER_OPPSTART);
  });

  it('skifter P1 til justerte enhetspriser, gjelder svaret varselet etter punkt 34.3.3 og ikke varselet før oppstart', async () => {
    await svarskjemaet(medVarselet(JUSTERT));
    expect(skjemateksten()).not.toContain(VARSELET_FOER_OPPSTART);
    expect(skjemateksten()).toContain('varselet om justering av enhetsprisene (punkt\u00a034.3.3)');
  });
});
