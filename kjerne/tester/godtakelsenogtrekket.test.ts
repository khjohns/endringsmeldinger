/**
 * Totalentreprenøren godtar byggherrens svar på forholdet eller trekker påberopelsen: hva som faller
 * bort, om saken er åpen, og hva brevet sier og lagrer (VS-U146 punkt 12, 19 og 20 og V1, HF-U37, FM-77).
 */

import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { avsluttetAvTe, enighetensVirkning, kanInngaaIEo } from '../utledning/predikater.ts';
import { forlengelseneISaken } from '../spor/frist/utledning.ts';
import { forlengelseneISakene } from '../utledning/forlengelsene.ts';
import type { Avslutning, Utledning } from '../utledning/typer.ts';
import { forholdetVedVisning, sakslinjen, visning } from '../utledning/visning.ts';
import type { Forholdsutfall, Journalrad, Spor } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRIST_FULLT,
  FRISTKRAV,
  inngaarIEndringsordre,
  KLAR_OVER,
  laast,
  medFristen,
  p1I,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  TREKKET,
  VEDERLAG_DELVIS,
} from './brevsak.ts';
import { medKravpostIder } from './klient.ts';

type Sak = ReturnType<typeof sak>;
type Kravspor = 'vederlag' | 'frist';

const KRAVET: Record<Kravspor, Data> = {
  vederlag: {
    type: 'krav',
    spor: 'vederlag',
    innhold: tilbud(125000),
    utdypning: 'Pelingen.',
  },
  frist: { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 20 }] } },
};
/** Saken med en registrert frist, så dagene i fristen kan regnes. */
const nySak = () =>
  sak(undefined, undefined, undefined, undefined, [
    { fristId: 1, nummer: null, navn: 'Sluttfristen' },
  ]);
const KRAVSPORENE: Kravspor[] = ['vederlag', 'frist'];

const GODKJENT = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
const AVSLAG = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
const INNSIGELSE = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };
const INNSIGELSE_OG_AVSLAG = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
const INNSIGELSE_OG_FRAFALL = { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: false };

function sakenMedKravene(paaberopelse: Data = PAABEROPELSE): Sak {
  const s = nySak();
  s.send('TE', paaberopelse);
  for (const spor of KRAVSPORENE) s.send('TE', KRAVET[spor]);
  return s;
}

function svaret(s: Sak, spor: Spor, vurderinger: Data): ['BH', Data] {
  const u = s.u();
  const { gjeldendeKrav: krav, gjeldendeSvar: forrige } = u.spor[spor];
  const v = spor === 'forhold' ? vurderinger : medKravpostIder(vurderinger, krav);
  const paaberopelse = u.spor.forhold.gjeldendeKrav;
  const resultat = regnUtSvar(spor, medFristen(v), { krav: krav!, paaberopelse }, KJERNE.regler);
  const nytt = svar(spor, krav!.id, v, resultat);
  return forrige
    ? ['BH', { type: 'revisjon', erstatter: forrige.id, svar: nytt }]
    : ['BH', { type: 'brev', svar: [nytt] }];
}

const VURDERING: Record<Kravspor, Data> = { vederlag: VEDERLAG_DELVIS[0], frist: FRIST_FULLT[0] };

const godta = (s: Sak, spor: Spor, id = s.u().spor[spor].sisteSvar!.id): ['TE', Data] => [
  'TE',
  { type: 'aksept', spor, svar: id, regelversjon: KJERNE.regler.versjon },
];

/** Saken der partene er enige om 100 000 kr og 20 dager, før totalentreprenøren svarer om forholdet. */
function sakenMedSammenfall(omForholdet: Data, paaberopelse?: Data, mer: Data = {}): Sak {
  const s = sakenMedKravene(paaberopelse);
  s.send(...svaret(s, 'forhold', omForholdet));
  for (const spor of KRAVSPORENE)
    s.send(...svaret(s, spor, { ...VURDERING[spor], ...(spor === 'vederlag' && mer) }));
  s.send(...godta(s, 'vederlag'));
  for (const spor of KRAVSPORENE)
    expect(s.u().spor[spor].enighet, `forutsetning: sammenfall i ${spor}`).not.toBeNull();
  expect(dagene(s.u()).tattMed, 'forutsetning: dagene regnes').toMatchObject([{ dager: 20 }]);
  return s;
}

