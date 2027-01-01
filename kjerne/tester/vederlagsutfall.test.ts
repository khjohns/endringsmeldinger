import { expect, it } from 'vitest';
import { enighetensVirkning, kraveneErAvgjort } from '../utledning/predikater.ts';
import { betegnelse, enighetene, sakslinjen, tilstandenIVederlaget } from '../utledning/visning.ts';
import { telling } from '../utledning/telling.ts';
import { KJERNE } from '../versjon.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  TREKKET,
  inngaarIEndringsordre,
  svar,
  vederlagskrav,
} from './brevsak.ts';
import {
  DELVIS,
  FAST,
  FULLT,
  REGNING,
  SAERSKILT,
  TILBUDSTILFELLER,
  toEnhetsprisvarsler,
  forhold,
  godta,
  paaberopt,
  postene,
  svikt,
  svarMedForhold,
  flereInnsigelser,
  uavklartOppgjoer,
  svarVederlag,
  tilbudsforloep,
  varselbytte,
  type Sak,
} from './omleggingsforloep.ts';

const tilstander = (s: Sak) => tilstandenIVederlaget(s.u()).map((p) => p.tilstand);
const spunt = { ...FAST, beskrivelse: 'Spunt', beloep: 80000 };

it.each([undefined, 0, 30000])(
  'godtakelse med %s etter 34.1.2 og 40 000 etter 34.1.3 (#3631, VS-U165)',
  (tall) => {
    const s = svikt();
    s.send('TE', vederlagskrav([SAERSKILT, spunt]));
    svarVederlag(
      s,
      {
        P1: {
          ...DELVIS,
          saerskilt_varslet_i_tide: false,
          begrenset_beloep: 40000,
          ...(tall === undefined ? {} : { hvis_for_sent: tall }),
        },
        P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' },
      },
      { hovedkrav_varslet_i_tide: false }
    );
    const foerste = tall === undefined ? { oppgjoer: { form: 'tapt' } } : { beloep: tall };
    const aksept = godta(s);
    expect(aksept.data.utsagn).toMatchObject([
      {
        utfall: {
          betinget: true,
          poster: [
            {
              krevd: { beloep: 125000 },
              godtatt: { beloep: tall ?? 0 },
              innsigelser: [{ hjemmel: '34.1.2' }, { hjemmel: '34.1.3' }],
            },
            { krevd: { beloep: 80000 }, godtatt: { beloep: 80000 } },
          ],
        },
      },
    ]);
    expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(80000 + (tall ?? 0));
    expect(tilstander(s)).toEqual(['betinget', 'betinget']);
    const [a, b] = tilstandenIVederlaget(s.u());
    expect(a!.besvart!.beloepsresultat).toBe(
      tall === undefined ? null : tall === 0 ? 'avslaatt' : 'delvis_godkjent'
    );
    expect(b!.besvart!.beloepsresultat).toBe('godkjent');
    expect(a!.svar!.tapt).toBe(tall === undefined);
    expect(a!.svar!.ledd[0]!.beloep).toBe(tall);
    expect(a!.svar!.ledd).toMatchObject([foerste, { beloep: 40000 }, { beloep: 100000 }]);
    expect(b!.svar!.innsigelser).toEqual([]);
    forhold(s, { resultat: 'godkjent' });
    expect(tilstander(s)).toEqual(['avgjort', 'avgjort']);
  }
);

it.each(TILBUDSTILFELLER)('tilbud, $navn, P2 avgjøres uansett (OV-U154, #3560 svar 8A)', (t) => {
  const { s } = tilbudsforloep(t);
  const [a, b] = postene(s);
  expect(tilstander(s)).toEqual(['besvart', 'besvart']);
  const aksept = godta(s);
  expect(aksept.data.utsagn).toMatchObject([
    {
      utfall: {
        poster: [
          { godtatt: t.venter ? { venter_paa: 'tilbud' } : { form: 'tapt' } },
          { godtatt: { beloep: 100000 } },
        ],
      },
    },
  ]);
  expect(tilstandenIVederlaget(s.u())[0]!.svar!.avslaatt).toBe(!t.venter);
  expect(tilstander(s)).toEqual([t.venter ? 'venter_paa_tilbud' : 'avgjort', 'avgjort']);
  if (t.post.staar_igjen)
    expect(tilstandenIVederlaget(s.u())[0]!.svar!.ledd[0]!.oppgjoer?.staar_igjen).toBe(
      'Arbeidet med taket'
    );
  expect(enighetensVirkning(s.u(), 'vederlag', [a!.id])).toBe(t.venter ? null : 'virksom');
  expect(enighetensVirkning(s.u(), 'vederlag', [b!.id])).toBe('virksom');
  expect(kraveneErAvgjort(s.u())).toBe(!t.venter);
  expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(100000);
});

