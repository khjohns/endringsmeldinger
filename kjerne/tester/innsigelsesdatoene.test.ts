/** VS-U178 og VS-U179. Svarene har hver sin dato, og brevet viser bare til valgte svar. */

import { describe, expect, it } from 'vitest';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import {
  type Data,
  FRISTKRAV,
  laast,
  PAABEROPELSE,
  sak,
  svar,
  somSvar,
  vederlagskrav,
} from './brevsak.ts';
import { FORESPORSELEN, fristen, fristkrav, svarer } from './innsigelsestilfeller.ts';
import {
  DELVIS,
  dokument,
  FAST,
  forhold,
  paaberopt,
  svarVederlag,
  svikt,
  varsle,
  type Sak,
} from './omleggingsforloep.ts';

const teksten = (s: Sak, id = s.journal.at(-1)!.event_id) =>
  laast(s.journal.find((r) => r.event_id === id)!)
    .join('\n')
    .replaceAll('\u00a0', ' ');
/** Setningene i brevet om en tidligere innsigelse. */
const omTidligere = (s: Sak) =>
  (teksten(s).match(/Byggherren (?:gjør|gjorde|gir)[^\n]*?\.(?= [A-ZÅ]|\n|$)/g) ?? []).filter((x) =>
    /jf\. innsigelsen|først|gir opp/.test(x)
  );
const varselet334 = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
const DAGENE_FOR_SENT = { spesifisert_krav_ok: false, dager_maatte_forstaa: 4, dager: 10 };
const VARSELET_FOR_SENT = { frist_varsel_ok: false, dager: 10 };

describe('datoen i hvert brev i saken (VS-U178)', () => {
  const arbeid = (hjemmel: string) => (s: Sak) => {
    const [v] = varsle(s, hjemmel, 'Betong');
    const post =
      hjemmel === '34.4'
        ? { beskrivelse: 'Betong', oppgjoersform: 'regningsarbeid', kostnadsoverslag: 1000 }
        : hjemmel === '34.3.3'
          ? {
              beskrivelse: 'Betong',
              oppgjoersform: 'enhetspriser',
              justert: true,
              enhetspris: '100 kr per enhet',
            }
          : { ...FAST, saerskilt: 'produktivitet' };
    s.send('TE', vederlagskrav([{ ...post, varsler: [{ hjemmel, ...v }] }]));
  };
  const paaPosten = (mot: Data, iTide: Data) => (s: Sak, forSent: boolean) =>
    svarVederlag(s, { P1: forSent ? mot : iTide }).event_id;
  const tilfeller: Record<string, [(s: Sak) => void, (s: Sak, forSent: boolean) => string]> = {
    '32.2': [
      () => {},
      (s, forSent) =>
        forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: !forSent }).event_id,
    ],
    '33.4': [
      (s) => void s.send('TE', fristkrav(10)),
      (s, forSent) => svarer(s, 'frist', fristen({ dager: 5, frist_varsel_ok: !forSent })),
    ],
    '33.6.1': [
      (s) => void s.send('TE', fristkrav(10)),
      (s, forSent) =>
        svarer(s, 'frist', fristen(forSent ? { ...DAGENE_FOR_SENT, dager: 5 } : { dager: 5 })),
    ],
    '33.6.2': [
      (s) => {
        s.send('BH', FORESPORSELEN);
        s.send('TE', somSvar(s, fristkrav(10)));
      },
      (s, forSent) => svarer(s, 'frist', fristen({ dager: 5, foresporsel_svar_ok: !forSent })),
    ],
    '34.1.3': [
      arbeid('34.1.3'),
      paaPosten(
        { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000 },
        { ...DELVIS, saerskilt_varslet_i_tide: true }
      ),
    ],
    '34.3.3': [
      arbeid('34.3.3'),
      paaPosten(
        { aksepterer: true, godtar_justering: true, varslet_i_tide: false },
        { aksepterer: true, godtar_justering: true, varslet_i_tide: true }
      ),
    ],
    '34.4': [
      arbeid('34.4'),
      paaPosten(
        { aksepterer: true, varslet_i_tide: false },
        { aksepterer: true, varslet_i_tide: true }
      ),
    ],
    '34.1.2': [
      (s) => void s.send('TE', vederlagskrav([FAST])),
      (s, forSent) =>
        svarVederlag(
          s,
          { P1: forSent ? { ...DELVIS, hvis_for_sent: 0 } : DELVIS },
          { hovedkrav_varslet_i_tide: !forSent }
        ).event_id,
    ],
  };
  it.each(Object.keys(tilfeller))(
    'punkt %s: to gjentakelser, nytt standpunkt og to nye innsigelser',
    (hjemmel) => {
      const s = hjemmel === '34.1.2' ? svikt() : paaberopt();
      const [kravet, svaret] = tilfeller[hjemmel]!;
      if (hjemmel.startsWith('34') && hjemmel !== '34.1.2')
        forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
      kravet(s);
      const ventet = [true, true, true, false, true, true].map((mot) => {
        const dokument = svaret(s, mot);
        expect(omTidligere(s)).toEqual([]);
        if (!mot) expect(teksten(s)).toContain('ingen innsigelse');
        return {
          dokument,
          dato: s.journal.at(-1)!.tidsstempel.slice(0, 10),
          standpunkt: { hjemmel, iTide: !mot },
        };
      });
      expect(tidligereSvar(s.u())).toMatchObject(ventet);
    }
  );
});

