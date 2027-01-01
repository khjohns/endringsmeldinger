/**
 * Den avsluttede saken (VS-U146 punkt 20) og det som faller bort (OV-U144). ID-ene er radene i
 * tabellen SL i `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handlinger } from '../kommandoer/handlinger.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { KRAVSPOR, type Kravspor, type Spor } from '../typer.ts';
import { paaberopelsenErTrukket } from '../utledning/bortfallet.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { avsluttetAvTe, kanInngaaIEo } from '../utledning/predikater.ts';
import { telling } from '../utledning/telling.ts';
import {
  brevtraaden,
  erTrukket,
  sakslinjen,
  slikDenVises,
  varseletStaar,
  visning,
  trekketISporet,
} from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  inngaarIEndringsordre,
  INNLEGGET,
  KLAR_OVER,
  medFristen,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tilbud,
  VEDERLAG_DELVIS,
  somSvar,
  vederlagskrav,
} from './brevsak.ts';
import { dagenTil } from './innsigelsesforloep.ts';
import { medKravpostIder } from './klient.ts';
import { dokument, paaberopt, REGNING } from './omleggingsforloep.ts';

type Sak = ReturnType<typeof sak>;

const vederlagskravet = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: tilbud(beloep),
});

const svaretPaaForholdet = (
  s: Sak,
  resultat: 'avslaatt' | 'godkjent' | 'paalegg_frafalt',
  iTide = true
) => {
  const { gjeldendeKrav: krav } = s.u().spor.forhold;
  const v = { resultat, grunnlag_varslet_i_tide: iTide };
  return svar(
    'forhold',
    krav!.id,
    v,
    regnUtSvar('forhold', v, { krav: krav!, paaberopelse: krav }, KJERNE.regler)
  );
};

/** Svaret på det gjeldende kravet i sporet, med resultatet kjernen regner ut. */
function svaretPaaKravet(s: Sak, spor: Kravspor, vurderinger: Data): Data {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const v = medFristen(medKravpostIder(vurderinger, krav));
  return svar(
    spor,
    krav.id,
    v,
    regnUtSvar(spor, v, { krav, paaberopelse: u.spor.forhold.gjeldendeKrav }, KJERNE.regler)
  );
}

const aksepten = (s: Sak, spor: Spor, svaret = s.u().spor[spor].sisteSvar!.id): Data => ({
  type: 'aksept',
  spor,
  svar: svaret,
  regelversjon: KJERNE.regler.versjon,
});

/** Brevet er sendt utenfor løsningen den `dag`. oktober og lagt til. */
const lagtTil = (kommando: Data, dag: number): Data => ({
  ...kommando,
  ...SOM_BREV,
  sendt: `2026-10-${String(dag).padStart(2, '0')}`,
  dokumentasjon: [randomUUID()],
});

/** Dagen går uten at noe i sporene endres. */
const enDagTil = (s: Sak) =>
  s.send('TE', { ...INNLEGGET, gjelder: s.u().journal.find((h) => h.art === 'dokument')!.id });

/**
 * Påberopelsen 2., vederlagskravet på 125 000 kr 3. og fristkravet 4. oktober. Byggherren avslår
 * forholdet 5. oktober.
 */
function medAvslag(): Sak {
  const s = sakMedKrav();
  s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
  return s;
}

/** Kravene i sporet: de som står, og de som er falt bort. */
const kravene = (s: Sak, spor: Spor): { staar: string[]; bortfalt: string[] } => {
  const u = s.u();
  return {
    staar: u.spor[spor].krav.map((k) => k.id),
    bortfalt: u.bortfalt[spor].krav.map((k) => k.id),
  };
};

const TREKKET: Data = { type: 'trekk', spor: 'forhold' };
const VARSELET: Data = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };

/** Byggherrens nye svar på forholdet, etter det forrige. */
const nyttSvar = (s: Sak, resultat: 'avslaatt' | 'godkjent' | 'paalegg_frafalt'): Data => ({
  type: 'revisjon',
  erstatter: s.u().spor.forhold.sisteSvar!.id,
  svar: svaretPaaForholdet(s, resultat),
});

