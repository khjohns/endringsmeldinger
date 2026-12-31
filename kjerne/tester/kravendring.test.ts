import { describe, expect, it } from 'vitest';
import { kravendringen } from '../utledning/kravendring.ts';
import type { Spor } from '../typer.ts';
import {
  FRIST_FULLT,
  sak,
  PAABEROPELSE,
  FRISTKRAV,
  INNLEGGET,
  svar,
  TREKKET,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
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
  expect(kravendringen(s.u(), versjon, [{ ...vederlag, spor: 'vederlag' }])).toEqual({
    spor: 'vederlag',
    varsel: false,
    hva: 'endret',
  });
  expect(kravendringen(s.u(), versjon, [{ ...frist, spor: 'frist' }])).toBeNull();
});

const svarPaaVarselet = (varsel: string, spor: Spor = 'vederlag') =>
  svar(spor, varsel, { varslet_i_tide: false }, {}, null);
/** Kravendringen for et svar som kjernen godtar når det legges fram. */
function leggFram(s: Sak, utkast: ReturnType<typeof svar>) {
  expect(s.avvist('BH', { type: 'brev', svar: [utkast] })).toBeNull();
  const versjon = s.journal.length;
  return () => kravendringen(s.u(), versjon, [{ ...utkast, spor: utkast.spor as Spor }]);
}
const svarPaaKravet = (s: Sak) =>
  vederlagssvar(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: true });
const trekkKravet = (s: Sak) => {
  s.send('TE', vederlagskrav([FAST]));
  const krav = s.krav('vederlag');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  return krav;
};

it.each([true, false])(
  '33.4 – bare retting av et varsel i kravgrunnlaget stopper svaret etter tilbakeføring (i tide: %s, GFK-U53)',
  (iTide) => {
    const s = paaberopt();
    const valgt = dokument(s, '33.4', '2026-10-01');
    const annet = dokument(s, '34.1.2', '2026-10-01');
    s.send('TE', vederlagskrav([FAST], { viser_til: [annet] }));
    s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [valgt] } });
    const endring = leggFram(
      s,
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], frist_varsel_ok: iTide },
        iTide ? FRIST_FULLT[1] : { resultat: 'avslaatt', godkjent_dager: 0 }
      )
    );
    const rettOgSettTilbake = (varsel: string) => {
      for (const til of ['2026-09-30', '2026-10-01'])
        s.send('TE', { type: 'retting_av_varseldato', varsel, til });
      expect(s.u().forstaatt).toBe(true);
    };
    rettOgSettTilbake(annet.varsel);
    expect(endring()).toBeNull();
    rettOgSettTilbake(valgt.varsel);
    expect(endring()).toEqual({ spor: 'frist', varsel: false, hva: 'ny_dato' });
  }
);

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
  'et nytt krav som %s, bygger på varselet i det trukne kravet (VS-U173, VS-U146 punkt 16)',
  (utfall) => {
    const s = svikt();
    const trukket = trekkKravet(s);
    const foerKravet = leggFram(s, svarPaaVarselet(trukket));
    expect(foerKravet()).toBeNull();
    s.send('TE', vederlagskrav([FAST]));
    expect(s.avvist('TE', { type: 'viser_til_varsel', til: [{ varsel: trukket }] })).toBe(
      'SAMME_VARSEL'
    );
    if (utfall === 'trekkes') s.send('TE', { type: 'trekk', spor: 'vederlag' });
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
    const vederlag = leggFram(s, svarPaaKravet(s));
    const frist = leggFram(s, svar('frist', s.krav('frist'), ...FRIST_FULLT));
    expect(vederlag()).toBeNull();
    rett(s, 'klar_over_forholdet', '2026-08-01', '2026-10-01');
    expect(vederlag()).toEqual(nyDato('vederlag', false));
    expect(frist()).toEqual(nyDato('frist', false));
  });
  it('datoen pålegget ble mottatt, stopper bare svaret på forholdet', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', FRISTKRAV);
    const vederlag = leggFram(s, svarPaaKravet(s));
    const frist = leggFram(s, svar('frist', s.krav('frist'), ...FRIST_FULLT));
    const paaForholdet = leggFram(
      s,
      svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: true })
    );
    rett(s, 'paalegg_mottatt', '2026-09-20');
    expect(paaForholdet()).toEqual(nyDato('forhold', false));
    expect(vederlag()).toBeNull();
    expect(frist()).toBeNull();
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
  const endring = () => kravendringen(s.u(), versjon, [{ ...nytt, spor: 'forhold' }]);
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

