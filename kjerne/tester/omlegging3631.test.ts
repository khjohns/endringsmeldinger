import { describe, expect, it } from 'vitest';
import { rapporten } from '../utledning/rapport.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { PAABEROPELSE, sak, vederlagskrav, TREKKET } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  REGNING,
  TILBUDSTILFELLER,
  tilbudsforloep,
  dokument,
  dokumentvarslet,
  etterGodtattInnsigelse,
  forhold,
  godta,
  paaberopt,
  svarVederlag,
  tekst,
  varselbytte,
  toPoster,
  samletForholdsvarsel,
  uavklartOppgjoer,
  toEnhetsprisvarsler,
  brevEllerDokument,
  frafallFoerAvslag,
  flereInnsigelser,
} from './omleggingsforloep.ts';

describe('Tilbud og tap (#3560 svar 8 A, OV-U115 punkt 5a og 25, VS-U164)', () => {
  it.each(TILBUDSTILFELLER)('$navn: svaret, godtakelsen, rapporten og sakslisten', (tilfelle) => {
    const { s, svarbrev } = tilbudsforloep(tilfelle);
    const aksept = godta(s);
    const u = s.u();
    const v = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31')
      .koene[0]!.vederlag;
    expect(
      tekst(svarbrev).includes('Kravposten venter på spesifisert tilbud og er ikke avgjort.')
    ).toBe(tilfelle.venter);
    expect(
      tekst(aksept).includes('Kravposten venter på spesifisert tilbud og er ikke avgjort.')
    ).toBe(tilfelle.venter);
    expect(aksept.data.utsagn).toMatchObject([
      {
        utfall: {
          poster: [
            { godtatt: tilfelle.venter ? { venter_paa: 'tilbud' } : { form: 'tapt' } },
            { godtatt: { beloep: 100000 } },
          ],
        },
      },
    ]);
    expect(v.enigheter[0]).toMatchObject({ beloep: 100000 });
    expect(v.enigheter[0]?.venter_paa_tilbud).toEqual(tilfelle.venter ? ['P1'] : undefined);
    expect(sakslinjen(u).vederlag.enighet).toMatchObject({ beloep: 100000 });
    expect(sakslinjen(u).vederlag.enighet?.venter_paa_tilbud).toEqual(
      tilfelle.venter ? ['P1'] : undefined
    );
    if (tilfelle.navn === 'taket står igjen')
      expect(tekst(svarbrev)).toContain('Arbeidet med taket');
  });
});
it('godtakelsen identifiserer hvilket av to varsler innsigelsen gjelder etter byttet (VS-U146 punkt 8, 11, 12 og 15)', () => {
  const a = varselbytte('Betong');
  const b = varselbytte('Armering');
  const akseptA = tekst(godta(a.s));
  const akseptB = tekst(godta(b.s));
  expect(tekst(a.svarbrev)).not.toBe(tekst(b.svarbrev));
  expect(akseptA).toContain('Betong');
  expect(akseptB).toContain('Armering');
  expect(akseptA).not.toBe(akseptB);
});
it('rettingen endrer svarets varseldato, men ikke beløpet (VS-U146 punkt 11 og 15)', () => {
  const a = dokumentvarslet(false);
  const b = dokumentvarslet(true);
  const akseptA = godta(a.s);
  const akseptB = godta(b.s);
  expect(tekst(a.svarbrev)).toContain('1. oktober 2026');
  expect(tekst(b.svarbrev)).toContain('2. oktober 2026');
  expect(tekst(a.svarbrev)).not.toBe(tekst(b.svarbrev));
  for (const rad of [akseptA, akseptB])
    expect(rad.data.utsagn).toMatchObject([{ utfall: { poster: [{ godtatt: { beloep: 0 } }] } }]);
});
it('første påberopelse må velge varselet som finnes i dokumentet (VS-U146 punkt 9 og 10, V1)', () => {
  const s = sak();
  const d = dokument(s, '32.2', '2026-10-01');
  expect(s.avvist('TE', { ...PAABEROPELSE, varsler: [d] })).toBeNull();
  expect(s.avvist('TE', { ...PAABEROPELSE, varsler: undefined })).toBe('VARSELVALGET_MANGLER');
});
it('kravbrevet bevarer vilkåret for subsidiært frafall (VS-U167 svar 82 B, GR-U34 punkt 12)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: false });
  const krav = s.send('TE', vederlagskrav([FAST]));
  expect(tekst(krav)).toMatch(
    /frafal[^\n]*innsigelsen ikke fører frem|innsigelsen ikke fører frem[^\n]*frafal/i
  );
});
it('godtakelse etter ny påberopelse erklærer ikke uenighet om den godtatte innsigelsen (KA-U88 punkt 6 og 12, GR-U34 punkt 14, #3623 spørsmål 6)', () => {
  const { s } = etterGodtattInnsigelse();
  const brev = tekst(godta(s));
  expect(brev).toContain('100 000 kr');
  expect(brev).toContain('Godtakelsen gjelder bare dersom forholdet gir grunnlag for kravet.');
  expect(brev).not.toMatch(/(?:uenig|men ikke)[^\n]*forholdet/i);
});
it('rapporten bevarer subsidiært beløp etter godtatt avslag (GR-U34 punkt 12, KA-U88 punkt 6 og 12, VS-U146 punkt 20)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  svarVederlag(s, { P1: DELVIS });
  godta(s);
  godta(s, 'forhold');
  const u = s.u();
  expect(
    rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31').koene[0]!
      .vederlag.svar
  ).toMatchObject({
    prinsipalt: { resultat: 'avslaatt', beloep: 0 },
    subsidiaert: { beloep: 100000 },
  });
});
it('trekk etter endringsordre avslutter saken og identifiserer kravet som faller bort (VS-U146 punkt 19 og 20)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  s.send('TE', vederlagskrav([FAST]));
  const brev = tekst(s.send('TE', TREKKET));
  expect(avsluttetAvTe(s.u())).toBe(true);
  expect(brev).toContain('Saken er avsluttet');
  expect(brev).toMatch(/kravet om justering av vederlaget[^\n]*brev/i);
});
it('ulike nye varsler etter punkt 34.4 gir forskjellige kravbrev (VS-U146 punkt 8 og 9)', () => {
  const brev = (gjelder: string) => {
    const s = paaberopt();
    return tekst(
      s.send(
        'TE',
        vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', kravet: true, gjelder }] }, FAST])
      )
    );
  };
  expect(brev('Graving')).toContain('Varselet gjelder «Graving».');
  expect(brev('Pigging')).toContain('Varselet gjelder «Pigging».');
  expect(brev('Graving')).not.toBe(brev('Pigging'));
});
it('kravet selv som nytt varsel etter punkt 34.1.2 kommer fram (VS-U164, VS-U146 punkt 8 og 9)', () => {
  const s = paaberopt();
  dokument(s, '34.1.2', '2026-10-01');
  const nytt = s.vis('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  const foer = s.vis('TE', vederlagskrav([FAST]));
  expect(nytt).not.toBeNull();
  expect(foer).not.toBeNull();
  expect(nytt).not.toEqual(foer);
});

it('gjentatt innsigelse for P1 beholder første dato, frafall endrer bare P1 (VS-U146 punkt 12 og 13, VS-U165)', () => {
  const { s, med, uten } = toPoster();
  const gjentatt = svarVederlag(s, { P1: med, P2: uten });
  const gjentattTekst = tekst(gjentatt);
  const frafalt = svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true }, P2: uten });
  const aksept = godta(s);
  expect(gjentattTekst).toMatch(/(?:jf\. innsigelsen|først)[^\n]*6\. oktober 2026/);
  expect(tekst(frafalt)).toMatch(/gir opp[^\n]*Betong/);
  expect(tekst(frafalt)).not.toMatch(/gir opp[^\n]*Armering/);
  expect(aksept.data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { beloep: 100000 } }, { godtatt: { beloep: 80000 } }] } },
  ]);
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 180000 });
});

