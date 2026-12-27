import { describe, expect, it } from 'vitest';
import {
  type Data,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
  laast,
} from './brevsak.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { kravposterI, utregningIVederlaget } from '../spor/vederlag/format.ts';
import { enighetensVirkning, kraveneErAvgjort } from '../utledning/predikater.ts';
import { sakslinjen, visning } from '../utledning/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { lagIVederlaget } from '../spor/vederlag/kommando.ts';

const regning = { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' };
const fast = { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 100 };
const justerte = { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser', justert: true };
const kreverTilbud = { aksepterer: false, krever_tilbud: true, varslet_i_tide: true };
const fullt = { aksepterer: true, vurdering: 'godkjent' };

function medKrav(...poster: Data[]) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.u().spor.forhold.gjeldendeKrav!.id, {
        resultat: 'godkjent',
        grunnlag_varslet_i_tide: true,
      }),
    ],
  });
  s.send('TE', vederlagskrav(poster));
  return s;
}
type Sak = ReturnType<typeof medKrav>;
const vederlagetIRapporten = (s: Sak) => {
  const u = s.u();
  return rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-30').koene[0]!
    .vederlag;
};
const gjeldende = (s: Sak) => s.u().spor.vederlag.gjeldendeSvar!;
function brev(s: Sak, poster: Record<string, Data>) {
  const utkast = vederlagssvar(s, poster);
  return gjeldende(s)
    ? { type: 'revisjon', erstatter: gjeldende(s).id, svar: utkast }
    : { type: 'brev', svar: [utkast] };
}
function godta(s: Sak) {
  return s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: gjeldende(s).id,
    regelversjon: KJERNE.regler.versjon,
  });
}
function avklart(s: Sak, forventet: boolean) {
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  expect(kraveneErAvgjort(u)).toBe(forventet);
  expect(enighetensVirkning(u, 'vederlag')).toBe(forventet ? 'virksom' : null);
  expect(visning(u, KJERNE.regler).status?.kode === 'alle_krav_avgjort').toBe(forventet);
}

