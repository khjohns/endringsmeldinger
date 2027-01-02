/** Fullmakten i panelet (U-8 i BF-56, GFK-U34 punkt 4, GFK-U29, GFK-U36). */
import { describe, expect, it } from 'vitest';
import type { Verdi } from '#lib/api/godkjenning.ts';
import { fullmaktsvisning } from '../fullmakten.ts';

const verdi = (v: Partial<Verdi>): Verdi => ({
  beloep: 0,
  frister: [],
  deler: [],
  ...v,
});
const vederlag = (v: Partial<Verdi['deler'][number]> = {}): Verdi['deler'][number] => ({
  spor: 'vederlag',
  kilde: 'svaret',
  beloep: 185000,
  ukjent: null,
  ...v,
});
const svar = (resultat: string) => ({ svar: [{ spor: 'forhold', vurderinger: { resultat } }] });
const tall = (t: string | null) => t?.replace(/\u00a0/g, ' ');

describe('fullmakten godkjenneren må ha', () => {
  it('et beløp for ett krav står stort, uten en liste med én linje', () => {
    const v = fullmaktsvisning(verdi({ beloep: 185000, deler: [vederlag()] }), {});
    expect(tall(v.stort)).toBe('185 000 kr');
    expect(v.linjer).toEqual([]);
    expect(v.forklaringer).toEqual(['Beløpet byggherren godkjenner']);
    expect(tall(v.bekreftelse)).toBe('Jeg har fullmakt til 185 000 kr');
    expect(v.fullmakt).toEqual({ art: 'beloep', beloep: 185000 });
  });

  it.each(['krav_ikke_sendt', 'uten_fast_beloep', 'dager_ikke_verdsatt', 'bare_varselet'] as const)(
    'en ukjent verdi (%s) krever ubegrenset fullmakt, sier hvorfor og vises aldri som 0 kr',
    (ukjent) => {
      const v = fullmaktsvisning(
        verdi({ beloep: null, deler: [vederlag({ beloep: null, ukjent })] }),
        svar('godkjent')
      );
      expect(v.stort).toBe('Ubegrenset fullmakt');
      expect(v.forklaringer).toHaveLength(2);
      expect(v.bekreftelse).toBe('Jeg har ubegrenset fullmakt');
      expect(v.fullmakt).toEqual({ art: 'ubegrenset' });
      expect(JSON.stringify(v)).not.toMatch(/\b0\s*kr/);
    }
  );

  it('svaret på et senere varsel har ukjent verdi selv om fristkravet er verdsatt (VS-U163, GFK-U41)', () => {
    const v = fullmaktsvisning(
      verdi({
        beloep: null,
        deler: [
          { spor: 'frist', kilde: 'svaret', beloep: null, ukjent: 'bare_varselet' },
          { spor: 'frist', kilde: 'kravet', beloep: 70000, ukjent: null },
        ],
        frister: [{ fristId: 1, dager: 14, sats: 5000, verdi: 70000 }],
      }),
      svar('godkjent')
    );
    expect(v.forklaringer).toContain(
      'Verdien av svaret på varselet om fristforlengelse kan ikke beregnes.'
    );
    expect(v.fullmakt).toEqual({ art: 'ubegrenset' });
  });

  it('et avslag uten subsidiært svar krever fullmakt til avslaget', () => {
    const v = fullmaktsvisning(verdi({}), svar('avslaatt'));
    expect(v.overskrift).toBe('Du må ha fullmakt til å godkjenne avslaget');
    expect(v.bekreftelse).toBe('Jeg har fullmakt til å godkjenne avslaget');
    expect(v.fullmakt).toEqual({ art: 'beloep', beloep: 0 });
  });

  it.each(['godkjent', 'frafalt'])(
    'verdien 0 kr når forholdet er %s, kalles ikke et avslag',
    (resultat) => {
      const v = fullmaktsvisning(verdi({}), svar(resultat));
      expect(v.overskrift).toBe('Du må ha fullmakt til å godkjenne brevet');
      expect(v.bekreftelse).toBe('Jeg har fullmakt til å godkjenne brevet');
    }
  );

  it('et svar om at dagene skal bli 0, kalles ikke et avslag (EO-U73 ledd 2)', () => {
    const fristsvar = (frist: object) =>
      fullmaktsvisning(verdi({}), {
        svar: [{ spor: 'frist', vurderinger: { frister: [frist] } }],
      }).bekreftelse;
    expect(fristsvar({ dager: 0, blir_null: true })).toBe(
      'Jeg har fullmakt til å godkjenne brevet'
    );
    expect(fristsvar({ dager: 0 })).toBe('Jeg har fullmakt til å godkjenne avslaget');
  });

  it('et svar om at beløpet skal bli 0 kr, kalles ikke et avslag (EO-U73 ledd 2)', () => {
    const post = { vurdering: 'delvis', godkjent_beloep: 0, blir_null: true };
    const v = fullmaktsvisning(verdi({}), {
      svar: [{ spor: 'vederlag', vurderinger: { kravposter: [post] } }],
    });
    expect(v.bekreftelse).toBe('Jeg har fullmakt til å godkjenne brevet');
  });

  it('kravene brevet ikke svarer på, står med hvorfor de teller og dagmulkten de er regnet av (GFK-U41, GFK-U55)', () => {
    const v = fullmaktsvisning(
      verdi({
        beloep: 740000,
        deler: [
          vederlag({ kilde: 'kravet', beloep: 240000 }),
          { spor: 'frist', kilde: 'kravet', beloep: 500000, ukjent: null },
        ],
        frister: [{ fristId: 1, dager: 10, sats: 50000, verdi: 500000 }],
      }),
      svar('godkjent')
    );
    expect(v.forklaringer[0]).toContain('Kravene brevet ikke svarer på, teller');
    expect(v.linjer.map((l) => [l.navn, tall(l.under), tall(l.beloep)])).toEqual([
      ['Kravet om vederlagsjustering', 'Beløpet totalentreprenøren krever', '240 000 kr'],
      ['Kravet om fristforlengelse', '10 dager × 50 000 kr i dagmulkt', '500 000 kr'],
    ]);
  });

  it('det subsidiære beløpet i et avslag har forklaringen fra skissen', () => {
    const v = fullmaktsvisning(
      verdi({ beloep: 140000, deler: [vederlag({ beloep: 140000, subsidiaert: true })] }),
      svar('avslaatt')
    );
    expect(v.forklaringer[0]).toContain('hvis avslaget ikke fører frem');
    expect(v.linjer).toHaveLength(1);
  });
});
