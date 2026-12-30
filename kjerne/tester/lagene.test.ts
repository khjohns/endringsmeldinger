/** Grunnene fra forholdet slik de stod da vederlagsbrevet ble sendt (GR-U34, MM-U79). */
import { grunnerFraForholdet } from '../spor/forhold/frysing.ts';
import { describe, expect, it } from 'vitest';
import { minnebane } from './bane.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { vederlagssvaret } from '../spor/vederlag/visning.ts';
import { kravposterI, utregningIVederlaget } from '../spor/vederlag/format.ts';

async function utledning(steg: Handling[]) {
  const forloep: Forloep = { id: 'lagene', rader: [], start: null, steg, kontroller: [] };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
  return k.utledning();
}

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
};
const VEDERLAG: Handling = { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' };
const forholdet = (resultat: string, iTide = true) => ({
  spor: 'forhold',
  navn: 'S-g1',
  resultat,
  varslet_i_tide: iTide,
});
const vederlaget = { spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 60000 };
const brevet = (...svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  navn: 'D3',
  svar,
});
const revisjon = (resultat: string): Handling => ({
  handling: 'revisjon',
  spor: 'forhold',
  navn: 'S-g2',
  dokument: 'D4',
  resultat,
  varslet_i_tide: true,
});

async function svaret(steg: Handling[]) {
  const u = await utledning(steg);
  const svar = u.spor.vederlag.svar[0];
  const forholdet = u.spor.forhold.svar.find((g) => g.dokument === svar.dokument);
  const foran = u.svar[svar.id].forholdssvaret;
  return {
    grunner: foran ? grunnerFraForholdet(u.svar[foran].svar) : [],
    foran,
    forste: u.spor.forhold.svar[0].id,
    iBrevet: forholdet?.id ?? null,
    poster: vederlagssvaret(u, svar).poster.map((p) => p.ledd),
  };
}

describe('svaret på forholdet brevet hadde foran vederlaget (OV-U32, OV-U33)', () => {
  it('forholdet avslått i samme brev: svaret i brevet står foran, og posten subsidiært', async () => {
    const s = await svaret([PAABEROPELSE, VEDERLAG, brevet(forholdet('avslaatt'), vederlaget)]);
    expect(s.grunner).toEqual(['avslaatt']);
    expect(s.foran).toBe(s.iBrevet);
    expect(s.poster).toEqual([[{ foererFram: [], foererIkkeFram: [], beloep: 60000 }]]);
  });

  it('forholdet godkjent og revidert til avslått etter brevet: posten står fortsatt uten vilkår', async () => {
    const s = await svaret([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('godkjent'), vederlaget),
      revisjon('avslaatt'),
    ]);
    expect(s.grunner).toEqual([]);
    expect(s.foran).toBe(s.forste);
    expect(s.poster).toEqual([[{ foererFram: [], foererIkkeFram: [], beloep: 60000 }]]);
  });

  it('forholdet avslått og revidert til godkjent etter brevet: posten står fortsatt subsidiært', async () => {
    const s = await svaret([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('avslaatt'), vederlaget),
      revisjon('godkjent'),
    ]);
    expect(s.grunner).toEqual(['avslaatt']);
    expect(s.foran).toBe(s.forste);
    expect(s.poster).toEqual([[{ foererFram: [], foererIkkeFram: [], beloep: 60000 }]]);
  });

  it('vederlaget besvart mens en ny påberopelsesversjon venter på svar: posten står uten vilkår', async () => {
    const s = await svaret([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('avslaatt')),
      { ...PAABEROPELSE, navn: 'K-g2' },
      { handling: 'brev', navn: 'D5', svar: [vederlaget] },
    ]);
    expect(s.grunner).toEqual([]);
    expect(s.foran).toBeNull();
    expect(s.poster).toEqual([[{ foererFram: [], foererIkkeFram: [], beloep: 60000 }]]);
  });

  it('svaret på forholdet i et senere brev er ikke foran svaret på vederlaget', async () => {
    const s = await svaret([
      PAABEROPELSE,
      VEDERLAG,
      brevet(vederlaget),
      { handling: 'brev', navn: 'D4', svar: [forholdet('avslaatt')] },
    ]);
    expect(s.grunner).toEqual([]);
    expect(s.foran).toBeNull();
    expect(s.poster).toEqual([[{ foererFram: [], foererIkkeFram: [], beloep: 60000 }]]);
  });
});