const kravene = (u: Utledning) => KRAVSPORENE.map((n) => u.spor[n].gjeldendeKrav);
const enighetene = (u: Utledning) => KRAVSPORENE.map((n) => u.spor[n].enighet);
const dagene = (u: Utledning) => forlengelseneISaken(u);
const utfalletI = (rad: Journalrad) =>
  (rad.data.utsagn as { utfall?: Forholdsutfall }[])[0]!.utfall;
const teksten = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');
const INGEN_DAGER = { tattMed: [], ikkeTattMed: [] };

it.each([
  ['avslaget', AVSLAG],
  ['innsigelsen etter punkt 32.2', INNSIGELSE],
])(
  'FT-86. De godtatte 10 av 20 dagene faller bort når totalentreprenøren godtar %s',
  (_, vurderinger) => {
    const s = sakenMedKravene();
    s.send(...svaret(s, 'forhold', vurderinger));
    s.send(...svaret(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }));
    s.send(...godta(s, 'frist'));
    expect(dagene(s.u()).tattMed).toMatchObject([{ dager: 10 }]);
    s.send(...godta(s, 'forhold'));
    expect(dagene(s.u())).toEqual(INGEN_DAGER);
  }
);

const BYGGET: [string, (omForholdet: Data) => Sak][] = [
  [
    'uten svar på kravene',
    (omForholdet) => {
      const s = sakenMedKravene();
      s.send(...svaret(s, 'forhold', omForholdet));
      return s;
    },
  ],
  ['med sammenfall om beløp og dager', sakenMedSammenfall],
];

describe.each(BYGGET)('totalentreprenøren godtar svaret på forholdet %s', (_, bygg) => {
  it.each([
    ['godkjent', INNSIGELSE],
    ['frafalt', INNSIGELSE_OG_FRAFALL],
  ])(
    'innsigelsen etter punkt 32.2 når forholdet er %s subsidiært: kravene faller bort, og saken er åpen (VS-U146 punkt 12 og V1)',
    (_, vurderinger) => {
      const s = bygg(vurderinger);
      s.send(...godta(s, 'forhold'));
      const u = s.u();
      expect(kravene(u)).toEqual([null, null]);
      expect(enighetene(u)).toEqual([null, null]);
      expect(dagene(u)).toEqual(INGEN_DAGER);
      expect(avsluttetAvTe(u)).toBe(false);
      expect(kanInngaaIEo(u)).toBe(true);
      expect(s.avvist(...svaret(s, 'forhold', GODKJENT))).toBeNull();
    }
  );

  it.each([
    ['avslaget', AVSLAG],
    ['innsigelsen og det subsidiære avslaget (HF-U37)', INNSIGELSE_OG_AVSLAG],
  ])('%s: kravene faller bort, og saken er avsluttet (VS-U146 punkt 20)', (_, vurderinger) => {
    const s = bygg(vurderinger);
    s.send(...godta(s, 'forhold'));
    const u = s.u();
    expect(kravene(u)).toEqual([null, null]);
    expect(enighetene(u)).toEqual([null, null]);
    expect(dagene(u)).toEqual(INGEN_DAGER);
    expect(avsluttetAvTe(u)).toBe(true);
    expect(kanInngaaIEo(u)).toBe(false);
    expect(s.avvist(...svaret(s, 'forhold', GODKJENT))).toBe('SAK_AVSLUTTET');
    expect(s.avvist('TE', KRAVET.vederlag)).toBe('SAK_AVSLUTTET');
  });

  it.each([
    ['godkjenner forholdet', GODKJENT],
    ['frafaller pålegget', { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: true }],
    ['avslår forholdet', AVSLAG],
  ])(
    'kravene kommer ikke tilbake når byggherren etterpå %s, men kan sendes på nytt (VS-U146 punkt 12 og V1)',
    (_, senere) => {
      const s = bygg(INNSIGELSE);
      s.send(...godta(s, 'forhold'));
      s.send(...svaret(s, 'forhold', senere));
      expect(kravene(s.u())).toEqual([null, null]);
      expect(enighetene(s.u())).toEqual([null, null]);
      expect(dagene(s.u())).toEqual(INGEN_DAGER);
      for (const spor of KRAVSPORENE) s.send('TE', KRAVET[spor]);
      const u = s.u();
      expect(u.begrensninger).toEqual([]);
      expect(kravene(u)).not.toContain(null);
      expect(enighetene(u), 'det nye kravet er ikke besvart').toEqual([null, null]);
    }
  );
});