describe('datoen for varslingen ved irregulær endring (MM-U59 punkt 10, #3631)', () => {
  const klar = { klar_over_forholdet: '2026-10-01' };
  const mottatt = { paalegg_mottatt: '2026-08-01' };
  function endring(dato: Record<string, string> = klar) {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: {
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        ...dato,
      },
    });
    return s;
  }
  function rett(s: Sak, dato: Record<string, string>) {
    s.send('TE', { type: 'korrigering', gjelder: s.u().datoopplysninger.at(-1)!.id, ...dato });
  }
  it('GFK-U53. Samme brev etter trekk, men bare 33.4 vurderes mot kunnskapsdatoen', () => {
    const s = endring();
    s.send('TE', FRISTKRAV);
    const id = s.krav('frist');
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const varsling = leggFram(s, svar('frist', id, { varslet_i_tide: false }, {}, null));
    const spesifisering = leggFram(s, svar('frist', id, { spesifisert_krav_ok: false }, {}, null));
    rett(s, { klar_over_forholdet: '2026-08-01' });
    expect(varsling()).toEqual({ spor: 'frist', varsel: true, hva: 'ny_dato' });
    expect(spesifisering()).toBeNull();
  });

  const krev = (s: Sak) => s.send('TE', vederlagskrav([{ ...FAST, beloep: 100000 }]));
  const delvis = { ...DELVIS, godkjent_beloep: 60000 };
  function utkast(s: Sak, valg: string) {
    const innsigelse = ['for_sent', 'mangler', 'for_sent_og_mangler'].includes(valg);
    return vederlagssvar(
      s,
      { P1: { ...delvis, ...(innsigelse && { hvis_for_sent: 0 }) } },
      innsigelse
        ? { hovedkrav_varslet_i_tide: false, mener_om_varselet: valg }
        : valg === 'ubesvart'
          ? {}
          : { hovedkrav_varslet_i_tide: valg === 'ingen' ? true : null }
    );
  }
  for (const [spor, hjemmel] of [
    ['frist', '33.4'],
    ['vederlag', '34.1.2'],
  ] as const) {
    for (const varsel of [true, false]) {
      it.each([
        ['retter kunnskapsdatoen', klar, { klar_over_forholdet: '2026-08-01' }, true],
        ['fjerner kunnskapsdatoen', klar, mottatt, true],
        ['legger til kunnskapsdatoen', mottatt, klar, true],
        ['retter bare mottaksdatoen', mottatt, { paalegg_mottatt: '2026-08-02' }, false],
      ] as const)(
        hjemmel +
          (varsel ? ' eget varsel' : ' krav') +
          ' når totalentreprenøren %s og retter tilbake',
        (_, fra, til, stopp) => {
          const s = endring(fra);
          const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
          const id = (rad.data.utsagn as { id: string }[])[0]!.id;
          if (!varsel) {
            if (spor === 'frist') s.send('TE', FRISTKRAV);
            else krev(s);
          }
          const les = leggFram(
            s,
            varsel
              ? svarPaaVarselet(id, spor)
              : spor === 'frist'
                ? svar(spor, s.krav(spor), ...FRIST_FULLT)
                : utkast(s, 'for_sent')
          );
          expect(les()).toBeNull();
          for (const dato of [til, fra]) {
            rett(s, dato);
            expect(les()).toEqual(stopp ? { spor, varsel, hva: 'ny_dato' } : null);
          }
        }
      );
    }
  }
  for (const [navn, start] of [
    ['svikt', svikt],
    ['endring', endring],
  ] as const) {
    it.each(['for_sent', 'mangler', 'for_sent_og_mangler', 'ingen', 'ubesvart', 'null'])(
      navn + ' med 100 000 kr krevd og 60 000 kr vurdert, valg %s (VS-U167)',
      (valg) => {
        const s = start();
        krev(s);
        const brev = utkast(s, valg);
        if (navn === 'svikt' && (valg === 'ubesvart' || valg === 'null')) {
          expect(s.avvist('BH', { type: 'brev', svar: [brev] })).toBe('UGYLDIG_VURDERING');
          return;
        }
        const les = leggFram(s, brev);
        rett(s, { klar_over_forholdet: '2026-08-01' });
        expect(les()).toEqual(
          valg === 'ubesvart' || valg === 'null'
            ? null
            : { spor: 'vederlag', varsel: false, hva: 'ny_dato' }
        );
      }
    );
  }

  it.each(['ubesvart', 'null', 'ingen'])(
    'revisjon etter innsigelse, valg %s (#3631, VS-U178)',
    (valg) => {
      const s = endring();
      krev(s);
      s.send('BH', { type: 'brev', svar: [utkast(s, 'mangler')] });
      const erstatter = s.u().spor.vederlag.gjeldendeSvar!.id;
      const nytt = utkast(s, valg);
      const revisjon = { type: 'revisjon', erstatter, svar: nytt };
      const avvisning = valg === 'ingen' ? null : 'UGYLDIG_VURDERING';
      expect(s.avvist('BH', revisjon)).toBe(avvisning);
      const versjon = s.journal.length;
      rett(s, mottatt);
      expect(kravendringen(s.u(), versjon, [{ ...nytt, spor: 'vederlag' }])).toEqual(
        valg === 'ingen' ? { spor: 'vederlag', varsel: false, hva: 'ny_dato' } : null
      );
      if (valg !== 'ingen') {
        expect(s.avvist('BH', revisjon)).toBe('UGYLDIG_VURDERING');
        expect(s.u().spor.vederlag.gjeldendeSvar!.id).toBe(erstatter);
        return;
      }
      s.send('BH', revisjon);
      expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter).toContainEqual(
        expect.objectContaining({ art: 'rettidighet', hjemmel: '34.1.2', iTide: true })
      );
    }
  );
});

