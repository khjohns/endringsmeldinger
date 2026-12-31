/** #3629. VS-U163 nr. 2 og 3, VS-U146 nr. 11 og 16, OV-U150 nr. 1 og 3. */
import { expect, it } from 'vitest';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, svar, type Data } from './brevsak.ts';
import { dokument, paaberopt, tekst, type Sak } from './omleggingsforloep.ts';

function les(s: Sak) {
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(u.forstaatt).toBe(true);
  return u;
}

it.each([false, true])(
  'ett standpunkt til begge varslene etter 33.4, henvisning i kort brev = %s',
  (kort) => {
    const s = paaberopt();
    const v = dokument(s, '33.4', '2026-09-02');
    const kravbrev = s.send(
      'TE',
      kort
        ? FRISTKRAV
        : { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [v, { kravet: true }] } }
    );
    const k1 = s.krav('frist');
    const opprinnelig = structuredClone(kravbrev);
    if (kort) s.send('TE', { type: 'viser_til_varsel', spor: 'frist', til: [v] });
    const foer = les(s);
    const kilder = varsleneForFristkravet(foer, foer.spor.frist.gjeldendeKrav!);
    const ider = kort ? [k1, v.varsel] : [v.varsel, k1];
    expect(kilder.map((x) => x.id)).toEqual(ider);
    const kommando = {
      type: 'brev',
      svar: [
        svar(
          'frist',
          k1,
          { ...FRIST_FULLT[0], frist_varsel_ok: false },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    };
    expect(s.avvisning('BH', kommando)).toBeNull();
    const rad = s.send('BH', kommando);
    const standpunkter = (rad.data.svar as { standpunkter: Data[] }[])[0]!.standpunkter;
    expect(standpunkter.filter((p) => p.hjemmel === '33.4')).toMatchObject([
      { art: 'rettidighet', gjelder: v.varsel, mot_varslene: ider, i_tide: false },
    ]);
    expect(tekst(rad)).toContain('2. september 2026');
    const u = les(s);
    const sv = u.spor.frist.gjeldendeSvar!;
    expect(sv.gjelder).toBe(k1);
    expect(
      u.varsleneVedSvaret[sv.id]!.filter((v) => v.hjemmel === '33.4').map((x) => x.varsel)
    ).toEqual(ider);
    expect(s.journal.find((r) => r.event_id === kravbrev.event_id)).toEqual(opprinnelig);
  }
);

function medTreVarsler() {
  const s = paaberopt();
  const rad = s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Når kan dere beregne dagene?',
  });
  const f = {
    hendelse: rad.event_id,
    element: (rad.data.utsagn as { id: string }[])[0]!.id,
    dato: '2026-10-03',
  };
  const brev = s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, svarer_paa: [f] } });
  const id = s.krav('frist');
  return { s, f, brev, id };
}

it.each(['33.4', '33.6.1', '33.6.2'])(
  'etter trekk kan BH besvare %s først og revidere bare det svaret',
  (hjemmel) => {
    const { s, id, f } = medTreVarsler();
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const vurdering: Record<string, Data> = {
      '33.4': { varslet_i_tide: false },
      '33.6.1': { spesifisert_krav_ok: false },
      '33.6.2': { foresporsel_svar_ok: false, foresporsler: [f] },
    };
    const eget = (h: string) => svar('frist', id, vurdering[h]!, {}, null);
    const brev = (h: string) => ({ type: 'brev', svar: [eget(h)] });
    s.send('BH', brev(hjemmel));
    const u = les(s);
    const [sv] = u.spor.frist.svarPaaVarsler;
    expect(sv).toMatchObject({ gjelder: id, standpunkter: [{ hjemmel }] });
    const andre = Object.keys(vurdering).filter((h) => h !== hjemmel);
    const foer = structuredClone(s.journal);
    expect(s.avvist('BH', brev(hjemmel))).toBe('ALLEREDE_SVART');
    const endre = (h: string) => ({ type: 'revisjon', erstatter: sv!.id, svar: eget(h) });
    for (const h of andre) {
      expect(s.avvist('BH', endre(h))).toBe('INGEN_SVAR');
      expect(s.avvisning('BH', brev(h))).toBeNull();
    }
    expect(s.journal).toEqual(foer);
    expect(
      tilbudte(u, 'BH').filter((h) => h.gjelder === id && h.type === 'revidere')
    ).toMatchObject([{ hjemmel }]);
    s.send('BH', endre(hjemmel));
    for (const h of andre) s.send('BH', brev(h));
    const lest = les(s);
    expect(lest.spor.frist.svarPaaVarsler).toHaveLength(4);
    expect(lest.spor.frist.svarPaaVarsler[1]).toMatchObject({
      erstatter: sv!.id,
      standpunkter: [{ hjemmel }],
    });
  }
);

it.each([false, true])(
  'datoene for nytt krav beholder varselet i trukket krav, senere varsel = %s',
  (senere) => {
    const { s, id, brev } = medTreVarsler();
    s.send('TE', { type: 'trekk', spor: 'frist' });
    if (senere) s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const foer = les(s);
    const forventet = { id, dokument: brev.event_id, dato: '2026-10-04' };
    expect.soft(datoeneVedVarselet(foer, '33.4').varselet).toEqual(forventet);
    s.send('TE', FRISTKRAV);
    const u = les(s);
    expect(datoeneVedVarselet(u, '33.4').varselet).toEqual(forventet);
    expect(varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!)[0]).toMatchObject({
      id,
      henvisning: { hendelse: brev.event_id, dato: '2026-10-04' },
    });
  }
);

it('datoen for selve kravbrevet kan ikke rettes etter trekk, heller ikke når TE varsler på nytt', () => {
  const { s, id } = medTreVarsler();
  s.send('TE', { type: 'trekk', spor: 'frist' });
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const foer = structuredClone(s.journal);
  expect(s.avvist('TE', { type: 'retting_av_varseldato', varsel: id, til: '2026-10-02' })).toBe(
    'VARSELDATOEN_KAN_IKKE_ENDRES'
  );
  expect(s.journal).toEqual(foer);
  expect(datoeneVedVarselet(les(s), '33.4').varselet?.dato).toBe('2026-10-04');
});