it('gjentatt innsigelse mot B beholder første dato når påberopelsen bygger på A og B (VS-U146 punkt 12 og 13, VS-U166)', () => {
  const { svarbrev } = samletForholdsvarsel();
  expect(tekst(svarbrev)).toMatch(/6\. oktober 2026/);
});
it('godtatt avslag avslutter saken og identifiserer kravet som faller bort (VS-U146 punkt 20)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  const aksept = tekst(godta(s, 'forhold'));
  expect(avsluttetAvTe(s.u())).toBe(true);
  expect(aksept).toContain('Saken er avsluttet.');
  expect(aksept).toMatch(
    /Kravet om justering av vederlaget i brev [^\n]*3\. oktober 2026 faller bort/
  );
});

it('rapporten teller ikke uavklart subsidiært oppgjør som godkjent oppgjørsform (VS-U158 arbeidsvalg a, VS-U146 punkt 15 V7)', () => {
  const { s } = uavklartOppgjoer();
  const u = s.u();
  const rapport = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31')
    .koene[0]!.vederlag;
  expect(rapport.svar?.subsidiaert?.antall_uten_fast_beloep).toBe(0);
});
it('ett kort brev kan bytte til to varsler og svaret kan fortsatt godtas (VS-U146 punkt 9–12)', () => {
  const { s, a, b, fra } = toEnhetsprisvarsler(true);
  const brev = tekst(s.send('TE', { type: 'bytte_av_varsel', fra, til: [a, b] }));
  const aksept = tekst(godta(s));
  expect(brev).toContain('1. oktober 2026');
  expect(brev).toContain('2. oktober 2026');
  expect(aksept).toContain('Regningsarbeid');
});

