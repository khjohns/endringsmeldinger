import { varsleneForVederlagskravet } from '../utledning/varslene.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { kildeIBrev } from '../spor/forhold/utledning.ts';
import { varsleneSomKanVelgesEtter } from '../spor/vederlag/kommando.ts';
import { standpunkteneMedVilkaar, utregningIVederlaget } from '../spor/vederlag/format.ts';
import { vi } from 'vitest';
import * as reglene from '../regler/vederlag.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { describe, expect, it } from 'vitest';
import { rapporten } from '../utledning/rapport.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import {
  svar,
  sakMedKrav,
  FRIST_FULLT,
  FRISTKRAV,
  justert,
  PAABEROPELSE,
  sak,
  vederlagssvar,
  vederlagskrav,
  TREKKET,
  somSvar,
} from './brevsak.ts';
import {
  svarMedForhold,
  svikt,
  SAERSKILT,
  varsle,
  postene,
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

describe('Tilbud og tap (OV-U154, OV-U115 punkt 5a og 25, VS-U164)', () => {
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
    expect(v.svar?.prinsipalt.venter_paa_tilbud).toEqual(tilfelle.venter ? ['P1'] : undefined);
    expect(v.svar?.prinsipalt.antall_uten_fast_beloep).toBe(0);
    expect(v.enigheter[0]).toMatchObject({ beloep: 100000 });
    expect(v.enigheter[0]?.venter_paa_tilbud).toEqual(tilfelle.venter ? ['P1'] : undefined);
    expect(sakslinjen(u).vederlag.enighet).toMatchObject({ beloep: 100000 });
    expect(sakslinjen(u).vederlag.enighet?.venter_paa_tilbud).toEqual(
      tilfelle.venter ? ['P1'] : undefined
    );
    if (tilfelle.navn === 'taket står igjen') {
      expect(tekst(svarbrev)).toContain('Arbeidet med taket');
      expect(tekst(aksept)).toMatch(/P1[^\n]*Arbeidet med taket/);
    }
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
it('første påberopelse må velge varselet som finnes i dokumentet (#3631)', () => {
  const s = sak();
  const d = dokument(s, '32.2', '2026-10-01');
  expect(s.avvist('TE', { ...PAABEROPELSE, varsler: [d] })).toBeNull();
  expect(s.avvist('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] })).toBeNull();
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
it('godtakelse etter ny påberopelse erklærer ikke uenighet om den godtatte innsigelsen (VS-U168)', () => {
  const { s } = etterGodtattInnsigelse();
  const brev = tekst(godta(s));
  expect(brev).toContain('100 000 kr');
  expect(brev).toContain('Godtakelsen gjelder bare dersom forholdet gir grunnlag for kravet.');
  expect(brev).not.toMatch(/(?:uenig|men ikke)[^\n]*forholdet/i);
});

function prosjektrapport(s: ReturnType<typeof sak>) {
  const u = s.u();
  return rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31');
}

it('rapporten bevarer det betingede svaret etter godtatt avslag (GR-U34 punkt 12, VS-U146 punkt 20, MM-U45 punkt 8, BF-53 U-6)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  svarVederlag(s, { P1: DELVIS });
  godta(s);
  godta(s, 'forhold');
  const r = prosjektrapport(s);
  const v = r.koene[0]!.vederlag;
  expect(v.stilling).toBe('avslaget_paa_forholdet_godtatt');
  expect(v.krav?.beloep).toBe(125000);
  expect(v.enigheter).toMatchObject([{ beloep: 100000, virkning: 'uten_virkning' }]);
  expect(r.hele_prosjektet.krevd).toMatchObject({ sum: 0, krav: 0 });
  expect(v.svar).toMatchObject({
    prinsipalt: { resultat: 'avslaatt', beloep: 0 },
    subsidiaert: { beloep: 100000 },
  });
  expect(v.svar_betinget).toBe('avvist');
});

it('rapporten viser avslaget som er godtatt etter en ny påberopelse (KA-U92, GR-U34 punkt 12)', () => {
  const { s } = svarMedForhold('avslaatt', true);
  s.send('TE', { ...PAABEROPELSE, utdypning: 'Utvidet begrunnelse for pålegget.' });
  godta(s, 'forhold');
  const v = prosjektrapport(s).koene[0]!.vederlag;
  expect(v.stilling).toBe('avslaget_paa_forholdet_godtatt');
  expect(v.svar_betinget).toBe('avvist');
  expect(v.svar?.subsidiaert?.beloep).toBe(100000);
});

it.each(['trekk', 'godtatt innsigelse etter punkt 32.2'])(
  'rapporten viser det tidligere svaret fram til nytt krav etter %s (VS-U146 punkt 12, OV-U144 punkt 3, MM-U45 punkt 8, BF-53 U-6)',
  (grunn) => {
    const { s } = svarMedForhold(grunn === 'trekk' ? 'avslaatt' : 'for_sent', true);
    if (grunn === 'trekk') s.send('TE', { type: 'trekk', spor: 'vederlag' });
    else godta(s, 'forhold');
    const r = prosjektrapport(s);
    expect(r.hele_prosjektet.krevd.sum).toBe(0);
    expect(r.koene[0]!.vederlag).toMatchObject({
      stilling: grunn === 'trekk' ? 'trukket' : 'falt_bort',
      svar_betinget: 'avvist',
      svar: { subsidiaert: { beloep: 100000 } },
    });
    s.send('TE', vederlagskrav([{ ...FAST, beloep: 90000 }]));
    const nytt = prosjektrapport(s);
    expect(nytt.koene[0]!.vederlag.svar).toBeNull();
    expect(nytt.hele_prosjektet.krevd).toMatchObject({ sum: 90000, krav: 1 });
  }
);

it.each(['godtatt innsigelse', 'eget trekk'])(
  'senere godkjenning av forholdet endrer ikke svaret etter %s (GR-U34 punkt 12, VS-U168, KA-U51)',
  (grunn) => {
    const { s } = svarMedForhold('for_sent', true);
    if (grunn === 'eget trekk') s.send('TE', { type: 'trekk', spor: 'vederlag' });
    else godta(s, 'forhold');
    const foer = prosjektrapport(s).koene[0]!.vederlag;
    expect(foer.svar_betinget).toBe('avvist');
    expect(foer.svar?.subsidiaert?.beloep).toBe(100000);
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    expect(s.u().forholdAvklart).toBe(true);
    const etter = prosjektrapport(s).koene[0]!.vederlag;
    expect(etter.svar).toEqual(foer.svar);
    expect(etter.svar_betinget).toBe('avvist');
    expect(sakslinjen(s.u()).vederlag.svar).toMatchObject({ beloep: 100000, subsidiaert: true });
  }
);

it('etter trekk av påberopelsen venter ikke P1 på tilbud i rapporten (OV-U115 punkt 25, VS-U146 punkt 20)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[3]!);
  godta(s);
  expect(prosjektrapport(s).koene[0]!.vederlag.svar?.prinsipalt.venter_paa_tilbud).toEqual(['P1']);
  s.send('TE', TREKKET);
  const v = prosjektrapport(s).koene[0]!.vederlag;
  expect(v.stilling).toBe('paaberopelsen_trukket');
  expect.soft(v.svarposter?.find((p) => p.post === 'P1')?.venter).toBe(false);
  expect.soft(v.svar?.prinsipalt.venter_paa_tilbud).toBeUndefined();
  expect.soft(v.svar?.subsidiaert?.venter_paa_tilbud).toBeUndefined();
  expect(v.enigheter[0]?.venter_paa_tilbud).toBeUndefined();
});

it('trekk etter endringsordre avslutter saken og identifiserer kravet som faller bort (VS-U146 punkt 19 og 20, #3631)', () => {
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
describe('Varsel i kravbrevet etter punkt 34.1.2 (VS-U164, VS-U163 punkt 2, VS-U146 punkt 8–9)', () => {
  const varsel = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
  const nytt = { viser_til: [{ kravet: true }] };
  const tidligere =
    'Totalentreprenøren varslet i brev 2 av 3. oktober 2026 krav om justering av vederlaget (punkt 34.1.2 annet ledd).';
  const ogsaa =
    'Totalentreprenøren varsler krav om justering av vederlaget (punkt 34.1.2 annet ledd).';
  const alene =
    'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.';

  it.each([false, true])('kravet viser til sendt varsel og gir nytt varsel %s', (girNytt) => {
    const s = svikt();
    s.send('TE', varsel);
    const brev = tekst(s.send('TE', vederlagskrav([FAST], girNytt ? nytt : {})));
    const u = s.u();
    const kilder = varsleneForVederlagskravet(u, u.spor.vederlag.gjeldendeKrav!);
    expect(kilder.map((v) => v.dato)).toEqual(
      girNytt ? ['2026-10-03', '2026-10-04'] : ['2026-10-03']
    );
    expect(brev).toContain(tidligere);
    expect(brev.includes(ogsaa)).toBe(girNytt);
    expect(brev).not.toContain(alene);
  });

  it('kravet varsler også når to brev allerede har varslet', () => {
    const s = svikt();
    s.send('TE', varsel);
    s.send('TE', varsel);
    const brev = tekst(s.send('TE', vederlagskrav([FAST], nytt)));
    expect(brev).toContain(tidligere);
    expect(brev).toContain(
      'Totalentreprenøren varslet i brev 3 av 4. oktober 2026 krav om justering av vederlaget (punkt 34.1.2 annet ledd).'
    );
    expect(brev).toContain(ogsaa);
  });

  it('kravet viser til både sendt brev og valgt dokument når det også varsler', () => {
    const s = svikt();
    s.send('TE', varsel);
    const d = dokument(s, '34.1.2', '2026-10-01');
    const brev = tekst(s.send('TE', vederlagskrav([FAST], { viser_til: [d, { kravet: true }] })));
    expect(brev).toContain(tidligere);
    expect(brev).toContain(
      'Totalentreprenøren varslet i totalentreprenørens brev av 1. oktober 2026 krav om justering av vederlaget (punkt 34.1.2 annet ledd).'
    );
    expect(brev).toContain(ogsaa);
  });

  it('kravet varsler av seg selv ved svikt uten tidligere varsel', () => {
    expect(tekst(svikt().send('TE', vederlagskrav([FAST])))).toContain(alene);
  });

  it.each([false, true])('ved endring er varselet frivillig, valgt %s', (valgt) => {
    const s = paaberopt();
    s.send('TE', varsel);
    const brev = tekst(s.send('TE', vederlagskrav([FAST], valgt ? nytt : {})));
    expect(brev).not.toContain(tidligere);
    expect(brev.includes(alene)).toBe(valgt);
    expect(brev).not.toContain(ogsaa);
  });
});

it('kravet selv som nytt varsel etter punkt 34.1.2 kommer fram (VS-U164, VS-U146 punkt 8 og 9)', () => {
  const s = svikt();
  const tidligere = dokument(s, '34.1.2', '2026-10-01');
  const nytt = s.vis('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  const foer = s.vis('TE', vederlagskrav([FAST], { viser_til: [tidligere] }));
  expect(nytt).not.toBeNull();
  expect(foer).not.toBeNull();
  expect.soft(nytt).not.toEqual(foer);
  expect(nytt?.join(' ').replaceAll('\u00a0', ' ')).toContain(
    'Totalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.'
  );
});

it('godtakelsen knytter innsigelsen til rett kravpost og varsel (VS-U178)', () => {
  const { s, med, uten } = toPoster();
  svarVederlag(s, { P1: med, P2: uten });
  const brev = tekst(godta(s));
  expect(brev).toMatch(/P1[^\n]*Betong/);
  expect(brev).not.toMatch(/P2[^\n]*innsigelsen/);
});

it('etter gjentatt innsigelse for P1 kan partene enes om beløpet (VS-U165, VS-U178)', () => {
  const { s, med, uten } = toPoster();
  const gjentatt = svarVederlag(s, { P1: med, P2: uten });
  const gjentattTekst = tekst(gjentatt);
  const frafalt = svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true }, P2: uten });
  const aksept = godta(s);
  expect(gjentattTekst).not.toMatch(/(?:jf\. innsigelsen|først)[^\n]*6\. oktober 2026/);
  expect(tekst(frafalt)).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect(tekst(frafalt)).not.toContain('gir opp');
  expect(aksept.data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { beloep: 100000 } }, { godtatt: { beloep: 80000 } }] } },
  ]);
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 180000 });
});