/** Fristkravet bygger på et eget varsel, sendt før det. */
const medVarselet = () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  s.send('TE', FRISTKRAV);
  return s;
};

it('trekket som gjelder sporet, er det kravet falt bort ved, også når påberopelsen trekkes etterpå (OV-U144)', () => {
  const s = sakMedKrav();
  const trekkene = () =>
    (['vederlag', 'frist'] as const).map((spor) => trekketISporet(s.u(), spor)?.dokument ?? null);
  const trekk = (spor: Spor) => s.send('TE', { type: 'trekk', spor }).event_id;
  expect(trekkene()).toEqual([null, null]);
  const vederlaget = trekk('vederlag');
  expect(trekkene()).toEqual([vederlaget, null]);
  const paaberopelsen = trekk('forhold');
  expect(trekkene()).toEqual([vederlaget, paaberopelsen]);
});

it.each([
  ['byttet', '2026-09-25'],
  ['rettet', '2026-09-18'],
] as const)(
  'et trukket krav har det samme varselet som før trekket når varselet er %s (VS-U146 punkt 11)',
  (endringen, dato) => {
    const s = paaberopt();
    const a = dokument(s, '34.4', '2026-09-20', 'Graving');
    const b = dokument(s, '34.4', '2026-09-25', 'Graving');
    s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }]));
    s.send(
      'TE',
      endringen === 'byttet'
        ? { type: 'bytte_av_varsel', fra: a.varsel, til: [b] }
        : { type: 'retting_av_varseldato', varsel: a.varsel, til: dato }
    );
    const varslene = () => {
      const krav = slikDenVises(s.u()).spor.vederlag.gjeldendeKrav;
      return (krav ? kravposterI(krav) : []).flatMap((p) =>
        (p.varsler ?? []).map((v) => [v.id, v.henvisning.dato])
      );
    };
    const ventet = [[endringen === 'byttet' ? b.varsel : a.varsel, dato]];
    expect(varslene()).toEqual(ventet);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(varslene()).toEqual(ventet);
  }
);

