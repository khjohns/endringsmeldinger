import { describe, expect, it } from 'vitest';
import { kravendringen } from '../utledning/kravendring.ts';
import type { Spor } from '../typer.ts';
import { FRISTKRAV, INNLEGGET, svar, TREKKET, vederlagskrav, vederlagssvar } from './brevsak.ts';
import {
  DELVIS,
  dokument,
  FAST,
  forhold,
  godta,
  paaberopt,
  postene,
  SAERSKILT,
  type Sak,
  svikt,
  varsle,
} from './omleggingsforloep.ts';

it.each(['Betong', 'Armering', 'Forskaling'])(
  'kunnskapsdatoen for %s rettes frem og tilbake etter framlegging (GFK-U49, VS-U146 punkt 17)',
  (arbeid) => {
    const s = paaberopt();
    const navn = ['Betong', 'Armering', 'Forskaling'];
    const varsler = varsle(s, '34.1.3', ...navn);
    const gjelder = varsler[navn.indexOf(arbeid)]!.varsel;
    const oppgi = (dato: string) =>
      s.send('TE', { type: 'kunnskapsdato', gjelder, klar_over_utgiftene: dato });
    oppgi('2026-09-28');
    s.send(
      'TE',
      vederlagskrav([
        {
          ...SAERSKILT,
          varsler: varsler.slice(0, 2).map((v) => ({ hjemmel: '34.1.3', ...v })),
        },
      ])
    );
    const utkast = vederlagssvar(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } });
    const brev = { type: 'brev', svar: [{ ...utkast, spor: 'vederlag' as const }] };
    expect(s.avvist('BH', brev)).toBeNull();
    const versjon = s.journal.length;
    const endring = () => kravendringen(s.u(), versjon, brev.svar);
    expect(endring()).toBeNull();
    oppgi('2026-09-30');
    oppgi('2026-09-28');
    expect(s.u().forstaatt).toBe(true);
    expect(endring()).toEqual(
      arbeid === 'Forskaling' ? null : { spor: 'vederlag', varsel: false, hva: 'ny_dato' }
    );
  }
);

it('en henvisning i vederlagskravet endrer ikke varselet etter punkt 33.4 (GFK-U49, VS-U164)', () => {
  const s = svikt();
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const id = (rad.data.utsagn as { id: string }[])[0]!.id;
  s.send('TE', vederlagskrav([FAST]));
  const frist = svar('frist', id, { varslet_i_tide: false }, {}, null);
  const vederlag = vederlagssvar(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: true });
  expect(s.avvist('BH', { type: 'brev', svar: [frist] })).toBeNull();
  expect(s.avvist('BH', { type: 'brev', svar: [vederlag] })).toBeNull();
  const versjon = s.journal.length;
  s.send('TE', { type: 'viser_til_varsel', til: [{ varsel: id }] });
  expect(kravendringen(s.u(), versjon, [{ spor: 'vederlag', gjelder: vederlag.gjelder }])).toEqual({
    spor: 'vederlag',
    varsel: false,
    hva: 'endret',
  });
  expect(kravendringen(s.u(), versjon, [{ spor: 'frist', gjelder: id }])).toBeNull();
});

const svarPaaVarselet = (varsel: string, spor: Spor = 'vederlag') =>
  svar(spor, varsel, { varslet_i_tide: false }, {}, null);
/** Kravendringen for et svar som kjernen godtar når det legges fram. */
function leggFram(s: Sak, utkast: ReturnType<typeof svar>) {
  expect(s.avvist('BH', { type: 'brev', svar: [utkast] })).toBeNull();
  const versjon = s.journal.length;
  return () => kravendringen(s.u(), versjon, [utkast as { spor: Spor; gjelder: string }]);
}
const svarPaaKravet = (s: Sak) =>
  vederlagssvar(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: true });
const trekkKravet = (s: Sak) => {
  s.send('TE', vederlagskrav([FAST]));
  const krav = s.krav('vederlag');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  return krav;
};