describe('godtakelse mens en revisjon venter (#3631, VS-U146 punkt 12)', () => {
  function leggFramRevisjon(s: Sak, spor: Spor, nytt: ReturnType<typeof svar>) {
    const erstatter = s.u().spor[spor].gjeldendeSvar!.id;
    const revisjon = { type: 'revisjon', erstatter, svar: nytt };
    expect(s.avvist('BH', revisjon)).toBeNull();
    const versjon = s.journal.length;
    const les = () => kravendringen(s.u(), versjon, [{ ...nytt, spor, erstatter }]);
    expect(les()).toBeNull();
    return les;
  }

  it.each([80000, 40000, 60000])(
    '60 000 av 100 000 kr er godtatt før ny framlegging av %i kr',
    (beloep) => {
      const s = paaberopt();
      s.send('TE', vederlagskrav([{ ...FAST, beloep: 100000 }]));
      const vurdering = (kr: number) => ({ P1: { ...DELVIS, godkjent_beloep: kr } });
      s.send('BH', { type: 'brev', svar: [vederlagssvar(s, vurdering(60000))] });
      const nytt = vederlagssvar(s, vurdering(beloep), {}, 'Mengdene er kontrollert.');
      const les = leggFramRevisjon(s, 'vederlag', nytt);
      godta(s);
      expect(les()).toEqual({ spor: 'vederlag', varsel: false, hva: 'godtatt_svar' });
      leggFramRevisjon(s, 'vederlag', nytt);
    }
  );

  it('godtakelsen av ti dager stanser bare revisjonen av fristsvaret', () => {
    const s = paaberopt();
    s.send('TE', FRISTKRAV);
    s.send('TE', vederlagskrav([FAST]));
    const dager = (antall: number) =>
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], dager: antall },
        { resultat: 'delvis_godkjent', godkjent_dager: antall }
      );
    const beloep = vederlagssvar(s, { P1: DELVIS });
    s.send('BH', { type: 'brev', svar: [beloep, dager(10)] });
    const frist = leggFramRevisjon(s, 'frist', dager(15));
    const vederlag = leggFramRevisjon(
      s,
      'vederlag',
      vederlagssvar(s, { P1: { ...DELVIS, godkjent_beloep: 80000 } })
    );
    godta(s, 'frist');
    expect(vederlag()).toBeNull();
    expect(frist()).toEqual({ spor: 'frist', varsel: false, hva: 'godtatt_svar' });
    leggFramRevisjon(s, 'frist', dager(15));
  });

  it('godtatt innsigelse etter punkt 32.2 stopper revisjonen i en åpen sak (VS-U168)', () => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    const nytt = svar('forhold', s.krav('forhold'), {
      resultat: 'godkjent',
      grunnlag_varslet_i_tide: true,
    });
    const les = leggFramRevisjon(s, 'forhold', nytt);
    godta(s, 'forhold');
    expect(s.u().spor.vederlag.gjeldendeKrav).toBeNull();
    expect(les()).toEqual({ spor: 'forhold', varsel: false, hva: 'godtatt_svar' });
    leggFramRevisjon(s, 'forhold', nytt);
  });
});