describe('den avsluttede saken (VS-U146 punkt 20)', () => {
  const enNySak =
    'Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak. Dokumenter og innlegg kan fortsatt legges til i denne saken.';
  const avslutningene = [
    [
      'aksepten av avslaget',
      (s: Sak) => aksepten(s, 'forhold'),
      `Totalentreprenøren har godtatt avslaget på forholdet, så saken er avsluttet. ${enNySak}`,
    ],
    [
      'trekket av påberopelsen',
      () => TREKKET,
      `Totalentreprenøren har trukket påberopelsen, så saken er avsluttet. ${enNySak}`,
    ],
  ] as const;
  const kommandoene: [string, 'TE' | 'BH', (s: Sak) => Data][] = [
    ['en ny påberopelse', 'TE', () => PAABEROPELSE],
    ['et nytt vederlagskrav', 'TE', () => vederlagskravet(300000)],
    ['et nytt fristkrav', 'TE', () => FRISTKRAV],
    [
      'et nytt varsel',
      'TE',
      () => ({ ...VARSELET, varsler: [{ hjemmel: '34.4', arbeid: 'Graving' }] }),
    ],
    ['et trekk av påberopelsen', 'TE', () => TREKKET],
    ['et trekk av vederlagskravet', 'TE', () => ({ type: 'trekk', spor: 'vederlag' })],
    ['et nytt avslag', 'BH', (s) => nyttSvar(s, 'avslaatt')],
    ['en godkjenning av forholdet', 'BH', (s) => nyttSvar(s, 'godkjent')],
    ['et frafall av pålegget', 'BH', (s) => nyttSvar(s, 'paalegg_frafalt')],
    [
      'et svar på vederlagskravet',
      'BH',
      (s) => ({ type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] }),
    ],
  ];

  describe.each(avslutningene)('etter %s', (_navn, avslutningen, melding) => {
    it.each(kommandoene)('avvises %s, som ble godtatt før', (_hva, part, kommandoen) => {
      const s = medAvslag();
      const kommando = kommandoen(s);
      expect(s.avvist(part, kommando), 'før').toBeNull();
      s.send('TE', avslutningen(s));
      expect(s.avvisning(part, kommando)).toMatchObject({ regel: 'SAK_AVSLUTTET', melding });
    });

    it('godtas et dokument og et innlegg fra begge parter', () => {
      const s = medAvslag();
      s.send('TE', avslutningen(s));
      const gjelder = s.u().journal.find((h) => h.art === 'dokument')!.id;
      for (const part of ['TE', 'BH'] as const) {
        s.send(part, { ...INNLEGGET, gjelder });
        s.send(
          part,
          lagtTil({ type: 'registrert_brev', innhold: [{ avsender: part, art: 'annet' }] }, 5)
        );
      }
      const u = s.u();
      expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
      expect(avsluttetAvTe(u)).toBe(true);
    });

    it('tilbys byggherren bare dokumenter og innlegg', () => {
      const s = medAvslag();
      expect(handlinger(s.u(), 'BH'), 'før').toContain('revidere:forhold');
      s.send('TE', avslutningen(s));
      expect(handlinger(s.u(), 'BH').sort()).toEqual(['registrere_brev', 'sende_innlegg']);
    });

    it('sakslisten merker begge kravene som falt bort først når saken avsluttes (MM-U78)', () => {
      const s = medAvslag();
      const foer = sakslinjen(s.u());
      for (const spor of KRAVSPOR)
        expect(foer[spor], spor).toMatchObject({
          betegnelse: 'venter_paa_svar',
          kravet_staar: true,
        });
      s.send('TE', avslutningen(s));
      const etter = sakslinjen(s.u());
      expect(etter.avsluttet_av_te).toBe(true);
      for (const spor of KRAVSPOR)
        expect(etter[spor], spor).toMatchObject({ betegnelse: 'falt_bort', kravet_staar: false });
    });

    it('sakslisten skiller trukket fristkrav fra bortfalt vederlag (MM-U78)', () => {
      const s = medAvslag();
      s.send('TE', { type: 'trekk', spor: 'frist' });
      expect(sakslinjen(s.u()).frist.betegnelse).toBe('trukket');
      s.send('TE', avslutningen(s));
      const etter = sakslinjen(s.u());
      expect(etter.vederlag.betegnelse).toBe('falt_bort');
      expect(etter.frist.betegnelse).toBe('trukket');
    });

    it('faller kravene bort, og saken kan ikke tas med i en endringsordre', () => {
      const s = medAvslag();
      expect(kanInngaaIEo(s.u()), 'før').toBe(true);
      s.send('TE', avslutningen(s));
      for (const spor of KRAVSPOR)
        expect(kravene(s, spor)).toMatchObject({ staar: [], bortfalt: { length: 1 } });
      expect(kanInngaaIEo(s.u())).toBe(false);
    });
  });
});

describe('trekket av kravet i ett spor (VS-U146 punkt 20)', () => {
  it('SL-19: etter trekket av hele vederlagskravet sendes et nytt krav uten at forholdet påberopes på nytt', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(s.u().spor.vederlag.gjeldendeKrav).toBeNull();
    s.send('TE', vederlagskravet(250000));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.spor.vederlag.krav).toHaveLength(1);
    expect(u.spor.frist.krav, 'fristkravet står').toHaveLength(1);
  });
});

describe('aksepten av avslaget og endringsordren (OV-U150 punkt 1, 2 og 7)', () => {
  it('SL-15: er endringsordren sendt, avvises aksepten og kan bare legges til som dokumentasjon', () => {
    const s = medAvslag();
    inngaarIEndringsordre(s);
    enDagTil(s);
    expect(s.avvist('TE', aksepten(s, 'forhold'))).toBe('INNGAAR_I_ENDRINGSORDRE');
    const godtakelsen = { avsender: 'TE', art: 'godtakelse', spor: 'forhold' };
    s.send('TE', lagtTil({ type: 'registrert_brev', innhold: [godtakelsen] }, 6));
    const u = s.u();
    expect([u.forstaatt, u.forholdAvvist, avsluttetAvTe(u)]).toEqual([true, false, false]);
    expect(kravene(s, 'vederlag').staar).toHaveLength(1);
  });
});