it('ved gjentatt innsigelse mot B bevares begge svarene når påberopelsen bygger på A og B (VS-U166, VS-U178)', () => {
  const { s, svarbrev } = samletForholdsvarsel();
  expect(tekst(svarbrev)).not.toContain('gjorde først gjeldende');
  expect(tidligereSvar(s.u())).toMatchObject([
    { dato: '2026-10-06' },
    { dokument: svarbrev.event_id, dato: '2026-10-08' },
  ]);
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
  expect(rapport.svar).not.toBeNull();
  for (const utfall of Object.values(rapport.svar!))
    if (utfall) expect(utfall.antall_uten_fast_beloep).toBe(0);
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
    expect(tekst(svarbrev)).toContain('1. oktober 2026');
    expect(tekst(svarbrev)).toContain('100 000 kr');
    expect(tekst(svarbrev)).toContain('er tapt');
    expect(aksept.data.utsagn).toMatchObject([
      { utfall: { poster: [{ godtatt: { beloep: 0 } }] } },
    ]);
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 0 });
  }
});
it('avslag etter frafall opplyser om frafallet, og enighet om 100 000 kr er betinget (GR-U48)', () => {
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
  const brev = tekst(svarbrev);
  expect.soft(brev.match(/Del[^\n]*34\.1\.2[^\n]*ikke fører frem/g) ?? []).toHaveLength(1);
  expect(brev).toMatch(/P1[^\n]*40 000 kr\s*\*/);
  expect(brev).toMatch(/\*[^\n]*100 000 kr[^\n]*34\.1\.3[^\n]*i tide/);
  expect(brev).toMatch(/P2[^\n]*80 000 kr/);
  expect(brev).toMatch(/Sum[^\n]*120 000 kr/);
  expect(tekst(svarbrev)).toMatch(/Godkjent beløp 80 000 kr/);
  expect(aksept.data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { beloep: 0 } }, { godtatt: { beloep: 80000 } }] } },
  ]);
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 80000 });
});

