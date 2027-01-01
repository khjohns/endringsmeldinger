/**
 * Den særskilte vederlagsjusteringen og rigg og drift som kravposter, varslene for hver kravpost og enhetsprisen i
 * kravskjemaet (#3560). Kommandoen fra skjemaet skrives av kjernen, så testene viser at kjernen tar imot det skjemaet
 * lar totalentreprenøren sende.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { innholdIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad, Kravpost } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, opprettet, SAK, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Vederlagskrav from '../Vederlagskrav.svelte';

afterEach(cleanup);

/** En svikt ved byggherrens ytelse, så kravet trenger varselet etter punkt 34.1.2 (VS-U146, V5). */
const PAABEROPELSE = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'prosjektering',
    klar_over_forholdet: '2026-10-10',
  },
  utdypning: 'Tegningen kom for sent.',
};
const varsel = (hjemmel: string, rest: object = {}) => ({
  type: 'send_varsel',
  varsler: [{ hjemmel, ...rest }],
});
const REGNING = { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' };
const krav = (...kravposter: object[]) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter },
});

type Brev = object | ((j: Journalrad[]) => object);
const saken = (...brev: Brev[]) =>
  [PAABEROPELSE, ...brev].reduce<Journalrad[]>(
    (j, k) => skrevet(j, 'TE', typeof k === 'function' ? k(j) : k),
    [opprettet]
  );
const kravetI = (j: Journalrad[]) => utledJournal(j, KJERNE).spor.vederlag.gjeldendeKrav!;

async function skjemaet(journal: Journalrad[]) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'TE',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'TE',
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
  const tilBrevet = vi.fn<(k: TilBrevkontrollen) => void>();
  render(Vederlagskrav, {
    kjernesak,
    u: utledJournal(journal, KJERNE),
    onbrevkontroll: tilBrevet,
    onforkast: () => {},
    onkunnskapsdato: () => {},
  });
  /** Kravet slik kjernen lagrer det, eller `null` når skjemaet ikke går videre til brevet. */
  return async () => {
    await fireEvent.click(knapp('Se brevet før sending'));
    const kommando = tilBrevet.mock.lastCall?.[0].kommando;
    if (!kommando) return null;
    const j = skrevet(journal, 'TE', kommando);
    return { krav: kravetI(j), poster: kravposterI(kravetI(j)), journal: j };
  };
}
type Sendt = { krav: ReturnType<typeof kravetI>; poster: readonly Kravpost[] };

const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
const skriv = (etikett: string | RegExp, value: string) =>
  fireEvent.input(screen.getByLabelText(etikett), { target: { value } });
const velg = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const kryss = (gruppe: string, name: RegExp) =>
  fireEvent.click(
    within(screen.getByRole('group', { name: gruppe })).getByRole('checkbox', { name })
  );
const hjemlene = (p: Kravpost) => (p.varsler ?? []).map((v) => v.hjemmel);