it.each(['32.2', '34.1.2'])(
  'samme e-post er to varsler, og datoen etter punkt %s rettes frem og tilbake (VS-U146 punkt 8 og 11, GFK-U50)',
  (hjemmel) => {
    const s = paaberopt();
    const epost = dokument(s, '32.2', '2026-10-01');
    const fra = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
    s.send('TE', { type: 'bytte_av_varsel', fra, til: [epost] });
    s.send('TE', vederlagskrav([FAST], { viser_til: [epost] }));
    const { viser_til: viserTil } = s.u().spor.vederlag.gjeldendeKrav!.innhold as {
      viser_til: { id: string }[];
    };
    const endring = leggFram(s, vederlagssvar(s, { P1: DELVIS }));
    const varsel = hjemmel === '32.2' ? epost.varsel : viserTil[0]!.id;
    for (const til of ['2026-09-30', '2026-10-01'])
      s.send('TE', { type: 'retting_av_varseldato', varsel, til });
    expect(endring()).toEqual(
      hjemmel === '32.2' ? null : { spor: 'vederlag', varsel: false, hva: 'ny_dato' }
    );
  }
);

it.each([true, false])(
  'ny kunnskapsdato for varselet etter punkt 34.1.3 når kravposten bygger på det: %s (VS-U146 punkt 8 og 17)',
  (bygger) => {
    const s = svikt();
    const [betong] = varsle(s, '34.1.3', 'Betong');
    s.send(
      'TE',
      bygger
        ? vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...betong }] }])
        : vederlagskrav([FAST], { viser_til: [betong] })
    );
    const vurdering = bygger ? { ...DELVIS, saerskilt_varslet_i_tide: true } : DELVIS;
    const endring = leggFram(
      s,
      vederlagssvar(s, { P1: vurdering }, { hovedkrav_varslet_i_tide: true })
    );
    s.send('TE', {
      type: 'kunnskapsdato',
      gjelder: betong!.varsel,
      klar_over_utgiftene: '2026-09-28',
    });
    expect(endring()).toEqual(bygger ? { spor: 'vederlag', varsel: false, hva: 'ny_dato' } : null);
  }
);

it('kravet viser etter punkt 34.1.2 til varselet etter punkt 34.1.3 svaret gjelder for seg (VS-U146 punkt 8 og 16)', () => {
  const s = svikt();
  const [varsel] = varsle(s, '34.1.3', 'Betong');
  s.send('TE', vederlagskrav([FAST]));
  const paaVarselet = leggFram(s, svarPaaVarselet(varsel!.varsel));
  const paaKravet = leggFram(s, svarPaaKravet(s));
  s.send('TE', { type: 'viser_til_varsel', til: [varsel] });
  expect(s.avvist('BH', { type: 'brev', svar: [svarPaaVarselet(varsel!.varsel)] })).toBeNull();
  expect(paaVarselet()).toBeNull();
  expect(paaKravet()).toEqual({ spor: 'vederlag', varsel: false, hva: 'endret' });
});

it.each([
  ['vederlag', '34.1.2', vederlagskrav([FAST]), FRISTKRAV],
  ['frist', '33.4', FRISTKRAV, vederlagskrav([FAST])],
] as const)(
  'et nytt krav om %s bygger på varselet svaret gjelder for seg (VS-U146 punkt 16, GFK-U49)',
  (spor, hjemmel, krav, annetKrav) => {
    const s = svikt();
    const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    const { id } = (rad.data.utsagn as { id: string }[])[0]!;
    const endring = leggFram(s, svarPaaVarselet(id, spor));
    s.send('TE', annetKrav);
    expect(endring()).toBeNull();
    s.send('TE', krav);
    expect(endring()).toEqual({ spor, varsel: true, hva: 'endret' });
    s.send('TE', { type: 'trekk', spor });
    expect(endring()).toEqual({ spor, varsel: true, hva: 'endret' });
    expect(leggFram(s, svarPaaVarselet(id, spor))()).toBeNull();
  }
);