describe('etter at innsigelsen er godtatt (VS-U146 punkt 12)', () => {
  function innsigelsenGodtatt(): Sak {
    const s = sakenMedSammenfall(INNSIGELSE);
    s.send(...godta(s, 'forhold'));
    return s;
  }

  it('det nye kravet kan besvares og godtas som i en ny sak', () => {
    const s = innsigelsenGodtatt();
    s.send(...svaret(s, 'forhold', GODKJENT));
    s.send('TE', KRAVET.frist);
    s.send(...svaret(s, 'frist', FRIST_FULLT[0]));
    expect(dagene(s.u()).tattMed).toMatchObject([{ dager: 20, grunnlag: 'avtalt' }]);
  });

  /** Vurderingen av det nye kravet. Kravposten har fått en ny betegnelse. */
  const vurderingen = (s: Sak, spor: Kravspor): Data =>
    spor === 'frist'
      ? VURDERING.frist
      : {
          kravposter: [{ ...(VURDERING.vederlag.kravposter as Data[])[0], gjelder: p1I(s) }],
        };

  /** Et nytt krav om 20 dager, som byggherren godkjenner og totalentreprenøren godtar, før forholdet er besvart. */
  function medNyttSammenfall(): Sak {
    const s = innsigelsenGodtatt();
    for (const spor of KRAVSPORENE) {
      s.send('TE', KRAVET[spor]);
      s.send(...svaret(s, spor, vurderingen(s, spor)));
    }
    s.send(...godta(s, 'vederlag'));
    expect(enighetene(s.u()), 'forutsetning: enighet om de nye kravene').not.toContain(null);
    return s;
  }

  // Oppdragsgiver 26.12 (#1065, «Svarene før natta», svar 3): bare en avsluttet sak sperrer (VS-U146 punkt 20).
  it.each(KRAVSPORENE)('et nytt krav i %s tas imot, og ikke i en avsluttet sak', (spor) => {
    expect(innsigelsenGodtatt().avvist('TE', KRAVET[spor])).toBeNull();
    const avsluttet = sakenMedSammenfall(INNSIGELSE_OG_AVSLAG);
    avsluttet.send(...godta(avsluttet, 'forhold'));
    expect(avsluttet.avvist('TE', KRAVET[spor])).toBe('SAK_AVSLUTTET');
  });

  // LV-U84 punkt 17, og svaret A 27.12 på spørsmål 6 i #3623: reglene er de samme som når forholdet ikke er avklart.
  it('godtakelsen av svaret på et nytt krav sier ikke at totalentreprenøren er uenig i standpunktet til forholdet de har godtatt', () => {
    const s = innsigelsenGodtatt();
    const brevene = KRAVSPORENE.map((spor) => {
      s.send('TE', KRAVET[spor]);
      // 15 av de 20 dagene, så svaret må godtas.
      const v = spor === 'frist' ? { ...FRIST_FULLT[0], dager: 15 } : vurderingen(s, spor);
      s.send(...svaret(s, spor, v));
      return teksten(s.send(...godta(s, spor)));
    });
    expect(enighetene(s.u()), 'forutsetning: svarene er godtatt').not.toContain(null);
    for (const brevet of brevene) expect(brevet).not.toContain('standpunkt til forholdet');
    expect(brevene[0]).toMatch(
      /^Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev \S+ av [^.]+\. oktober 2026\. Godtakelsen gjelder bare dersom forholdet gir grunnlag for kravet\./
    );
    expect(brevene[1]).toMatch(
      /^Totalentreprenøren godtar byggherrens svar på kravet om fristforlengelse i brev \S+ av [^.]+\. oktober 2026\.$/
    );
  });

  it.each([
    ['uten at svaret på forholdet er godtatt', false],
    ['når byggherren har gjort innsigelsen igjen etter godtakelsen', true],
  ])('kontrollsak: %s, sier brevet at de ikke er enige i standpunktet', (_, igjen) => {
    const s = igjen ? innsigelsenGodtatt() : sakenMedKravene();
    if (igjen) s.send('TE', KRAVET.vederlag);
    s.send(...svaret(s, 'forhold', INNSIGELSE));
    s.send(...svaret(s, 'vederlag', vurderingen(s, 'vederlag')));
    expect(teksten(s.send(...godta(s, 'vederlag')))).toContain(
      'Totalentreprenøren er enig i beløpet, men ikke i byggherrens standpunkt til forholdet.'
    );
  });

  const virkningene = (s: Sak) => KRAVSPORENE.map((n) => enighetensVirkning(s.u(), n));

  it('et nytt krav gir ingen dager før byggherren svarer på det', () => {
    const s = innsigelsenGodtatt();
    s.send('TE', KRAVET.frist);
    expect(dagene(s.u())).toEqual(INGEN_DAGER);
  });

  it('enigheten om et nytt krav er betinget til byggherren godkjenner forholdet, som når forholdet er avslått', () => {
    const s = medNyttSammenfall();
    expect(virkningene(s)).toEqual(['betinget', 'betinget']);
    const avslaatt = sakenMedSammenfall(AVSLAG);
    expect(virkningene(avslaatt)).toEqual(['betinget', 'betinget']);
    s.send(...svaret(s, 'forhold', GODKJENT));
    expect(virkningene(s)).toEqual(['virksom', 'virksom']);
  });

  it('FO-17: dagene i en betinget enighet flytter ikke fristen før en endringsordre er sendt, men teller for fullmakten (EO-U77 punkt 1, 2 og 4, GR-U39)', () => {
    for (const s of [medNyttSammenfall(), sakenMedSammenfall(AVSLAG)]) {
      const dager = [{ sakId: 'KOE-1', dager: 20, grunnlag: 'avtalt_betinget' }];
      expect(forlengelseneISakene([{ sakId: 'KOE-1', u: s.u() }])).toMatchObject({
        iEndringsordrene: [],
        forFullmakten: dager,
        ikkeIEndringsordre: dager,
        ikkeTattMed: [],
      });
    }
  });

  it('enigheten er fortsatt betinget når byggherren gjør innsigelsen igjen, og kravet faller bort når den godtas', () => {
    const s = medNyttSammenfall();
    s.send(...svaret(s, 'forhold', INNSIGELSE_OG_FRAFALL));
    expect(virkningene(s)).toEqual(['betinget', 'betinget']);
    s.send(...godta(s, 'forhold'));
    expect(kravene(s.u())).toEqual([null, null]);
    expect(dagene(s.u())).toEqual(INGEN_DAGER);
  });

  // SU-52, EO-U49 punkt 15 og 19, EO-U80 og EO-U86.
  it.each([
    ['innsigelsen er godtatt', medNyttSammenfall],
    ['innsigelsen ikke er godtatt', () => sakenMedSammenfall(INNSIGELSE)],
    ['forholdet er avslått', () => sakenMedSammenfall(AVSLAG)],
  ])('enigheten er ikke lenger betinget når endringsordren er sendt, når %s', (_, lag) => {
    const s = lag();
    expect(virkningene(s)).toEqual(['betinget', 'betinget']);
    inngaarIEndringsordre(s);
    const u = s.u();
    expect(virkningene(s)).toEqual(['virksom', 'virksom']);
    expect(u.forholdAvklart).toBe(true);
    for (const spor of KRAVSPORENE) {
      expect(forholdetVedVisning(u, spor)).toMatchObject({ betingelse: undefined, grunner: [] });
      expect(JSON.stringify(visning(u, KJERNE.regler).spor[spor])).not.toContain('subsidiaert');
    }
  });

  it('enigheten er fortsatt betinget når endringsordren omfatter en sak om svikt (EO-U49 punkt 19)', () => {
    const svikt = {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    };
    const s = sakenMedSammenfall(AVSLAG, svikt, { hovedkrav_varslet_i_tide: true });
    inngaarIEndringsordre(s);
    expect(virkningene(s)).toEqual(['betinget', 'betinget']);
    expect(s.u().forholdAvklart).toBe(false);
  });

  it('et nytt krav godtas også når totalentreprenøren har sendt en ny versjon av påberopelsen', () => {
    const s = innsigelsenGodtatt();
    s.send('TE', { ...PAABEROPELSE, utdypning: 'En utvidet beskrivelse.' });
    expect(kravene(s.u()), 'de gamle kravene kommer ikke tilbake').toEqual([null, null]);
    expect(s.avvist('TE', KRAVET.vederlag)).toBeNull();
  });

  it('et nytt krav godtas så lenge innsigelsen ikke er godtatt', () => {
    const s = sakenMedSammenfall(INNSIGELSE);
    expect(s.avvist('TE', KRAVET.vederlag)).toBeNull();
  });

  it('kravet som falt bort, kan ikke trekkes', () => {
    const s = innsigelsenGodtatt();
    expect(s.avvist('TE', { type: 'trekk', spor: 'frist' })).toBe('INGEN_KRAV');
    const foer = sakenMedSammenfall(INNSIGELSE);
    expect(foer.avvist('TE', { type: 'trekk', spor: 'frist' })).toBeNull();
  });

  it('varselet etter punkt 33.4 står, og det nye kravet bygger på det', () => {
    const s = nySak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', KRAVET.frist);
    s.send(...svaret(s, 'forhold', INNSIGELSE));
    const varselet = s.u().spor.frist.varsler['33.4']!.id;
    s.send(...godta(s, 'forhold'));
    expect(s.u().spor.frist.gjeldendeKrav).toBeNull();
    expect(s.u().spor.frist.varsler['33.4']?.id).toBe(varselet);
    s.send(...svaret(s, 'forhold', GODKJENT));
    expect(teksten(s.send('TE', KRAVET.frist))).not.toContain('varsler krav om fristforlengelse');
  });

  it('visningen viser kravet som falt bort, med brevet det falt bort ved', () => {
    const s = innsigelsenGodtatt();
    const u = s.u();
    const falt: Avslutning[] = Object.values(u.bortfall);
    expect(new Set(falt.map((b) => b.art))).toEqual(new Set(['godtatt_innsigelse']));
  });

  it.each(BYGGET)('etiketten sier at kravet er falt bort, %s (K-19 i målbildet)', (_, bygg) => {
    const s = bygg(INNSIGELSE);
    const etikettene = () =>
      KRAVSPORENE.map((n) =>
        visning(s.u(), KJERNE.regler).spor[n].etiketter.filter((e) =>
          ['falt_bort', 'enighet_uten_virkning'].includes(e)
        )
      );
    expect(etikettene(), 'før aksepten').toEqual([[], []]);
    s.send(...godta(s, 'forhold'));
    expect(etikettene()).toEqual([['falt_bort'], ['falt_bort']]);
  });

  it('betegnelsen er «falt bort», ikke «enige» eller «byggherren har svart» (VS-U146 punkt 12, K-19 i målbildet)', () => {
    const s = sakenMedKravene();
    s.send(...svaret(s, 'forhold', INNSIGELSE));
    for (const spor of KRAVSPORENE) s.send(...svaret(s, spor, VURDERING[spor]));
    const betegnelsene = () => KRAVSPORENE.map((n) => sakslinjen(s.u())[n].betegnelse);
    expect(betegnelsene(), 'før aksepten').toEqual(['byggherren_har_svart', 'enige']);
    s.send(...godta(s, 'forhold'));
    expect(betegnelsene()).toEqual(['falt_bort', 'falt_bort']);
    s.send('TE', KRAVET.frist);
    expect(betegnelsene(), 'etter et nytt krav').toEqual(['falt_bort', 'venter_paa_svar']);
  });

  it('er avslaget godtatt, er etiketten fortsatt at enigheten ikke har virkning', () => {
    const s = sakenMedSammenfall(AVSLAG);
    s.send(...godta(s, 'forhold'));
    const { etiketter } = visning(s.u(), KJERNE.regler).spor.vederlag;
    expect(etiketter).toContain('enighet_uten_virkning');
    expect(etiketter).not.toContain('falt_bort');
  });
});

