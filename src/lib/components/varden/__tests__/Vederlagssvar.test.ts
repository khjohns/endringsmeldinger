/**
 * Spørsmålet om varselet etter punkt 34.1.2 i byggherrens svar på vederlagskravet (#1842), med
 * kjernen i minnet. Kilden er OV-U15 og D-6 i BF-14. Svikt er kontrollsaken.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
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

async function svarskjemaet(journal: Journalrad[]) {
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
// Varselet etter punkt 34.1.2, ikke det særskilte etter punkt 34.1.3, som har samme spørsmål (#2443).
const spoersmaalet = () =>
  document.querySelector<HTMLElement>('fieldset[id$="-itide"]:not([id$="saerskilt-itide"])');
const vurderingen = (sendt: { kommando: Record<string, unknown> }[]) =>
  (sendt[0]!.kommando as { svar: { vurderinger: Record<string, unknown> }[] }).svar[0]!.vurderinger;

afterEach(cleanup);

describe('varselet etter punkt 34.1.2 i byggherrens svar (#1842)', () => {
  it('ved endring etter punkt 34.1.1 spør skjemaet ikke om varselet, og brevet kan lages uten svaret (OV-U15, D-6)', async () => {
    const sendt = await svarskjemaet(medVederlag);
    expect(spoersmaalet()).toBeNull();
    await godkjennHele();
    await seBrevet();
    expect(screen.queryByText('Velg om varselet ble gitt uten ugrunnet opphold.')).toBeNull();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).not.toHaveProperty('hovedkrav_varslet_i_tide');
  });

  it('ved svikt spør skjemaet om varselet, og svaret står i kommandoen (OV-U15, kontrollsak)', async () => {
    const sendt = await svarskjemaet(svikt);
    expect(spoersmaalet()).toBeInTheDocument();
    await godkjennHele();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: 'Velg om varselet ble gitt uten ugrunnet opphold.' })
    ).toBeInTheDocument();
    await radio('Ja');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toMatchObject({ hovedkrav_varslet_i_tide: true });
  });

  it('ved svikt står «Kom i tide» uten påberopelse før ikke i brevet, og punktet om varselet har ikke noe felt for begrunnelsen (VS-U108, #2736)', async () => {
    await svarskjemaet(svikt);
    await radio('Ja');
    expect(screen.queryByRole('textbox', { name: /Varselet om vederlagsjustering/ })).toBeNull();
  });

  it('kontrollsak: ved svikt står «Kom for sent» i brevet, og punktet om varselet får begrunnelse før beløpet er besvart (VS-U108, #2190)', async () => {
    await svarskjemaet(svikt);
    await radio('Nei, kravet er tapt');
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
      'Velg om varselet ble gitt uten ugrunnet opphold.',
      'Velg oppgjørsformen.',
      'Velg hvor mye av beløpet du godkjenner.',
    ]);
  });

  it('en delvis godkjenning uten beløpet ber om beløpet du godkjenner (KA-U42)', async () => {
    await svarskjemaet(svikt);
    await radio('Ja');
    await radio(/^Fast sum/);
    await radio('Deler');
    await seBrevet();
    expect(manglene()).toEqual(['Skriv beløpet du godkjenner.']);
  });

  it('beløpet du godkjenner får sifrene gruppert når feltet mister fokus, og leses som et gyldig beløp (#2708)', async () => {
    await svarskjemaet(svikt);
    await radio('Ja');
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
    await radio('Ja');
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

  it('«Ferdig» på en besvart kravpost åpner neste ubesvarte kravpost (#2862)', async () => {
    const journal = skrevet(svikt.slice(0, -1), 'TE', {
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
    await svarskjemaet(journal);
    await radio(/^Fast sum/);
    await radio('Hele');
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    const formen = screen.getAllByRole('group', { name: /oppgjørsform/i }).at(-1)!;
    expect(formen.closest('li')?.textContent).toMatch(/P2\s+Peling/);
    expect(document.activeElement).toBe(formen);
  });

  it('lenken til en lukket kravpost åpner den og fokuserer valggruppen (#2183)', async () => {
    const journal = skrevet(svikt.slice(0, -1), 'TE', {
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
    await svarskjemaet(journal);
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
    await radio('Nei, kravet er tapt');
    await godkjennHele();
    const punktene = screen.getByRole('region', { name: 'Punktene i brevet' });
    const linjer = [...punktene.querySelectorAll('.status')].map((p) =>
      [...p.children].map((c) => c.textContent!.replaceAll('\u00a0', ' '))
    );
    const vilkaaret =
      'Hvis innsigelsen om at varselet etter punkt 34.1.2 kom for sent ikke fører frem';
    expect(linjer.slice(0, 4)).toEqual([
      // Forbeholdet om forholdet som ikke er besvart (GR-U45).
      ['Står i brevet'],
      ['Du gjør gjeldende at varselet etter punkt 34.1.2 kom for sent'],
      [vilkaaret, 'Du godkjenner fast sum totalentreprenøren tilbyr'],
      // LV-U78: oppgjørsformen og beløpet står i samme punkt og lag, under ett vilkår.
      ['Vederlagsjustering: du godkjenner 250 000 kr av 250 000 kr'],
    ]);
    expect(punktene.textContent).not.toMatch(/Prinsipalt|Subsidiært/);
  });
});

describe('innsigelsen mot varselet for kravposten fra et tidligere svar (VS-U77 punkt 9, 10 og 12, #2177, #2309)', () => {
  /**
   * Byggherren har gjort gjeldende i brev 3 at varselet for kravposten kom for sent, og
   * totalentreprenøren har sendt et nytt krav med samme kravpost. Kravet er varselet for posten.
   * Etter punkt 34.4 sier brev 3 at totalentreprenøren ikke varslet før arbeidet ble igangsatt, og
   * skjemaet sier det samme (LV-U109).
   */
  const etterInnsigelsen = (post: Record<string, unknown>, svaret: Record<string, unknown>) => {
    const krav = (id?: string) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [{ ...(id ? { id } : {}), beskrivelse: 'Pumping', ...post }] },
      utdypning: 'Kravet.',
    });
    const medKrav = skrevet(medGrunnlag, 'TE', krav());
    const u = utledJournal(medKrav, KJERNE);
    const k = u.spor.vederlag.gjeldendeKrav!;
    const id = kravposterI(k)[0]!.id;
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
    return skrevet(medSvaret, 'TE', krav(id));
  };
  const regning = { oppgjoersform: 'regningsarbeid' };
  const justert = { oppgjoersform: 'enhetspriser', justert: true };
  const varselet = () =>
    document
      .querySelector('[id$="-varsel-P1-standpunkt"]')
      ?.textContent.replace(/[^\S\u00a0]+/g, ' ');
  const punktene = () =>
    screen.getByRole('region', { name: 'Punktene i brevet' }).textContent ?? '';
  const postvurderingen = (sendt: TilBrevkontrollen[]) =>
    (vurderingen(sendt).kravposter as Record<string, unknown>[])[0];

  it('etter punkt 34.4 sier skjemaet at innsigelsen står, og svaret gjentar den', async () => {
    const sendt = await svarskjemaet(
      etterInnsigelsen(regning, { aksepterer: true, varslet_i_tide: false })
    );
    expect(varselet()).toContain(
      'Du har gjort gjeldende i brev 3 av 16. oktober 2026 at totalentreprenøren ikke varslet før arbeidet ble igangsatt. Svaret gjentar innsigelsen.'
    );
    expect(screen.queryByText('Ingen innsigelse.')).toBeNull();
    await radio(/^Regningsarbeid, krevd/);
    await seBrevet();
    expect(postvurderingen(sendt)).toMatchObject({ varslet_i_tide: false });
  });

  it('etter punkt 34.4 kan byggherren gi opp innsigelsen, og svaret sier «i tide»', async () => {
    const sendt = await svarskjemaet(
      etterInnsigelsen(regning, { aksepterer: true, varslet_i_tide: false })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    expect(varselet()).toContain('Du gir opp innsigelsen.');
    await radio(/^Regningsarbeid, krevd/);
    // Innsigelsen i brev 3 er at totalentreprenøren ikke varslet før arbeidet ble igangsatt, og
    // panelet bruker ordene som dekker begge deler (oppdragsgiver 24.11 i #2314, LV-U109).
    expect(punktene()).toContain(
      'Du gir opp innsigelsen i brev 3 om at totalentreprenøren ikke varslet før arbeidet ble igangsatt'
    );
    await seBrevet();
    expect(postvurderingen(sendt)).toMatchObject({ varslet_i_tide: true });
  });

  it('etter punkt 34.4 uten en innsigelse fra før er skjemaet som før (kontrollsak)', async () => {
    await svarskjemaet(etterInnsigelsen(regning, { aksepterer: true }));
    expect(varselet()).toContain('Ingen innsigelse.');
    expect(screen.queryByRole('button', { name: 'Gi opp innsigelsen' })).toBeNull();
  });

  it('etter punkt 34.3.3 står innsigelsen som en setning, ikke som valg uten forhåndsvalg', async () => {
    const sendt = await svarskjemaet(
      etterInnsigelsen(justert, {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
      })
    );
    expect(
      screen.queryByRole('group', {
        name: 'Valgfri Varselet om justering av enhetsprisene (punkt 34.3.3)',
      })
    ).toBeNull();
    expect(varselet()).toContain(
      'Du har gjort gjeldende i brev 3 av 16. oktober 2026 at varselet kom for sent. Svaret gjentar innsigelsen.'
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Gi opp innsigelsen' }));
    await radio(/^Enhetspriser, krevd/);
    await radio('Godtar justeringen');
    expect(punktene()).toContain(
      'Du gir opp innsigelsen i brev 3 om at varselet etter punkt\u00a034.3.3 kom for sent'
    );
    expect(punktene()).not.toContain('kom i tide');
    await seBrevet();
    expect(postvurderingen(sendt)).toMatchObject({ varslet_i_tide: true });
  });

  it('etter punkt 34.3.3 etter «i tide» er valget som før, med det tidligere standpunktet som hjelpetekst', async () => {
    await svarskjemaet(
      etterInnsigelsen(justert, {
        aksepterer: true,
        varslet_i_tide: true,
        godtar_justering: true,
      })
    );
    expect(
      screen.getByText('Du hadde ingen innsigelse mot varselet i brev 3.')
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Ja' })).not.toBeChecked();
    expect(
      screen.getByRole('radio', {
        name: 'Nei, justeringen begrenses',
      })
    ).not.toBeChecked();
  });
});

describe('innsigelsen mot varselet for en annen kravpost (VS-U137 punkt 10 og 12)', () => {
  const POSTEN = {
    '34.4': { oppgjoersform: 'regningsarbeid' },
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true },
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
          varsel: { art: 'gitt', varsel },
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

  it.each([
    [
      '34.4',
      'totalentreprenøren ikke varslet før arbeidet med P1 Graving ble igangsatt',
      'totalentreprenøren varslet ikke før arbeidet med P2 ble igangsatt',
    ],
    ['34.3.3', 'varselet kom for sent for P1 Graving', 'varselet kom for sent for P2'],
  ] as const)(
    'etter punkt %s spør skjemaet om innsigelsen også gjelder P2, uten forhåndsvalg',
    async (hjemmel, ordene, ja) => {
      await svarskjemaet(medNyKravpost(hjemmel));
      await aapneP2();
      const gruppen = screen.getByRole('group', { name: 'Gjelder innsigelsen også P2?' });
      expect(gruppen).toHaveAccessibleDescription(
        expect.stringContaining(`Du har gjort gjeldende i brev 4 av 16. oktober 2026 at ${ordene}.`)
      );
      const valgene = within(gruppen).getAllByRole('radio');
      expect(valgene.map((x) => x.closest('label')!.textContent!.trim())).toEqual([
        `Ja, ${ja}`,
        'Nei, innsigelsen gjelder ikke P2',
      ]);
      for (const x of valgene) expect(x).not.toBeChecked();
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
        iTide: true,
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
    expect(screen.getByRole('radio', { name: 'Ja' })).toBeChecked();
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

// Kravet med posten etter § 34.1.3 annet ledd, som også er varselet om den (variant B i BF-48).
const medSaerskilt = skrevet(medGrunnlag, 'TE', {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [{ beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep: 150000 }],
    saerskilt: {
      produktivitet: { oppgjoersform: 'tilbud', beloep: 40000, klar_over_utgiftene: '2026-10-10' },
    },
  },
  utdypning: 'Kravet gjelder pelingen og den nedsatte produktiviteten.',
});

describe('svaret på posten etter punkt 34.1.3 annet ledd (#2422, VS-U5)', () => {
  const punktet = (slutt: string) =>
    within(document.querySelector(`[id$="${slutt}"]`)!.closest<HTMLElement>('section')!);
  const iSaerskilt = () => punktet('-sp-saerskilt');
  const skriv = (etikett: string, verdi: string) =>
    fireEvent.input(iSaerskilt().getByRole('textbox', { name: new RegExp(`^${etikett}`) }), {
      target: { value: verdi },
    });
  const svarPaaKravposten = async () => {
    await fireEvent.click(punktet('-sp-post').getByRole('radio', { name: /^Fast sum/ }));
    await fireEvent.click(
      punktet('-sp-post').getByRole('radio', {
        name: 'Hele',
      })
    );
  };
  const manglene = () =>
    within(screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' }))
      .getAllByRole('link')
      .map((l) => l.textContent);

  it('skjemaet spør om varselet, og valget viser til datoen totalentreprenøren oppgir (U-9 i BF-48)', async () => {
    await svarskjemaet(medSaerskilt);
    expect(screen.queryByText(/kan ikke besvares/)).toBeNull();
    const gruppe = iSaerskilt().getByRole('group', {
      name: 'Ble det varslet uten ugrunnet opphold?',
    });
    const kortet = document.getElementById(gruppe.getAttribute('aria-describedby')!.split(' ')[0]!);
    expect(kortet?.textContent).toMatch(
      /Klar over utgiftene\s*10\. oktober 2026\s*oppgitt av totalentreprenøren i brev 2/
    );
  });

  const formen = (navn: string | RegExp) =>
    fireEvent.click(iSaerskilt().getByRole('radio', { name: navn }));
  const medPosten = (produktivitet: Record<string, unknown>) =>
    skrevet(medGrunnlag, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [{ beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep: 150000 }],
        saerskilt: { produktivitet: { ...produktivitet, klar_over_utgiftene: '2026-10-10' } },
      },
      utdypning: 'Kravet gjelder pelingen og den nedsatte produktiviteten.',
    });

  // OV-U106: byggherren tar stilling til oppgjørsformen for den særskilte posten som for en
  // kravpost (kravet i #1306).
  it('med fast sum godkjent for posten lages brevet med varselet for sent og beløpet etter begrensningen (OV-U106, valg 2 i #1047)', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen(/^Fast sum/);
    await fireEvent.click(
      iSaerskilt().getByRole('radio', { name: 'Nei, påløpte utgifter er tapt' })
    );
    await skriv('Beløpet du godkjenner etter begrensningen', '10 000');
    await fireEvent.click(iSaerskilt().getByRole('radio', { name: 'Deler' }));
    await skriv('Beløpet du godkjenner(?! etter)', '30 000');
    // BL-20: innsigelsen har sin egen begrunnelse, og feltet står ved spørsmålet og ikke sist også.
    const begrunnelsene = [
      ...document.querySelectorAll('textarea[id*="-begrunnelse-produktivitet"]'),
    ];
    expect(begrunnelsene.map((f) => f.id.split('-begrunnelse-')[1])).toEqual([
      'produktivitet:34.1.3',
      'produktivitet',
    ]);
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toMatchObject({
      produktivitet_aksepterer: true,
      produktivitet_varslet_i_tide: false,
      produktivitet_begrenset_beloep: 10000,
      produktivitet_vurdering: 'delvis',
      produktivitet_godkjent_beloep: 30000,
    });
  });

  it('uten fast sum for posten spør skjemaet ikke om beløpet eller beløpet etter begrensningen, og brevet lages med begrensningen uten beløp (OV-U106, KA-U72)', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen('Regningsarbeid');
    await fireEvent.click(
      iSaerskilt().getByRole('radio', { name: 'Nei, påløpte utgifter er tapt' })
    );
    expect(iSaerskilt().queryByRole('textbox', { name: /^Beløpet du godkjenner/ })).toBeNull();
    expect(iSaerskilt().queryByRole('radio', { name: 'Deler' })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const v = vurderingen(sendt);
    expect(v).toMatchObject({
      produktivitet_aksepterer: false,
      produktivitet_oensket_oppgjoersform: 'regningsarbeid',
      produktivitet_varslet_i_tide: false,
    });
    expect(Object.keys(v)).not.toContain('produktivitet_vurdering');
    expect(Object.keys(v)).not.toContain('produktivitet_begrenset_beloep');
  });

  it('posten etter enhetspriser besvares med standpunktet til beregningsregelen og uten beløp (OV-U106, kravet i #1306)', async () => {
    const sendt = await svarskjemaet(medPosten({ oppgjoersform: 'enhetspriser', anslag: 40000 }));
    expect(iSaerskilt().getByText(/krever kontraktens enhetspriser, anslag 40\s000/)).toBeTruthy();
    await svarPaaKravposten();
    await formen(/^Enhetspriser, krevd/);
    await fireEvent.click(iSaerskilt().getByRole('radio', { name: 'Ja' }));
    expect(iSaerskilt().queryByRole('radio', { name: 'Hele' })).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toMatchObject({
      produktivitet_aksepterer: true,
      produktivitet_varslet_i_tide: true,
    });
    expect(Object.keys(vurderingen(sendt))).not.toContain('produktivitet_godkjent_beloep');
  });

  it('for posten etter regningsarbeid kan byggherren kreve spesifisert tilbud uten å mene en annen oppgjørsform (OV-U106, KA-U69, KA-U71)', async () => {
    const sendt = await svarskjemaet(
      medPosten({ oppgjoersform: 'regningsarbeid', kostnadsoverslag: 40000 })
    );
    await svarPaaKravposten();
    await fireEvent.click(
      iSaerskilt().getByRole('checkbox', {
        name: /^Krev spesifisert tilbud for den særskilte vederlagsjusteringen/,
      })
    );
    await fireEvent.click(iSaerskilt().getByRole('radio', { name: 'Ja' }));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(vurderingen(sendt)).toMatchObject({
      produktivitet_aksepterer: false,
      produktivitet_krever_tilbud: true,
    });
    // Kontrollsak: når byggherren godtar regningsarbeidet, spør skjemaet ikke om tilbudet.
    await formen(/^Regningsarbeid, krevd/);
    expect(iSaerskilt().queryByRole('checkbox')).toBeNull();
  });

  it('varselet i tide har ikke feltet for begrensningen (valg 2 i #1047)', async () => {
    await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await fireEvent.click(iSaerskilt().getByRole('radio', { name: 'Ja' }));
    expect(
      iSaerskilt().queryByRole('textbox', { name: /^Beløpet du godkjenner etter begrensningen/ })
    ).toBeNull();
  });

  it('med innsigelsen mot varselet etter punkt 34.1.2 står varselet etter punkt 34.1.3 under «Gjelder hvis» (OV-U89 punkt 12, Codex-reviewet av #2439)', async () => {
    const journal = skrevet(svikt.slice(0, -1), 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [{ beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep: 150000 }],
        saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
      },
      utdypning: 'Kravet gjelder pelingen og den nedsatte produktiviteten.',
    });
    await svarskjemaet(journal);
    const gjelderHvis = () =>
      document.querySelector('[id$="-saerskilt-itide-forutsetninger"]')?.textContent ?? '';
    await fireEvent.click(
      punktet('-sp-varsel').getByRole('radio', { name: 'Nei, kravet er tapt' })
    );
    await fireEvent.click(
      iSaerskilt().getByRole('radio', { name: 'Nei, påløpte utgifter er tapt' })
    );
    expect(gjelderHvis()).toMatch(/innsigelsen om at varselet etter punkt\s34\.1\.2 kom for sent/);
    // Kontrollsak: uten innsigelsen etter § 34.1.2 er varselet ikke betinget.
    await fireEvent.click(punktet('-sp-varsel').getByRole('radio', { name: 'Ja' }));
    expect(gjelderHvis()).toBe('');
  });

  it('uten svar på posten sier oppsummeringen hva som mangler i den, i skjemaets rekkefølge, og brevet lages ikke', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(manglene()).toEqual([
      'Særskilt vederlagsjustering: Velg om varselet om særskilt vederlagsjustering ble gitt uten ugrunnet opphold.',
      'Særskilt vederlagsjustering: Velg oppgjørsformen.',
      'Særskilt vederlagsjustering: Velg hvor mye av beløpet du godkjenner.',
    ]);
  });

  it('et beløp etter begrensningen over beløpet byggherren godkjenner, avvises ved feltet (valg 2 i #1047)', async () => {
    const sendt = await svarskjemaet(medSaerskilt);
    await svarPaaKravposten();
    await formen(/^Fast sum/);
    await fireEvent.click(
      iSaerskilt().getByRole('radio', { name: 'Nei, påløpte utgifter er tapt' })
    );
    await skriv('Beløpet du godkjenner etter begrensningen', '35 000');
    await fireEvent.click(iSaerskilt().getByRole('radio', { name: 'Deler' }));
    await skriv('Beløpet du godkjenner(?! etter)', '30 000');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(manglene()).toEqual([
      'Særskilt vederlagsjustering: Beløpet etter begrensningen er høyere enn beløpet du godkjenner under. Endre ett av beløpene.',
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

  it('varselet etter punkt 34.1.2 spør om ugrunnet opphold, med virkningen i svaret', async () => {
    await svarskjemaet(svikt);
    const gruppe = within(seksjonen('-sp-varsel')).getByRole('group', {
      name: 'Ble det varslet uten ugrunnet opphold?',
    });
    expect(
      within(gruppe)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Ja', 'Nei, kravet er tapt']);
  });

  it('oppgjørsformen har bare formen i knappen, tilbudet merket med beløpet, og ingen linje om tilbudet', async () => {
    await svarskjemaet(svikt);
    const posten = within(seksjonen('-sp-post'));
    const gruppe = posten.getByRole('group', { name: 'Oppgjørsform' });
    const knappene = within(gruppe).getAllByRole('radio');
    expect(knappene).toHaveLength(3);
    expect(knappene[0]).toHaveAccessibleName(
      /^Fast sum, totalentreprenørens tilbud, 250\s000\skr$/
    );
    expect(knappene[1]).toHaveAccessibleName('Enhetspriser');
    expect(knappene[2]).toHaveAccessibleName('Regningsarbeid');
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

  it('med samme vilkår for oppgjørsformen og beløpet i den særskilte justeringen står «Gjelder hvis» én gang, og beløpet viser til det (KA-U72)', async () => {
    await svarskjemaet(medSaerskilt);
    const saerskilt = seksjonen('-sp-saerskilt');
    await fireEvent.click(
      within(saerskilt).getByRole('radio', { name: 'Nei, påløpte utgifter er tapt' })
    );
    const form = within(saerskilt).getByRole('group', { name: 'Oppgjørsform' });
    const vilkaaret = form.getAttribute('aria-describedby')!.split(' ')[0]!;
    expect(document.getElementById(vilkaaret)?.textContent).toMatch(/punkt\s34\.1\.3 kom for sent/);
    expect(saerskilt.querySelectorAll('[id$="-saerskilt-forutsetninger"]')).toHaveLength(0);
    expect(
      within(saerskilt)
        .getByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' })
        .getAttribute('aria-describedby')
    ).toContain(vilkaaret);
  });

  it('i den særskilte vederlagsjusteringen står varselet før oppgjørsformen og beløpet, og «nei» begrenser kravet', async () => {
    await svarskjemaet(medSaerskilt);
    const saerskilt = seksjonen('-sp-saerskilt');
    const gruppene = within(saerskilt)
      .getAllByRole('group')
      .map((g) => g.querySelector('legend')!.textContent!.trim());
    expect(gruppene.indexOf('Ble det varslet uten ugrunnet opphold?')).toBeLessThan(
      gruppene.indexOf('Oppgjørsform')
    );
    expect(
      within(
        within(saerskilt).getByRole('group', { name: 'Ble det varslet uten ugrunnet opphold?' })
      )
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Ja', 'Nei, påløpte utgifter er tapt']);
  });
});

describe('svaret etter en innsigelse mot varselet etter punkt 34.1.2 i et tidligere svar (#3015)', () => {
  it('sier skjemaet for svaret på det nye kravet at innsigelsen står', async () => {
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
    expect(document.querySelector('[id$="-itide-standpunkt"]')?.textContent).toMatch(
      /Du har gjort gjeldende i brev \d+ av .+ at varselet/
    );
  });
});

describe('varselet når kravposten skifter oppgjørsform (VS-U96 punkt 2 og 22, #3411)', () => {
  const REGNINGSARBEID = { oppgjoersform: 'regningsarbeid' };
  const JUSTERT = { oppgjoersform: 'enhetspriser', justert: true };
  const VARSELET_FOER_OPPSTART = 'Varselet før regningsarbeidet settes i gang';
  /** P1 viser til et varsel før oppstart, og har `post` i neste kravversjon. */
  function medVarselet(post: Record<string, unknown>) {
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
    krev({ ...REGNINGSARBEID, varsel: { art: 'gitt', varsel } });
    krev(post);
    return journal;
  }
  /** Teksten i skjemaet uten tidslinja, som viser varselet uansett oppgjørsform (U-10 i BF-52). */
  const skjemateksten = () => {
    const kopien = document.body.cloneNode(true) as HTMLElement;
    kopien.querySelector('section[aria-label="Tidslinje"]')!.remove();
    return kopien.textContent!;
  };

  it('kontrollsak: med samme oppgjørsform står varselet kravposten viser til', async () => {
    await svarskjemaet(medVarselet(REGNINGSARBEID));
    await radio(/^Regningsarbeid/);
    expect(skjemateksten()).toContain(VARSELET_FOER_OPPSTART);
  });

  it('skifter P1 til justerte enhetspriser, gjelder svaret varselet etter punkt 34.3.3 og ikke varselet før oppstart', async () => {
    await svarskjemaet(medVarselet(JUSTERT));
    expect(skjemateksten()).not.toContain(VARSELET_FOER_OPPSTART);
    expect(skjemateksten()).toMatch(/varselet etter punkt\s34\.3\.3 kom for sent/);
  });
});