it.each([undefined, 0, 30000])('tapt krav på 125 000 kr, oppgitt beløp %s (#3631)', (beloep) => {
  const s = svikt();
  forhold(s, { resultat: 'godkjent' });
  s.send('TE', vederlagskrav([FAST]));
  const brev = tekst(
    svarVederlag(
      s,
      { P1: { ...DELVIS, ...(beloep !== undefined && { hvis_for_sent: beloep }) } },
      { hovedkrav_varslet_i_tide: false }
    )
  );
  const aksept = tekst(godta(s));
  expect(sakslinjen(s.u()).vederlag.enighet?.beloep).toBe(beloep ?? 0);
  expect.soft(brev.match(/Del[^\n]*34\.1\.2[^\n]*ikke fører frem/g) ?? []).toHaveLength(1);
  expect.soft(brev).toMatch(/P1[^\n]*100 000 kr/);
  if (beloep === 0) {
    expect(aksept).toContain('Godtatt: 0 kr');
    expect(aksept).not.toContain('Kravet er tapt');
  } else if (beloep) {
    expect.soft(brev).toMatch(/P1[^\n]*100 000 kr\s*\*/);
    expect.soft(brev).toContain('30 000 kr');
    expect(aksept).toContain('30 000 kr');
  } else {
    expect.soft(brev).not.toMatch(/(?:^|[^\d ]) *0 kr/m);
    expect.soft(aksept).not.toContain('Godtatt: 0 kr');
    expect(aksept).toContain('Kravet er tapt');
  }
});

it('en endring tillater også innsigelsen etter punkt 34.1.2 (VS-U167)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  expect(godta(s).data.utsagn).toMatchObject([
    { utfall: { poster: [{ godtatt: { beloep: 0 } }] } },
  ]);
});

it('rent avslag på regningsarbeid tas imot (VS-U146 punkt 15)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([REGNING]));
  expect(
    s.avvist('BH', {
      type: 'brev',
      svar: [vederlagssvar(s, { P1: { aksepterer: false, varslet_i_tide: true } })],
    })
  ).toBeNull();
});

for (const resultat of ['godkjent', 'ubesvart', 'avslaatt', 'for_sent']) {
  it.each([true, false])(
    'forholdet er ' + resultat + ', rettidig etter punkt 34.1.2 er %s (#3496, #3631)',
    (iTide) => {
      const { s, svarbrev } = svarMedForhold(resultat, iTide);
      const brev = tekst(svarbrev);
      const u = s.u();
      const betinget = resultat !== 'godkjent';
      const rapport = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31')
        .koene[0]!.vederlag;
      const aksept = tekst(godta(s));
      expect
        .soft(rapport.svar?.subsidiaert?.beloep ?? null)
        .toBe(betinget || !iTide ? 100000 : null);
      expect.soft(sakslinjen(u).vederlag.svar?.subsidiaert).toBe(betinget || !iTide);
      expect.soft(rapport.svar?.prinsipalt.beloep === 100000).toBe(!betinget && iTide);
      for (const tekst of [brev, aksept])
        expect
          .soft(tekst.match(/forholdet gir grunnlag for kravet/gi) ?? [])
          .toHaveLength(betinget ? 1 : 0);
      expect(sakslinjen(s.u()).vederlag.enighet?.beloep).toBe(iTide ? 100000 : 0);
    }
  );
}

for (const hjemmel of ['32.2', '34.1.2', '34.1.3', '34.3.3', '34.4']) {
  it.each(['mangler', 'for_sent', 'for_sent_og_mangler'])(
    'godtakelsen etter punkt ' + hjemmel + ' viser %s (VS-U146 punkt 14)',
    (mener) => {
      const s = hjemmel === '34.1.2' ? svikt() : paaberopt();
      const innsigelse = { varslet_i_tide: false, mener_om_varselet: mener };
      if (hjemmel === '32.2') {
        forhold(s, {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: false,
          mener_om_varselet: mener,
        });
      } else {
        const post =
          hjemmel === '34.1.3'
            ? SAERSKILT
            : hjemmel === '34.4'
              ? REGNING
              : hjemmel === '34.3.3'
                ? {
                    beskrivelse: 'Betong',
                    oppgjoersform: 'enhetspriser',
                    justert: true,
                    enhetspris: '100 kr per enhet',
                  }
                : FAST;
        s.send('TE', vederlagskrav([post, FAST]));
        if (hjemmel === '34.1.2')
          svarVederlag(
            s,
            { P2: DELVIS, P1: DELVIS },
            { hovedkrav_varslet_i_tide: false, mener_om_varselet: mener }
          );
        else if (hjemmel === '34.1.3')
          svarVederlag(s, {
            P2: DELVIS,
            P1: {
              ...DELVIS,
              saerskilt_varslet_i_tide: false,
              saerskilt_mener_om_varselet: mener,
              begrenset_beloep: 40000,
            },
          });
        else
          svarVederlag(s, {
            P2: DELVIS,
            P1: {
              aksepterer: true,
              ...innsigelse,
              ...(hjemmel === '34.3.3' && { godtar_justering: false }),
            },
          });
      }
      const brev = tekst(godta(s, hjemmel === '32.2' ? 'forhold' : 'vederlag'));
      expect.soft(brev).toContain(hjemmel);
      const omtale =
        hjemmel === '34.4'
          ? brev.replace(/ikke varslet før arbeidet ble igangsatt/gi, 'varslet for sent')
          : brev;
      expect.soft(/mangler|ikke (?:ble |er |har )?varsl/i.test(omtale)).toBe(mener !== 'for_sent');
      expect(/for sent|ikke .*i tide/i.test(omtale)).toBe(mener !== 'mangler');
    }
  );
}

