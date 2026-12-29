import { expect, it } from 'vitest';
import { PAABEROPELSE, svar, vederlagskrav } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  SAERSKILT,
  REGNING,
  forhold,
  paaberopt,
  svarVederlag,
  svikt,
  tekst,
  toEnhetsprisvarsler,
  varsle,
} from './omleggingsforloep.ts';

for (const hjemmel of ['34.1.2', '34.1.3', '34.3.3', '34.4']) {
  it.each(['mangler', 'for_sent_og_mangler', 'for_sent'])(
    'frafall etter punkt ' + hjemmel + ' gjengir %s (#3628 funn 15, VS-U146 punkt 12–14)',
    (mener) => {
      const s = hjemmel === '34.1.2' ? svikt() : paaberopt();
      const post =
        hjemmel === '34.1.2'
          ? FAST
          : hjemmel === '34.1.3'
            ? SAERSKILT
            : hjemmel === '34.4'
              ? REGNING
              : {
                  beskrivelse: 'Betong',
                  oppgjoersform: 'enhetspriser',
                  justert: true,
                  enhetspris: '100 kr per tonn',
                };
      s.send('TE', vederlagskrav([post]));
      const send = (med: boolean) => {
        const varsel = { varslet_i_tide: !med, ...(med && { mener_om_varselet: mener }) };
        if (hjemmel === '34.1.2')
          return svarVederlag(
            s,
            { P1: DELVIS },
            { hovedkrav_varslet_i_tide: !med, ...(med && { mener_om_varselet: mener }) }
          );
        if (hjemmel === '34.1.3')
          return svarVederlag(s, {
            P1: {
              ...DELVIS,
              saerskilt_varslet_i_tide: !med,
              ...(med && { saerskilt_mener_om_varselet: mener, begrenset_beloep: 40000 }),
            },
          });
        return svarVederlag(s, {
          P1: {
            aksepterer: true,
            ...varsel,
            ...(hjemmel === '34.3.3' && { godtar_justering: false }),
          },
        });
      };
      const foer = tekst(send(true));
      const gittOpp = tekst(send(false));
      expect(s.u().forstaatt).toBe(true);
      expect(foer).toContain(hjemmel);
      expect(foer).not.toContain('gir opp');
      const linje = gittOpp.split('\n').find((l) => l.includes('gir opp'));
      expect(linje).toContain('4. oktober 2026');
      expect(linje!.includes('mangler')).toBe(mener !== 'for_sent');
      if (mener !== 'for_sent')
        expect(linje!.includes('for sent')).toBe(mener === 'for_sent_og_mangler');
      expect(tekst(send(false))).not.toContain('gir opp');
    }
  );
}

it('32.2 frafaller bare innsigelsen mot B, uten å hente «Mangler» fra A (VS-U166, #3631)', () => {
  const s = paaberopt();
  const med = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
  forhold(s, { ...med, mener_om_varselet: 'mangler' });
  s.send('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
  forhold(s, med);
  const brev = tekst(forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }));
  expect(s.u().forstaatt).toBe(true);
  const frafall = brev.split('\n').find((l) => l.includes('gir opp'));
  expect(frafall).toContain('5. oktober 2026');
  expect(frafall).not.toMatch(/mangler|3\. oktober/);
});

it('34.3.3 avgrensning frafaller bare innsigelsen mot B (VS-U146 punkt 12)', () => {
  const { s, a } = toEnhetsprisvarsler(false);
  const med = { aksepterer: true, godtar_justering: false, varslet_i_tide: false };
  svarVederlag(s, { P1: med });
  const brev = tekst(svarVederlag(s, { P1: { ...med, mot_varslene: [a.varsel] } }));
  expect(s.u().forstaatt).toBe(true);
  expect(brev).toMatch(/gir opp[^\n]*Bergkvalitet/);
  expect(brev).not.toMatch(/gir opp[^\n]*Transport/);
});

it('nytt varsel uten innsigelse frafaller ikke «Mangler» mot det første (VS-U146 punkt 12)', () => {
  const s = paaberopt();
  const [a, b] = varsle(s, '34.1.3', 'Betong', 'Armering');
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  svarVederlag(s, {
    P1: {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      saerskilt_mener_om_varselet: 'mangler',
      begrenset_beloep: 40000,
    },
  });
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b] });
  const brev = tekst(svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } }));
  expect(s.u().forstaatt).toBe(true);
  expect(brev).not.toContain('gir opp');
});

it('34.1.3 innsigelsen i svaret på selve varselet gis opp én gang', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: false }, {}, null)],
  });
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  const uten = () => tekst(svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } }));
  expect(uten().match(/gir opp/g)).toHaveLength(1);
  expect(uten()).not.toContain('gir opp');
  expect(s.u().forstaatt).toBe(true);
});

function toPoster() {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  const post = { ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] };
  s.send('TE', vederlagskrav([post, { ...post, beskrivelse: 'Post to' }]));
  const med = { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 };
  const begge = () =>
    svarVederlag(s, { P1: { ...med, saerskilt_mener_om_varselet: 'mangler' }, P2: med });
  return { s, med, begge };
}

it('34.1.3 samme varsel kan ha ulike innsigelser for to poster i samme brev', () => {
  const { s, begge } = toPoster();
  begge();
  begge();
  const uten = { ...DELVIS, saerskilt_varslet_i_tide: true };
  const brev = tekst(svarVederlag(s, { P1: uten, P2: uten }));
  expect(s.u().forstaatt).toBe(true);
  const linjer = brev.split('\n').filter((l) => l.includes('gir opp'));
  expect(linjer).toHaveLength(2);
  expect(linjer[0]).toContain('mangler');
  expect(linjer[0]).not.toContain('for sent');
  expect(linjer[1]).not.toContain('mangler');
});
it('34.1.3 lik gjentakelse gjengir det som ble sagt om hver post', () => {
  const { s, med, begge } = toPoster();
  begge();
  const brev = tekst(svarVederlag(s, { P1: med, P2: med }));
  expect(s.u().forstaatt).toBe(true);
  const linjer = brev.split('\n').filter((l) => l.includes('jf. innsigelsen i'));
  expect(linjer).toHaveLength(2);
  expect(linjer[0]).toContain('mangler');
  expect(linjer[1]).not.toContain('mangler');
});
