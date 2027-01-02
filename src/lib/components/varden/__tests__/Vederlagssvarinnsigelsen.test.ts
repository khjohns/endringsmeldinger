/**
 * Innsigelsene i skjemaet for svaret på vederlagskravet (#3560): de fire svarene på varselet (VS-U146 punkt 14),
 * innsigelser som ikke er ventet (VS-U167), og ett tall for hver innsigelse (VS-U164, VS-U165).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

import { merkInnlogget, utkastlager } from '../lagredeutkast';
import { tomPost, tomtSvar, type Svarvalg } from '../kommandoer';
import { reaktiv } from './reaktiv.svelte.ts';
afterEach(cleanup);

const RIGG = { beskrivelse: 'Rigg', saerskilt: 'rigg_og_drift', beloep: 100000 };
const SVIKT = { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };

async function skjemaet(poster: Record<string, unknown>[], svikt = true, valg?: Svarvalg) {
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
    valg,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
  });
  return {
    s,
    sendt,
    async sendes() {
      await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
      await vi.waitFor(() => expect(sendt).toHaveLength(1));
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
const FIRE_SVAR = ['Ingen innsigelse', 'Kom for sent', 'Mangler', 'Begge'];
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
    expect(punktene()).toContain('Kravet er tapt hvis innsigelsen fører frem');
    await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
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
    await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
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
    await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
    await skriv(/^Det som står igjen av kravposten/, 'Pumpingen i juni');
    expect((await f.sendes()).kravposter[0]).toMatchObject({ staar_igjen: 'Pumpingen i juni' });
  });

  it('gjelder innsigelsen ikke kravposten, har den ikke noe tall, og den må gjelde minst én', async () => {
    await skjemaet([fastSum('Betong', 100000)]);
    await velg(HOVEDVARSELET, 'Varselet kom for sent');
    await velg('Oppgjørsform', /Fast sum/);
    await velg(/Hvor mye av beløpet/, 'Hele');
    await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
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
  await fireEvent.click(screen.getByRole('button', { name: /^Godkjenn fast sum for kravpostene/ }));
  await fireEvent.click(screen.getByRole('button', { name: /^Godkjenn beløpene som gjenstår/ }));
  await fireEvent.click(screen.getByRole('button', { name: /P2$/ }));
  await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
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
    expect(formene.getAllByRole('radio')).toHaveLength(4);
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

it('tilbud åpner spørsmålet om justering ved enhetspriser uten justering (#3628, C4)', async () => {
  const f = await skjemaet([{ beskrivelse: 'Graving', oppgjoersform: 'enhetspriser' }], false);
  await velg('Oppgjørsform', 'Regningsarbeid');
  const sp = 'Skal enhetsprisene justeres hvis enhetspriser likevel gjelder?';
  expect(
    screen.queryByRole('group', {
      name: /^Skal enhetsprisene justeres hvis enhetspriser likevel gjelder/,
    })
  ).toBeNull();
  await fireEvent.click(screen.getByRole('checkbox', { name: /^Krev/ }));
  await fireEvent.click(
    screen.getByRole('button', {
      name: medHarde('Legg til innsigelse mot varselet etter punkt 34.3.3'),
    })
  );
  await velg(medHarde(JUSTERING), 'Varselet kom for sent');
  await velg(sp + ', Valgfri', 'Nei');
  expect((await f.sendes()).kravposter[0]).toMatchObject({
    aksepterer: false,
    oensket_oppgjoersform: 'regningsarbeid',
    krever_tilbud: true,
    varslet_i_tide: false,
    hvis_kravets_form: true,
    godtar_justering: false,
  });
});

it('panelet skiller enhetsprisene fra avslaget på justeringen (#3628, VS-U158)', async () => {
  const f = await skjemaet([justert('Sprengning')], false);
  await velg('Oppgjørsform', 'Enhetspriser');
  await velg(medHarde(JUSTERING), 'Ingen innsigelse');
  expect((await f.sendes()).kravposter[0]).toMatchObject({
    aksepterer: true,
    godtar_justering: false,
  });
  expect(punktene()).toContain('Du godtar oppgjør etter enhetspriser');
});

it('rent avslag på regningsarbeid kan sendes (VS-U146 punkt 15)', async () => {
  const f = await skjemaet([{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }], false);
  await velg(medHarde('(punkt 34.4)?'), 'Ingen innsigelse');
  await velg('Oppgjørsform', 'Avslår');
  const p = (await f.sendes()).kravposter[0]!;
  expect(p).toMatchObject({ aksepterer: false });
  expect(p).not.toHaveProperty('oensket_oppgjoersform');
  expect(p).not.toHaveProperty('krever_tilbud');
});

it.each(['', '0'])(
  'lagret tap med «%s» gir samme tall i kommando og forhåndsvisning (#3631)',
  async (tall) => {
    const sted = ['byggherre', 'p-1', SAK + tall, 'BH'] as const;
    merkInnlogget(sted[0]);
    const lager = () => utkastlager<{ id: string; valg: Svarvalg }>(...sted)!;
    const valg = {
      ...tomtSvar(),
      omVarselet: 'for_sent_og_mangler' as const,
      poster: {
        P1: { ...tomPost(), form: 'godtar' as const, beloep: 'hele' as const, hvisForSent: tall },
      },
    };
    lager().lagre([{ id: 'tap', valg }]);
    const lest = lager().les()[0]!;
    if (!lest.forstaatt) throw Error('Utkastet kunne ikke leses');
    expect(lest.utkast.valg.poster.P1!.hvisForSent).toBe(tall);
    const f = await skjemaet([fastSum('Betong', 100000)], true, reaktiv(lest.utkast.valg));
    if (!tall) await fireEvent.click(screen.getByRole('button', { name: 'Endre' }));
    expect(screen.getByRole('textbox', { name: HVIS_3412 })).toHaveValue(tall);
    const post = (await f.sendes()).kravposter[0]!;
    const brev = f.sendt[0]!.avsnitt.map((a) => a.laast)
      .join(' ')
      .replace(/\s+/g, ' ');
    if (tall) {
      expect(post.hvis_for_sent).toBe(0);
      expect(punktene()).toContain('Du godkjenner 0 kr hvis innsigelsen fører frem');
      expect(brev).toMatch(/\b0 kr/);
    } else {
      expect(post).not.toHaveProperty('hvis_for_sent');
      expect(punktene()).toContain('Kravet er tapt hvis innsigelsen fører frem');
      expect(brev).not.toMatch(/\b0 kr/);
    }
  }
);

it.each([false, true])(
  'Når du sender viser om P1 venter på tilbud når innsigelsen medfører tap, tapt=%s (OV-U154)',
  async (tapt) => {
    const f = await skjemaet([{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }]);
    await velg(HOVEDVARSELET, tapt ? 'Varselet mangler' : 'Ingen innsigelse');
    await fireEvent.click(screen.getByRole('checkbox', { name: /^Krev/ }));
    await velg(medHarde('(punkt 34.4)?'), 'Ingen innsigelse');
    expect((await f.sendes()).kravposter[0]).toMatchObject({
      aksepterer: false,
      krever_tilbud: true,
    });
    const tekst = f.sendt[0]!.virkninger.join(' ').replace(/\s+/g, ' ');
    expect(tekst.includes('P1 venter på tilbud')).toBe(!tapt);
    expect(tekst.includes('Kravet i P1 er tapt hvis innsigelsen fører frem')).toBe(tapt);
  }
);

// Forventet resultat 1 i #3760. Kildene for valgene er KA-U71 (kravet om tilbud) og OV-U58 (beløpet).
describe('snarveiene fyller bare ut det byggherren ikke har besvart (#3760)', () => {
  const snarveien = (navn: RegExp) => fireEvent.click(screen.getByRole('button', { name: navn }));
  const medP2 = (p2: Partial<Svarvalg['poster'][string]>): Svarvalg =>
    reaktiv({ ...tomtSvar(), poster: { P2: { ...tomPost(), ...p2 } } });

  it('«Godkjenn beløpene som gjenstår» beholder 20 000 av 40 000 kr for P2 og godkjenner hele P1', async () => {
    const f = await skjemaet(
      [fastSum('Betong', 100000), fastSum('Pumping', 40000)],
      false,
      medP2({ form: 'godtar', beloep: 'deler', delbeloep: '20 000' })
    );
    await snarveien(/^Godkjenn fast sum for kravpostene/);
    await snarveien(/^Godkjenn beløpene som gjenstår/);
    expect((await f.sendes()).kravposter).toMatchObject([
      { aksepterer: true, godkjent_beloep: 100000 },
      { aksepterer: true, godkjent_beloep: 20000 },
    ]);
  });

  it('snarveien for oppgjørsformen beholder regningsarbeid for P2 og godtar fast sum for P1', async () => {
    const f = await skjemaet(
      [fastSum('Betong', 100000), fastSum('Pumping', 40000)],
      false,
      medP2({ form: 'regningsarbeid' })
    );
    await snarveien(/^Godkjenn fast sum for kravpostene/);
    await snarveien(/^Godkjenn beløpene som gjenstår/);
    expect((await f.sendes()).kravposter).toMatchObject([
      { aksepterer: true, godkjent_beloep: 100000 },
      { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
    ]);
  });

  it('snarveien for oppgjørsformen beholder kravet om tilbud, som er et svar uten valgt form (KA-U71)', async () => {
    const f = await skjemaet(
      [fastSum('Betong', 100000), { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }],
      false,
      medP2({ kreverTilbud: true, omVarselet: 'ingen' })
    );
    await snarveien(/^Godkjenn fast sum for kravpostene/);
    await snarveien(/^Godkjenn beløpene som gjenstår/);
    expect((await f.sendes()).kravposter[1]).toMatchObject({
      aksepterer: false,
      krever_tilbud: true,
    });
  });

  it('med fast sum og regningsarbeid ubesvart sier snarveien at den gjelder begge, og den forsvinner når begge er besvart (spørsmål 31 i #3760)', async () => {
    await skjemaet(
      [fastSum('Betong', 100000), { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }],
      false
    );
    await snarveien(/^Godkjenn fast sum og godta/);
    expect(screen.queryByRole('button', { name: /^Godkjenn fast sum|^Godta oppgj/ })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Kravpostene' })).toHaveFocus();
    await snarveien(/^Godkjenn beløpene/);
    expect(screen.queryByRole('button', { name: /som gjenstår$/ })).toBeNull();
  });

  it('en kravpost der byggherren mener regningsarbeid, har ikke noe beløp som gjenstår (spørsmål 31 i #3760, KA-U72)', async () => {
    await skjemaet(
      [fastSum('Betong', 100000), fastSum('Pumping', 40000)],
      false,
      medP2({ form: 'regningsarbeid' })
    );
    await snarveien(/^Godkjenn beløpene/);
    expect(screen.queryByRole('button', { name: /^Godkjenn beløpene/ })).toBeNull();
  });
});

// Forventningene er svaret på spørsmål 30 i #3760, og «Sum med fast beløp» i brevet (LV-U122).
describe('summene under kravpostene (#3760)', () => {
  const svart = (p: Partial<Svarvalg['poster'][string]>) => ({
    ...tomPost(),
    form: 'godtar' as const,
    ...p,
  });
  const medPostene = (poster: Svarvalg['poster']): Svarvalg =>
    reaktiv({ ...tomtSvar(), omVarselet: 'for_sent', poster });
  const summene = () =>
    [...document.querySelectorAll('.sum dl > div')].map((x) =>
      x.textContent!.replace(/\s+/g, ' ').trim()
    );
  const P2 = { ...fastSum('Forstyrrelser', 40000), saerskilt: 'produktivitet' };
  const delvis = (beloep: string) => svart({ beloep: 'deler', delbeloep: beloep });

  it('viser 110 000 kr i brevet, og 130 000 kr hvis ingen av innsigelsene fører frem', async () => {
    await skjemaet(
      [fastSum('Betong', 150000), P2],
      true,
      medPostene({
        P1: delvis('100 000'),
        P2: { ...delvis('30 000'), omSaerskiltVarsel: 'for_sent', begrenset: '10 000' },
      })
    );
    expect(summene()).toEqual([
      'Summen i brevet: 110 000 kr',
      'Hvis ingen av innsigelsene fører frem: 130 000 kr',
    ]);
  });

  it('er summene like, står bare summen i brevet', async () => {
    await skjemaet(
      [fastSum('Betong', 150000), fastSum('Pumping', 40000)],
      true,
      medPostene({ P1: delvis('100 000'), P2: delvis('30 000') })
    );
    expect(summene()).toEqual(['Summen i brevet: 130 000 kr']);
  });

  it('en kravpost etter regning er ikke med, og raden heter det samme som i brevet', async () => {
    await skjemaet(
      [
        fastSum('Betong', 150000),
        fastSum('Pumping', 40000),
        { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' },
      ],
      true,
      medPostene({
        P1: delvis('100 000'),
        P2: delvis('30 000'),
        P3: svart({ omVarselet: 'ingen' }),
      })
    );
    expect(screen.getByRole('heading', { name: 'Sum med fast beløp' })).toBeInTheDocument();
    expect(summene()).toEqual(['Summen i brevet: 130 000 kr']);
  });

  it('med fast beløp i bare én kravpost har brevet ingen sum, og skjemaet heller ikke', async () => {
    await skjemaet(
      [fastSum('Betong', 150000), { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' }],
      true,
      medPostene({ P1: delvis('100 000'), P2: svart({ omVarselet: 'ingen' }) })
    );
    expect(punktene()).toContain('100 000 kr av 150 000 kr');
    expect(summene()).toEqual([]);
  });

  it('mener byggherren regningsarbeid for begge, har raden ingen sum', async () => {
    await skjemaet(
      [fastSum('Betong', 150000), fastSum('Pumping', 40000)],
      true,
      medPostene({ P1: svart({ form: 'regningsarbeid' }), P2: svart({ form: 'regningsarbeid' }) })
    );
    expect(punktene()).toMatch(/regningsarbeid/i);
    expect(summene()).toEqual([]);
  });
});