it('enigheten gjelder bare postene som står i gjeldende krav (KA-U88 punkt 7 og 12, KA-U75)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST, spunt]));
  const [a, b] = postene(s);
  s.send('TE', vederlagskrav([{ ...spunt, id: b!.id }], { trekker: [a!.id] }));
  svarVederlag(s, { P2: FULLT });
  const u = s.u();
  expect(enighetensVirkning(u, 'vederlag')).toBe('betinget');
  expect(enighetensVirkning(u, 'vederlag', [])).toBeNull();
  expect(enighetensVirkning(u, 'vederlag', [a!.id, b!.id])).toBeNull();
  expect(enighetensVirkning(u, 'vederlag', [b!.id, b!.id])).toBe('betinget');
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  expect(enighetensVirkning(s.u(), 'vederlag', [b!.id])).toBe('virksom');
});

it('regningsarbeid, rent avslag og omgjøring, med eget fristkrav (VS-U146 punkt 15, OV-U3)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  s.send('TE', FRISTKRAV);
  s.send('TE', vederlagskrav([REGNING]));
  svarVederlag(s, { P1: { aksepterer: false, varslet_i_tide: true } });
  expect(tilstandenIVederlaget(s.u())[0]!.svar!.godtatt).toEqual({ form: 'avslaatt' });
  svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: true } });
  expect(tilstandenIVederlaget(s.u())[0]!.svar!.godtatt).toEqual({ form: 'regningsarbeid' });
  expect(tilstander(s)).toEqual(['avgjort']);
  expect(kraveneErAvgjort(s.u())).toBe(false);
  s.send('BH', { type: 'brev', svar: [svar('frist', s.krav('frist'), ...FRIST_FULLT)] });
  expect(kraveneErAvgjort(s.u())).toBe(true);
});

it('trekk og gjenbruk av P1 overfører ikke svaret til nytt krav (KA-U75, VS-U146 punkt 12)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST, spunt]));
  const [a, b] = postene(s);
  svarVederlag(s, { P1: DELVIS, P2: FULLT });
  const gammelt = s.u().spor.vederlag.gjeldendeSvar!;
  const godkjenning = {
    type: 'aksept',
    spor: 'vederlag',
    svar: gammelt.id,
    regelversjon: KJERNE.regler.versjon,
  };
  expect(s.avvist('TE', godkjenning)).toBeNull();
  const p2 = { ...spunt, id: b!.id };
  s.send('TE', vederlagskrav([p2], { trekker: [a!.id] }));
  expect(tilstandenIVederlaget(s.u()).find((p) => p.post.id === a!.id)!.tilstand).toBe('trukket');
  expect(s.avvist('TE', godkjenning)).toBe('IKKE_GJELDENDE_SVAR');
  s.send('TE', vederlagskrav([{ ...FAST, id: a!.id, beloep: 150000 }, p2]));
  expect(tilstander(s)).toEqual(['ubesvart', 'ubesvart']);
  expect(tilstandenIVederlaget(s.u())[0]).toMatchObject({
    post: { beloep: 150000 },
    svar: null,
    besvart: { post: { beloep: 125000 }, svar: { godtatt: { beloep: 100000 } } },
  });
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(tilstander(s)).toEqual(['trukket', 'trukket']);
});

it('byttet varsel og bortfall med forholdet (VS-U146, OV-U144)', () => {
  const { s } = varselbytte('Betong');
  const [a] = tilstandenIVederlaget(s.u());
  expect(a!.besvart!.post.varsler!.map((v) => v.id)).toEqual(
    postene(s)[0]!.varsler!.map((v) => v.id)
  );
  expect(a!.svar!.godtatt).toEqual({ beloep: 40000 });
  expect(a!.svar!.innsigelser).toMatchObject([
    { hjemmel: '34.1.3', motVarslene: [postene(s)[0]!.varsler![0]!.id] },
  ]);
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  expect(tilstander(s)).toEqual(['bortfalt']);
});

it('varselbytte etter svaret endrer bare dagens grunnlag (VS-U146 punkt 11, MM-U79)', () => {
  const { s, a, b, fra } = toEnhetsprisvarsler(true);
  s.send('TE', { type: 'bytte_av_varsel', fra, til: [a, b] });
  const [p] = tilstandenIVederlaget(s.u());
  expect(p!.post.varsler!.map((v) => v.id)).toEqual([a.varsel, b.varsel]);
  expect(p!.besvart!.post.varsler!.map((v) => v.id)).toEqual([fra]);
  expect(godta(s).data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { form: 'regningsarbeid' } }] } },
  ]);
  expect(tilstander(s)).toEqual(['avgjort']);
});