it('bytte til B krever nytt standpunkt uten påstand om frafall (VS-U178)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 } });
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  const brev = tekst(svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } }));
  expect(brev).not.toMatch(/gir opp|frafaller/);
  expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
});

it('etter godtatt innsigelse kan entreprenøren varsle, kreve og bytte (VS-U168)', () => {
  const s = paaberopt();
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
  godta(s, 'forhold');
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  s.send('TE', { type: 'bytte_av_varsel', fra: postene(s)[0]!.varsler![0]!.id, til: [b] });
  svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } });
  godta(s);
  expect(sakslinjen(s.u()).vederlag.enighet?.virkning).toBe('betinget');
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ virkning: 'virksom', beloep: 100000 });
});

for (const felt of [
  'grunnlag_varslet_i_tide',
  'frist_varsel_ok',
  'spesifisert_krav_ok',
  'vilkar_oppfylt',
  'aksepterer',
  'hovedkrav_varslet_i_tide',
  'varslet_i_tide',
  'saerskilt_varslet_i_tide',
  'godtar_justering',
  'krever_tilbud',
]) {
  it.each(['nei', 0])('avviser ' + felt + ' satt til %s (#3507)', (verdi) => {
    const formfelt = ['varslet_i_tide', 'godtar_justering', 'krever_tilbud'].includes(felt);
    const s = formfelt ? paaberopt() : sakMedKrav();
    if (formfelt)
      s.send(
        'TE',
        vederlagskrav([
          felt === 'godtar_justering'
            ? {
                beskrivelse: 'Betong',
                oppgjoersform: 'enhetspriser',
                justert: true,
                enhetspris: '100 kr per enhet',
              }
            : REGNING,
        ])
      );
    const brev = (verdi: unknown) => {
      if (felt === 'grunnlag_varslet_i_tide')
        return svar('forhold', s.krav('forhold'), { resultat: 'godkjent', [felt]: verdi });
      if (felt in FRIST_FULLT[0])
        return svar('frist', s.krav('frist'), { ...FRIST_FULLT[0], [felt]: verdi }, FRIST_FULLT[1]);
      if (felt === 'hovedkrav_varslet_i_tide')
        return vederlagssvar(s, { P1: DELVIS }, { [felt]: verdi });
      if (formfelt)
        return vederlagssvar(s, {
          P1: { aksepterer: felt !== 'krever_tilbud', varslet_i_tide: true, [felt]: verdi },
        });
      return vederlagssvar(s, { P1: { ...DELVIS, [felt]: verdi } });
    };
    const kontroll = brev(true);
    const test = (v: unknown) =>
      s.avvist('BH', { type: 'brev', svar: [{ ...brev(v), resultat: kontroll.resultat }] });
    expect(test(true)).toBeNull();
    expect(test(verdi)).toBe('UGYLDIG_VURDERING');
  });
}

it('retting av kunnskapsdato for Betong endrer ikke Armering (VS-U146 punkt 17)', () => {
  const s = sak(undefined, undefined, undefined, undefined, [], 1);
  s.send('TE', PAABEROPELSE);
  const send = (gjelder: string, dato: string) =>
    (
      s.send('TE', {
        type: 'send_varsel',
        varsler: [
          { hjemmel: '34.1.3', gjelder, utgifter: 'produktivitet', klar_over_utgiftene: dato },
        ],
      }).data.utsagn as { id: string }[]
    )[0]!.id;
  const a = send('Betong', '2026-09-28'),
    b = send('Armering', '2026-09-29');
  s.send('TE', { type: 'kunnskapsdato', gjelder: a, klar_over_utgiftene: '2026-09-30' });
  s.send(
    'TE',
    vederlagskrav([
      { ...SAERSKILT, varsler: [a, b].map((varsel) => ({ hjemmel: '34.1.3', varsel })) },
    ])
  );
  const brev = tekst(
    svarVederlag(s, {
      P1: {
        ...DELVIS,
        saerskilt_varslet_i_tide: false,
        saerskilt_mot_varslene: [a],
        begrenset_beloep: 40000,
      },
    })
  );
  expect
    .soft(s.u().kunnskapsdatoer.filter((d) => d.blirSiste))
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ varsel: a, dato: '2026-09-30' }),
        expect.objectContaining({ varsel: b, dato: '2026-09-29' }),
      ])
    );
  expect.soft(brev).toContain('30. september 2026');
  expect(brev).not.toContain('29. september 2026');
});

it.each(['linje', 'virkninger', 'upaavirket', 'uten_virkning', 'hvis_for_sent'])(
  'lagret svar avvises med ugyldig %s (MM-U2, OV-U155)',
  (felt) => {
    const s = svikt();
    s.send('TE', vederlagskrav([FAST]));
    const rad = svarVederlag(
      s,
      { P1: { ...DELVIS, hvis_for_sent: 30000 } },
      { hovedkrav_varslet_i_tide: false }
    );
    expect(s.u().forstaatt).toBe(true);
    const [svar] = rad.data.svar as { standpunkter: Record<string, unknown>[] }[];
    if (felt === 'hvis_for_sent') {
      const tall = svar!.standpunkter.find((p) => p.art === 'beloep')!;
      expect(tall.hvis_for_sent).toBe(30000);
      tall.hvis_for_sent = 125001;
    } else {
      const verdi = felt === 'linje' ? 'Godkjent' : [];
      const lagret = svar as Record<string, unknown>;
      const grunnlag = lagret.beslutningsgrunnlag as Record<string, unknown> | undefined;
      expect(grunnlag ?? {}).not.toHaveProperty(felt);
      lagret.beslutningsgrunnlag = { ...grunnlag, [felt]: verdi };
      expect.soft(s.u().forstaatt).toBe(false);
      if (grunnlag) lagret.beslutningsgrunnlag = grunnlag;
      else delete lagret.beslutningsgrunnlag;
      expect(s.u().forstaatt).toBe(true);
      lagret[felt] = verdi;
    }
    expect(s.u().forstaatt).toBe(false);
  }
);

it('100 001 kr ved tap overstiger de 100 000 kr som ellers godkjennes (VS-U146 punkt 15, MM-U2)', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST]));
  const rad = svarVederlag(
    s,
    { P1: { ...DELVIS, hvis_for_sent: 100000 } },
    { hovedkrav_varslet_i_tide: false }
  );
  expect(s.u().forstaatt).toBe(true);
  const [sv] = rad.data.svar as { standpunkter: Record<string, unknown>[] }[];
  const tall = sv!.standpunkter.find((p) => p.art === 'beloep')!;
  expect(tall.hvis_for_sent).toBe(100000);
  tall.hvis_for_sent = 100001;
  expect(s.u().forstaatt).toBe(false);
});

