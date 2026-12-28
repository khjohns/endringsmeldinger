/**
 * Vederlagskravet trekkes for seg og sendes på nytt med det samme varselet etter § 34.3.3 eller § 34.4:
 * byggherren har de samme innsigelsene mot varslene som før trekket (IV-31, VS-U137 punkt 5, 6 og 22, #3324).
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import {
  innsigelseneFoer,
  innsigelserUtenKravpost,
  tidligereInnsigelser,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  laast,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  vederlagssvar,
} from './brevsak.ts';
import { type Hendelse, innsigelseneEtterVedtakene } from './innsigelsesfasit.ts';
import { forloep, IKKE } from './innsigelsesforloep.ts';
import {
  gjeldende,
  type Hjemmel,
  HJEMLER,
  idene,
  innsigelsene,
  iTide,
  kravet,
  medVarsler,
  oppgjoeret,
  type Sak,
  svaretPaaKravet,
  svaretPaaVarselet,
  SVIKT,
  TREKKET,
} from './innsigelsessak.ts';

/** Utfallet for hver kravpost i kravet, med brevet innsigelsen først sto i, eller `null`. */
const utfallene = (s: Sak) => {
  const uavklart = uavklarteInnsigelser(s.u(), 'vederlag');
  return innsigelsene(s).map((staar, i) => {
    const maa = uavklart.find((x) => x.gjelder === idene(s)[i]);
    expect(staar && maa, 'ikke begge').toBeFalsy();
    return staar ? { staar } : maa ? { maaTaStilling: maa.dokument } : null;
  });
};

describe.each(HJEMLER)('innsigelsen mot varselet etter § %s', (hjemmel) => {
  it('i svaret bare på varselet står i en ny versjon når byggherren har svart ja for kravposten (VS-U137 punkt 4 og 5, IV-43)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const brev = s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent')).event_id;
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(utfallene(s), 'før svaret').toEqual([{ maaTaStilling: brev }]);
    s.send('BH', svaretPaaKravet(s, ['for sent']));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[0] }]));
    expect(utfallene(s)).toEqual([{ staar: brev }]);
  });

  it('sto den i svaret bare på varselet, gjelder den ikke P1 når P1 viser til et annet varsel før byggherren har tatt stilling (IV-25, IM-09)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'));
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utfallene(s)).toEqual([null]);
  });

  it('kommer ikke tilbake etter et trekk når byggherren har gitt den opp, heller ikke i en ny versjon (VS-U137 punkt 3)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'));
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['i tide']));
    expect(innsigelsene(s), 'forutsetning').toEqual([null]);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[0] }]));
    expect(innsigelsene(s)).toEqual([null]);
  });

  it('er gitt opp i det siste av to svar samme dag, også etter et trekk (OV-U104)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'), true);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]), true);
    s.send('BH', svaretPaaKravet(s, ['i tide']));
    expect(innsigelsene(s), 'forutsetning').toEqual([null]);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(innsigelsene(s)).toEqual([null]);
  });

  it('regnes mot kravversjonen svaret gjelder, også når den neste versjonen viser til et annet varsel (OV-U123 punkt 16)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['for sent']));
    const [post] = idene(s);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ id: post, varsel: varsler[0] }]), true);
    const foerste = gjeldende(s);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    const dagen = s.u();
    const mot = (krav: string) =>
      innsigelseneFoer(dagen, 'vederlag', krav).some((i) => i.gjelder === idene(s)[0]);
    expect([mot(foerste.id), mot(gjeldende(s).id)]).toEqual([true, false]);
  });

  it('står når den siste versjonen før trekket viste til et annet varsel, og det nye kravet viser til det første (VS-U137 punkt 4 og 6)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const brev = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    const [post] = idene(s);
    s.send('TE', kravet(hjemmel, [{ id: post, varsel: varsler[1] }]));
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ id: post, varsel: varsler[0] }]));
    expect(innsigelsene(s)).toEqual([brev]);
  });

  describe('sto den i svaret bare på varselet, og byggherren tar stilling per kravpost', () => {
    const foerst = () => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      const brev = s.send('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent')).event_id;
      return { s, varsel, brev };
    };

    it('er den gitt opp for bare én av kravpostene, må byggherren ta stilling til en ny kravpost etter et trekk (IV-80, VS-U137 punkt 5)', () => {
      const { s, varsel, brev } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }, { varsel }]));
      s.send('BH', svaretPaaKravet(s, ['for sent', 'i tide']));
      const [p1, p2] = idene(s).map((id) => ({ id, varsel }));
      const [staar, maa] = [{ staar: brev }, { maaTaStilling: brev }];
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [p1, { varsel }]));
      expect(utfallene(s)).toEqual([staar, maa]);
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel }, { id: idene(s)[1], varsel }, p2]));
      expect(utfallene(s)).toEqual([staar, maa, null]);
    });

    it('svarer byggherren nei for den eneste kravposten, er innsigelsen fra varselet gitt opp også for en ny (VS-U146 punkt 12, IV-79)', () => {
      const { s, varsel } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel }, { varsel }]));
      expect(utfallene(s)).toEqual([null, null]);
    });

    it('er den gitt opp for en ny kravpost, står den fortsatt mot P1, som ikke er tatt med (VS-U137 punkt 12)', () => {
      const { s, varsel, brev } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      const p1 = { id: idene(s)[0], varsel };
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel }, p1]));
      expect(innsigelsene(s)).toEqual([null, brev]);
    });
  });
});