describe('plassen til grunnene fra forholdet foran sporet (OV-U32, OV-U33, LV-U4 punkt 4)', () => {
  it('innsigelsen etter punkt 32.2 og avslaget gjelder hele svaret uten å endre postens ledd (GR-U34, OV-U155)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('avslaatt', false), vederlaget),
    ]);
    const svar = u.spor.vederlag.svar[0];
    const foran = u.svar[svar.id].forholdssvaret;
    expect(foran).toBe(u.spor.forhold.svar[0].id);
    const g = u.svar[foran!].svar;
    expect(grunnerFraForholdet(g)).toEqual(['prekludert', 'avslaatt']);
    expect(vederlagssvaret(u, svar).poster.map((p) => p.ledd)).toEqual([
      [{ foererFram: [], foererIkkeFram: [], beloep: 60000 }],
    ]);
    expect(svar.beslutningsgrunnlag).not.toHaveProperty('linje');
  });
});

// G-14 i #1906: demosaken for BF-44 gjennom klienten. Tallene er utgangspunktet i BF-44.md.
describe('svaret på kravet med posten etter § 34.1.3 gjennom klienten (BF-44, VS-U5, OV-U27)', () => {
  const paaberopelse: Handling = {
    handling: 'krav',
    spor: 'forhold',
    hovedkategori: 'svikt',
    underkategori: 'prosjektering',
    navn: 'K-g1',
  };
  const varselet: Handling = {
    handling: 'varsel',
    spor: 'vederlag',
    hjemmel: '34.1.3',
    sendt: '2026-09-18',
  };
  const kravet: Handling = {
    handling: 'krav',
    spor: 'vederlag',
    belop: 150000,
    produktivitet: 40000,
    navn: 'K-v1',
  };
  const svaret = {
    spor: 'vederlag',
    navn: 'S-v1',
    varslet_i_tide: false,
    vurdering: 'delvis',
    godkjent_belop: 100000,
    produktivitet: {
      vurdering: 'delvis',
      godkjent_belop: 30000,
      varslet_i_tide: false,
      begrenset_belop: 10000,
    },
  };

  it('prinsipalt 0 kr, subsidiært 110 000 kr og videre subsidiært 130 000 kr', async () => {
    const u = await utledning([paaberopelse, varselet, kravet, brevet(svaret)]);
    const svar = u.spor.vederlag.svar[0];
    // Den lagrede utregningen (OV-U31).
    const ut = utregningIVederlaget(svar.utregning);
    expect([ut.godkjent_beloep, ut.subsidiaert_godkjent_beloep]).toEqual([0, 130000]);
    // OV-U155, VS-U165. Når innsigelsen etter 34.1.2 faller, står 100 000 + 10 000 igjen.
    const poster = vederlagssvaret(u, svar).poster;
    expect(
      poster.map((p) => p.ledd.map((l) => [l.foererIkkeFram, l.beloep ?? l.oppgjoer]))
    ).toEqual([
      [
        [[], { form: 'tapt' }],
        [['34.1.2'], 100000],
      ],
      [
        [[], { form: 'tapt' }],
        [['34.1.2'], 10000],
        [['34.1.2', '34.1.3'], 30000],
      ],
    ]);
    expect(poster.reduce((sum, p) => sum + p.ledd[1]!.beloep!, 0)).toBe(110000);
    expect(poster.map((p) => p.ledd.map((l) => l.foererFram))).toEqual([
      [['34.1.2'], []],
      [['34.1.2', '34.1.3'], ['34.1.3'], []],
    ]);
  });

  it('et krav med bare den særskilte posten har én kravpost (OV-U152)', async () => {
    const u = await utledning([
      paaberopelse,
      { handling: 'krav', spor: 'vederlag', produktivitet: 40000, navn: 'K-v1' },
    ]);
    const krav = u.spor.vederlag.gjeldendeKrav!;
    expect(kravposterI(krav)).toEqual([
      expect.objectContaining({ saerskilt: 'produktivitet', beloep: 40000 }),
    ]);
  });
});