it.each(['linje', 'virkninger', 'upaavirket', 'uten_virkning'])(
  'beslutningsgrunnlaget i svar på et eget varsel skal ikke lagre %s (OV-U155, MM-U2)',
  (felt) => {
    const s = paaberopt();
    const [v] = varsle(s, '34.4', 'Betong');
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', v!.varsel, { varslet_i_tide: false }, {}, null)],
    });
    expect(s.u().forstaatt).toBe(true);
    const [sv] = rad.data.svar as { beslutningsgrunnlag?: Record<string, unknown> }[];
    const grunnlag = (sv!.beslutningsgrunnlag ??= {});
    expect.soft(grunnlag).not.toHaveProperty(felt);
    grunnlag[felt] ??= felt === 'linje' ? 'Byggherrens standpunkt: varselet kom for sent.' : [];
    expect(s.u().forstaatt).toBe(false);
  }
);

it('endret rekkefølge for avslag og innsigelse endrer ikke det sendte svaret (MM-U79)', () => {
  const { s, svarbrev } = uavklartOppgjoer();
  const foer = s.u().spor.vederlag.gjeldendeSvar!;
  const journal = JSON.parse(JSON.stringify(s.journal));
  const opprinnelig = reglene.formrekkefolgen;
  const endret = vi
    .spyOn(reglene, 'formrekkefolgen')
    .mockImplementation((...valg) => opprinnelig(...valg).reverse());
  try {
    const nytt = uavklartOppgjoer().s.u().spor.vederlag.gjeldendeSvar!;
    const ledd = (v: typeof foer) => utregningIVederlaget(v.utregning).poster[0]!.ledd;
    expect(ledd(foer)).toEqual([
      { foererFram: ['avslag', '34.3.3'], foererIkkeFram: [], oppgjoer: { form: 'enhetspriser' } },
      {
        foererFram: ['34.3.3'],
        foererIkkeFram: ['avslag'],
        oppgjoer: { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
      },
      { foererFram: [], foererIkkeFram: ['avslag', '34.3.3'], oppgjoer: { form: 'ikke_sagt' } },
    ]);
    expect(ledd(nytt)[0]!.foererFram).toEqual(['34.3.3', 'avslag']);
    expect(ledd(nytt)[1]!.foererIkkeFram).toEqual(['34.3.3']);
    const punkter = (v: typeof foer) =>
      standpunkteneMedVilkaar(v).flatMap(({ x, foran }) =>
        x.art === 'rettidighet' || x.art === 'justering'
          ? [[x.art, foran.map((i) => i.vilkaar)]]
          : []
      );
    expect(punkter(nytt)).toEqual([
      ['rettidighet', []],
      ['justering', ['34.3.3']],
    ]);
    endret.mockClear();
    const etter = utledJournal(journal, KJERNE);
    expect(etter.forstaatt).toBe(true);
    expect(punkter(etter.spor.vederlag.gjeldendeSvar!)).toEqual([
      ['justering', []],
      ['rettidighet', ['avslag']],
    ]);
    expect(endret).not.toHaveBeenCalled();
    expect.soft(etter.spor.vederlag.gjeldendeSvar).toEqual(foer);
    const lest = etter.journal.at(-1);
    expect(lest?.art === 'dokument' && lest.dokument.brevtekst).toEqual(svarbrev.data.brevtekst);
    expect.soft(etter.spor.vederlag.gjeldendeSvar?.utregning).toEqual(foer.utregning);
  } finally {
    endret.mockRestore();
  }
});

it.each([
  ['32.2', false],
  ['34.1.3', false],
  ['34.3.3', false],
  ['34.3.3', true],
  ['34.4', false],
] as const)(
  'brev og dokument gir samme utfall etter punkt %s, justering godtatt %s (OV-U150, VS-U158)',
  (hjemmel, justering) => {
    function forloep(iDokument: boolean) {
      const forholdet = hjemmel === '32.2';
      const s = forholdet ? sak() : paaberopt();
      const foer = sakslinjen(s.u());
      const ref = iDokument
        ? dokument(
            s,
            hjemmel,
            forholdet ? '2026-10-02' : '2026-10-03',
            forholdet ? undefined : 'Betong'
          )
        : forholdet
          ? 'paaberopelsen'
          : varsle(s, hjemmel, 'Betong')[0]!;
      if (iDokument) {
        const naa = sakslinjen(s.u());
        expect(naa.vederlag.krav).toEqual(foer.vederlag.krav);
        expect(naa.forhold.svar).toEqual(foer.forhold.svar);
        expect(naa.forhold.betegnelse).toBe(foer.forhold.betegnelse);
        expect(naa.vederlag).toMatchObject({
          har_varsel: foer.vederlag.har_varsel,
          varselet_staar: foer.vederlag.varselet_staar,
          betegnelse: foer.vederlag.betegnelse,
        });
      }
      if (forholdet) {
        s.send('TE', { ...PAABEROPELSE, varsler: [ref] });
        forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
      } else {
        const post =
          hjemmel === '34.1.3'
            ? SAERSKILT
            : hjemmel === '34.4'
              ? REGNING
              : {
                  beskrivelse: 'Betong',
                  oppgjoersform: 'enhetspriser',
                  justert: true,
                  enhetspris: '100 kr per enhet',
                };
        s.send(
          'TE',
          vederlagskrav([
            { ...post, varsler: [{ hjemmel, ...(typeof ref === 'string' ? {} : ref) }] },
            FAST,
          ])
        );
        const postSvar =
          hjemmel === '34.1.3'
            ? { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 }
            : {
                aksepterer: true,
                varslet_i_tide: false,
                ...(hjemmel === '34.3.3' && { godtar_justering: justering }),
              };
        svarVederlag(s, { P1: postSvar, P2: DELVIS });
      }
      const spor = forholdet ? 'forhold' : 'vederlag';
      const lest = s.u();
      expect(lest.varsleneVedSvaret[lest.spor[spor].sisteSvar!.id]).toContainEqual(
        expect.objectContaining({ hjemmel, kilde: iDokument ? 'dokument' : 'brev' })
      );
      const svar = sakslinjen(s.u())[spor].svar;
      expect(svar).not.toBeNull();
      const svartekst = tekst(s.journal.at(-1)!);
      const godtatt = godta(s, spor);
      const aksept = tekst(godtatt);
      if (forholdet) expect(godtatt.data.utsagn).toMatchObject([{ utfall: { forholdet: 'tapt' } }]);
      if (justering)
        expect(sakslinjen(s.u()).vederlag.enighet?.oppgjoersformer).toMatchObject([
          {
            post: 'P1',
            oppgjoer: { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
          },
        ]);
      const u = utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);
      expect(u.forstaatt).toBe(true);
      return {
        svar,
        enighet: forholdet ? sakslinjen(u).forhold.betegnelse : sakslinjen(u).vederlag.enighet,
        brev: [svartekst, aksept].map((b) =>
          b.match(/(?:[\d ]+ kr|for sent|tapt|godtar|godkjenner|avslår|justeres|regningsarbeid)/gi)
        ),
        rapport: rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31')
          .koene[0]![spor].svar,
      };
    }
    expect(forloep(true)).toEqual(forloep(false));
  }
);

for (const verdi of ['nei', 0]) {
  it.each(['foresporsel_svar_ok', 'begrunnelse_ikke_svar'])(
    'etter forespørsel avvises %s satt til ' + verdi + ' (#3507, VS-U95)',
    (felt) => {
      const s = svikt();
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const rad = s.send('BH', {
        type: 'foresporsel',
        spor: 'frist',
        hjemmel: '33.6.2',
        gjelder: 'Forsinket levering av tegninger.',
      });
      const begrunnelse = felt === 'begrunnelse_ikke_svar';
      if (begrunnelse) {
        const [{ id: element }] = rad.data.utsagn as { id: string }[];
        s.send('TE', {
          type: 'foresporselssvar',
          svarer_paa: [{ hendelse: rad.event_id, element, dato: '2026-10-04' }],
          utdypning: 'Arbeidet er fortsatt stanset.',
        });
      }
      s.send('TE', begrunnelse ? FRISTKRAV : somSvar(s, FRISTKRAV));
      const proev = (v: unknown, medSvar = false) =>
        s.avvist('BH', {
          type: 'brev',
          svar: [
            svar(
              'frist',
              s.krav('frist'),
              {
                frist_varsel_ok: true,
                vilkar_oppfylt: true,
                dager: 20,
                spesifisert_krav_ok: true,
                ...(medSvar && { foresporsel_svar_ok: true }),
                [felt]: v,
              },
              FRIST_FULLT[1]
            ),
          ],
        });
      if (begrunnelse) {
        expect(proev(false, true)).toBeNull();
        expect(proev(verdi, true)).toBe('UGYLDIG_VURDERING');
      }
      expect(proev(true)).toBeNull();
      expect(proev(verdi)).toBe('UGYLDIG_VURDERING');
    }
  );
  it.each([
    ['33.4', 'frist', 'varslet_i_tide'],
    ['34.4', 'vederlag', 'varslet_i_tide'],
    ['34.1.2', 'vederlag', 'varslet_i_tide'],
    ['34.1.3', 'vederlag', 'varslet_i_tide'],
    ['34.3.3', 'vederlag', 'varslet_i_tide'],
    ['34.3.3', 'vederlag', 'godtar_justering'],
  ] as const)(
    'svar på eget varsel etter %s i %s avviser %s satt til ' + verdi + ' (#3507)',
    (hjemmel, spor, felt) => {
      const s = hjemmel === '34.1.2' ? svikt() : paaberopt();
      const innhold =
        hjemmel === '34.1.3'
          ? { gjelder: 'Betong' }
          : hjemmel === '34.1.2' || spor === 'frist'
            ? {}
            : { arbeid: 'Betong' };
      const rad = s.send('TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel, ...innhold }],
      });
      const id = (rad.data.utsagn as { id: string }[])[0]!.id;
      const proev = (v: unknown) =>
        s.avvist('BH', {
          type: 'brev',
          svar: [
            svar(
              spor,
              id,
              {
                ...(hjemmel === '34.3.3' && { varslet_i_tide: true, godtar_justering: true }),
                [felt]: v,
              },
              {},
              null
            ),
          ],
        });
      expect(proev(felt === 'godtar_justering')).toBeNull();
      expect(proev(verdi)).toBe('UGYLDIG_VURDERING');
    }
  );
  it.each([
    [
      'hvis_kravets_form',
      justert('Graving'),
      { aksepterer: false, varslet_i_tide: true, oensket_oppgjoersform: 'regningsarbeid' },
    ],
    [
      'oensket_justert',
      REGNING,
      { aksepterer: false, varslet_i_tide: true, oensket_oppgjoersform: 'enhetspriser' },
    ],
  ] as const)(
    'uten andre endringer i svaret avvises %s satt til ' + verdi + ' (#3507)',
    (felt, post, valg) => {
      const s = paaberopt();
      s.send('TE', vederlagskrav([post]));
      const kontroll = vederlagssvar(s, { P1: valg });
      const brev = { type: 'brev', svar: [kontroll] };
      expect(s.avvist('BH', brev)).toBeNull();
      (kontroll.vurderinger.kravposter as Record<string, unknown>[])[0]![felt] = verdi;
      expect(s.avvist('BH', brev)).toBe('UGYLDIG_VURDERING');
    }
  );
  it.each([
    [
      'hvis_kravets_form',
      justert('Graving'),
      {
        aksepterer: false,
        varslet_i_tide: false,
        oensket_oppgjoersform: 'regningsarbeid',
        godtar_justering: false,
      },
    ],
    [
      'oensket_justert',
      { beskrivelse: 'Betong', oppgjoersform: 'enhetspriser', enhetspris: '100 kr per enhet' },
      { aksepterer: false, oensket_oppgjoersform: 'enhetspriser', varslet_i_tide: false },
    ],
  ] as const)('oppgjørsformen avviser %s satt til ' + verdi + ' (#3507)', (felt, post, valg) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([post]));
    const kontroll = vederlagssvar(s, { P1: { ...valg, [felt]: true } });
    const brev = { type: 'brev', svar: [kontroll] };
    expect(s.avvist('BH', brev)).toBeNull();
    (kontroll.vurderinger.kravposter as Record<string, unknown>[])[0]![felt] = verdi;
    expect(s.avvist('BH', brev)).toBe('UGYLDIG_VURDERING');
  });
}