it('innsigelsen mot et nytt varsel gitt i kravet regnes fra svaret etter varselet, også samme dag (VS-U146 punkt 13, #3610)', () => {
  const dag = '2026-10-12';
  const hjemmel = '34.3.3';
  const krav = (id: string, varsel: string): Hendelse => ({
    art: 'krav',
    spor: 'vederlag',
    dag,
    id,
    poster: [{ id: 'P1', hjemmel, valg: { varsel } }],
  });
  const svar = (brev: string, krav: string): Hendelse => ({
    art: 'svar',
    dag,
    brev,
    krav,
    uttalelser: [{ hjemmel, post: 'P1', varsel: null, iTide: false }],
  });
  const hendelser: Hendelse[] = [
    krav('K1', 'V1'),
    svar('B1', 'K1'),
    { art: 'varsel', dag, id: 'V2' },
    krav('K2', 'V2'),
  ];
  expect(innsigelseneEtterVedtakene(hendelser)).toEqual([
    { hjemmel, gjelder: 'P1', brev: 'B1', maaTaStilling: true },
  ]);
  hendelser.push(svar('B2', 'K2'));
  expect(innsigelseneEtterVedtakene(hendelser)).toEqual([{ hjemmel, gjelder: 'P1', brev: 'B2' }]);
});

it('byggherren må ta stilling til innsigelsen etter § 34.3.3 når kravposten igjen viser til et varsel besvart i tide før innsigelsen (VS-U146 punkt 12 og 13, #3610)', () => {
  const f = forloep('34.3.3');
  f.svarPaaVarselet('i tide');
  f.krav({ P1: 'varselet' });
  f.gir({ P1: IKKE });
  f.krav({ P1: 'kravet' });
  const brev = f.svar({ P1: 'for sent' });
  f.gir({ P1: { staar: brev } });
  f.krav({ P1: 'varselet' });
  f.gir({ P1: { maaTaStilling: brev } });
});

it('byggherren må ta stilling til innsigelsen etter § 34.3.3 for en ny kravpost, også når P1 er blitt regningsarbeid før trekket (VS-U137 punkt 1 og 5, IV-29)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const [varsel] = varsler;
  s.send('TE', kravet('34.3.3', [{ varsel }, { varsel }]));
  const [p1, p2] = idene(s);
  const gjortGjeldendeFor = [p2];
  s.send(
    'TE',
    kravet('34.3.3', [
      { id: p1, hjemmel: '34.4', kravetErVarselet: true },
      { id: p2, varsel },
    ])
  );
  const brev = s.send('BH', svaretPaaKravet(s, ['for sent', 'for sent'])).event_id;
  s.send('TE', TREKKET);
  s.send('TE', kravet('34.3.3', [{ varsel }, { id: p1, varsel }]));
  expect(innsigelseneFoer(s.u(), 'vederlag')).toEqual([]);
  // Innsigelsen etter § 34.3.3 gjaldt P2, og byggherren har ikke svart på P1 med den oppgjørsformen.
  expect(uavklarteInnsigelser(s.u(), 'vederlag')).toMatchObject(
    idene(s).map((gjelder) => ({
      gjelder,
      hjemmel: '34.3.3',
      dokument: brev,
      gjortGjeldendeFor,
      annetVarsel: null,
    }))
  );
});

it('et svar om et annet varsel og en annen bestemmelse avklarer ikke innsigelsen for den nye kravposten (IV-29, IV-69)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Annet arbeid' }] });
  const [varsel] = varsler;
  const annet = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
  s.send('TE', kravet('34.3.3', [{ varsel }]));
  const brev = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
  const p1 = { id: idene(s)[0], varsel };
  s.send('TE', TREKKET);
  s.send('TE', kravet('34.4', [{ varsel: annet }]));
  s.send('BH', svaretPaaKravet(s, ['for sent']));
  s.send('TE', kravet('34.3.3', [{ id: idene(s)[0], varsel }, p1]));
  expect(innsigelsene(s)[1]).toBe(brev);
  expect(uavklarteInnsigelser(s.u(), 'vederlag')).toMatchObject([
    {
      gjelder: idene(s)[0],
      hjemmel: '34.3.3',
      dokument: brev,
      gjortGjeldendeFor: [p1.id],
      annetVarsel: null,
    },
  ]);
});

it('IV-42: «i tide» etter § 34.3.3 følger P2 når den tas med igjen (VS-U137 punkt 4 og 22, VS-U96 punkt 8)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const [varsel] = varsler;
  s.send('BH', svaretPaaVarselet('34.3.3', varsel, 'for sent'));
  s.send('TE', kravet('34.3.3', [{ varsel }, { varsel }]));
  s.send('BH', svaretPaaKravet(s, ['for sent', 'i tide']));
  const foer = innsigelsene(s);
  expect(foer[1], 'forutsetning').toBeNull();
  const poster = idene(s).map((id) => ({ id, varsel }));
  s.send('TE', TREKKET);
  s.send('TE', kravet('34.3.3', poster));
  expect(innsigelsene(s)).toEqual(foer);
});