describe('den særskilte vederlagsjusteringen og rigg og drift er kravposter', () => {
  it('kravet kan ha to særskilte poster med hver sin oppgjørsform, og hver har sine varsler (OV-U152)', async () => {
    const send = await skjemaet(saken());
    await skriv('Beskrivelse av posten', 'Betong');
    await velg('Fast sum');
    await skriv('Beløpet du krever', '1 000');
    for (const [beskrivelse, form] of [
      ['Betongarbeid', 'Fast sum'],
      ['Armering', 'Regningsarbeid'],
    ]) {
      await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
      await skriv('Beskrivelse av posten', beskrivelse);
      await velg(form);
      if (form === 'Fast sum') await skriv('Beløpet du krever', '120 000');
    }
    const { poster } = (await send()) as Sendt;
    expect(poster.map((p) => [p.betegnelse, p.saerskilt, p.oppgjoersform, hjemlene(p)])).toEqual([
      ['P1', undefined, 'tilbud', []],
      ['P2', 'produktivitet', 'tilbud', ['34.1.3']],
      ['P3', 'produktivitet', 'regningsarbeid', ['34.1.3', '34.4']],
    ]);
  });

  it('rigg og drift har beløp og ingen oppgjørsform, og valget er borte når posten finnes (OV-U89 punkt 6 og 17)', async () => {
    const send = await skjemaet(saken());
    await fireEvent.click(knapp('Fjern posten'));
    await fireEvent.click(knapp('Legg til rigg og drift i forlenget byggetid'));
    expect(screen.queryByRole('group', { name: 'Oppgjørsform' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Legg til rigg og drift i forlenget byggetid' })
    ).toBeNull();
    await skriv('Beskrivelse av posten', 'Rigg i tre uker');
    await skriv('Beløpet du krever', '90 000');
    // Rigg og drift er ikke et tilbud (OV-U115 punkt 4).
    expect(screen.queryByText(/er et tilbud etter/)).toBeNull();
    const { poster } = (await send()) as Sendt;
    expect(poster).toEqual([
      expect.objectContaining({ saerskilt: 'rigg_og_drift', beloep: 90000, betegnelse: 'P1' }),
    ]);
    expect(poster[0]).not.toHaveProperty('oppgjoersform');
    expect(poster[0].varsler).toEqual([
      expect.objectContaining({ hjemmel: '34.1.3', utgifter: 'rigg_og_drift' }),
    ]);
  });

  it('et oppdatert krav har de særskilte postene fra forrige krav, og de trekkes som andre kravposter (KA-U83, OV-U115 punkt 21)', async () => {
    const foerste = saken(
      krav(
        { beskrivelse: 'Betong', saerskilt: 'produktivitet', oppgjoersform: 'tilbud', beloep: 1 },
        { beskrivelse: 'Rigg', saerskilt: 'rigg_og_drift', beloep: 2 }
      )
    );
    const [p1, p2] = kravposterI(kravetI(foerste));
    const send = await skjemaet(foerste);
    await fireEvent.click(knapp('Endre P1'));
    await fireEvent.click(knapp('Trekk P1'));
    const sendt = (await send()) as Sendt;
    expect(sendt.poster).toEqual([
      expect.objectContaining({ id: p2.id, saerskilt: 'rigg_og_drift', beloep: 2 }),
    ]);
    // Posten bygger på det samme varselet som før (VS-U146 punkt 9).
    expect(sendt.poster[0].varsler![0].id).toBe(p2.varsler![0].id);
    expect(innholdIVederlaget(sendt.krav).trekker).toEqual([p1.id]);
  });

  it('kan ikke sende et krav der alle kravpostene er trukket (OV-U115 punkt 21)', async () => {
    const send = await skjemaet(saken(krav({ ...REGNING })));
    await fireEvent.click(knapp('Endre P1'));
    await fireEvent.click(knapp('Trekk P1'));
    expect(await send()).toBeNull();
    expect(
      screen.getAllByText(
        'Legg til en kravpost, eller trekk hele kravet på siden for vederlagsjusteringen.'
      ).length
    ).toBeGreaterThan(0);
  });
});

describe('varslene for kravposten (VS-U146 punkt 9)', () => {
  it('har saken et varsel etter bestemmelsen, må totalentreprenøren velge, og ikke noe er forhåndsvalgt', async () => {
    const journal = saken(varsel('34.4', { arbeid: 'Graving' }));
    const send = await skjemaet(journal);
    await skriv('Beskrivelse av posten', 'Graving');
    await velg('Regningsarbeid');
    expect(await send()).toBeNull();
    expect(screen.getAllByText(/Velg hvor regningsarbeidet er varslet\./).length).toBeGreaterThan(
      0
    );

    await kryss('Hvor er regningsarbeidet for P1 varslet?', /^Brev 2: Varsel før regningsarbeidet/);
    const { poster } = (await send()) as Sendt;
    const [v] = poster[0].varsler!;
    expect(v.henvisning).toMatchObject({ hendelse: journal.at(-1)!.event_id });
  });

  it('totalentreprenøren kan velge både varselet i saken og kravet selv', async () => {
    const send = await skjemaet(saken(varsel('34.4', { arbeid: 'Graving' })));
    await skriv('Beskrivelse av posten', 'Graving');
    await velg('Regningsarbeid');
    await kryss('Hvor er regningsarbeidet for P1 varslet?', /^Brev 2: Varsel før regningsarbeidet/);
    await kryss('Hvor er regningsarbeidet for P1 varslet?', /^Dette brevet/);
    const { poster, krav: k } = (await send()) as Sendt;
    expect(poster[0].varsler).toHaveLength(2);
    expect(poster[0].varsler![1].henvisning).toMatchObject({ hendelse: k.dokument });
  });

  it('uten et varsel etter bestemmelsen gis varselet i kravet, og totalentreprenøren kan i stedet vise til et brev som varslet etter en annen bestemmelse', async () => {
    const journal = saken(varsel('34.4', { arbeid: 'Graving' }));
    const send = await skjemaet(journal);
    await skriv('Beskrivelse av posten', 'Graving');
    await velg('Enhetspriser');
    await velg('Justerte');
    await skriv('Enhetsprisene i posten', 'Graving, 1 000 kr per tonn');
    const rad = screen
      .getByRole('heading', { name: 'Varsel om justering av enhetsprisene' })
      .closest('li')!;
    expect(rad).toHaveTextContent('Gis i dette brevet.');
    await fireEvent.click(within(rad).getByRole('button', { name: 'Varselet er gitt før' }));
    await kryss(
      'Hvor er justeringen av enhetsprisene for P1 varslet?',
      /^Brev 2: Varsel før regningsarbeidet/
    );
    const { poster } = (await send()) as Sendt;
    expect(poster[0].varsler).toEqual([
      expect.objectContaining({
        hjemmel: '34.3.3',
        henvisning: expect.objectContaining({ hendelse: journal.at(-1)!.event_id }),
      }),
    ]);
  });

  it('kunnskapsdatoen gjelder varselet kravet gir for posten, også når flere poster har hvert sitt (VS-U146 punkt 17)', async () => {
    const send = await skjemaet(saken());
    await fireEvent.click(knapp('Fjern posten'));
    for (const beskrivelse of ['Betong', 'Armering']) {
      await fireEvent.click(knapp('Legg til særskilt vederlagsjustering'));
      await skriv('Beskrivelse av posten', beskrivelse);
      await velg('Regningsarbeid');
    }
    const datoene = screen.getAllByLabelText(/Når ble totalentreprenøren klar over/);
    await fireEvent.input(datoene[1], { target: { value: '2026-10-12' } });
    const { poster } = (await send()) as Sendt;
    expect(
      poster.map((p) => p.varsler!.find((v) => v.hjemmel === '34.1.3')!.klar_over_utgiftene)
    ).toEqual([undefined, '2026-10-12']);
  });
});

it('datoen for et varsel gitt før står fast i et oppdatert krav, med brevet den er oppgitt i (VS-U146 punkt 17)', async () => {
  const send = await skjemaet(
    saken(
      krav({
        beskrivelse: 'Betong',
        saerskilt: 'produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 1,
        varsler: [{ hjemmel: '34.1.3', kravet: true, klar_over_utgiftene: '2026-10-12' }],
      })
    )
  );
  expect(
    screen.getByText(
      'Klar over utgiftene ved produktivitetstap 12. oktober 2026, oppgitt i brev 2.'
    )
  ).toBeInTheDocument();
  expect(screen.queryByLabelText(/Når ble totalentreprenøren klar over/)).toBeNull();
  expect(((await send()) as Sendt).poster[0].varsler![0]).toMatchObject({ hjemmel: '34.1.3' });
});

describe('varselet etter punkt 34.1.2 (VS-U163 punkt 2, VS-U164)', () => {
  const RADEN = 'Varsel om vederlagsjustering';
  const raden = () => screen.getByRole('heading', { name: RADEN }).closest('li')!;

  it('kravet bygger på varselet i saken uten et valg, og totalentreprenøren kan si at kravet også er et varsel', async () => {
    const send = await skjemaet(saken(varsel('34.1.2')));
    await screen.findByRole('heading', { name: RADEN });
    expect(raden()).toHaveTextContent('Gitt i brev 2.');
    await skriv('Beskrivelse av posten', 'Betong');
    await velg('Fast sum');
    await skriv('Beløpet du krever', '1 000');
    expect(innholdIVederlaget(((await send()) as Sendt).krav).viser_til).toBeUndefined();

    await fireEvent.click(within(raden()).getByRole('button', { name: 'Endre' }));
    const gruppen = within(
      screen.getByRole('group', { name: 'Hvor er vederlagsjusteringen varslet?' })
    );
    const laast = gruppen.getByRole('checkbox', {
      name: /^Brev 2: Varsel om vederlagsjustering.*Varselet følger med i kravet og kan ikke velges bort\.$/,
    });
    expect(laast).toBeDisabled();
    expect(laast).toBeChecked();
    await kryss('Hvor er vederlagsjusteringen varslet?', /^Dette brevet/);
    const { krav: k } = (await send()) as Sendt;
    expect(innholdIVederlaget(k).viser_til).toEqual([
      expect.objectContaining({ henvisning: expect.objectContaining({ hendelse: k.dokument }) }),
    ]);
  });

  it('uten et varsel i saken er kravet varselet, og totalentreprenøren kan vise til et annet brev', async () => {
    const journal = saken();
    const send = await skjemaet(journal);
    await screen.findByRole('heading', { name: RADEN });
    expect(raden()).toHaveTextContent('Gis i dette brevet.');
    await skriv('Beskrivelse av posten', 'Betong');
    await velg('Fast sum');
    await skriv('Beløpet du krever', '1 000');
    expect(innholdIVederlaget(((await send()) as Sendt).krav).viser_til).toBeUndefined();
    await fireEvent.click(within(raden()).getByRole('button', { name: 'Varselet er gitt før' }));
    expect(raden()).toHaveTextContent('Gitt i brev 1.');
    const { krav: k } = (await send()) as Sendt;
    expect(innholdIVederlaget(k).viser_til).toEqual([
      expect.objectContaining({
        henvisning: expect.objectContaining({ hendelse: journal.at(-1)!.event_id }),
      }),
    ]);
  });
});

describe('enhetsprisen (VS-U136)', () => {
  it('er påkrevd for justerte enhetspriser og valgfri for kontraktens', async () => {
    const send = await skjemaet(saken());
    await skriv('Beskrivelse av posten', 'Graving');
    await velg('Enhetspriser');
    await velg('Justerte');
    expect(await send()).toBeNull();
    expect(screen.getAllByText(/Skriv enhetsprisene\./).length).toBeGreaterThan(0);
    await velg('Kontraktens');
    expect(((await send()) as Sendt).poster[0]).not.toHaveProperty('enhetspris');
    await velg('Justerte');
    await skriv('Enhetsprisene i posten', 'Graving, 1 000 kr per tonn');
    expect(((await send()) as Sendt).poster[0]).toMatchObject({
      justert: true,
      enhetspris: 'Graving, 1 000 kr per tonn',
    });
  });
});