describe('svaret som kan godtas (VS-U146 punkt 12, #3529)', () => {
  it.each<[Spor, Data, Data]>([
    ['forhold', INNSIGELSE, INNSIGELSE_OG_AVSLAG],
    ['forhold', AVSLAG, INNSIGELSE],
    ['vederlag', VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[0]],
    ['frist', { ...FRIST_FULLT[0], dager: 5 }, { ...FRIST_FULLT[0], dager: 10 }],
  ])('i %s er det siste, og ikke det det erstattet', (spor, foerste, siste) => {
    const s = sakenMedKravene();
    if (spor !== 'forhold') s.send(...svaret(s, 'forhold', GODKJENT));
    s.send(...svaret(s, spor, foerste));
    const eldre = s.u().spor[spor].gjeldendeSvar!.id;
    s.send(...svaret(s, spor, siste));
    expect(s.avvist(...godta(s, spor, eldre))).toBe('IKKE_GJELDENDE_SVAR');
    expect(s.avvist(...godta(s, spor))).toBeNull();
  });

  it('etter en ny versjon av påberopelsen er avslaget, men ikke innsigelsen med subsidiær godkjenning', () => {
    const etterNyVersjon = (vurderinger: Data) => {
      const s = sakenMedKravene();
      s.send(...svaret(s, 'forhold', vurderinger));
      s.send('TE', { ...PAABEROPELSE, utdypning: 'En utvidet beskrivelse.' });
      return s.avvist(...godta(s, 'forhold'));
    };
    expect(etterNyVersjon(INNSIGELSE)).toBe('IKKE_GJELDENDE_SVAR');
    expect(etterNyVersjon(INNSIGELSE_OG_AVSLAG)).toBeNull();
  });

  it('etter en endringsordre, et avslag og en ny versjon av påberopelsen er avslaget, og saken avsluttes (KA-U92, VS-U146 punkt 20)', () => {
    const s = sakenMedKravene();
    s.send(...svaret(s, 'forhold', GODKJENT));
    expect(s.u().endringsordre, 'forutsetning: godkjenningen er en endringsordre').not.toBeNull();
    s.send(...svaret(s, 'forhold', AVSLAG));
    s.send('TE', { ...PAABEROPELSE, utdypning: 'En utvidet beskrivelse.' });
    s.send(...godta(s, 'forhold'));
    expect(avsluttetAvTe(s.u())).toBe(true);
  });
});