it('etter godtakelse må også en full godkjenning godtas på nytt (VS-U146 punkt 12)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  s.send('TE', vederlagskrav([FAST]));
  svarVederlag(s, { P1: DELVIS });
  godta(s);
  expect(tilstander(s)).toEqual(['avgjort']);
  const rad = svarVederlag(s, { P1: FULLT });
  expect(tilstander(s)).toEqual(['besvart']);
  expect(enighetensVirkning(s.u(), 'vederlag')).toBeNull();
  expect(godta(s).data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { beloep: 125000 } }] } },
  ]);
  expect(tilstander(s)).toEqual(['avgjort']);
  const [lagret] = rad.data.svar as { maa_godtas_paa_nytt?: true }[];
  expect(lagret!.maa_godtas_paa_nytt).toBe(true);
  delete lagret!.maa_godtas_paa_nytt;
  expect(s.u().forstaatt).toBe(false);
});

it('etter godtatt innsigelse mot forholdet står et nytt krav alene (OV-U144, VS-U168)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  svarVederlag(s, { P1: FULLT });
  expect(tilstander(s)).toEqual(['betinget']);
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
  godta(s, 'forhold');
  expect(tilstander(s)).toEqual(['bortfalt']);
  s.send('TE', vederlagskrav([FAST]));
  expect(tilstander(s)).toEqual(['ubesvart']);
  expect(tilstandenIVederlaget(s.u())[0]!.besvart).toBeNull();
  svarVederlag(s, { [postene(s)[0]!.betegnelse]: FULLT });
  expect(tilstander(s)).toEqual(['betinget']);
});

it('tilbud som ikke aksepteres har ingen fast sum, mens P2 beholder 80 000 kr (KA-U72)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST, spunt]));
  svarVederlag(s, {
    P1: { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
    P2: FULLT,
  });
  const [p1, p2] = postene(s);
  expect(godta(s).data.utsagn).toMatchObject([
    {
      utfall: {
        poster: [
          { gjelder: p1!.id, krevd: { beloep: 125000 }, godtatt: { form: 'regningsarbeid' } },
          { gjelder: p2!.id, godtatt: { beloep: 80000 } },
        ],
      },
    },
  ]);
  expect(tilstandenIVederlaget(s.u())[0]!.besvart!.beloepsresultat).toBeNull();
  expect(s.u().spor.vederlag.enighet!.grunnlag.utfall).toEqual({
    beloep: 80000,
    uten_fast_beloep: [p1!.id],
    oppgjoersformer: [{ gjelder: p1!.id, oppgjoer: { form: 'regningsarbeid' } }],
  });
});

it('merknad etter 34.4 alene hindrer ikke sammenfall (VS-U146 punkt 12 og V8)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  s.send('TE', vederlagskrav([REGNING]));
  svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: false } });
  expect(tilstander(s)).toEqual(['avgjort']);
  expect(s.u().spor.vederlag.enighet!.grunnlag.kilde).toBe('sammenfall');
  expect(tilstandenIVederlaget(s.u())[0]!.svar!.godtatt).toEqual({ form: 'regningsarbeid' });
});

const linjen = (s: Sak) => sakslinjen(s.u()).vederlag;

it('et svar uten avklart forhold er subsidiært til forholdet godkjennes (GR-U34, GR-U43)', () => {
  const { s } = svarMedForhold('ubesvart', true);
  expect.soft(linjen(s).svar).toMatchObject({ beloep: 100000, subsidiaert: true });
  godta(s);
  expect(linjen(s).enighet).toMatchObject({ virkning: 'betinget', beloep: 100000 });
  expect.soft(linjen(s).svar?.subsidiaert).toBe(true);
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  expect(linjen(s).svar).toMatchObject({ beloep: 100000, subsidiaert: false });
  expect(linjen(s).enighet).toMatchObject({ virkning: 'virksom', beloep: 100000 });
});

it('sakslisten skiller summen uten innsigelser fra godtakelsen og det krevde (OV-U31, VS-U165, MM-U45)', () => {
  const { s } = flereInnsigelser();
  godta(s);
  expect(linjen(s)).toMatchObject({
    krav: { beloep: 205000 },
    svar: { beloep: 180000, subsidiaert: true },
    enighet: { beloep: 80000, virkning: 'betinget' },
  });
  forhold(s, { resultat: 'godkjent' });
  expect(linjen(s).svar?.subsidiaert).toBe(true);
  expect(linjen(s).enighet).toMatchObject({ beloep: 80000, virkning: 'virksom' });
});