it('innsigelsen etter § 34.3.3 som er gitt opp i svaret bare på varselet etter trekket, kommer ikke tilbake i en ny versjon (VS-U137 punkt 3)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const post = { varsel: varsler[0] };
  s.send('TE', kravet('34.3.3', [post]));
  s.send('BH', svaretPaaKravet(s, ['for sent']));
  const [id] = idene(s);
  s.send('TE', TREKKET);
  s.send('BH', svaretPaaVarselet('34.3.3', varsler[0], 'i tide'));
  s.send('TE', kravet('34.3.3', [{ id, ...post }]));
  expect(innsigelsene(s), 'forutsetning').toEqual([null]);
  s.send('TE', kravet('34.3.3', [{ id: idene(s)[0], ...post }]));
  expect(innsigelsene(s)).toEqual([null]);
});

it('innsigelsen etter § 33.4 er gitt opp i det siste av to svar samme dag, også når fristkravet trekkes og sendes på nytt (OV-U104)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const varsel = s.u().spor.frist.varsler['33.4']!.id;
  const fristkravet = FRISTKRAV;
  const staar = () => innsigelseneFoer(s.u(), 'frist').map((i) => i.hjemmel);
  const paaVarselet = svar('frist', varsel, { varslet_i_tide: false }, {}, null);
  s.send('BH', { type: 'brev', svar: [paaVarselet] }, true);
  s.send('TE', fristkravet, true);
  expect(staar(), 'forutsetning').toEqual(['33.4']);
  const v = { frist_varsel_ok: true, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 };
  const krav = s.u().spor.frist.gjeldendeKrav!;
  const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
  const vurderinger = medFristen(v);
  const resultat = regnUtSvar('frist', vurderinger, { krav, paaberopelse }, KJERNE.regler);
  s.send('BH', { type: 'brev', svar: [svar('frist', krav.id, vurderinger, resultat)] });
  expect(staar(), 'forutsetning').toEqual([]);
  s.send('TE', { type: 'trekk', spor: 'frist' });
  s.send('TE', fristkravet);
  expect(staar()).toEqual([]);
});

it.each(['34.1.2', '34.1.3'] as const)(
  'innsigelsen mot varselet etter § %s som er gitt opp i svaret på et krav med en særskilt kravpost, kommer ikke tilbake når kravet trekkes og sendes på nytt (VS-U137 punkt 3)',
  (hjemmel) => {
    const s = sak();
    const innsigelser = () =>
      [...innsigelseneFoer(s.u(), 'vederlag'), ...uavklarteInnsigelser(s.u(), 'vederlag')].map(
        (i) => i.hjemmel
      );
    const krav = {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            betegnelse: 'P1',
            beskrivelse: 'Nedsatt produktivitet',
            saerskilt: 'produktivitet',
            oppgjoersform: 'tilbud',
            beloep: 40000,
          },
        ],
      },
    };
    s.send('TE', SVIKT);
    s.send('TE', {
      type: 'send_varsel',
      varsler: [
        hjemmel === '34.1.3'
          ? { hjemmel, gjelder: 'Nedsatt produktivitet', utgifter: 'produktivitet' }
          : { hjemmel },
      ],
    });
    const varsel = s.u().spor.vederlag.varsler[hjemmel]!.id;
    const post = krav.innhold.kravposter[0];
    const medVarsel = {
      ...krav,
      innhold: {
        kravposter: [
          {
            ...post,
            varsler: [
              { hjemmel: '34.1.3', ...(hjemmel === '34.1.3' ? { varsel } : { kravet: true }) },
            ],
          },
        ],
        ...(hjemmel === '34.1.2' ? { viser_til: [{ varsel }] } : {}),
      },
    };
    const paaVarselet = svar('vederlag', varsel, { varslet_i_tide: false }, {}, null);
    s.send('BH', { type: 'brev', svar: [paaVarselet] });
    s.send('TE', medVarsel);
    expect(innsigelser(), 'forutsetning').toEqual([hjemmel]);
    const vurderinger = { hovedkrav_varslet_i_tide: true };
    s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(
          s,
          { P1: { vurdering: 'godkjent', aksepterer: true, saerskilt_varslet_i_tide: true } },
          vurderinger
        ),
      ],
    });
    expect(innsigelser(), 'forutsetning').toEqual([]);
    s.send('TE', TREKKET);
    expect(innsigelser(), 'etter trekket').toEqual([]);
    s.send('TE', medVarsel);
    expect(innsigelser(), 'etter kravet på nytt').toEqual([]);
  }
);

/**
 * Tilfeldige forløp med ett varsel etter § 34.1.2 og § 34.1.3 om gangen og to etter § 34.3.3 og § 34.4. Etter hvert
 * steg sammenlignes innsigelsene med fasiten fra vedtakene (`innsigelsesfasit.ts`). Lokalt kjøres flere med `KOE_FORLOEP=300 KOE_FORLOEP_FRA=1000`.
 */
