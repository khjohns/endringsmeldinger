import { expect, it } from 'vitest';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { vederlagskrav } from './brevsak.ts';
import {
  dokument,
  FAST,
  paaberopt,
  REGNING,
  svarVederlag,
  svikt,
  type Sak,
} from './omleggingsforloep.ts';

const linjer = (s: Sak) => {
  expect(s.u().forstaatt).toBe(true);
  return varsleneIVederlaget(s.u()).map(({ hjemmel, gitt, dokument, sendt }) => [
    hjemmel,
    gitt,
    dokument,
    sendt,
  ]);
};

it.each(['brev', 'dokument'])(
  'viser varselet etter 34.1.2 i %s én gang (BF-52 U-3, VS-U146 punkt 10, VS-U164)',
  (kilde) => {
    const s = svikt();
    if (kilde === 'brev') {
      const b = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
      const varsel = (b.data.utsagn as { id: string }[])[0]!.id;
      s.send('TE', vederlagskrav([FAST], { viser_til: [{ varsel }] }));
      expect(linjer(s)).toEqual([['34.1.2', 'sendt', b.event_id, '2026-10-03']]);
    } else {
      const d = dokument(s, '34.1.2', '2026-10-03');
      s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
      expect(linjer(s)).toEqual([['34.1.2', 'dokument', d.dokument, '2026-10-03']]);
    }
  }
);

it('beholder kravet som varsel når et kort brev viser til et eldre dokument (BF-52 U-3, VS-U163 punkt 2, VS-U164)', () => {
  const s = svikt();
  const k = s.send('TE', vederlagskrav([FAST]));
  const d = dokument(s, '34.1.2', '2026-10-01');
  const krav = ['34.1.2', 'kravet', k.event_id, '2026-10-03'];
  expect(linjer(s)).toEqual([krav]);
  s.send('TE', { type: 'viser_til_varsel', til: [d] });
  s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-30' });
  expect(linjer(s)).toEqual([['34.1.2', 'dokument', d.dokument, '2026-09-30'], krav]);
});

it.each(['retting', 'bytte'])(
  'viser dokumentvarsler etter %s og bevarer det sendte svaret (BF-52 U-3, VS-U146 punkt 10–11, MM-U79)',
  (valg) => {
    const s = paaberopt();
    const a = dokument(s, '34.4', '2026-09-20', 'Graving');
    const b = dokument(s, '34.4', '2026-09-21', 'Graving');
    s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }]));
    const brev = structuredClone(
      svarVederlag(s, {
        P1: { aksepterer: false, oensket_oppgjoersform: 'enhetspriser', varslet_i_tide: false },
      })
    );
    const svar = structuredClone(s.u().spor.vederlag.gjeldendeSvar!);
    const opprinnelig = ['34.4', 'dokument', a.dokument, a.dato];
    expect(linjer(s)).toEqual([opprinnelig]);
    if (valg === 'bytte') s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
    else s.send('TE', { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-09-19' });
    expect(s.u().spor.vederlag.gjeldendeSvar).toEqual(svar);
    expect(s.u().varsleneVedSvaret[svar.id]).toContainEqual(
      expect.objectContaining({ varsel: a.varsel, sendt: a.dato })
    );
    expect(s.journal.find((r) => r.event_id === brev.event_id)).toEqual(brev);
    expect(linjer(s)).toEqual(
      valg === 'bytte'
        ? [opprinnelig, ['34.4', 'dokument', b.dokument, b.dato]]
        : [['34.4', 'dokument', a.dokument, '2026-09-19']]
    );
  }
);

it.each(['34.1.2', '34.4'])(
  'viser samme brev også etter %s når kravet viser til det (VS-U146 punkt 8–9, BF-52 U-3)',
  (hjemmel) => {
    const s = svikt();
    const b = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving' }],
    });
    const varsel = (b.data.utsagn as { id: string }[])[0]!.id;
    expect(linjer(s)).toEqual([['34.3.3', 'sendt', b.event_id, '2026-10-03']]);
    s.send(
      'TE',
      hjemmel === '34.1.2'
        ? vederlagskrav([FAST], { viser_til: [{ varsel }] })
        : vederlagskrav([{ ...REGNING, varsler: [{ hjemmel, varsel }] }])
    );
    expect(s.u().forstaatt).toBe(true);
    const iBrevet = varsleneIVederlaget(s.u()).filter((v) => v.dokument === b.event_id);
    expect(iBrevet.map((v) => v.hjemmel)).toEqual(['34.3.3', hjemmel]);
    expect(iBrevet[1]!.id).not.toBe(varsel);
  }
);