for (const spor of ['frist', 'vederlag'] as const) {
  it.each(['nei', 0])('blir_null i ' + spor + ' kan ikke være %s (#3507)', (verdi) => {
    const s = sakMedKrav();
    const { dager, ...resten } = FRIST_FULLT[0];
    const frist: Record<string, unknown> = { dager };
    const brev =
      spor === 'frist'
        ? svar('frist', s.krav('frist'), { ...resten, frister: [frist] }, FRIST_FULLT[1])
        : vederlagssvar(s, { P1: DELVIS });
    const post =
      spor === 'frist' ? frist : (brev.vurderinger.kravposter as Record<string, unknown>[])[0]!;
    const proev = () => s.avvist('BH', { type: 'brev', svar: [brev] });
    expect(proev()).toBeNull();
    post.blir_null = verdi;
    expect(proev()).toBe('UGYLDIG_VURDERING');
  });
}

it.each([true, false])(
  'svaret skiller dokument fra brev etter punkt 34.1.2, dokument %s (OV-U150, VS-U164)',
  (iDokument) => {
    const { s } = brevEllerDokument(iDokument);
    const u = s.u();
    const id = u.spor.vederlag.sisteSvar!.id;
    expect(u.varsleneVedSvaret[id]).toContainEqual(
      expect.objectContaining({
        hjemmel: '34.1.2',
        sendt: '2026-10-01',
        kilde: iDokument ? 'dokument' : 'brev',
      })
    );
  }
);