describe('når saken er åpen (VS-U146 punkt 20)', () => {
  const varselet = VARSELET;
  const summen = (s: Sak) =>
    telling([{ sakId: 'KOE', lest: s.u().journal, u: s.u() }]).summenAvKravene;
  /** Om saken er åpen, om den kan tas med i en endringsordre, og kravene i summene. */
  const tilstanden = (s: Sak) => {
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    return { aapen: !avsluttetAvTe(u), iEo: kanInngaaIEo(u), summen: summen(s) };
  };
  const aapen = { aapen: true, iEo: true, summen: 0n };
  const avsluttet = { aapen: false, iEo: false, summen: 0n };

  it('SL-30: er avslaget ikke godtatt, holder påberopelsen saken åpen når kravene trekkes', () => {
    const s = medAvslag();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(tilstanden(s)).toEqual(aapen);
  });

  it('SL-32: et varsel sendt før aksepten holder ikke saken åpen', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', varselet);
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
    s.send('TE', aksepten(s, 'forhold'));
    expect(tilstanden(s)).toEqual(avsluttet);
  });

  it('SL-38: godkjenningen av en trukket påberopelse holder ikke saken åpen', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    });
    const krav = s.u().spor.forhold.gjeldendeKrav!;
    const v = { resultat: 'godkjent' };
    const godkjenningen = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
    s.send('BH', { type: 'brev', svar: [svar('forhold', krav.id, v, godkjenningen)] });
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(tilstanden(s)).toEqual(avsluttet);
  });
});

describe('trekket (OV-U123 punkt 3)', () => {
  it('SL-21: et trekk i en e-post er dokumentasjon, og påberopelsen står', () => {
    const s = sakMedKrav();
    enDagTil(s);
    const trekket = { avsender: 'TE', art: 'trekk', spor: 'forhold' };
    s.send('TE', lagtTil({ type: 'registrert_brev', innhold: [trekket] }, 5));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(paaberopelsenErTrukket(u)).toBe(false);
    expect(u.bortfall).toEqual({});
  });
});