describe('trekket av påberopelsen (VS-U146 punkt 19 og 20)', () => {
  it('godtas etter en godkjenning, også etter et senere avslag og en ny versjon', () => {
    const s = sakenMedSammenfall(GODKJENT);
    expect(s.u().endringsordre, 'forutsetning: godkjenningen er en endringsordre').not.toBeNull();
    expect(s.avvist('TE', TREKKET)).toBeNull();
    s.send(...svaret(s, 'forhold', AVSLAG));
    expect(s.avvist('TE', TREKKET)).toBeNull();
    s.send('TE', { ...PAABEROPELSE, utdypning: 'En utvidet beskrivelse.' });
    expect(s.avvist('TE', TREKKET)).toBeNull();
  });

  it('avslutter saken og feller kravene, og endringsordren leses ikke som bortfalt (GR-U46)', () => {
    const s = sakenMedSammenfall(GODKJENT);
    const ordren = s.u().endringsordre;
    s.send('TE', TREKKET);
    const u = s.u();
    expect(avsluttetAvTe(u)).toBe(true);
    expect(kravene(u)).toEqual([null, null]);
    expect(dagene(u)).toEqual(INGEN_DAGER);
    expect(u.endringsordre).toBe(ordren);
    expect(s.avvist('TE', TREKKET)).toBe('SAK_AVSLUTTET');
  });

  it('avvises når en endringsordre omfatter saken', () => {
    const s = sakenMedSammenfall(GODKJENT);
    expect(s.avvist('TE', TREKKET)).toBeNull();
    inngaarIEndringsordre(s);
    expect(s.avvist('TE', TREKKET)).toBe('INNGAAR_I_ENDRINGSORDRE');
  });

  it('sier at påberopelsen trekkes og saken avsluttes etter endringsordren (#3631)', () => {
    const s = sakenMedSammenfall(GODKJENT);
    const brev = teksten(s.send('TE', TREKKET));
    expect(brev).toContain('Saken er avsluttet.');
    expect(brev).toContain(
      'Totalentreprenøren trekker påberopelsen av forholdet i sak KOE-17 («Endret fundamentering»).'
    );
  });

  it('sier hva som trekkes, og kaller ikke trekket et avkall, når byggherren ikke har gitt noen endringsordre (KA-U97, LV-U123)', () => {
    const s = sakenMedSammenfall(INNSIGELSE);
    const brev = teksten(s.send('TE', TREKKET));
    expect(brev).toContain(
      'Totalentreprenøren trekker sitt krav i sak KOE-17 («Endret fundamentering»). Trekket opphever ikke et pålegg, en endringsordre, en utførelsesplikt eller byggherrens rettigheter etter en avtale.'
    );
    expect(brev).toMatch(/ faller bort\. Saken er avsluttet\./);
    expect(brev).not.toMatch(/avkall/i);
  });
});