it.each(['et kort brev', 'nye kravversjoner'])(
  'kravposten byttes til varselet svaret gjelder for seg, og tilbake, i %s (VS-U146 punkt 11 og 16, GFK-U49)',
  (hvordan) => {
    const s = paaberopt();
    const [a, b, c] = varsle(s, '34.1.3', 'Betong', 'Armering', 'Forskaling');
    const krev = (varsel: typeof a, id?: string) =>
      s.send(
        'TE',
        vederlagskrav([
          { ...SAERSKILT, ...(id && { id }), varsler: [{ hjemmel: '34.1.3', ...varsel }] },
        ])
      );
    krev(a);
    const { id } = postene(s)[0]!;
    const paaB = leggFram(s, svarPaaVarselet(b!.varsel));
    const paaC = leggFram(s, svarPaaVarselet(c!.varsel));
    if (hvordan === 'nye kravversjoner') for (const varsel of [b, a]) krev(varsel, id);
    else {
      s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
      s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
    }
    expect(postene(s)[0]!.varsler).toMatchObject([{ id: a!.varsel }]);
    expect(paaB()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
    expect(paaC()).toBeNull();
  }
);

it('svaret på varselet i et trukket krav faller bort med påberopelsen, og ikke med et innlegg (VS-U146 punkt 16 og 20)', () => {
  const s = svikt();
  const endring = leggFram(s, svarPaaVarselet(trekkKravet(s)));
  s.send('TE', { ...INNLEGGET, gjelder: s.u().spor.forhold.gjeldendeKrav!.dokument });
  expect(endring()).toBeNull();
  s.send('TE', TREKKET);
  expect(endring()).toEqual({ spor: 'vederlag', varsel: true, hva: 'falt_bort' });
});

it.each(['står', 'trekkes'])(
  'et nytt krav som %s, viser til varselet i det trukne kravet (VS-U146 punkt 16, #3631)',
  (utfall) => {
    const s = svikt();
    const trukket = trekkKravet(s);
    const foerKravet = leggFram(s, svarPaaVarselet(trukket));
    s.send('TE', vederlagskrav([FAST]));
    expect(foerKravet()).toBeNull();
    const endring = leggFram(s, svarPaaVarselet(trukket));
    expect(endring()).toBeNull();
    s.send('TE', { type: 'viser_til_varsel', til: [{ varsel: trukket }] });
    if (utfall === 'trekkes') s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(endring()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
    expect(foerKravet()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
    if (utfall === 'trekkes') expect(leggFram(s, svarPaaVarselet(trukket))()).toBeNull();
  }
);

it.each(['bygger på varselet', 'byttes til varselet'])(
  'et krav som %s, trekkes mens et svar på varselet for seg venter (VS-U146 punkt 16, #3631)',
  (hvordan) => {
    const s = paaberopt();
    const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
    const krev = (varsel: typeof a) =>
      s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...varsel }] }]));
    const bytter = hvordan === 'byttes til varselet';
    if (bytter) krev(a);
    const endring = leggFram(s, svarPaaVarselet(b!.varsel));
    if (bytter) s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    else krev(b);
    expect(endring()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(endring()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
    expect(leggFram(s, svarPaaVarselet(b!.varsel))()).toBeNull();
  }
);

it.each(['ny post', 'samme post'])(
  'etter bytte, trekk og nytt krav med %s må svaret på B legges fram på nytt (#3631)',
  (valg) => {
    const s = paaberopt();
    const [a, b, c] = varsle(s, '34.1.3', 'Betong', 'Armering', 'Forskaling');
    const krev = (id?: string) =>
      s.send(
        'TE',
        vederlagskrav([{ ...SAERSKILT, ...(id && { id }), varsler: [{ hjemmel: '34.1.3', ...a }] }])
      );
    krev();
    const id = postene(s)[0]!.id;
    const paaB = svarPaaVarselet(b!.varsel);
    const opprinnelig = leggFram(s, paaB);
    const uberoert = leggFram(s, svarPaaVarselet(c!.varsel));
    s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    krev(valg === 'samme post' ? id : undefined);
    expect(opprinnelig()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
    expect(uberoert()).toBeNull();
    expect(leggFram(s, paaB)()).toBeNull();
  }
);

describe('totalentreprenøren retter når de ble klar over forholdet, og retter tilbake (#3631)', () => {
  /** Hver retting viser til brevet med den siste opplysningen. */
  const rett = (s: Sak, felt: string, ...datoer: string[]) => {
    let gjelder = s.krav('forhold');
    for (const dato of datoer) {
      const rad = s.send('TE', { type: 'korrigering', gjelder, [felt]: dato });
      gjelder = (rad.data.utsagn as { id: string }[])[0]!.id;
    }
  };
  const nyDato = (spor: Spor, varsel: boolean) => ({ spor, varsel, hva: 'ny_dato' });
  it.each([
    ['34.1.2', 'vederlag'],
    ['33.4', 'frist'],
    ['34.1.3', 'vederlag'],
  ] as const)('et svar på varselet etter punkt %s for seg', (hjemmel, spor) => {
    const s = svikt();
    const rad = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel, ...(hjemmel === '34.1.3' && { gjelder: 'Betong' }) }],
    });
    const { id } = (rad.data.utsagn as { id: string }[])[0]!;
    const endring = leggFram(s, svarPaaVarselet(id, spor));
    rett(s, 'klar_over_forholdet', '2026-08-01', '2026-10-01');
    expect(endring()).toEqual(hjemmel === '34.1.3' ? null : nyDato(spor, true));
  });
  it('svarene på vederlaget og fristen ved svikt', () => {
    const s = svikt();
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', FRISTKRAV);
    const versjon = s.journal.length;
    const endring = (spor: Spor) =>
      kravendringen(s.u(), versjon, [{ spor, gjelder: s.krav(spor) }]);
    expect(endring('vederlag')).toBeNull();
    rett(s, 'klar_over_forholdet', '2026-08-01', '2026-10-01');
    expect(endring('vederlag')).toEqual(nyDato('vederlag', false));
    expect(endring('frist')).toEqual(nyDato('frist', false));
  });
  it('datoen pålegget ble mottatt, stopper bare svaret på forholdet', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', FRISTKRAV);
    const versjon = s.journal.length;
    const endring = (spor: Spor) =>
      kravendringen(s.u(), versjon, [{ spor, gjelder: s.krav(spor) }]);
    rett(s, 'paalegg_mottatt', '2026-09-20');
    expect(endring('forhold')).toEqual(nyDato('forhold', false));
    expect(endring('vederlag')).toBeNull();
    expect(endring('frist')).toBeNull();
  });
});