describe('reglene for det som står, sammen med det som er falt bort', () => {
  it('etter trekket av fristkravet som svarte på en forespørsel, er det nok å sende et nytt krav (OV-U144 punkt 3)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'foresporsel',
      spor: 'frist',
      hjemmel: '33.6.2',
      gjelder: 'Forsinket levering av tegninger.',
    });
    s.send('TE', somSvar(s, FRISTKRAV));
    expect(s.u().spor.frist.foresporsler[0].svar, 'forutsetning').toBe(s.krav('frist'));
    s.send('TE', { type: 'trekk', spor: 'frist' });
    s.send('TE', FRISTKRAV);
    expect(s.u().spor.frist.krav).toHaveLength(1);
  });

  it('innsigelsen mot varselet etter punkt 33.4 står når bare fristkravet er trukket (VS-U96 punkt 6 og 7)', () => {
    const s = medVarselet();
    const forSent = {
      frist_varsel_ok: false,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      dager: 20,
    };
    s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'frist', forSent)] });
    const hjemlene = () => tidligereSvar(s.u()).map((x) => x.standpunkt.hjemmel);
    expect(hjemlene(), 'forutsetning').toEqual(['33.4']);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    s.send('TE', FRISTKRAV);
    expect(hjemlene()).toEqual(['33.4']);
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(hjemlene(), 'historikk også etter bortfall').toEqual(['33.4']);
    expect(s.u().spor.frist.gjeldendeKrav).toBeNull();
  });

  describe('innsigelsen mot varselet for en kravpost når bare vederlagskravet er trukket og sendt på nytt', () => {
    const regningsarbeid = {
      post: { oppgjoersform: 'regningsarbeid' },
      varselet: { hjemmel: '34.4', arbeid: 'Graving' },
      vurdering: { aksepterer: true, varslet_i_tide: false },
    };
    const enhetspriser = {
      post: { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
      varselet: { hjemmel: '34.3.3', arbeid: 'Graving' },
      vurdering: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
    };
    const kravet = (post: Data, varsel?: Data): Data => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            betegnelse: 'P1',
            beskrivelse: 'Graving',
            ...post,
            ...(varsel
              ? {
                  varsler: [
                    {
                      hjemmel: post.oppgjoersform === 'regningsarbeid' ? '34.4' : '34.3.3',
                      ...varsel,
                    },
                  ],
                }
              : {}),
          },
        ],
      },
    });
    const varselMed = (s: Sak, x: Data) => {
      s.send('TE', { type: 'send_varsel', varsler: [x] });
      return s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    };
    const mot = (s: Sak) => {
      const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id;
      return tidligereSvar(s.u())
        .filter((x) => x.standpunkt.gjelder === post)
        .map((x) => ({
          hjemmel: x.standpunkt.hjemmel,
          gjelder: x.standpunkt.gjelder,
          dokument: x.dokument,
          varsler: x.varsler,
        }));
    };
    /** Kravet med P1, som viser til varselet, og innsigelsen mot det. */
    const medInnsigelsen = ({ post, varselet, vurdering }: typeof regningsarbeid) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const varsel = varselMed(s, varselet);
      s.send('TE', kravet(post, { varsel }));
      const vurderinger = { kravposter: [{ gjelder: 'P1', ...vurdering }] };
      s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', vurderinger)] });
      const [innsigelsen] = mot(s);
      expect(innsigelsen?.hjemmel, 'forutsetning').toBe(varselet.hjemmel);
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      return { s, varsel, innsigelsen, id: innsigelsen.gjelder };
    };

    it.each([
      ['34.4', regningsarbeid],
      ['34.3.3', enhetspriser],
    ])(
      'IV-31, punkt %s: historikken bevares når posten viser til det samme varselet, også i en ny versjon',
      (_h, x) => {
        const { s, varsel, innsigelsen, id } = medInnsigelsen(x);
        s.send('TE', kravet({ ...x.post, id }, { varsel }));
        const { hjemmel, dokument } = innsigelsen;
        expect(mot(s)).toMatchObject([{ hjemmel, dokument }]);
        s.send('TE', kravet({ ...x.post, id, beskrivelse: 'Graving ved porten' }, { varsel }));
        expect(mot(s), 'ny versjon').toMatchObject([{ hjemmel, dokument }]);
      }
    );

    it.each([
      ['34.4', regningsarbeid],
      ['34.3.3', enhetspriser],
    ])(
      'IV-32, SL-49, punkt %s: det opprinnelige svaret bevares når kravet selv er varselet',
      (_h, x) => {
        const { s, id, varsel } = medInnsigelsen(x);
        s.send('TE', kravet({ ...x.post, id }, { kravet: true }));
        expect(mot(s)).toMatchObject([{ varsler: [{ varsel }] }]);
      }
    );

    it('SL-49: det opprinnelige svaret bevares når posten viser til et annet varsel', () => {
      const { s, id, varsel } = medInnsigelsen(regningsarbeid);
      const nytt = varselMed(s, regningsarbeid.varselet);
      s.send('TE', kravet({ ...regningsarbeid.post, id }, { varsel: nytt }));
      expect(mot(s)).toMatchObject([{ varsler: [{ varsel }] }]);
    });
  });
});