describe('utfallet i godtakelsen og trekket (FM-77)', () => {
  const handlingene: [string, Data, (s: Sak) => ['TE', Data], Forholdsutfall][] = [
    ['innsigelsen', INNSIGELSE, (s) => godta(s, 'forhold'), { forholdet: 'tapt' }],
    ['avslaget', AVSLAG, (s) => godta(s, 'forhold'), { saken: 'avsluttet' }],
    [
      'innsigelsen og avslaget',
      INNSIGELSE_OG_AVSLAG,
      (s) => godta(s, 'forhold'),
      { saken: 'avsluttet' },
    ],
    ['trekket', GODKJENT, () => ['TE', TREKKET], { saken: 'avsluttet' }],
  ];

  it.each(handlingene)('lagres for %s, med kravene som faller bort', (_, om, handling, utfall) => {
    const s = sakenMedSammenfall(om);
    const falt = kravene(s.u()).map((k) => k!.id);
    expect(utfalletI(s.send(...handling(s)))).toEqual({ ...utfall, faller_bort: falt });
    expect(Object.keys(s.u().bortfall)).toEqual(expect.arrayContaining(falt));
  });

  it.each(handlingene)('lagres for %s uten krav', (_, om, handling, utfall) => {
    const s = nySak();
    s.send('TE', PAABEROPELSE);
    s.send(...svaret(s, 'forhold', om));
    expect(utfalletI(s.send(...handling(s)))).toEqual(utfall);
  });

  it.each(handlingene)('leses ikke av noen regel: %s', (_, om, handling) => {
    const s = sakenMedSammenfall(om);
    const utsagnet = (s.send(...handling(s)).data.utsagn as { utfall?: unknown }[])[0]!;
    const lest = () => {
      // Journalen er brevene selv, og har utfallet med.
      const u = { ...s.u(), journal: [] };
      const avvist = [
        s.avvist('TE', KRAVET.vederlag),
        s.avvist('TE', TREKKET),
        s.avvist('BH', {
          type: 'foresporsel',
          spor: 'frist',
          hjemmel: '33.6.2',
          gjelder: 'Forsinket levering av tegninger.',
        }),
      ];
      return { u, visning: visning(s.u(), KJERNE.regler), avvist };
    };
    const riktig = structuredClone(lest());
    const motsatt = om === INNSIGELSE ? { saken: 'avsluttet' } : { forholdet: 'tapt' };
    for (const utfall of [undefined, motsatt]) {
      if (utfall) utsagnet.utfall = utfall;
      else delete utsagnet.utfall;
      expect(s.u().forstaatt).toBe(true);
      expect(lest()).toEqual(riktig);
    }
  });

  it('er med i vederlaget og fristen (FM-77)', () => {
    const s = sakenMedKravene();
    s.send(...svaret(s, 'vederlag', VEDERLAG_DELVIS[0]));
    expect(utfalletI(s.send(...godta(s, 'vederlag')))).toMatchObject({
      poster: [{ krevd: { beloep: 125000 }, godtatt: { beloep: 100000 } }],
    });
    expect(utfalletI(s.send('TE', { type: 'trekk', spor: 'frist' }))).toEqual({
      kravet: 'trukket',
    });
  });
});