describe('krav om tilbud (OV-U115 punkt 5a og 25)', () => {
  it('godtakelsen avgjør bare den andre posten, deretter avgjøres begge ved fast sum', () => {
    const s = medKrav(regning, fast);
    const vurderinger = { P1: kreverTilbud, P2: fullt };
    const utkast = vederlagssvar(s, vurderinger);
    const lag = lagIVederlaget(
      utkast as Parameters<typeof lagIVederlaget>[0],
      s.u(),
      KJERNE.regler
    );
    expect(lag.ugyldig).toEqual([]);
    expect(lag.standpunkter.filter((p) => p.art === 'oppgjoersform').map((p) => p.besvart)).toEqual(
      [true, true]
    );
    const rad = s.send('BH', brev(s, vurderinger));
    expect(laast(rad).join(' ')).toContain('spesifisert tilbud');
    expect(gjeldende(s).beslutningsgrunnlag.sammenfall).toBe(false);
    expect(gjeldende(s).beslutningsgrunnlag.linje).toContain('krever spesifisert tilbud for P1');
    avklart(s, false);
    expect(sakslinjen(s.u()).vederlag.enighet).toBeNull();
    expect(vederlagetIRapporten(s).enigheter).toEqual([]);
    const aksept = godta(s);
    avklart(s, false);
    expect((aksept.data.utsagn as Data[])[0]!.utfall).toMatchObject({
      poster: [{ godtatt: { venter_paa: 'tilbud' } }, { godtatt: { beloep: 100 } }],
    });
    expect(laast(aksept).join(' ')).toContain('P1 venter på spesifisert tilbud');
    const journal = structuredClone(s.journal);
    delete (journal.at(-1)!.data.utsagn as Data[])[0]!.utfall;
    const lest = utledJournal(journal, KJERNE);
    expect(lest.forstaatt).toBe(true);
    expect(kraveneErAvgjort(lest)).toBe(false);
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({
      beloep: 100,
      venter_paa_tilbud: ['P1'],
    });
    expect(vederlagetIRapporten(s).enigheter[0]).toMatchObject({
      beloep: 100,
      venter_paa_tilbud: ['P1'],
    });
    const poster = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send(
      'TE',
      vederlagskrav([
        { ...fast, id: poster[0]!.id, beskrivelse: regning.beskrivelse },
        { ...fast, id: poster[1]!.id },
      ])
    );
    avklart(s, false);
    expect(sakslinjen(s.u()).vederlag.enighet).toBeNull();
    expect(vederlagetIRapporten(s).krav).toMatchObject({ beloep: 200 });
    s.send('BH', brev(s, { P1: fullt, P2: fullt }));
    avklart(s, true);
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 200, virkning: 'virksom' });
    expect(vederlagetIRapporten(s).enigheter[0]).toMatchObject({
      beloep: 200,
      virkning: 'virksom',
    });
    const delvis = {
      P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60 },
      P2: fullt,
    };
    const nyttUtkast = vederlagssvar(s, delvis);
    expect(
      lagIVederlaget(nyttUtkast as Parameters<typeof lagIVederlaget>[0], s.u(), KJERNE.regler)
        .ugyldig
    ).toEqual([]);
    const nyttSvar = s.send('BH', brev(s, delvis));
    expect(laast(nyttSvar).join(' ')).toContain('60');
    avklart(s, false);
    expect(sakslinjen(s.u()).vederlag.svar).toMatchObject({ beloep: 160 });
    expect(vederlagetIRapporten(s).svar?.prinsipalt).toMatchObject({ beloep: 160 });
    const nyGodtakelse = godta(s);
    avklart(s, true);
    expect((nyGodtakelse.data.utsagn as Data[])[0]!.utfall).toMatchObject({
      poster: [{ godtatt: { beloep: 60 } }, { godtatt: { beloep: 100 } }],
    });
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ beloep: 160, virkning: 'virksom' });
    expect(vederlagetIRapporten(s).enigheter[0]).toMatchObject({
      beloep: 160,
      virkning: 'virksom',
    });
    const trekt = s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect((trekt.data.utsagn as Data[])[0]!.utfall).toEqual({ kravet: 'trukket' });
    expect(s.u().forstaatt).toBe(true);
    expect(kraveneErAvgjort(s.u())).toBe(true);
    expect(enighetensVirkning(s.u(), 'vederlag')).toBeNull();
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ virkning: 'uten_virkning' });
    s.send('TE', vederlagskrav([fast]));
    avklart(s, false);
  });

  it('tilbud mot fast sum avvises, krav etter regning godtas', () => {
    const s = medKrav(fast);
    expect(
      s.avvist(
        'BH',
        brev(s, {
          P1: { aksepterer: false, krever_tilbud: true, oensket_oppgjoersform: 'regningsarbeid' },
        })
      )
    ).not.toBeNull();
    const r = medKrav(regning);
    r.send('BH', brev(r, { P1: kreverTilbud }));
    expect(r.u().forstaatt).toBe(true);
  });

  it('RS-60: avslaget på justeringen med krav om tilbud gir ikke sammenfall', () => {
    const s = medKrav(justerte);
    const vurdering = {
      ...kreverTilbud,
      oensket_oppgjoersform: 'enhetspriser',
      varslet_i_tide: false,
    };
    const rad = s.send('BH', brev(s, { P1: vurdering }));
    expect(laast(rad).join(' ')).toContain('spesifisert tilbud');
    expect(
      utregningIVederlaget(gjeldende(s).utregning).poster[0]!.lag.map((l) => l.oppgjoer)
    ).toEqual([
      { form: 'enhetspriser' },
      { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
      { form: 'ikke_sagt' },
    ]);
    const aksept = godta(s);
    const utfall = (aksept.data.utsagn as Data[])[0]!.utfall;
    const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!;
    expect(utfall).toEqual({
      poster: [
        {
          gjelder: post.id,
          krevd: { form: post.oppgjoersform, ...(post.justert ? { justert: true } : {}) },
          godtatt: { venter_paa: 'tilbud' },
          innsigelser: [{ hjemmel: '34.3.3', gjelder: post.id }],
        },
      ],
    });
    avklart(s, false);
  });

  it('C4: når enhetsprisene ikke er krevd justert kan byggherren ta stilling subsidiært', () => {
    const s = medKrav({ ...justerte, justert: false });
    const vurdering = {
      ...kreverTilbud,
      oensket_oppgjoersform: 'regningsarbeid',
      hvis_kravets_form: true,
      godtar_justering: true,
      varslet_i_tide: false,
    };
    const rad = s.send('BH', brev(s, { P1: vurdering }));
    expect(laast(rad).join(' ')).toContain('spesifisert tilbud');
    expect(
      utregningIVederlaget(gjeldende(s).utregning).poster[0]!.lag.map((l) => l.oppgjoer)
    ).toEqual([
      { form: 'regningsarbeid' },
      { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
      { form: 'enhetspriser', justert: true },
    ]);
    const aksept = godta(s);
    const utfall = (aksept.data.utsagn as Data[])[0]!.utfall;
    const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!;
    expect(utfall).toEqual({
      poster: [
        {
          gjelder: post.id,
          krevd: { form: post.oppgjoersform, ...(post.justert ? { justert: true } : {}) },
          godtatt: { venter_paa: 'tilbud' },
          innsigelser: [{ hjemmel: '34.3.3', gjelder: post.id }],
        },
      ],
    });
    avklart(s, false);
  });

  it('manglende subsidiært valg avvises med grunn', () => {
    const s = medKrav(justerte);
    expect(
      s.avvisning('BH', brev(s, { P1: { ...kreverTilbud, hvis_kravets_form: true } }))
    ).toMatchObject({ regel: 'UGYLDIG_VURDERING', melding: expect.any(String) });
    s.send(
      'BH',
      brev(s, { P1: { ...kreverTilbud, hvis_kravets_form: true, godtar_justering: true } })
    );
    expect(s.u().forstaatt).toBe(true);
  });

  it('nytt svar uten den valgfrie innsigelsen frafaller den og beholder kravet om tilbud', () => {
    const s = medKrav(regning);
    s.send('BH', brev(s, { P1: { ...kreverTilbud, saerskilt_varslet_i_tide: false } }));
    const nytt = s.send('BH', brev(s, { P1: kreverTilbud }));
    expect(laast(nytt).join(' ')).toContain('Byggherren gir opp innsigelsen');
    expect(laast(nytt).join(' ')).toContain('spesifisert tilbud');
    const lagret = (nytt.data.svar as Data[])[0]!.standpunkter as Data[];
    expect(lagret.find((p) => p.art === 'oppgjoersform')).toMatchObject({
      krever_tilbud: true,
      godkjenner: 'oppgjoersform_avslaatt',
    });
    expect(lagret.find((p) => p.art === 'oppgjoersform')).not.toHaveProperty(
      'hvis_kravets_oppgjoersform'
    );
    expect(lagret.every((p) => Object.values(p).every((v) => v !== null))).toBe(true);
    const journal = structuredClone(s.journal);
    const form = ((journal.at(-1)!.data.svar as Data[])[0]!.standpunkter as Data[]).find(
      (p) => p.art === 'oppgjoersform'
    )!;
    form.oensket_oppgjoersform = 'regningsarbeid';
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
    avklart(s, false);
  });

  it('etter avslått fast sum kan samme kravpost sendes med et nytt tilbud', () => {
    const s = medKrav(regning);
    s.send('BH', brev(s, { P1: kreverTilbud }));
    const p = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!;
    s.send('TE', vederlagskrav([{ ...fast, id: p.id }]));
    s.send('BH', brev(s, { P1: { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' } }));
    expect(gjeldende(s).standpunkter.find((st) => st.art === 'beloep')).not.toHaveProperty(
      'godkjent'
    );
    s.send('TE', vederlagskrav([{ ...fast, id: p.id, beloep: 150 }]));
    s.send('BH', brev(s, { P1: fullt }));
    avklart(s, true);
  });
});