it('totalentreprenøren godtar avslaget mens et nytt svar på påberopelsen venter (OV-U151, VS-U146 punkt 20)', () => {
  const s = paaberopt();
  const avslag = forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  const nytt = svar('forhold', s.krav('forhold'), {
    resultat: 'godkjent',
    grunnlag_varslet_i_tide: true,
  });
  const { id: erstatter } = (avslag.data.svar as { id: string }[])[0]!;
  expect(s.avvist('BH', { type: 'revisjon', erstatter, svar: nytt })).toBeNull();
  const versjon = s.journal.length;
  const endring = () =>
    kravendringen(s.u(), versjon, [{ spor: 'forhold', gjelder: s.krav('forhold') }]);
  expect(endring()).toBeNull();
  godta(s, 'forhold');
  expect(s.avvist('BH', { type: 'revisjon', erstatter, svar: nytt })).toBe('SAK_AVSLUTTET');
  expect(endring()).toEqual({ spor: 'forhold', varsel: false, hva: 'falt_bort' });
});

it.each(['godkjent', 'avslaatt'])(
  'byggherrens eget svar på forholdet, %s, endrer ikke kravet et vederlagssvar gjelder (GFK-U49)',
  (resultat) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    const endring = leggFram(s, vederlagssvar(s, { P1: DELVIS }));
    forhold(s, { resultat, grunnlag_varslet_i_tide: true });
    expect(endring()).toBeNull();
    s.send('TE', vederlagskrav([{ ...FAST, id: postene(s)[0]!.id }]));
    expect(endring()).toEqual({ spor: 'vederlag', varsel: false, hva: 'endret' });
  }
);

it('kravposten er byttet bort fra varselet før svaret på det legges fram for seg (VS-U146 punkt 11 og 16, GFK-U7)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  const endring = leggFram(s, svarPaaVarselet(a!.varsel));
  expect(endring()).toBeNull();
  s.send('TE', { type: 'bytte_av_varsel', fra: b!.varsel, til: [a] });
  expect(endring()).toEqual({ spor: 'vederlag', varsel: true, hva: 'endret' });
});

it.each(['trukket', 'erstattet'])(
  'datoen for varselet det %s kravet viste til i et kort brev, rettes (OV-U144, VS-U164, GFK-U50)',
  (foerste) => {
    const s = svikt();
    const epost = dokument(s, '34.1.2', '2026-10-01');
    s.send('TE', vederlagskrav([FAST]));
    const { id } = postene(s)[0]!;
    s.send('TE', { type: 'viser_til_varsel', til: [epost] });
    if (foerste === 'trukket') s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', vederlagskrav([{ ...FAST, ...(foerste === 'erstattet' && { id }) }]));
    const { betegnelse } = postene(s)[0]!;
    const endring = leggFram(
      s,
      vederlagssvar(s, { [betegnelse]: DELVIS }, { hovedkrav_varslet_i_tide: true })
    );
    s.send('TE', { type: 'retting_av_varseldato', varsel: epost.varsel, til: '2026-09-30' });
    expect(endring()).toEqual(
      foerste === 'trukket' ? null : { spor: 'vederlag', varsel: false, hva: 'ny_dato' }
    );
  }
);