it('svaret bevarer kunnskapsdatoen for hvert varsel også etter en retting (VS-U146 punkt 17, MM-U59)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  const oppgi = (v: { varsel: string }, dato: string) =>
    s.send('TE', { type: 'kunnskapsdato', gjelder: v.varsel, klar_over_utgiftene: dato });
  oppgi(a!, '2026-09-28');
  oppgi(b!, '2026-09-29');
  s.send(
    'TE',
    vederlagskrav([{ ...SAERSKILT, varsler: [a, b].map((v) => ({ hjemmel: '34.1.3', ...v })) }])
  );
  svarVederlag(s, {
    P1: {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      saerskilt_mot_varslene: [a!.varsel],
      begrenset_beloep: 40000,
    },
  });
  const id = s.u().spor.vederlag.sisteSvar!.id;
  oppgi(a!, '2026-09-30');
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  expect(u.varsleneVedSvaret[id].filter((v) => v.hjemmel === '34.1.3')).toEqual([
    expect.objectContaining({ varsel: a!.varsel, kunnskapsdato: '2026-09-28' }),
    expect.objectContaining({ varsel: b!.varsel, kunnskapsdato: '2026-09-29' }),
  ]);
});

it('kravet bygger på det tidligere varselet, neste versjon også på det senere (VS-U163 punkt 2, VS-U164)', () => {
  const s = svikt();
  const send = () =>
    (
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] }).data.utsagn as {
        id: string;
      }[]
    )[0]!.id;
  const a = send();
  s.send('TE', vederlagskrav([FAST]));
  const b = send();
  const brukt = (id: string) =>
    varsleneSomKanVelgesEtter(s.u(), '34.1.2').find((v) => v.valg.varsel === id)!.bruktAv;
  expect(brukt(b)).toEqual([]);
  expect.soft(brukt(a)).toEqual([s.krav('vederlag')]);
  s.send('TE', vederlagskrav([{ ...FAST, betegnelse: 'P1', beloep: 150000 }]));
  expect(brukt(a)).toEqual([s.krav('vederlag')]);
  expect(brukt(b)).toEqual([s.krav('vederlag')]);
});

it('svar på et eget varsel har varselets kunnskapsdato uten et krav (VS-U146 punkt 16 og 17)', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  s.send('TE', { type: 'kunnskapsdato', gjelder: a!.varsel, klar_over_utgiftene: '2026-09-28' });
  const rad = s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: false }, {}, null)],
  });
  const id = (rad.data.svar as { id: string }[])[0]!.id;
  expect(s.u().varsleneVedSvaret[id]).toMatchObject([
    { varsel: a!.varsel, kunnskapsdato: '2026-09-28' },
  ]);
});

it('byttet på P1 gjelder bare den versjonen som bygget på A da byttet ble sendt (VS-U146 punkt 9 og 11)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  const krev = (id?: string) =>
    s.send(
      'TE',
      vederlagskrav([
        { ...SAERSKILT, ...(id ? { id } : {}), varsler: [{ hjemmel: '34.1.3', ...a }] },
      ])
    );
  krev();
  const id = postene(s)[0]!.id;
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  expect(postene(s)[0]!.varsler).toMatchObject([{ id: b!.varsel }]);
  krev(id);
  expect(postene(s)[0]!.id).toBe(id);
  expect(postene(s)[0]!.varsler).toMatchObject([{ id: a!.varsel }]);
});

it('et kort brev kan ikke vise til kravet på nytt når det selv varsler (VS-U163 punkt 2, VS-U164)', () => {
  const s = svikt();
  const d = dokument(s, '34.1.2', '2026-10-01');
  s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  const vis = (valg: unknown) => s.avvist('TE', { type: 'viser_til_varsel', til: [valg] });
  expect(vis(d)).toBeNull();
  expect(vis({ varsel: s.krav('vederlag') })).toBe('SAMME_VARSEL');
});