it('bare godkjent oppgjørsform uten beløp telles i svaret, atskilt fra venting og uavklart form (OV-U115, VS-U158)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  s.send('TE', vederlagskrav([FAST, REGNING, { ...REGNING, beskrivelse: 'Transport' }, spunt]));
  svarVederlag(s, {
    P1: DELVIS,
    P2: { aksepterer: true, varslet_i_tide: true },
    P3: { aksepterer: false, krever_tilbud: true, varslet_i_tide: true },
    P4: FULLT,
  });
  godta(s);
  expect(linjen(s).krav).toEqual({ beloep: 205000, antall_uten_fast_beloep: 2 });
  expect(linjen(s).enighet).toMatchObject({
    virkning: 'virksom',
    beloep: 180000,
    uten_fast_beloep: ['P2'],
    venter_paa_tilbud: ['P3'],
  });
  expect.soft(linjen(s).svar).toMatchObject({
    beloep: 180000,
    antall_uten_fast_beloep: 1,
    venter_paa_tilbud: ['P3'],
    subsidiaert: false,
  });
  const ukjent = uavklartOppgjoer().s;
  expect(linjen(ukjent).svar).toMatchObject({
    beloep: null,
    antall_uten_fast_beloep: 0,
    subsidiaert: true,
  });
});

it('gjeldende krav telles én gang, også etter aksept, uten trukne og bortfalte krav (MM-U45 punkt 2, 6 og 8)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!);
  godta(s);
  const uten = paaberopt();
  uten.send('TE', vederlagskrav([REGNING]));
  const trukket = paaberopt();
  trukket.send('TE', vederlagskrav([spunt, REGNING]));
  trukket.send('TE', { type: 'trekk', spor: 'vederlag' });
  const falt = svarMedForhold('avslaatt', true).s;
  godta(falt, 'forhold');
  const omfattet = paaberopt();
  omfattet.send('TE', vederlagskrav([FAST, REGNING]));
  inngaarIEndringsordre(omfattet);
  expect(linjen(omfattet).kravet_staar).toBe(false);
  const summer = () =>
    telling(
      [s, uten, trukket, falt, omfattet].map((sak, i) => {
        const u = sak.u();
        expect(u.forstaatt).toBe(true);
        return { sakId: String(i), lest: u.journal, u };
      })
    );
  expect(summer()).toMatchObject({
    summenAvKravene: 12_500_000n,
    kravMedBeloep: 1,
    kravUtenBeloep: 1,
    kravposterUtenBeloep: 2,
  });
  expect(linjen(s).svar?.venter_paa_tilbud).toEqual(['P1']);
  s.send('TE', TREKKET);
  expect(summer()).toMatchObject({
    summenAvKravene: 0n,
    kravMedBeloep: 0,
    kravUtenBeloep: 1,
    kravposterUtenBeloep: 1,
  });
  expect(linjen(s).betegnelse).toBe('falt_bort');
  expect(linjen(s).svar?.venter_paa_tilbud).toBeUndefined();
  expect(linjen(s).enighet?.virkning).toBe('uten_virkning');
  expect(linjen(s).kravet_staar).toBe(false);
});

it.each([false, true])(
  'godtatt avslag etter svar på to poster, vederlaget godtatt: %s (MM-U30, MM-U78, OV-U144)',
  (godtatt) => {
    const s = paaberopt();
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    s.send('TE', vederlagskrav([FAST, spunt]));
    svarVederlag(s, { P1: DELVIS, P2: FULLT });
    if (godtatt) godta(s);
    const svarId = s.u().spor.vederlag.gjeldendeSvar!.id;
    const navn = godtatt ? 'enige' : 'byggherren_har_svart';
    expect(betegnelse(s.u(), 'vederlag')).toBe(navn);
    expect(enighetensVirkning(s.u(), 'vederlag')).toBe(godtatt ? 'betinget' : null);

    godta(s, 'forhold');
    const u = s.u();
    expect(tilstander(s)).toEqual(['bortfalt', 'bortfalt']);
    expect(enighetensVirkning(u, 'vederlag')).toBeNull();
    expect(linjen(s)).toMatchObject({ betegnelse: 'falt_bort', kravet_staar: false });
    expect(enighetene(u, 'vederlag')).toMatchObject(
      godtatt ? [{ svar: { id: svarId }, virkning: 'uten_virkning' }] : []
    );
    expect(betegnelse(u, 'vederlag')).toBe('falt_bort');
  }
);

it('nytt krav med samme post etter trekk arver ikke enigheten (OV-U144 punkt 3, KA-U75)', () => {
  const s = svarMedForhold('avslaatt', true).s;
  const [post] = postene(s);
  godta(s);
  expect(betegnelse(s.u(), 'vederlag')).toBe('enige');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(betegnelse(s.u(), 'vederlag')).toBe('trukket');
  expect(enighetensVirkning(s.u(), 'vederlag')).toBeNull();
  s.send('TE', vederlagskrav([{ ...FAST, id: post!.id }]));
  expect(tilstander(s)).toEqual(['ubesvart']);
  expect(betegnelse(s.u(), 'vederlag')).toBe('venter_paa_svar');
  expect(enighetene(s.u(), 'vederlag')).toEqual([]);
});