describe('visningen av det som er falt bort (OV-U144)', () => {
  it('et trukket fristkrav vises som trukket når varselet etter punkt 33.4 står, til et nytt krav er sendt (KA-U51 punkt 2)', () => {
    const s = medVarselet();
    expect(s.u().spor.frist.varsler['33.4'], 'forutsetning').toBeDefined();
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const u = s.u();
    expect(u.spor.frist.varsler['33.4'], 'varselet står').toBeDefined();
    expect(erTrukket(u, 'frist')).toBe(true);
    expect(visning(u, KJERNE.regler).spor.frist.betegnelse).toBe('trukket');
    expect(varseletStaar(u, 'frist'), 'teller ikke som varslet uten krav (MM-U38)').toBe(false);
    expect(slikDenVises(u).spor.frist.varsler['33.4']).toBeDefined();
    s.send('TE', FRISTKRAV);
    expect(visning(s.u(), KJERNE.regler).spor.frist.betegnelse).toBe('venter_paa_svar');
  });

  it('et trukket krav er ikke fulgt opp av det neste, også når det neste er trukket (OV-U144 punkt 3)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const krev = (kommando: Data) => {
      s.send('TE', kommando);
      return s.u().spor.frist.gjeldendeKrav!.dokument;
    };
    const nyttKrav = FRISTKRAV;
    const foerste = krev(FRISTKRAV);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const andre = krev(nyttKrav);
    const tredje = krev(nyttKrav);
    s.send('TE', { type: 'trekk', spor: 'frist' });
    const oppdatertI = (id: string) =>
      brevtraaden(s.u())
        .get(id)!
        .find((d) => d.art === 'krav')!.oppdatertI;
    expect([oppdatertI(foerste), oppdatertI(andre)]).toEqual([null, tredje]);
  });

  it('svaret leses med påberopelsen det gjaldt, så et trekk gir ikke etiketten om at regelen er endret (MM-U50)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt', false)] });
    const etiketter = () => visning(s.u(), KJERNE.regler).spor.forhold.etiketter;
    expect(etiketter(), 'kontrollsak').not.toContain('regel_endret_etter_brevet');
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(etiketter()).not.toContain('regel_endret_etter_brevet');
  });
});

describe('forespørselen i den avsluttede saken', () => {
  it('forespørselen etter punkt 33.6.2 faller bort med påberopelsen', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'foresporsel',
      spor: 'frist',
      hjemmel: '33.6.2',
      gjelder: 'Forsinket levering av tegninger.',
    });
    s.send('TE', TREKKET);
    const u = s.u();
    expect([u.spor.frist.foresporsler.length, u.bortfalt.frist.foresporsler.length]).toEqual([
      0, 1,
    ]);
  });
});

describe('et nytt krav leses uten det som er falt bort (OV-U144 punkt 3)', () => {
  const trekket = { type: 'trekk', spor: 'vederlag' };
  const forstaatt = (s: Sak) => expect(s.u().begrensninger).toEqual([]);
  const saerskilt = (rest: Data = {}): Data => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          beskrivelse: 'Nedsatt produktivitet',
          saerskilt: 'produktivitet',
          oppgjoersform: 'tilbud',
          beloep: 40000,
          varsler: [{ hjemmel: '34.1.3', kravet: true, ...rest }],
        },
      ],
    },
  });

  it('etter trekket kan byggherren svare på varselet for seg frem til et nytt fristkrav bygger på det (VS-U163 punkt 2)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const varsel = s.u().spor.frist.varsler['33.4']!.id;
    const svaret = {
      type: 'brev',
      svar: [svar('frist', varsel, { varslet_i_tide: false }, {}, null)],
    };
    s.send('TE', FRISTKRAV);
    expect(s.avvist('BH', svaret)).toBe('KRAVET_BYGGER_PAA_VARSELET');
    s.send('TE', { type: 'trekk', spor: 'frist' });
    s.send('BH', svaret);
    s.send('TE', FRISTKRAV);
    expect(s.avvist('BH', svaret)).toBe('KRAVET_BYGGER_PAA_VARSELET');
    forstaatt(s);
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
  });

  it('datoen for når utgiftene ble kjent, står i det første kravet som ikke er falt bort (VS-U86 punkt 14)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', saerskilt());
    s.send('TE', trekket);
    const nytt = saerskilt({ klar_over_utgiftene: '2026-09-28' });
    expect(s.avvist('TE', nytt)).toBeNull();
    s.send('TE', nytt);
    forstaatt(s);
    expect(s.u().kunnskapsdatoer.at(-1)?.dato).toBe('2026-09-28');
  });
});