it.each([
  { innsigelse: true, valgt: true },
  { innsigelse: true, valgt: false },
  { innsigelse: false, valgt: true },
  { innsigelse: false, valgt: false },
])(
  '33.6.2 – ny begrunnelse mens fristsvaret venter, valgt forespørsel $valgt, innsigelse $innsigelse (VS-U163, GFK-U53)',
  ({ innsigelse, valgt }) => {
    const s = paaberopt();
    const spoer = (gjelder: string) => {
      const rad = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder });
      const [punkt] = rad.data.utsagn as { id: string }[];
      return { hendelse: rad.event_id, element: punkt!.id, dato: rad.tidsstempel.slice(0, 10) };
    };
    const a = spoer('Når kan tegningene til fasaden leveres?');
    const b = spoer('Når kan tegningene til taket leveres?');
    s.send('TE', {
      ...FRISTKRAV,
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 14 }] },
      utdypning: 'Pelingen tar to uker lenger.',
    });
    const krav = s.krav('frist');
    const utkast = svar(
      'frist',
      krav,
      {
        ...FRIST_FULLT[0],
        dager: 14,
        foresporsler: [a],
        foresporsel_svar_ok: !innsigelse,
        ...(innsigelse && { mener_om_svaret: 'mangler' }),
      },
      innsigelse
        ? { resultat: 'avslaatt', godkjent_dager: 0 }
        : { resultat: 'godkjent', godkjent_dager: 14 }
    );
    const endring = leggFram(s, utkast);
    expect(endring()).toBeNull();
    const foer = structuredClone(s.journal);
    const rad = s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [valgt ? a : b],
      utdypning: 'Vi vet ennå ikke når tegningene kommer.',
    });
    const id = (rad.data.utsagn as { id: string }[])[0]!.id;
    expect(s.u().forstaatt).toBe(true);
    expect(s.krav('frist')).toBe(krav);
    expect(s.u().spor.frist.foresporsler).toMatchObject([
      { foresporsel: a.element, svar: valgt ? id : null },
      { foresporsel: b.element, svar: valgt ? null : id },
    ]);
    expect.soft(endring()).toEqual(valgt ? { spor: 'frist', varsel: false, hva: 'endret' } : null);
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
    // En ny framlegging på dagens grunnlag gjelder nå begrunnelsen hvis TE svarte på A.
    expect(leggFram(s, utkast)()).toBeNull();
    s.send('BH', { type: 'brev', svar: [utkast] });
    expect(s.u().spor.frist.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({
        art: 'rettidighet',
        hjemmel: '33.6.2',
        gjelder: valgt ? id : a.element,
        iTide: !innsigelse,
      })
    );
  }
);