describe('innsigelsen etter § 34.3.3 når kravposten får en oppgjørsform som ikke trenger varselet (VS-U146 punkt 12, VS-U167)', () => {
  const etterNy = (ny: Data) => {
    const { s, varsler } = medVarsler('34.3.3');
    s.send('TE', kravet('34.3.3', [{ varsel: varsler[0] }]));
    const brev = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    const [id] = idene(s);
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [{ id, beskrivelse: 'Arbeid 1', ...ny }] },
    });
    return { s, brev, id };
  };
  const utfallet = (s: Sak) =>
    tidligereInnsigelser(s.u(), 'vederlag').map((x) => [x.hjemmel, x.dokument, x.utfall]);

  it.each([
    ['regningsarbeid', { ...oppgjoeret('34.4'), varsler: [{ hjemmel: '34.4', kravet: true }] }],
    ['fast sum', oppgjoeret(null)],
    ['enhetspriser uten justering', { oppgjoersform: 'enhetspriser' }],
  ])('byggherren må ikke ta stilling til den ved %s, men den vises', (_, ny) => {
    const { s, brev, id } = etterNy(ny);
    expect(uavklarteInnsigelser(s.u(), 'vederlag')).toEqual([]);
    expect(innsigelserUtenKravpost(s.u())).toMatchObject([{ dokument: brev, uavklartFor: [] }]);
    expect(utfallet(s)).toEqual([['34.3.3', brev, 'vises']]);
    expect(kravposterI(gjeldende(s))[0].id, 'den samme kravposten').toBe(id);
  });

  it('kontrollsak: byggherren må ta stilling til den når kravposten fortsatt trenger varselet', () => {
    const { s, brev } = etterNy({
      ...oppgjoeret('34.3.3'),
      varsler: [{ hjemmel: '34.3.3', kravet: true }],
    });
    expect(utfallet(s)).toEqual([['34.3.3', brev, 'ta_stilling']]);
  });

  it('uten det gamle varselet omtales den tidligere innsigelsen separat (VS-U146 punkt 13)', () => {
    const { s, id } = etterNy({ oppgjoersform: 'enhetspriser' });
    const v = {
      kravposter: [
        {
          gjelder: id,
          aksepterer: false,
          oensket_oppgjoersform: 'enhetspriser',
          oensket_justert: true,
          varslet_i_tide: false,
        },
      ],
    };
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
    const krav = gjeldende(s);
    const resultat = regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler) as Data;
    const rad = s.send('BH', { type: 'brev', svar: [svar('vederlag', krav.id, v, resultat)] });
    const tekst = laast(rad).join(' ');
    expect(tekst).toContain(
      'Byggherren gjør gjeldende at varselet kom for sent og at totalentreprenøren derfor bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til.'
    );
    expect(tekst).toContain(
      'Innsigelsen i brev 4 av 5. oktober 2026 gjaldt varselet om «Arbeid 1» i brev 2 av 3. oktober 2026.'
    );
    expect(tekst).not.toContain('jf. innsigelsen');
    expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({
        hjemmel: '34.3.3',
        alleVarslene: [],
        foerstGitt: [
          expect.objectContaining({ post: id, hendelse: rad.event_id, dato: '2026-10-07' }),
        ],
      })
    );
  });
});

