import { expect, it } from 'vitest';
import { tekst, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  DELVIS,
  dokument,
  FAST,
  paaberopt,
  REGNING,
  svikt,
  svarVederlag,
  type Sak,
} from '#kjerne/tester/omleggingsforloep.ts';
import { varsleneForVederlagskravet } from '#kjerne/utledning/varslene.ts';
import { brevene } from '../lesing';
import { varsellinjeneIVederlaget } from '../varsellinjene';
import { varsleneIKravene } from '../vederlagsoversikt';

function linjer(s: Sak) {
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  return varsellinjeneIVederlaget(u, brevene(u)).map((v) => [v.hjemmel, v.gitt, v.brev.id, v.naar]);
}

it.each([false, true])(
  'bevarer dokumentvarslene etter trekk også ved nytt krav (%s), uten å knytte dem til det (BF-52 U-3, KA-U51 punkt 2, VS-U164)',
  (nytt) => {
    const s = svikt();
    const a = dokument(s, '34.1.2', '2026-09-20');
    const b = dokument(s, '34.4', '2026-09-21', 'Graving');
    s.send(
      'TE',
      vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...b }] }], { viser_til: [a] })
    );
    const tidligere = [
      ['34.1.2', 'dokument', a.dokument, a.dato],
      ['34.4', 'dokument', b.dokument, b.dato],
    ];
    expect(linjer(s)).toEqual(tidligere);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    if (!nytt) {
      expect(s.u().spor.vederlag.gjeldendeKrav).toBeNull();
      expect(linjer(s)).toEqual(tidligere);
      return;
    }
    const k = s.send('TE', vederlagskrav([FAST]));
    const u = s.u();
    expect(
      varsleneForVederlagskravet(u, u.spor.vederlag.gjeldendeKrav!).map((v) => v.dokument)
    ).toEqual([k.event_id]);
    expect(linjer(s)).toEqual([...tidligere, ['34.1.2', 'kravet', k.event_id, '2026-10-07']]);
  }
);

it.each([false, true])(
  'ved endring står kravet som varsel bare ved uttrykkelig valg (%s) i brevet og tidslinja (VS-U146 V5, VS-U164, BF-52 U-3)',
  (valgt) => {
    const s = paaberopt();
    const k = s.send('TE', vederlagskrav([FAST], valgt ? { viser_til: [{ kravet: true }] } : {}));
    const u = s.u();
    expect(
      tekst(k)
        .filter((a) => a.punkt === '34.1.2')
        .map((a) => a.laast.replaceAll('\u00a0', ' '))
    ).toEqual(
      valgt
        ? [
            '2 Vederlagsjustering\n\nTotalentreprenøren varsler krav om justering av vederlaget etter NS 8407 punkt 34.1.2.',
          ]
        : []
    );
    expect(varsleneIKravene(u, brevene(u)).get(k.event_id) ?? []).toEqual(valgt ? ['34.1.2'] : []);
    svarVederlag(s, { P1: DELVIS });
    expect(
      s
        .u()
        .spor.vederlag.gjeldendeSvar!.standpunkter.some(
          (p) => p.art === 'rettidighet' && p.hjemmel === '34.1.2'
        )
    ).toBe(false);
    expect(linjer(s)).toEqual(valgt ? [['34.1.2', 'kravet', k.event_id, '2026-10-03']] : []);
  }
);

it('viser begge krav som varslet hver for seg etter trekk (BF-52 U-3, VS-U163 punkt 2, VS-U173)', () => {
  const s = svikt();
  const a = s.send('TE', vederlagskrav([FAST]));
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  const foerste = ['34.1.2', 'kravet', a.event_id, '2026-10-03'];
  expect(linjer(s)).toEqual([foerste]);
  const b = s.send('TE', vederlagskrav([FAST], { viser_til: [{ kravet: true }] }));
  const u = s.u();
  const merker = varsleneIKravene(u, brevene(u));
  expect(merker.get(b.event_id)).toEqual(['34.1.2']);
  expect(merker.get(a.event_id)).toEqual(['34.1.2']);
  expect(linjer(s)).toEqual([foerste, ['34.1.2', 'kravet', b.event_id, '2026-10-05']]);
});

it.each(['før', 'etter'])(
  'retting %s svaret gir ny dato i tidslinja og bevarer datoen ved svaret (VS-U146 punkt 10–11, MM-U79)',
  (naar) => {
    const s = svikt();
    const d = dokument(s, '34.1.2', '2026-09-20');
    s.send('TE', vederlagskrav([FAST], { viser_til: [d] }));
    const rett = () =>
      s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-18' });
    if (naar === 'før') rett();
    const brev = structuredClone(
      svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: false })
    );
    if (naar === 'etter') rett();
    const u = s.u();
    const k = u.spor.vederlag.gjeldendeKrav!;
    expect(linjer(s)).toEqual([['34.1.2', 'dokument', d.dokument, '2026-09-18']]);
    expect(varsleneForVederlagskravet(u, k)).toMatchObject([{ id: d.varsel, dato: '2026-09-18' }]);
    expect(k.innhold.viser_til).toMatchObject([
      { id: d.varsel, henvisning: { dato: '2026-09-18' } },
    ]);
    expect(u.varsleneVedSvaret[u.spor.vederlag.gjeldendeSvar!.id]).toMatchObject([
      { varsel: d.varsel, sendt: naar === 'før' ? '2026-09-18' : d.dato },
    ]);
    expect(s.journal.find((r) => r.event_id === brev.event_id)).toEqual(brev);
  }
);
