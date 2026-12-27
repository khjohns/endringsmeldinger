/**
 * Innsigelsene i skjemaet for svaret på vederlagskravet (#3560): de fire svarene på varselet (VS-U146 punkt 14),
 * innsigelser som ikke er ventet (VS-U167), og ett tall for hver innsigelse (VS-U164, VS-U165).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import {
  fastSum,
  justert,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  vederlagskrav,
} from '#kjerne/tester/brevsak.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';

afterEach(cleanup);

const RIGG = { beskrivelse: 'Rigg', saerskilt: 'rigg_og_drift', beloep: 100000 };
const SVIKT = { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };

async function skjemaet(poster: Record<string, unknown>[], svikt = true) {
  const s = sak();
  s.send('TE', svikt ? { ...PAABEROPELSE, innhold: SVIKT } : PAABEROPELSE);
  s.send('TE', vederlagskrav(poster));
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: s.journal.map(linje),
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
  return {
    s,
    async sendes() {
      await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
      expect(sendt).toHaveLength(1);
      const { kommando } = sendt[0]!;
      expect(s.avvist('BH', kommando)).toBeNull();
      const { vurderinger } = (kommando as { svar: { vurderinger: Record<string, unknown> }[] })
        .svar[0]!;
      return vurderinger as Record<string, unknown> & { kravposter: Record<string, unknown>[] };
    },
  };
}

const gruppen = (navn: string | RegExp) => screen.getByRole('group', { name: navn });
const velg = (gruppe: string | RegExp, svar: string | RegExp) =>
  fireEvent.click(within(gruppen(gruppe)).getByRole('radio', { name: svar }));
const skriv = (felt: string | RegExp, value: string) =>
  fireEvent.input(screen.getByRole('textbox', { name: felt }), { target: { value } });
const punktene = () =>
  screen.getByRole('region', { name: 'Punktene i brevet' }).textContent!.replace(/\s+/g, ' ');

const HOVEDVARSELET = /^Har du en innsigelse mot varselet\?/;
const SAERSKILT =
  'Har du en innsigelse mot varselet om særskilt vederlagsjustering (punkt 34.1.3)?';
const JUSTERING = 'Har du en innsigelse mot varselet om justering av enhetsprisene (punkt 34.3.3)?';
const HVIS_3412 = /^Beløpet du godkjenner hvis innsigelsen etter punkt\s34\.1\.2 fører frem/;
const HVIS_3413 = /^Beløpet du godkjenner hvis innsigelsen etter punkt\s34\.1\.3 fører frem/;
const FIRE_SVAR = [
  'Ingen innsigelse',
  'Varselet kom for sent',
  'Varselet mangler',
  'Varselet mangler, og kom uansett for sent',
];
/** Mellomrommene i navnene er harde i visningen. */
const medHarde = (t: string) =>
  new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s'));