describe('tilfeldige forløp med trekk av vederlagskravet og kravpostene', () => {
  const antall = Number(process.env.KOE_FORLOEP ?? 35);
  const fra = Number(process.env.KOE_FORLOEP_FRA ?? 1);
  const fellesbestemmelsene = ['34.1.2', '34.1.3'] as const;
  type Felles = (typeof fellesbestemmelsene)[number];

  /** Kravposten slik den siste versjonen har den. `varsel` er `null` når kravet er varselet. */
  interface Post {
    id: string;
    hjemmel: Hjemmel | null;
    varsel: string | null;
  }
  type Valgt = Omit<Post, 'id'> & { id?: string; velger: boolean };

  const bestemmelsene = ['34.1.2', '34.1.3', '34.3.3', '34.4'] as const;
  type Klasse = `§ ${(typeof bestemmelsene)[number]}`;
  type Utfall =
    | 'innsigelsen mangler'
    | 'innsigelsen står uten grunn'
    | 'feil brev'
    | 'byggherren må ta stilling, og innsigelsen står'
    | 'byggherren må ta stilling, og kjernen sier ingenting'
    | 'byggherren må ta stilling uten grunn';
  /** Det første avviket i hvert forløp, for hver bestemmelse og hvert utfall. */
  const avvikene = new Map<`${Klasse}: ${Utfall}`, string[]>();
  /** Svarene på kravet kjernen tok imot, avviste eller leste som enighet i strid med fasiten. */
  const omSvarene = new Map<string, string[]>();
  const proevd = new Set<string>();

  type Lest = { brev: string; maaTaStilling?: boolean } | undefined;
  /** Hvordan det kjernen leste, `k`, avviker fra fasiten `v`. */
  function utfallet(k: Lest, v: Lest): Utfall {
    if (v?.maaTaStilling) {
      if (!k) return 'byggherren må ta stilling, og kjernen sier ingenting';
      return k.maaTaStilling ? 'feil brev' : 'byggherren må ta stilling, og innsigelsen står';
    }
    if (k?.maaTaStilling) return 'byggherren må ta stilling uten grunn';
    if (!k) return 'innsigelsen mangler';
    return v ? 'feil brev' : 'innsigelsen står uten grunn';
  }

  function tilfeldig(seed: number) {
    let x = seed;
    return (n: number) => {
      x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
      return (x >> 12) % n;
    };
  }

  function proevForloepet(seed: number) {
    const n = tilfeldig(seed * 7919);
    const velg = <T>(liste: readonly T[]): T => liste[n(liste.length)];
    const s = sak();
    s.send('TE', SVIKT);
    /** Varslene i egne brev. I halvparten av forløpene er det ikke sendt noe etter § 34.1.2. */
    const egneFellesvarsler: Partial<Record<Felles, string>> = {};
    for (const hjemmel of n(2) ? fellesbestemmelsene : (['34.1.3'] as const)) {
      s.send('TE', {
        type: 'send_varsel',
        varsler: [
          hjemmel === '34.1.3'
            ? { hjemmel, gjelder: 'Nedsatt produktivitet', utgifter: 'produktivitet' }
            : { hjemmel },
        ],
      });
      egneFellesvarsler[hjemmel] = s.u().spor.vederlag.varsler[hjemmel]!.id;
    }
    let hovedvarsel = egneFellesvarsler['34.1.2'];
    let saerskiltPost: string | undefined;
    const fellesvarselet = (hjemmel: Felles) =>
      hjemmel === '34.1.2' ? hovedvarsel! : egneFellesvarsler['34.1.3']!;
    const varslene = HJEMLER.flatMap((hjemmel) =>
      [1, 2].map((nr) => {
        s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: `Arbeid ${nr}` }] });
        return { hjemmel, varsel: s.u().spor.vederlag.kravpostvarsler.at(-1)!.id };
      })
    );
    // De fleste kravpostene viser til det samme varselet.
    const vanlig = velg(varslene);
    const hendelser: Hendelse[] = [];
    const logg: string[] = [];
    const avvikIForloepet = new Set<string>();
    let naa: Post[] = [];
    let medSaerskilt = false;
    /** Kravpostene fra alle kravene, slik de sto sist. */
    const kjente = new Map<string, Post>();
    let staarKravet = false;
    /** Kravversjonene med den særskilte justeringen. */
    const saerskilte = new Set<string>();
    const dagen = (rad: { tidsstempel: string }) => rad.tidsstempel.slice(0, 10);
    const kalt = (id: string) => {
      const alle = [...varslene.map((v) => v.varsel), ...Object.values(egneFellesvarsler)];
      const i = alle.indexOf(id);
      return i < 0 ? `P${[...kjente.keys()].indexOf(id) + 1}` : `V${i + 1}`;
    };
    const kaltPost = (q: Post) =>
      `${kalt(q.id)} ${q.hjemmel ?? 'fast'}${q.hjemmel ? ` ${q.varsel ? kalt(q.varsel) : 'kravet'}` : ''}`;

    const sammenlign = () => {
      const p = s.u();
      const versjonen = hendelser.filter((h) => h.art !== 'svar').at(-1);
      // Utfallet i VS-U137 gjelder kravet eller kravposten, så det prøves bare når et krav står.
      if (versjonen?.art !== 'krav') return;
      const krav = versjonen.id;
      const lest = [
        ...innsigelseneFoer(p, 'vederlag', krav),
        ...uavklarteInnsigelser(p, 'vederlag', krav).map((i) => ({ ...i, maaTaStilling: true })),
      ];
      const fasit = innsigelseneEtterVedtakene(hendelser);
      for (const hjemmel of bestemmelsene) {
        // VS-U137 punkt 2: innsigelsen etter § 34.1.3 gjelder utgiftene i den særskilte posten.
        if (hjemmel === '34.1.3' && !saerskilte.has(krav)) continue;
        const kjernen = new Map(
          lest
            .filter((i) => i.hjemmel === hjemmel)
            .map(({ gjelder, dokument, ...i }) => [
              hjemmel === '34.1.3' ? fellesvarselet('34.1.3') : gjelder,
              { brev: dokument, maaTaStilling: 'maaTaStilling' in i },
            ])
        );
        const vedtakene = new Map(
          fasit.filter((i) => i.hjemmel === hjemmel).map((i) => [i.gjelder, i])
        );
        for (const id of new Set([...kjernen.keys(), ...vedtakene.keys()])) {
          const [k, v] = [kjernen.get(id), vedtakene.get(id)];
          if (k?.brev === v?.brev && !!k?.maaTaStilling === !!v?.maaTaStilling) continue;
          const utfall = utfallet(k, v);
          const klasse = `§ ${hjemmel}: ${utfall}` as const;
          if (avvikIForloepet.has(klasse)) continue;
          avvikIForloepet.add(klasse);
          const om = `seed ${seed}, ${kalt(id)}`;
          avvikene.set(klasse, [
            ...(avvikene.get(klasse) ?? []),
            `${om}\n    ${logg.join('\n    ')}`,
          ]);
        }
      }
    };
    const kontroller = (hva: string, om = '') => {
      proevd.add(hva);
      logg.push(`${dagen(s.journal.at(-1)!)} ${hva}${om && ` (${om})`}`);
      sammenlign();
    };

    const viserTil = (): Omit<Valgt, 'id'> => {
      const x = n(12);
      if (x === 0) return { hjemmel: null, varsel: null, velger: false };
      if (x <= 4) return { hjemmel: velg(HJEMLER), varsel: null, velger: true };
      return { ...(n(6) ? vanlig : velg(varslene)), velger: true };
    };
    const send = (
      hva: string,
      poster: Valgt[],
      medSaerskiltNaa: boolean,
      trekker: string[] = []
    ) => {
      const valget = (q: Valgt) =>
        !q.hjemmel ? undefined : q.varsel ? { varsel: q.varsel } : ('kravet' as const);
      const kommando: Data = {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          ...(trekker.length || (medSaerskilt && !medSaerskiltNaa)
            ? {
                trekker: [
                  ...trekker,
                  ...(medSaerskilt && !medSaerskiltNaa && saerskiltPost ? [saerskiltPost] : []),
                ],
              }
            : {}),
          ...(hovedvarsel ? { viser_til: [{ varsel: hovedvarsel }] } : {}),
          kravposter: [
            ...poster.map((q, i) => {
              const valgt = valget(q);
              return {
                ...(q.id && { id: q.id }),
                beskrivelse: `Arbeid ${i + 1}`,
                ...oppgjoeret(q.hjemmel),
                ...(valgt && {
                  varsler: [
                    { hjemmel: q.hjemmel, ...(valgt === 'kravet' ? { kravet: true } : valgt) },
                  ],
                }),
              };
            }),
            ...(medSaerskiltNaa
              ? [
                  {
                    ...(saerskiltPost ? { id: saerskiltPost } : {}),
                    beskrivelse: 'Nedsatt produktivitet',
                    saerskilt: 'produktivitet',
                    oppgjoersform: 'tilbud',
                    beloep: 40000,
                    varsler: [{ hjemmel: '34.1.3', varsel: fellesvarselet('34.1.3') }],
                  },
                ]
              : []),
          ],
        },
      };
      if (s.avvisning('TE', kommando)) return;
      const rad = s.send('TE', kommando, n(3) === 0);
      const id = idene(s);
      hovedvarsel ??= gjeldende(s).id;
      if (medSaerskiltNaa) saerskiltPost = id.at(-1)!;
      const posterMedVarsler = kravposterI(gjeldende(s));
      const valgteVarsler = poster.map((q, i) =>
        q.hjemmel ? (q.varsel ?? posterMedVarsler[i].varsler![0].id) : null
      );
      for (const [i, q] of poster.entries())
        if (q.hjemmel && !q.varsel)
          hendelser.push({ art: 'varsel', dag: dagen(rad), id: valgteVarsler[i]! });
      hendelser.push({
        art: 'krav',
        spor: 'vederlag',
        dag: dagen(rad),
        id: gjeldende(s).id,
        poster: poster.map((q, i) => ({
          id: id[i],
          hjemmel: q.hjemmel,
          valg: valgteVarsler[i] ? { varsel: valgteVarsler[i]! } : undefined,
        })),
        felles: fellesbestemmelsene
          .filter((hjemmel) => hjemmel === '34.1.2' || medSaerskiltNaa)
          .map((hjemmel) => ({
            hjemmel,
            varsel: fellesvarselet(hjemmel),
            ...(hjemmel === '34.1.3' ? { gjelder: saerskiltPost } : {}),
          })),
      });
      naa = poster.map(({ hjemmel }, i) => ({ id: id[i], hjemmel, varsel: valgteVarsler[i] }));
      for (const q of naa) kjente.set(q.id, q);
      medSaerskilt = medSaerskiltNaa;
      if (medSaerskilt) saerskilte.add(gjeldende(s).id);
      staarKravet = true;
      kontroller(
        naa.length ? hva : `${hva} uten ordinære kravposter`,
        [...naa.map(kaltPost), ...(medSaerskilt ? ['særskilt'] : [])].join(', ')
      );
    };
    const uendret = (poster: readonly Post[]): Valgt[] =>
      poster.map((q) => ({ ...q, velger: false }));
    const trekk = () => {
      const rad = s.send('TE', TREKKET, n(3) === 0);
      hendelser.push({ art: 'trekk', spor: 'vederlag', dag: dagen(rad) });
      naa = [];
      medSaerskilt = false;
      staarKravet = false;
      kontroller('trekk av kravet');
    };

    type Svaret = Extract<Hendelse, { art: 'svar' }>;
    const sendSvaret = (
      hva: string,
      kommando: Data,
      om: Pick<Svaret, 'krav' | 'bareVarselet' | 'uttalelser'>
    ) => {
      const avvist = s.avvisning('BH', kommando);
      const skal = om.krav && !om.bareVarselet ? forventet(om) : null;
      if (skal && avvist?.regel === 'UGYLDIG_VURDERING' && skal.kanSendes)
        avvikISvaret('avvist uten grunn', avvist.melding);
      if (skal && !avvist && !skal.kanSendes)
        avvikISvaret('tatt imot uten at byggherren tok stilling');
      if (avvist) return;
      const rad = s.send('BH', kommando, n(3) === 0);
      hendelser.push({
        art: 'svar',
        dag: dagen(rad),
        brev: rad.event_id,
        ...om,
      });
      const sagt = om.uttalelser.map(
        (u) =>
          `${u.post ? `${kalt(u.post)} ` : ''}${u.varsel ? `${kalt(u.varsel)} ` : ''}${u.hjemmel} ${u.iTide ? 'i tide' : 'for sent'}`
      );
      const { gjeldendeSvar } = s.u().spor.vederlag;
      const sammenfall = gjeldendeSvar?.beslutningsgrunnlag.sammenfall;
      if (skal && gjeldendeSvar?.dokument === rad.event_id && sammenfall !== skal.enighet)
        avvikISvaret(sammenfall ? 'enighet uten grunn' : 'ingen enighet');
      kontroller(hva, sagt.join(', '));
    };
    const avvikISvaret = (hva: string, melding = '') =>
      omSvarene.set(hva, [
        ...(omSvarene.get(hva) ?? []),
        `seed ${seed} ${melding}\n    ${logg.join('\n    ')}`,
      ]);
    /**
     * Om svaret på kravet kan sendes, og om det gir enighet uten aksept: ikke når det tier om et varsel
     * der innsigelsen står eller byggherren må ta stilling (VS-U137 punkt 3, 10, 14 og 18). Etter § 34.4
     * kan byggherren bare gi opp en innsigelse (punkt 3).
     */
    const forventet = ({ krav, uttalelser }: Pick<Svaret, 'krav' | 'uttalelser'>) => {
      const kravet = hendelser.find((h) => h.art === 'krav' && h.id === krav) as Extract<
        Hendelse,
        { art: 'krav' }
      >;
      const sierAlt = uttalelser.some((u) => u.hjemmel === '34.1.2');
      const sierOmSaerskilt = uttalelser.some((u) => u.hjemmel === '34.1.3');
      const kanSendes =
        sierAlt &&
        (!saerskilte.has(krav!) || sierOmSaerskilt) &&
        kravet.poster.every(
          (q) => !q.hjemmel || uttalelser.some((u) => u.hjemmel === q.hjemmel && u.post === q.id)
        );
      return {
        kanSendes,
        enighet: kanSendes && uttalelser.every((u) => u.iTide || u.hjemmel === '34.4'),
      };
    };
    const svarPaaVarselet = () => {
      const [felles, egetVarsel] = velg(Object.entries(egneFellesvarsler) as [Felles, string][]);
      const { hjemmel, varsel } = n(2)
        ? n(6)
          ? vanlig
          : velg(varslene)
        : { hjemmel: felles, varsel: egetVarsel };
      const iTideNaa = n(2) === 0;
      const vurderinger = {
        varslet_i_tide: iTideNaa,
        ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
      };
      const kommando = {
        type: 'brev',
        svar: [svar('vederlag', varsel, vurderinger, {}, null)],
      };
      const uttalelser = [{ hjemmel, varsel, iTide: iTideNaa }];
      sendSvaret('svar på varselet', kommando, { krav: null, uttalelser });
    };
    const svarPaaKravet = () => {
      const krav = gjeldende(s);
      const standpunkt = () =>
        velg(['for sent', 'for sent', 'i tide', 'i tide', 'ikke nevnt'] as const);
      const { poster } = hendelser.flatMap((h) =>
        h.art === 'krav' && h.id === krav.id ? [h] : []
      )[0];
      const produktivitet = kravposterI(krav).find((p) => p.saerskilt === 'produktivitet');
      const harSaerskilt = produktivitet !== undefined;
      const revisjon = s.u().spor.vederlag.gjeldendeSvar;
      const x = poster.map(standpunkt);
      const hoved = standpunkt();
      const omSaerskilt = harSaerskilt ? standpunkt() : 'ikke nevnt';
      const v: Data = {
        ...(hoved === 'ikke nevnt' ? {} : { hovedkrav_varslet_i_tide: hoved === 'i tide' }),
        kravposter: [
          ...poster.map((q, i) => ({
            gjelder: q.id,
            aksepterer: true,
            ...(q.hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
            ...(q.hjemmel ? iTide(x[i]) : { vurdering: 'godkjent' }),
          })),
          ...(produktivitet
            ? [
                {
                  gjelder: produktivitet.id,
                  aksepterer: true,
                  vurdering: 'godkjent',
                  ...(omSaerskilt === 'ikke nevnt'
                    ? {}
                    : { saerskilt_varslet_i_tide: omSaerskilt === 'i tide' }),
                  ...(omSaerskilt === 'for sent' ? { begrenset_beloep: 10000 } : {}),
                },
              ]
            : []),
        ],
      };
      const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
      let resultat: Data;
      try {
        resultat = regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler) as Data;
      } catch (feil) {
        if (!(feil instanceof UgyldigVurdering)) throw feil;
        resultat = {};
      }
      const innhold = svar('vederlag', krav.id, v, resultat);
      const kommando: Data = revisjon
        ? { type: 'revisjon', erstatter: revisjon.id, svar: innhold }
        : { type: 'brev', svar: [innhold] };
      const uttalelser: Svaret['uttalelser'] = [
        ...fellesbestemmelsene.flatMap((hjemmel) => {
          const om = hjemmel === '34.1.2' ? hoved : omSaerskilt;
          return om === 'ikke nevnt'
            ? []
            : [
                {
                  hjemmel,
                  varsel: fellesvarselet(hjemmel),
                  ...(hjemmel === '34.1.3' ? { gjelder: produktivitet?.id } : {}),
                  iTide: om === 'i tide',
                },
              ];
        }),
        ...poster.flatMap((q, i) =>
          x[i] === 'ikke nevnt' || !q.hjemmel
            ? []
            : [{ post: q.id, hjemmel: q.hjemmel, varsel: null, iTide: x[i] === 'i tide' }]
        ),
      ];
      sendSvaret('svar på kravet', kommando, { krav: krav.id, uttalelser });
    };
    for (let steg = 0; steg < 14; steg++) {
      const valg = n(staarKravet ? 14 : 6);
      if (valg === 0) svarPaaVarselet();
      else if (!staarKravet) {
        // Kravpostene fra de trukne kravene kan tas med igjen, og nye kan komme til (VS-U137 punkt 22).
        const igjen = [...kjente.values()]
          .filter(() => n(2))
          .map((q) =>
            q.hjemmel === null || q.varsel === null || n(6) === 0
              ? { ...q, ...viserTil() }
              : { ...q, velger: true }
          );
        const uten = n(3) === 0;
        const nye = Array.from({ length: n(3) + (igjen.length ? 0 : 1) }, viserTil);
        if (uten) send('krav', [], true);
        else send(igjen.length ? 'krav med kravposter fra før' : 'krav', [...igjen, ...nye], !n(3));
      } else if (valg <= 3) svarPaaKravet();
      else if (valg === 4 && naa.length) {
        const i = n(naa.length);
        const valgt = { ...naa[i], ...viserTil() };
        // Hvilket varsel kravposten har når den skifter tilbake til en oppgjørsform den har hatt i
        // kravet, og kravet er varselet, avgjøres av `kravpostvarslene` og prøves ikke her.
        const skifterTilbake = valgt.varsel === null && valgt.hjemmel !== naa[i].hjemmel;
        if (!skifterTilbake)
          send(
            'nytt varsel for en kravpost',
            uendret(naa).map((q, j) => (i === j ? valgt : q)),
            medSaerskilt
          );
      } else if (valg === 5) send('ny kravpost', [...uendret(naa), viserTil()], medSaerskilt);
      else if (valg === 6 && naa.length > (medSaerskilt ? 0 : 1)) {
        const { id } = velg(naa);
        send('trekk av en kravpost', uendret(naa.filter((q) => q.id !== id)), medSaerskilt, [id]);
      } else if (valg === 7) send('samme krav i ny versjon', uendret(naa), medSaerskilt);
      else if (valg <= 10) svarPaaVarselet();
      else trekk();
    }
  }

  beforeAll(() => {
    for (let seed = fra; seed < fra + antall; seed++) proevForloepet(seed);
  }, 600_000);

  it.each(bestemmelsene.map((h): Klasse => `§ ${h}`))(
    'innsigelsene etter %s følger vedtakene',
    (klasse) => {
      const avvik = [...avvikene]
        .filter(([k]) => k.startsWith(`${klasse}:`))
        .map(([k, forloep]) => {
          const korteste = [...forloep].sort((a, b) => a.length - b.length)[0];
          return `${k.slice(klasse.length + 2)} i ${forloep.length} av ${antall}, kortest ${korteste}`;
        });
      expect(avvik).toEqual([]);
    }
  );

  it('svarene på kravet tas imot og gir enighet slik vedtakene sier (VS-U137 punkt 3, 10 og 18)', () => {
    const avvik = [...omSvarene].map(([hva, forloep]) => {
      const korteste = [...forloep].sort((a, b) => a.length - b.length)[0];
      return `${hva}: ${forloep.length}, kortest ${korteste}`;
    });
    expect(avvik).toEqual([]);
  });

  it('har prøvd hver type hendelse', () => {
    const hver = [
      'krav',
      'krav uten ordinære kravposter',
      'krav med kravposter fra før',
      'nytt varsel for en kravpost',
      'ny kravpost',
      'trekk av en kravpost',
      'trekk av kravet',
      'svar på varselet',
      'svar på kravet',
    ];
    expect(hver.filter((x) => !proevd.has(x))).toEqual([]);
  });
});