describe('oppslag i steg 2', () => {
  it.each([true, false])(
    'en annen hjemmel kan brukes etter punkt 34.1.2, dokument %s (VS-U146 punkt 9, VS-U164)',
    (dok) => {
      const s = svikt();
      const d = dokument(s, '32.2', '2026-10-01');
      const valg = dok
        ? d
        : {
            varsel: (
              s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] }).data.utsagn as {
                id: string;
              }[]
            )[0]!.id,
          };
      const annet = dokument(s, '34.1.2', '2026-10-01');
      s.send('TE', vederlagskrav([FAST], { viser_til: [valg] }));
      const v = varsleneSomKanVelgesEtter(s.u(), '34.1.2').find(
        (v) => v.valg.varsel === valg.varsel
      );
      expect.soft(v).toMatchObject({ bruktAv: [s.krav('vederlag')], byggerPaaUansett: true });
      const vis = (til: unknown) => s.avvist('TE', { type: 'viser_til_varsel', til: [til] });
      expect(vis(annet)).toBeNull();
      expect(vis(valg)).toBe('SAMME_VARSEL');
    }
  );
  it('svaret viser det tidligere dokumentvarselet etter punkt 34.1.2 (VS-U164)', () => {
    const s = svikt();
    const d = dokument(s, '34.1.2', '2026-09-25');
    s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
    s.send(
      'TE',
      vederlagskrav([{ ...FAST, betegnelse: 'P1', beloep: 150000 }], {
        viser_til: [{ kravet: true }],
      })
    );
    const brev = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
    expect(tekst(brev)).toContain('25. september 2026');
  });
  it('varselet i et trukket krav besvares i svaret på det nye kravet, med og uten henvisning (VS-U173, VS-U146 punkt 16)', () => {
    for (const viserTil of [false, true]) {
      const s = svikt();
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
      s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
      const id = s.krav('vederlag');
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      s.send('TE', vederlagskrav([FAST], viserTil ? { viser_til: [{ varsel: id }] } : {}));
      expect(
        s.avvist('BH', {
          type: 'brev',
          svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
        })
      ).toBe('KRAVET_BYGGER_PAA_VARSELET');
    }
  });
  it('innsigelse mot varselet i et trukket krav krever uttrykkelig nytt standpunkt (VS-U173, VS-U178)', () => {
    const s = svikt();
    s.send('TE', vederlagskrav([FAST]));
    const id = s.krav('vederlag');
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
    });
    s.send('TE', vederlagskrav([FAST]));
    expect(tidligereSvar(s.u())).toMatchObject([{ svar: { gjelder: id } }]);
    const brev = tekst(svarVederlag(s, { P2: DELVIS }, { hovedkrav_varslet_i_tide: true }));
    expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
    s.send('TE', vederlagskrav([{ ...FAST, betegnelse: 'P2', beloep: 150000 }]));
    expect(tidligereSvar(s.u())).toMatchObject([
      { standpunkt: { iTide: false } },
      { standpunkt: { iTide: true } },
    ]);
  });
  it('merknad etter punkt 34.4 beholder begge varslene (VS-U146 punkt 9)', () => {
    const s = paaberopt();
    const d = dokument(s, '34.4', '2026-09-25', 'Graving');
    const [b] = varsle(s, '34.4', 'Pigging');
    s.send(
      'TE',
      vederlagskrav([{ ...REGNING, varsler: [d, b].map((v) => ({ hjemmel: '34.4', ...v })) }, FAST])
    );
    svarVederlag(s, {
      P1: { aksepterer: true, varslet_i_tide: false, mot_varslene: [b!.varsel] },
      P2: DELVIS,
    });

    const u = s.u();
    expect(u.varsleneVedSvaret[u.spor.vederlag.sisteSvar!.id]).toMatchObject([
      { varsel: d.varsel, kilde: 'dokument' },
      { varsel: b!.varsel, kilde: 'brev' },
    ]);
  });
  it('ny påberopelse kan bruke ID-en fra forrige påberopelse (OV-U150)', () => {
    const s = sak();
    const d = dokument(s, '34.1.2', '2026-10-01');
    s.send('TE', { ...PAABEROPELSE, varsler: [d] });
    const varsel = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id;
    expect(varsel).not.toBe(d.varsel);
    const proev = (dato: string) =>
      s.avvist('TE', { ...PAABEROPELSE, varsler: [{ ...d, varsel, dato }] });
    expect(proev(d.dato)).toBeNull();
    expect(proev('2026-09-25')).toBe('VARSELDATOEN_KAN_IKKE_ENDRES');
  });
});
it('oppslag i steg 2 finner vederlagskravet i et felles brev (VS-U126)', () => {
  const s = paaberopt();
  s.send(
    'TE',
    vederlagskrav([
      { ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', kravet: true, gjelder: 'Graving' }] },
    ]),
    true
  );
  const journal = JSON.parse(JSON.stringify(s.journal));
  const krav = journal.pop().data.krav[0];
  const brev = journal.at(-1);
  const v = krav.kravposter[0].varsler[0];
  v.henvisning.hendelse = brev.event_id;
  v.henvisning.dato = '2026-10-02';
  brev.data.krav.push(krav);
  const u = utledJournal(journal, KJERNE);
  expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
  expect(kildeIBrev(u, v.id, brev.event_id)?.krav?.id).toBe(krav.id);
});
it('oppslag i steg 2 gjenbruker varsel-ID i vederlagskravet (VS-U146 punkt 11)', () => {
  const s = svikt();
  const d = dokument(s, '32.2', '2026-10-01');
  s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
  const varsel = (s.u().spor.vederlag.gjeldendeKrav!.innhold.viser_til as { id: string }[])[0]!.id;
  expect(varsel).not.toBe(d.varsel);
  const proev = (dato: string) =>
    s.avvist(
      'TE',
      vederlagskrav([{ ...FAST, betegnelse: 'P1', beloep: 150000 }], {
        viser_til: [{ ...d, varsel, dato }],
      })
    );
  expect(proev(d.dato)).toBeNull();
  expect(proev('2026-09-25')).toBe('VARSELDATOEN_KAN_IKKE_ENDRES');
});
it('oppslag i steg 2 beholder begge frivillige varsler ved innsigelse (VS-U167)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.3.3', 'Betong', 'Armering');
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'enhetspriser',
        enhetspris: '100 kr per enhet',
        varsler: [a, b].map((v) => ({ hjemmel: '34.3.3', ...v })),
      },
      FAST,
    ])
  );
  svarVederlag(s, {
    P1: { aksepterer: true, varslet_i_tide: false, mot_varslene: [b!.varsel] },
    P2: DELVIS,
  });
  const u = s.u();
  expect(u.varsleneVedSvaret[u.spor.vederlag.sisteSvar!.id]).toMatchObject([
    { varsel: a!.varsel },
    { varsel: b!.varsel },
  ]);
});

describe('svarbrev med to tidligere innsigelser etter punkt 34.1.2 (VS-U178, VS-U164)', () => {
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])('uttrykkelig henvisning %s, uten innsigelse %s', (henviser, uten) => {
    const s = svikt();
    const tidligere = [1, 2].map(() => {
      const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
      const id = (rad.data.utsagn as { id: string }[])[0]!.id;
      s.send('BH', {
        type: 'brev',
        svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
      });
      return { varsel: id };
    });
    s.send('TE', vederlagskrav([FAST], henviser ? { viser_til: tidligere } : {}));
    const brev = tekst(svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: frafall }));
    for (const [varsel, innsigelse] of [
      [3, 4],
      [5, 6],
    ] as const) {
      if (!uten) expect.soft(brev).toContain(varsel + '. oktober 2026');
      expect.soft(brev).not.toContain(innsigelse + '. oktober 2026');
    }
    expect(brev.includes('ingen innsigelse')).toBe(uten);
    expect(brev).not.toContain('gir opp');
  });
});
it.each([false, true])('kontroll rettet dokumentdato %s', (rett) => {
  const s = svikt();
  const v = dokument(s, '34.1.2', '2026-10-01');
  s.send('TE', vederlagskrav([FAST], { viser_til: [v] }));
  const sb = svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false });
  const sendt = tekst(sb);
  if (rett) s.send('TE', { type: 'retting_av_varseldato', varsel: v.varsel, til: '2026-09-29' });
  const nytt = tekst(godta(s));
  expect(tekst(sb)).toBe(sendt);
  expect(sendt).toContain('1. oktober 2026');
  expect(nytt).toContain(rett ? '29. september 2026' : '1. oktober 2026');
});

describe('innsigelse mot to varsler etter punkt 34.1.2 (VS-U178, VS-U164)', () => {
  it.each([true, false])('uttrykkelig henvisning %s', (henviser) => {
    const s = svikt();
    const tidligere = [1, 2].map(() => {
      const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
      return { varsel: (rad.data.utsagn as { id: string }[])[0]!.id };
    });
    s.send('TE', vederlagskrav([FAST], henviser ? { viser_til: tidligere } : {}));
    const brev = tekst(svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false }));
    expect(brev).toContain('3. oktober 2026');
    expect(brev).toContain('4. oktober 2026');
  });
});