describe('de fire svarene på varselet (VS-U146 punkt 14)', () => {
  it.each([
    ['punkt 34.1.2', fastSum('Betong', 100000), HOVEDVARSELET],
    [
      'punkt 34.1.3',
      { ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' },
      SAERSKILT,
    ],
    ['punkt 34.1.3 for rigg og drift', RIGG, SAERSKILT],
    ['punkt 34.3.3', justert('Sprengning'), JUSTERING],
    [
      'punkt 34.4',
      { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
      'Har du en innsigelse mot varselet om regningsarbeid (punkt 34.4)?',
    ],
  ])(
    '%s: spørsmålet har de samme svarene som for forholdet, og ingen er valgt',
    async (_, post, navn) => {
      await skjemaet([post]);
      const valgene = within(
        gruppen(typeof navn === 'string' ? medHarde(navn) : navn)
      ).getAllByRole('radio');
      expect(valgene.map((x) => x.closest('label')!.textContent!.trim())).toEqual(FIRE_SVAR);
      for (const x of valgene) expect(x).not.toBeChecked();
    }
  );

  it('svaret «Varselet mangler» står i kommandoen og i panelet', async () => {
    const f = await skjemaet([fastSum('Betong', 100000)]);
    await velg(HOVEDVARSELET, 'Varselet mangler');
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Hele');
    expect(punktene()).toContain('Du gjør gjeldende at varselet etter punkt 34.1.2 mangler');
    expect(await f.sendes()).toMatchObject({
      hovedkrav_varslet_i_tide: false,
      mener_om_varselet: 'mangler',
    });
  });
});

describe('innsigelser som ikke er ventet (VS-U167)', () => {
  it('punkt 34.1.2 ved en endring: skjemaet spør ikke, men innsigelsen kan legges til', async () => {
    const f = await skjemaet([fastSum('Betong', 100000)], false);
    expect(screen.queryByRole('group', { name: HOVEDVARSELET })).toBeNull();
    await fireEvent.click(
      screen.getByRole('button', {
        name: medHarde('Legg til innsigelse mot varselet etter punkt 34.1.2'),
      })
    );
    await velg(HOVEDVARSELET, 'Varselet mangler');
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Hele');
    expect(await f.sendes()).toMatchObject({ hovedkrav_varslet_i_tide: false });
  });

  it.each([
    ['34.1.3', fastSum('Betong', 100000)],
    ['34.3.3', { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser' }],
  ])('punkt %s for en kravpost: lenken åpner spørsmålet, som er valgfritt', async (punkt, post) => {
    await skjemaet([post]);
    const lenke = screen.getByRole('button', {
      name: medHarde(`Legg til innsigelse mot varselet etter punkt ${punkt}`),
    });
    await fireEvent.click(lenke);
    const spoersmaalet = gruppen(medHarde(`(punkt ${punkt})?`));
    expect(within(spoersmaalet).getAllByRole('radio')).toHaveLength(4);
    expect(spoersmaalet).toHaveTextContent('Valgfri');
    expect(spoersmaalet).toHaveTextContent('Svar bare hvis du mener');
  });
});

describe('ett tall for hver innsigelse (VS-U164, VS-U165)', () => {
  it('innsigelsene etter punkt 34.1.2 og 34.1.3 har hvert sitt beløp, og et tomt beløp etter punkt 34.1.2 er 0 kr', async () => {
    const f = await skjemaet([{ ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' }]);
    expect(screen.queryByRole('textbox', { name: HVIS_3412 })).toBeNull();
    await velg(HOVEDVARSELET, 'Varselet kom for sent');
    await velg(medHarde(SAERSKILT), 'Varselet kom for sent');
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Hele');
    await skriv(HVIS_3413, '30 000');
    expect(punktene()).toContain('Du godkjenner 0 kr hvis innsigelsen fører frem');
    await skriv(HVIS_3412, '20 000');
    expect(punktene()).toContain('Du godkjenner 20 000 kr hvis innsigelsen fører frem');
    expect((await f.sendes()).kravposter[0]).toMatchObject({
      hvis_for_sent: 20000,
      begrenset_beloep: 30000,
      vurdering: 'godkjent',
    });
  });

  it('et beløp som er høyere enn det neste, stopper brevet', async () => {
    await skjemaet([fastSum('Betong', 100000)]);
    await velg(HOVEDVARSELET, 'Varselet kom for sent');
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Ingenting');
    await skriv(HVIS_3412, '20 000');
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(
      screen.getByRole('link', {
        name: 'Beløpet er høyere enn det neste beløpet du godkjenner. Endre ett av beløpene.',
      })
    ).toBeInTheDocument();
  });

  it('uten fast sum beskriver byggherren med ord det som står igjen', async () => {
    const f = await skjemaet([{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }]);
    await velg(HOVEDVARSELET, 'Varselet kom for sent');
    await velg('Oppgjørsform', /Regningsarbeid/);
    await velg(medHarde('(punkt 34.4)?'), 'Ingen innsigelse');
    expect(punktene()).toContain('Kravet er tapt hvis innsigelsen fører frem');
    await skriv(/^Det som står igjen av kravposten/, 'Pumpingen i juni');
    expect((await f.sendes()).kravposter[0]).toMatchObject({ staar_igjen: 'Pumpingen i juni' });
  });

  it('gjelder innsigelsen ikke kravposten, har den ikke noe tall, og den må gjelde minst én', async () => {
    await skjemaet([fastSum('Betong', 100000)]);
    await velg(HOVEDVARSELET, 'Varselet kom for sent');
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Hele');
    await fireEvent.click(
      screen.getByRole('checkbox', {
        name: medHarde('Innsigelsen etter punkt 34.1.2 gjelder ikke kravposten'),
      })
    );
    expect(screen.queryByRole('textbox', { name: HVIS_3412 })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(
      screen.getByRole('link', { name: 'Innsigelsen må gjelde minst én kravpost.' })
    ).toBeInTheDocument();
  });
});

it('en kravpost innsigelsen ikke gjelder, har den ikke som vilkår i panelet (VS-U165)', async () => {
  const f = await skjemaet([
    fastSum('Betong', 100000),
    { ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' },
  ]);
  await velg(HOVEDVARSELET, 'Varselet kom for sent');
  await fireEvent.click(screen.getByRole('button', { name: /^Godkjenn fast sum for alle/ }));
  await fireEvent.click(screen.getByRole('button', { name: /^Godkjenn alle beløpene/ }));
  await fireEvent.click(screen.getByRole('button', { name: /P2$/ }));
  await fireEvent.click(screen.getByRole('checkbox', { name: /gjelder ikke kravposten/ }));
  await velg(medHarde(SAERSKILT), 'Varselet kom for sent');
  await skriv(HVIS_3413, '30 000');
  const vilkaarene = [...punktene().matchAll(/Hvis innsigelsen.*?ikke fører frem/g)].map(
    (m) => m[0]
  );
  expect(vilkaarene.length).toBeGreaterThan(1);
  expect(vilkaarene.at(-1)).toMatch(/34\.1\.3/);
  expect(vilkaarene.at(-1)).not.toMatch(/34\.1\.2/);
  expect((await f.sendes()).kravposter[1]).toMatchObject({ hvis_for_sent: 'gjelder_ikke' });
});

describe('oppgjørsformene og tilbudet (OV-U115, VS-U148, VS-U160)', () => {
  it('krav om justerte enhetspriser: byggherren avslår justeringen og krever et tilbud', async () => {
    const f = await skjemaet([justert('Sprengning')], false);
    const formene = within(gruppen('Oppgjørsform'));
    expect(formene.getAllByRole('radio')).toHaveLength(3);
    expect(formene.queryByRole('checkbox')).toBeInTheDocument();
    await velg('Oppgjørsform', 'Enhetspriser');
    await fireEvent.click(screen.getByRole('checkbox', { name: /^Krev spesifisert tilbud/ }));
    await velg(medHarde(JUSTERING), 'Varselet kom for sent');
    expect((await f.sendes()).kravposter[0]).toMatchObject({
      aksepterer: false,
      oensket_oppgjoersform: 'enhetspriser',
      krever_tilbud: true,
      varslet_i_tide: false,
    });
  });

  it('mener byggherren regningsarbeid og har innsigelsen etter punkt 34.3.3, må de si om enhetsprisene justeres', async () => {
    const f = await skjemaet([justert('Sprengning')], false);
    await velg('Oppgjørsform', 'Regningsarbeid');
    await velg(medHarde(JUSTERING), 'Varselet kom for sent');
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(
      screen.getByRole('link', {
        name: 'Velg om enhetsprisene skal justeres hvis enhetspriser likevel gjelder.',
      })
    ).toBeInTheDocument();
    await velg('Skal enhetsprisene justeres hvis enhetspriser likevel gjelder?', 'Nei');
    expect((await f.sendes()).kravposter[0]).toMatchObject({
      hvis_kravets_form: true,
      godtar_justering: false,
    });
  });

  it('rigg og drift har et beløp og ingen oppgjørsform', async () => {
    const f = await skjemaet([RIGG], false);
    expect(screen.queryByRole('group', { name: 'Oppgjørsform' })).toBeNull();
    await velg(medHarde(SAERSKILT), 'Ingen innsigelse');
    await velg(/Hvor mye av beløpet/, 'Hele');
    expect((await f.sendes()).kravposter[0]).toMatchObject({ vurdering: 'godkjent' });
  });
});

describe('kravposten mens byggherren svarer, og når den er lukket', () => {
  const PUMPING = { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' };
  const REGNINGSARBEID = 'Har du en innsigelse mot varselet om regningsarbeid (punkt 34.4)?';
  const IKKE_VARSLET =
    /Gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt \(punkt\s34\.4\)/;
  const linjene = (post: string) => [
    ...screen
      .getByRole('button', { name: medHarde(`Endre svaret på ${post}`) })
      .closest('.postlinje')!
      .querySelectorAll('.lest li'),
  ];
  const lukk = () => fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));

  it('feltet for begrunnelsen står når byggherren har begynt å svare på kravposten, og teksten står når svaret er fullstendig', async () => {
    const f = await skjemaet([justert('Sprengning')], false);
    await velg('Oppgjørsform', /Justerte enhetspriser/);
    const feltet = () => screen.getByRole('textbox', { name: /^Begrunnelse/ });
    await fireEvent.input(feltet(), { target: { value: '1 100 kr per tonn' } });
    await velg(medHarde(JUSTERING), 'Varselet kom for sent');
    expect(feltet()).toHaveValue('1 100 kr per tonn');
    await f.sendes();
  });

  it('innsigelsen etter punkt 34.1.3 får feltet for begrunnelsen før beløpene er skrevet', async () => {
    await skjemaet([{ ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' }], false);
    const feltet = () => document.querySelector('textarea[id$=":34.1.3"]');
    expect(feltet()).toBeNull();
    await velg(medHarde(SAERSKILT), 'Varselet kom for sent');
    await velg('Oppgjørsform', /Fast sum/);
    expect(feltet()).toHaveAccessibleName(/^Begrunnelse/);
  });

  it('innsigelsen etter punkt 34.4 har de samme ordene før og etter at svaret er fullstendig (LV-U109)', async () => {
    await skjemaet([PUMPING, fastSum('Betong', 100000)], false);
    await velg('Oppgjørsform', /Regningsarbeid/);
    await velg(medHarde(REGNINGSARBEID), 'Varselet kom for sent');
    await lukk();
    expect(linjene('P1').map((l) => l.textContent)).toContainEqual(
      expect.stringMatching(IKKE_VARSLET)
    );
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Hele');
    expect(linjene('P1').map((l) => l.textContent)).toContainEqual(
      expect.stringMatching(IKKE_VARSLET)
    );
  });

  it('i en lukket kravpost er vilkåret skilt fra svaret', async () => {
    await skjemaet([fastSum('Betong', 100000), fastSum('Graving', 50000)]);
    await velg(HOVEDVARSELET, 'Varselet kom for sent');
    const svarOgLukk = async () => {
      await velg('Oppgjørsform', /Fast sum/);
      await velg(/Hvor mye av beløpet/, 'Hele');
      await lukk();
    };
    await svarOgLukk();
    await svarOgLukk();
    const [vilkaaret, ...svarene] = linjene('P1');
    expect(vilkaaret).toHaveTextContent(/^Hvis innsigelsen .* ikke fører frem/);
    expect(vilkaaret).toHaveClass('vilkaar');
    expect(svarene.length).toBeGreaterThan(0);
    for (const l of svarene) expect(l).not.toHaveClass('vilkaar');
  });

  it('datoene for varselet etter punkt 34.1.3 har en overskrift, som også er i beskrivelsen av spørsmålet', async () => {
    await skjemaet([{ ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' }], false);
    expect(screen.getByText('Varselet om særskilt vederlagsjustering')).toBeInTheDocument();
    expect(gruppen(medHarde(SAERSKILT))).toHaveAccessibleDescription(
      /^Varselet om særskilt vederlagsjustering Klar over utgiftene/
    );
  });
});