describe.each(HJEMLER)('innsigelsen etter § %s som ikke står mot noen kravpost', (hjemmel) => {
  const utenKravpost = (s: Sak) => innsigelserUtenKravpost(s.u());

  it('vises med spørsmålet når kravposten viser til et annet varsel i en ny versjon (IM-42, IM-59)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const dokument = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    expect(utenKravpost(s), 'forutsetning').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utfallene(s)).toEqual([{ maaTaStilling: dokument }]);
    expect(utenKravpost(s)).toMatchObject([
      { hjemmel, varsel: varsler[0], dokument, poster: idene(s) },
    ]);
    expect(utenKravpost(s)[0].uavklartFor).toHaveLength(1);
  });

  it('vises når kravet er trukket, og det nye har en ny kravpost og selv er varselet (IM-50)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const dokument = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    const poster = idene(s);
    s.send('TE', TREKKET);
    expect(utenKravpost(s), 'uten et krav').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ kravetErVarselet: true }]));
    expect(utfallene(s)).toEqual([null]);
    expect(utenKravpost(s)).toEqual([
      { hjemmel, varsel: varsler[0], dokument, poster, viserTil: [], uavklartFor: [] },
    ]);
  });

  it('må byggherren ta stilling til når P1 er tatt med igjen, og det nye kravet selv er varselet (IV-32)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const maaTaStilling = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    const [id] = idene(s);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ id, kravetErVarselet: true }]));
    expect(utfallene(s)).toEqual([{ maaTaStilling }]);
  });

  it('vises ikke når den står mot en annen kravpost, og byggherren har svart nei for den med et nytt varsel', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    const post = { varsel: varsler[0] };
    s.send('TE', kravet(hjemmel, [post, post]));
    s.send('BH', svaretPaaKravet(s, ['for sent', 'for sent']));
    const [p1, p2] = idene(s);
    s.send(
      'TE',
      kravet(hjemmel, [
        { id: p1, varsel: varsler[1] },
        { id: p2, varsel: varsler[0] },
      ])
    );
    expect(utenKravpost(s), 'vises med spørsmålet').toHaveLength(1);
    s.send('BH', svaretPaaKravet(s, ['i tide', 'for sent']));
    expect(utenKravpost(s)).toEqual([]);
  });

  it('vises ikke når byggherren har gitt den opp (VS-U137 punkt 3)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['for sent']));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['i tide']));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utenKravpost(s)).toEqual([]);
  });
});
