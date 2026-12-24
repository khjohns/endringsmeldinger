import { randomUUID } from 'node:crypto';
import { it } from 'vitest';
import { utstedelse } from '../../kjerne/kommandoer/endringsordre.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  type Data,
  sak,
  sakMedKrav,
  tilbud,
  utenFelt,
} from '../../kjerne/tester/brevsak.ts';
import { minnebane } from '../../kjerne/tester/bane.ts';
import { sakskodeFra } from '../../kjerne/tester/brukerforloep.ts';
import { P1 } from '../../kjerne/tester/klient.ts';
import { kjoer, MAALMODELL, type Forloep } from '../../kjerne/tester/kjoerer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import {
  aksept,
  brev,
  brevet,
  dager,
  FORESPORSEL,
  lagtTil,
  paaForholdet,
  paaKravet,
  proev,
  revisjon,
  type Sak,
  skrivUt as p,
} from './oppsett.ts';
const vis = (navn: string, f: () => void | Promise<void>) =>
  it(navn, async () => {
    try {
      await f();
    } catch (e) {
      p(navn + ' KASTET', String(e).slice(0, 600));
    }
  });
const krav = (b: number) => ({ type: 'krav', spor: 'vederlag', innhold: tilbud(b) });
const delvis = (b: number) =>
  P1({ vurdering: 'delvis', godkjent_beloep: b, aksepterer: true }) as Record<string, unknown>;
const FRISTEN = utenFelt(FRISTKRAV, 'varsel');
const KOE = { kode: 'koe', loepenummer: 17 } as const;
const eo = (s: Sak, mer: Data): string => {
  const u = utstedelse(
    {
      type: 'utstede_endringsordre',
      sakstittel: 'Flytting',
      omfatter: ['koe-17'],
      beskrivelse: 'Rommet flyttes.',
      ...mer,
    },
    {
      sakId: randomUUID(),
      aktoerId: 'bh',
      part: 'BH',
      teamId: null,
      sakskode: { kode: 'eo', loepenummer: 3 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      tidspunkt: () => new Date('2026-10-28T10:00:00Z'),
      nyId: randomUUID,
    },
    new Map([['koe-17', { journal: s.journal, sakskode: KOE }]]),
    KJERNE,
    { sendes: false }
  );
  return u.godtatt ? brevet(u.brev) : `AVVIST ${u.avvisning.regel}: ${u.avvisning.melding}`;
};
const fristpost = (s: Sak, d: number) => ({
  poster: [
    {
      spor: 'frist',
      gjelder: [s.u().spor.frist.gjeldendeKrav!.id],
      frister: [{ navn: 'Sluttfristen', dager: d }],
    },
  ],
});
const enige = () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', FRISTEN);
  const eldre = () => lagtTil(brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 12 })), 5);
  return { s, eldre };
};
vis('D1 betinget enighet', () => {
  const { s } = enige();
  s.send(
    'BH',
    brev(paaForholdet(s, 'avslaatt', true), paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))
  );
  p('D1 aksept', proev(s, 'TE', aksept(s, 'frist')));
  p('D1 eo', eo(s, fristpost(s, 10)));
});
vis('D2 enighet, saa eldre og nyere svar lagt til', () => {
  const { s } = enige();
  s.send('BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))); // 4.
  dager(s, 2);
  const rev = lagtTil(
    revisjon(
      s.u().spor.frist.sisteSvar!.id,
      paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 12 })
    ),
    6
  );
  s.send('TE', aksept(s, 'frist')); // 7.
  p('D2 enighet foer', s.u().spor.frist.enighet?.grunnlag);
  p('D2 legger til nyere svar sendt foer aksepten', proev(s, 'BH', rev));
  p('D2 enighet etter', [s.u().spor.frist.enighet, s.u().spor.frist.enigheterOmEldreSvar.length]);
  p('D2 eo', eo(s, fristpost(s, 10)));
});
vis('D3 to fristposter i endringsordren, den ene bestrides', async () => {
  const f = (navn: string, d: number) => ({
    spor: 'frist',
    gjelder: [],
    frister: [{ frist_id: 1, dager: d }],
    omtale: `Arbeidet i ${navn}.`,
    navn,
  });
  const steg = [
    {
      handling: 'utstede_endringsordre',
      sak: 'EO-1',
      sakstittel: 'EO',
      omfatter: [],
      beskrivelse: 'Endringen.',
      poster: [f('F1', 20), f('F2', 5)],
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'forhold',
      navn: 'g',
      underkategori: 'endringsordre',
      bestrider: { sak: 'EO-1', utsagn: ['F1'] },
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      navn: 'x',
      spor: 'frist',
      frister: [{ frist_id: 1, dager: 40 }],
    },
  ] as unknown as Forloep['steg'];
  const KJEDEN = MAALMODELL.forlop.find((x) => x.id === 'F-3175-1')!;
  const saker = ['EO-1', 'KOE-2'].map((kode) => ({ kode, tittel: `Saken ${kode}` }));
  const bane = minnebane();
  const baner = saker.map(({ kode, tittel }) => {
    const k = sakskodeFra(kode);
    return minnebane({ sakstittel: tittel, sakskode: k, tom: k.kode === 'eo' });
  });
  await kjoer({ ...KJEDEN, saker, steg, kontroller: [] } as Forloep, bane, {
    saker: baner,
    til: 3,
  });
  for (const r of [...(await baner[0].journal()), ...(await baner[1].journal())])
    if (r.data.brevtekst) p('D3', brevet(r));
});
vis('D6 bareVarselet', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', FRISTEN);
  const a = lagtTil(brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 })), 4);
  dager(s, 2);
  const bare = {
    type: 'brev',
    svar: [
      {
        spor: 'frist',
        gjelder: s.krav('frist'),
        bare_varselet: true,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { varslet_i_tide: false },
        resultat: {},
      },
    ],
  };
  p('D6 a', proev(s, 'BH', a));
  p('D6 bare', proev(s, 'BH', bare));
});
vis('D7 fristkravet som varsel, trukket og sendt paa nytt', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', FRISTEN);
  s.send('TE', { type: 'trekk', spor: 'frist' });
  p('D7', proev(s, 'TE', FRISTEN));
});
vis('D16 foresporselen foer trekket', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', FORESPORSEL);
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  s.send('TE', PAABEROPELSE);
  p('D16 krav', proev(s, 'TE', FRISTEN));
  p('D16 svar', proev(s, 'BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))));
  p('D16 ny foresporsel', s.avvist('BH', FORESPORSEL));
});
vis('D16b foresporselen foer godtatt avslag', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', FORESPORSEL);
  s.send('BH', brev(paaForholdet(s, 'avslaatt', true)));
  s.send('TE', aksept(s, 'forhold'));
  s.send('TE', PAABEROPELSE);
  p('D16b krav', proev(s, 'TE', FRISTEN));
});
vis('D18 datoen etter trekk', () => {
  const s = sak();
  const med = (d: string) => ({
    ...PAABEROPELSE,
    innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: d },
  });
  s.send('TE', med('2026-09-25'));
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  p('D18 ny', proev(s, 'TE', med('2026-09-20')));
  p('D18 ny versjon', proev(s, 'TE', med('2026-09-20')));
});