describe('svaret er subsidiært når påberopelsen det ble regnet mot, er falt bort (GR-U34 punkt 12 og 14, #3450)', () => {
  const besvar = (s: Sak, resultat: 'avslaatt' | 'godkjent', iTide = true) =>
    s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, resultat, iTide)] });

  it.each([
    ['avslaatt', 'godkjent', []],
    [null, 'avslaatt', ['avslaatt']],
  ] as const)(
    'svarer byggherren på forholdet etter svaret på kravet, følger svaret det også mens en ny versjon venter på svar (GR-U34 punkt 12): %s, så %s',
    (foerst, etterpaa, ventet) => {
      const s = sakMedKrav();
      if (foerst) besvar(s, foerst);
      s.send('BH', { type: 'brev', svar: [svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0])] });
      const erstatter = s.u().spor.forhold.gjeldendeSvar?.id;
      if (erstatter)
        s.send('BH', { type: 'revisjon', erstatter, svar: svaretPaaForholdet(s, etterpaa) });
      else besvar(s, etterpaa);
      s.send('TE', PAABEROPELSE);
      expect(s.u().spor.vederlag.subsidiaer).toEqual(ventet);
    }
  );

  it('et krav uten svar er ikke subsidiært til svaret på en tidligere versjon av den nye påberopelsen (GR-U34 punkt 14)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    besvar(s, 'avslaatt');
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskravet(50000));
    expect(s.u().spor.vederlag.subsidiaer).toEqual([]);
  });

  it.each([
    ['er godkjent', true],
    ['venter på svar', false],
  ])(
    'et nytt krav trukket uten svar er ikke subsidiært etter svaret på et krav trukket før det, når den nye påberopelsen %s',
    (_navn, godkjent) => {
      const s = sakMedKrav();
      const svarene = [
        svaretPaaForholdet(s, 'avslaatt'),
        svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0]),
      ];
      s.send('BH', { type: 'brev', svar: svarene });
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(s.u().bortfalt.vederlag.subsidiaer, 'kontrollsak').toEqual(['avslaatt']);
      s.send('TE', PAABEROPELSE);
      if (godkjent) besvar(s, 'godkjent');
      s.send('TE', vederlagskravet(300000));
      s.send('TE', { type: 'trekk', spor: 'vederlag' });
      expect(s.u().bortfalt.vederlag.krav, 'forutsetning').toHaveLength(2);
      expect(s.u().bortfalt.vederlag.subsidiaer).toEqual([]);
    }
  );

  it.each([
    ['avslaatt', ['avslaatt']],
    ['godkjent', []],
  ] as const)(
    'svaret på kravet følger svaret på påberopelsen (%s) også når totalentreprenøren har trukket den, så begge er falt bort',
    (resultat, ventet) => {
      const s = sakMedKrav();
      const svarene = [
        svaretPaaForholdet(s, resultat),
        svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0]),
      ];
      s.send('BH', { type: 'brev', svar: svarene });
      s.send('TE', { type: 'trekk', spor: 'forhold' });
      expect(s.u().bortfalt.vederlag.subsidiaer).toEqual(ventet);
    }
  );

  it('et trukket krav følger ikke svaret på påberopelsen sendt senere samme dag', () => {
    const s = sakMedKrav();
    const svarene = [
      svaretPaaForholdet(s, 'avslaatt'),
      svaretPaaKravet(s, 'vederlag', VEDERLAG_DELVIS[0]),
    ];
    s.send('BH', { type: 'brev', svar: svarene });
    s.send('TE', { type: 'trekk', spor: 'vederlag' }, true);
    const trekket = dagenTil(s);
    s.send('TE', PAABEROPELSE);
    expect(dagenTil(s), 'forutsetning').toBe(trekket);
    besvar(s, 'godkjent');
    expect(s.u().bortfalt.vederlag.subsidiaer).toEqual(['avslaatt']);
  });
});