describe('brevet når svaret på forholdet godtas (VS-U146 punkt 12 og 20)', () => {
  it.each([
    [
      'innsigelsen',
      INNSIGELSE,
      ' Totalentreprenøren godtar også byggherrens innsigelse etter punkt 32.2 om at varselet kom for sent. Innsigelsen gjelder varselet i brev K201-KOE-017-01 av 2. oktober 2026.',
      'Saken er fortsatt åpen.',
    ],
    ['avslaget', AVSLAG, '', 'Saken er avsluttet.'],
  ])('sier for %s hva som faller bort, og om saken er åpen', (_, om, innsigelsen, saken) => {
    const s = sakenMedKravene();
    s.send(...svaret(s, 'forhold', om));
    expect(teksten(s.send(...godta(s, 'forhold')))).toBe(
      `Totalentreprenøren godtar byggherrens svar på påberopelsen av irregulær endring i brev K201-KOE-017-04 av 5. oktober 2026.${innsigelsen} Kravet om justering av vederlaget i brev K201-KOE-017-02 av 3. oktober 2026 og kravet om fristforlengelse i brev K201-KOE-017-03 av 4. oktober 2026 faller bort. ${saken}`
    );
  });

  it('nevner ingen krav når det ikke er noen', () => {
    const s = nySak();
    s.send('TE', PAABEROPELSE);
    s.send(...svaret(s, 'forhold', INNSIGELSE));
    const brevet = teksten(s.send(...godta(s, 'forhold')));
    expect(brevet).not.toContain('faller bort');
    expect(brevet).toMatch(
      /etter punkt 32\.2 om at varselet kom for sent\. Innsigelsen gjelder varselet i brev K201-KOE-017-01 av 2\. oktober 2026\. Saken er fortsatt åpen\.$/
    );
  });
});