describe('punkt 33.4: innsigelsen mot hvert varsel har sin egen dato', () => {
  /** Varsel A i brev 2, innsigelsen mot det i brev 4, varsel B i brev 5 og et nytt krav i brev 6. */
  function toVarsler() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselet334);
    s.send('TE', fristkrav(20));
    svarer(s, 'frist', fristen(VARSELET_FOR_SENT));
    s.send('TE', varselet334);
    s.send('TE', fristkrav(12));
    return s;
  }
  it('to varsler omtales med riktige datoer også ved gjentakelse', () => {
    const s = toVarsler();
    for (let i = 0; i < 2; i++) {
      svarer(s, 'frist', fristen(VARSELET_FOR_SENT));
      expect(teksten(s)).toContain(
        'Byggherren gjør gjeldende at varslene i brev 2 av 3. oktober 2026 og brev 5 av 6. oktober 2026 kom for sent.'
      );
      expect(omTidligere(s)).toEqual([]);
    }
    svarer(s, 'frist', fristen({ dager: 10 }));
    expect(teksten(s)).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(omTidligere(s)).toEqual([]);
  });
  it('varselet i et tidligere dokument beholder datoen selv når nytt krav viser til et annet', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const d = dokument(s, '33.4', '2026-09-28');
    s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [d] } });
    svarer(s, 'frist', fristen(VARSELET_FOR_SENT));
    s.send('TE', varselet334);
    s.send('TE', fristkrav(12));
    svarer(s, 'frist', fristen(VARSELET_FOR_SENT));
    expect(omTidligere(s)).toEqual([]);
    expect(tidligereSvar(s.u())[0]).toMatchObject({ varsler: [{ sendt: '2026-09-28' }] });
  });
});

it('punkt 33.6.2: innsigelsen mot svaret på hver forespørsel har sin egen dato', () => {
  const s = paaberopt();
  const spoer = () => {
    s.send('BH', FORESPORSELEN);
    const f = s.u().spor.frist.foresporsler.at(-1)!;
    return { hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt };
  };
  const a = spoer();
  s.send('TE', {
    ...fristkrav(10),
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }], svarer_paa: [a] },
  });
  const mot = (...foresporsler: Data[]) =>
    svarer(s, 'frist', fristen({ dager: 5, foresporsel_svar_ok: false, foresporsler }));
  mot(a);
  const b = spoer();
  s.send('TE', {
    ...fristkrav(12),
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 12 }], svarer_paa: [b] },
  });
  for (let i = 0; i < 2; i++) mot(a, b);
  expect(omTidligere(s)).toEqual([]);
  expect(teksten(s)).toContain('brev 2 av 3. oktober 2026');
  expect(teksten(s)).toContain('brev 5 av 6. oktober 2026');
  expect(tidligereSvar(s.u()).map((x) => x.dato)).toEqual([
    '2026-10-05',
    '2026-10-08',
    '2026-10-09',
  ]);
});