it('varsel i brev og dokument med samme dato gir samme opplysninger om beløp og tap (VS-U146 punkt 10 og 15, VS-U164)', () => {
  for (const iDokument of [false, true]) {
    const { s, svarbrev } = brevEllerDokument(iDokument);
    const aksept = godta(s);
    expect(tekst(svarbrev)).toContain('3. oktober 2026');
    expect(tekst(svarbrev)).toContain('100 000 kr');
    expect(tekst(svarbrev)).toContain('er tapt');
    expect(aksept.data.utsagn).toMatchObject([
      { utfall: { poster: [{ godtatt: { beloep: 0 } }] } },
    ]);
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 0 });
  }
});
it('avslag etter frafall opplyser om frafallet, og enighet om 100 000 kr er betinget (#3560 svar 7 A, GR-U34 punkt 12)', () => {
  const { s, svarbrev } = frafallFoerAvslag();
  godta(s);
  expect(tekst(svarbrev)).toMatch(/I brev 3 av 4\. oktober 2026 frafalt byggherren pålegget/);
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({
    beloep: 100000,
    virkning: 'betinget',
  });
});
it('svar på dokumentvarsel etter punkt 32.2 identifiserer datoen (VS-U146 punkt 10, 12 og V1)', () => {
  const s = sak();
  const d = dokument(s, '32.2', '2026-10-01');
  s.send('TE', { ...PAABEROPELSE, varsler: [d] });
  s.send('TE', vederlagskrav([FAST]));
  const brev = tekst(forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }));
  expect(brev).toMatch(/varselet[^\n]*1\. oktober 2026 kom for sent/);
});

it('beløpet for P1 forutsetter begge innsigelsene, mens P2 er uberørt (VS-U165, LV-U107)', () => {
  const { s, svarbrev } = flereInnsigelser();
  const aksept = godta(s);
  expect(tekst(svarbrev)).toMatch(
    /ingen av innsigelsene[^\n]*34\.1\.2 og 34\.1\.3 fører frem 100 000 kr/
  );
  expect(tekst(svarbrev)).toMatch(/Godkjent beløp 80 000 kr/);
  expect(aksept.data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { beloep: 0 } }, { godtatt: { beloep: 80000 } }] } },
  ]);
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 80000 });
});
