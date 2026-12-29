/** Rapporten når enigheten om vederlaget ikke gjelder en kravpost som venter på tilbud (OV-U115 punkt 5a og 25). */
import { describe, expect, it } from 'vitest';
import { rapportvisning } from '#lib/components/varden/rapporten.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import {
  fastSum,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
  type Data,
} from '#kjerne/tester/brevsak.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { sakskodeFra } from '#kjerne/tester/brukerforloep.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import { KJERNE } from '#kjerne/versjon.ts';

const REGNING = { beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' };
const FULLT = { vurdering: 'godkjent', aksepterer: true };
const TILBUD = { aksepterer: false, krever_tilbud: true, varslet_i_tide: true };

/** Cellene for svaret og enigheten når byggherren har svart, og totalentreprenøren har godtatt svaret. */
function cellene(krav: Data[], poster: Record<string, Data>, forholdet: 'godkjent' | 'avslaatt') {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), {
        resultat: forholdet,
        grunnlag_varslet_i_tide: true,
      }),
    ],
  });
  s.send('TE', vederlagskrav(krav));
  s.send('BH', { type: 'brev', svar: [vederlagssvar(s, poster)] });
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: s.u().spor.vederlag.gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
  const r = rapportsvaret(
    [
      {
        sakId: s.journal[0]!.sak_id,
        opprettet: '2026-10-01T08:00:00.000Z',
        sakskode: { kode: 'koe', loepenummer: 1 },
        journal: s.journal,
      },
    ],
    new Date('2026-12-22T09:42:00Z'),
    KJERNE
  );
  const v = rapportvisning(r);
  const cellen = (kolonne: 'enighetVederlag' | 'svarVederlag') =>
    v
      .celle(v.grupper[0]!.rader[0]!, kolonne, 'alle')
      .map((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)]);
  return { enigheten: cellen('enighetVederlag'), svaret: cellen('svarVederlag') };
}

describe('enigheten i rapporten når en kravpost venter på tilbud', () => {
  it('beløpet gjelder de andre postene, og linja under sier hvilken post som venter', () => {
    expect(
      cellene([REGNING, fastSum('Spunt', 100)], { P1: TILBUD, P2: FULLT }, 'godkjent').enigheten
    ).toEqual([['100\u00a0kr', 'P1 venter på tilbud']]);
  });

  it('er forholdet avslått, står også virkningen av enigheten', () => {
    expect(
      cellene([REGNING, fastSum('Spunt', 100)], { P1: TILBUD, P2: FULLT }, 'avslaatt').enigheten
    ).toEqual([['100\u00a0kr', 'P1 venter på tilbud', 'Betinget til forholdet er avklart']]);
  });

  it('uten et krav om tilbud står bare beløpet (kontrollsak)', () => {
    const P1 = { vurdering: 'delvis', godkjent_beloep: 60, aksepterer: true };
    expect(cellene([fastSum('Spunt', 100)], { P1 }, 'godkjent').enigheten).toEqual([
      ['60\u00a0kr'],
    ]);
  });

  it.each(['godkjent', 'avslaatt'] as const)(
    'P1 venter alene på tilbud når forholdet er %s (OV-U115 punkt 25, #3628)',
    (resultat) => {
      const { svaret, enigheten } = cellene([REGNING], { P1: TILBUD }, resultat);
      expect(svaret.flat()).toContain('P1 venter på tilbud');
      expect(svaret.flat().join(' ')).not.toMatch(/0\s*kr|uten beløp/);
      expect(enigheten).toEqual([]);
    }
  );

  it('venter alle postene på tilbud, står det ingen enighet', () => {
    expect(cellene([REGNING], { P1: TILBUD }, 'godkjent').enigheten).toEqual([]);
  });

  it('cellen for svaret sier hvilken post som venter, og hvilken oppgjørsform som er avslått (OV-U115 punkt 5a)', () => {
    const poster = { P1: TILBUD, P2: FULLT, P3: { aksepterer: false, varslet_i_tide: true } };
    expect(
      cellene([REGNING, fastSum('Spunt', 100), { ...REGNING }], poster, 'godkjent').svaret
    ).toEqual([['100\u00a0kr', 'P1 venter på tilbud', 'Oppgjørsformen for P3 er avslått']]);
  });

  it('står kravet mot en endringsordre med begge gruppene, sier cellen hvilken differanse som er ukjent, og hva som venter (EO-U59 regel 4)', async () => {
    const post = (navn: string, beloep: number, mer: object = {}) => ({
      spor: 'vederlag',
      gjelder: [],
      oppgjoersform: 'tilbud',
      navn,
      omtale: `Arbeidet i ${navn}.`,
      beloep,
      ...mer,
    });
    const steg = [
      {
        handling: 'utstede_endringsordre',
        sak: 'EO-1',
        sakstittel: 'Endringsordren EO-1',
        omfatter: [],
        beskrivelse: 'Endringen byggherren pålegger.',
        poster: [post('V1', 100), post('V2', 200, { saerskilt: 'produktivitet' })],
      },
      {
        handling: 'krav',
        sak: 'KOE-2',
        spor: 'forhold',
        navn: 'K2-g',
        underkategori: 'endringsordre',
        bestrider: { sak: 'EO-1', utsagn: ['V1', 'V2'] },
      },
      {
        handling: 'krav',
        sak: 'KOE-2',
        spor: 'vederlag',
        navn: 'K2-v',
        kravposter: [{ oppgjoersform: 'regningsarbeid' }],
        produktivitet: 300,
      },
      {
        handling: 'brev',
        sak: 'KOE-2',
        navn: 'S2',
        svar: [
          { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
          {
            spor: 'vederlag',
            navn: 'S2-x',
            kravposter: [{ post: 'P1', metode_akseptert: false, krever_tilbud: true }],
            produktivitet: { varslet_i_tide: true, vurdering: 'delvis', godkjent_belop: 250 },
          },
        ],
      },
      { handling: 'aksept', sak: 'KOE-2', spor: 'vederlag', svar: 'S2-x' },
    ] as unknown as Handling[];
    const saker = ['EO-1', 'KOE-2'].map((kode) => {
      const sakskode = sakskodeFra(kode);
      return minnebane({ sakstittel: `Saken ${kode}`, sakskode, tom: sakskode.kode === 'eo' });
    });
    await kjoer({ id: 'tilbudet', rader: [], start: null, steg, kontroller: [] }, minnebane(), {
      saker,
    });
    const v = rapportvisning(
      rapportsvaret(
        await Promise.all(
          saker.map(async (bane, i) => ({
            sakId: bane.sakId,
            opprettet: '2026-10-01T08:00:00.000Z',
            sakskode: sakskodeFra(['EO-1', 'KOE-2'][i]!),
            journal: await bane.journal(),
          }))
        ),
        new Date('2026-12-22T09:42:00Z'),
        KJERNE
      )
    );
    const koe = v.grupper.flatMap((g) => g.rader).find((x) => x.koe)!;
    const cellen = (kolonne: 'krevdVederlag' | 'enighetVederlag') =>
      v.celle(koe, kolonne, 'alle').map((x) => [x.tekst, ...x.linjer.map((l) => l.tekst)]);
    expect(cellen('enighetVederlag')).toEqual([['250\u00a0kr', 'P1 venter på tilbud']]);
    // Krevd 300 kr mot posten på 200 kr er godtatt med 250 kr. Differansen for regningsarbeidet er ukjent.
    expect(cellen('krevdVederlag')[0]).toContain('Differansen kan ikke regnes');
  });
});