it.each(['34.1.2', '32.2'] as const)(
  'punkt %s: skjemaet viser innsigelsene mot begge varslene som innsigelser mot varslene i svaret (VS-U146 punkt 12)',
  (hjemmel) => {
    let s: Sak;
    if (hjemmel === '34.1.2') {
      s = svikt();
      for (let i = 0; i < 2; i++) s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
      s.send('TE', vederlagskrav([FAST]));
      svarVederlag(s, { P1: { ...DELVIS, hvis_for_sent: 0 } }, { hovedkrav_varslet_i_tide: false });
    } else {
      s = paaberopt();
      s.send('TE', { ...PAABEROPELSE, varsler: [{ varsel: s.krav('forhold') }, 'paaberopelsen'] });
      forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
    }
    expect(tidligereSvar(s.u())).toMatchObject([
      { standpunkt: { hjemmel }, varsler: [{ hjemmel }, { hjemmel }] },
    ]);
  }
);

it.each(['for_sent', 'mangler'] as const)(
  'punkt 34.3.3: nytt standpunkt står én gang når innsigelsen er gitt både for posten og i et eget svar på varselet (%s)',
  (mener) => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const [a] = varsle(s, '34.3.3', 'Betong');
    const post = {
      beskrivelse: 'Betong',
      oppgjoersform: 'enhetspriser',
      justert: true,
      enhetspris: '100 kr per enhet',
      varsler: [{ hjemmel: '34.3.3', ...a }],
    };
    const vurderingen = (iTide: boolean) => ({
      aksepterer: true,
      godtar_justering: true,
      varslet_i_tide: iTide,
    });
    s.send('TE', vederlagskrav([{ ...post, beskrivelse: 'Tak' }, post]));
    const { id } = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[1]!;
    svarVederlag(s, { P1: vurderingen(true), P2: vurderingen(false) });
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          a!.varsel,
          {
            varslet_i_tide: false,
            godtar_justering: true,
            ...(mener === 'mangler' ? { mener_om_varselet: mener } : {}),
          },
          {},
          null
        ),
      ],
    });
    s.send('TE', vederlagskrav([{ ...post, id }]));
    const [krav] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    svarVederlag(s, { [krav!.betegnelse]: vurderingen(true) });
    expect(teksten(s).match(/Byggherren har ingen innsigelse mot varselet\./g)).toHaveLength(1);
    expect(omTidligere(s)).toEqual([]);
  }
);

it('punkt 34.1.3: skjemaet viser det samme uansett rekkefølgen på kravpostene', () => {
  const vist = (snu: boolean) => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const [a, b] = varsle(s, '34.1.3', 'Armering', 'Venting');
    const post = (beskrivelse: string, ...v: Data[]) => ({
      ...FAST,
      saerskilt: 'produktivitet',
      beskrivelse,
      varsler: v.map((x) => ({ hjemmel: '34.1.3', ...x })),
    });
    const poster = [post('Vegg', a!, b!), post('Tak', a!)];
    s.send('TE', vederlagskrav(snu ? poster.reverse() : poster));
    const mot = {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: 40000,
      saerskilt_mot_varslene: [a!.varsel],
    };
    svarVederlag(s, { P1: mot, P2: mot });
    const id = (navn: string) =>
      kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find((p) => p.beskrivelse === navn)!.id;
    const [vegg, tak] = [id('Vegg'), id('Tak')];
    s.send('TE', vederlagskrav([{ ...post('Vegg', b!), id: vegg }], { trekker: [tak] }));
    return tidligereSvar(s.u()).map((x) => [x.standpunkt.hjemmel, x.dato]);
  };
  expect(vist(false)).toEqual([
    ['34.1.3', '2026-10-06'],
    ['34.1.3', '2026-10-06'],
  ]);
  expect(vist(true)).toEqual(vist(false));
});
