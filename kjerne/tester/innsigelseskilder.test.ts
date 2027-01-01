import { expect, it } from 'vitest';
import { tidligereSvar } from '../utledning/innsigelser.ts';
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
    'punkt ' +
      hjemmel +
      ' skiller tidligere «%s» fra dagens svar uten innsigelse (VS-U178 og VS-U179)',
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
      const nytt = tekst(send(false));
      expect(s.u().forstaatt).toBe(true);
      expect(foer).toContain(hjemmel);
      expect(foer).not.toContain('gir opp');
      expect(nytt).toContain('Byggherren har ingen innsigelse mot varselet.');
      expect(nytt).not.toContain('gir opp');
      expect(tidligereSvar(s.u())).toMatchObject([
        { dato: '2026-10-04', standpunkt: { hjemmel, mener, iTide: false } },
        { standpunkt: { hjemmel, iTide: true } },
      ]);
      expect(tekst(send(false))).toContain('Byggherren har ingen innsigelse mot varselet.');
    }
  );
}

it('32.2 svar uten innsigelse etter B gjengir ikke «Mangler» fra A (VS-U166, #3631)', () => {
  const s = paaberopt();
  const med = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
  forhold(s, { ...med, mener_om_varselet: 'mangler' });
  s.send('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
  forhold(s, med);
  const brev = tekst(forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }));
  expect(s.u().forstaatt).toBe(true);
  expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect(brev).not.toMatch(/mangler|gir opp/);
  expect(tidligereSvar(s.u())).toMatchObject([
    { dato: '2026-10-03', standpunkt: { mener: 'mangler' } },
    { dato: '2026-10-05', standpunkt: { mener: 'for_sent' } },
    { standpunkt: { iTide: true } },
  ]);
});

it('34.3.3 avgrensning til A er et nytt standpunkt', () => {
  const { s, a } = toEnhetsprisvarsler(false);
  const med = { aksepterer: true, godtar_justering: false, varslet_i_tide: false };
  svarVederlag(s, { P1: med });
  const brev = tekst(svarVederlag(s, { P1: { ...med, mot_varslene: [a.varsel] } }));
  expect(s.u().forstaatt).toBe(true);
  expect(brev).not.toContain('gir opp');
  expect(tidligereSvar(s.u()).at(-1)).toMatchObject({ varsler: [{ varsel: a.varsel }] });
});

it('nytt varsel uten innsigelse gjengir ikke «Mangler» mot det første (VS-U178)', () => {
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
  expect(brev).toContain('Byggherren har ingen innsigelse mot varselet.');
});

it('34.1.3 etter innsigelse i svaret på selve varselet er også nye svar uttrykkelige', () => {
  const s = paaberopt();
  const [a] = varsle(s, '34.1.3', 'Betong');
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: false }, {}, null)],
  });
  s.send('TE', vederlagskrav([{ ...SAERSKILT, varsler: [{ hjemmel: '34.1.3', ...a }] }]));
  const uten = () => tekst(svarVederlag(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } }));
  for (let i = 0; i < 2; i++)
    expect(uten().match(/Byggherren har ingen innsigelse mot varselet\./g)).toHaveLength(1);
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
  expect(brev).not.toContain('gir opp');
  const par = [{ standpunkt: { mener: 'mangler' } }, { standpunkt: { mener: 'for_sent' } }];
  expect(tidligereSvar(s.u())).toMatchObject([
    ...par,
    ...par,
    { standpunkt: { iTide: true } },
    { standpunkt: { iTide: true } },
  ]);
});
it('34.1.3 lik gjentakelse gjengir det som ble sagt om hver post', () => {
  const { s, med, begge } = toPoster();
  begge();
  const brev = tekst(svarVederlag(s, { P1: med, P2: med }));
  expect(s.u().forstaatt).toBe(true);
  expect(brev).not.toMatch(/jf\. innsigelsen|mangler/);
  expect(tidligereSvar(s.u()).map((x) => x.standpunkt)).toMatchObject([
    { mener: 'mangler' },
    { mener: 'for_sent' },
    { mener: 'for_sent' },
    { mener: 'for_sent' },
  ]);
});
