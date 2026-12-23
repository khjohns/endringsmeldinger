/**
 * Vederlagskravet trekkes for seg og sendes på nytt med det samme varselet etter § 34.3.3 eller § 34.4:
 * byggherren har de samme innsigelsene mot varslene som før trekket (IV-31, VS-U96 punkt 6 og 7, #3324).
 */

import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innsigelseneFoer, innsigelserUtenKravpost } from '../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  INNLEGGET,
  KLAR_OVER,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  utenFelt,
  vederlagssvar,
} from './brevsak.ts';
import { type Hendelse, innsigelseneEtterVedtakene } from './innsigelsesfasit.ts';

type Sak = ReturnType<typeof sak>;
type Hjemmel = '34.3.3' | '34.4';
type Standpunkt = 'for sent' | 'i tide' | 'ikke nevnt';

const HJEMLER: readonly Hjemmel[] = ['34.3.3', '34.4'];
const OPPGJOERET: Record<Hjemmel, Data> = {
  '34.3.3': { oppgjoersform: 'enhetspriser', justert: true },
  '34.4': { oppgjoersform: 'regningsarbeid' },
};

/** Oppgjørsformen for en kravpost, også en som ikke trenger varsel. */
const oppgjoeret = (hjemmel: Hjemmel | null): Data =>
  hjemmel ? OPPGJOERET[hjemmel] : { oppgjoersform: 'tilbud', beloep: 1000 };

interface Post {
  id?: string;
  /** Varselet valgt i denne versjonen, eller `undefined` når versjonen ikke sier noe om det. */
  varsel?: string;
  /** Versjonen sier at kravet er varselet. */
  kravetErVarselet?: boolean;
  /** Oppgjørsformen når den ikke følger bestemmelsen testen prøver, og `null` for fast sum. */
  hjemmel?: Hjemmel | null;
}

/** Saken med påberopelsen og `antall` varsler om hvert sitt arbeid. */
function medVarsler(hjemmel: Hjemmel, antall = 1) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  for (let i = 0; i < antall; i++)
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: `Arbeid ${i + 1}` }] });
  return { s, varsler: s.u().spor.vederlag.kravpostvarsler.map((v) => v.id) };
}

const kravet = (hjemmel: Hjemmel, poster: readonly Post[], trekker: string[] = []): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    ...(trekker.length ? { trekker } : {}),
    kravposter: poster.map(({ id, varsel, kravetErVarselet, hjemmel: egen }, i) => ({
      ...(id ? { id } : {}),
      beskrivelse: `Arbeid ${i + 1}`,
      ...oppgjoeret(egen === undefined ? hjemmel : egen),
      ...(varsel ? { varsel: { art: 'gitt', varsel } } : {}),
      ...(kravetErVarselet ? { varsel: { art: 'kravet' } } : {}),
    })),
  },
});

/** Påberopelsen av et forhold som krever varsel etter § 34.1.2. */
const SVIKT = {
  type: 'krav',
  spor: 'forhold',
  innhold: { hovedkategori: 'svikt', underkategori: 'prosjektering', ...KLAR_OVER },
  utdypning: 'Tegningene er endret.',
};

const TREKKET = { type: 'trekk', spor: 'vederlag' };

/** Brevet er sendt utenfor løsningen den `dag` og lagt til. */
const lagtTil = (kommando: Data, dag: string): Data => ({
  ...kommando,
  ...SOM_BREV,
  sendt: dag,
  dokumentasjon: [randomUUID()],
});

/** Et svar lagt til har ingen tekst fra løsningen. */
const utenUtdypning = (brev: Data): Data => ({
  ...brev,
  svar: (brev.svar as Data[]).map((x) => utenFelt(x, 'utdypning')),
});

/** En dag går uten at noe i sporet endres. */
const innlegget = (s: Sak): Data => ({
  ...INNLEGGET,
  gjelder: s.u().journal.find((h) => h.art === 'dokument')!.id,
});

const gjeldende = (s: Sak) => s.u().spor.vederlag.gjeldendeKrav!;
const idene = (s: Sak) => kravposterI(gjeldende(s)).map((p) => p.id);

const iTide = (x: Standpunkt) => (x === 'ikke nevnt' ? {} : { varslet_i_tide: x === 'i tide' });

/** Svaret på det gjeldende vederlagskravet, eller på `krav`, med ett standpunkt per kravpost. */
function svaretPaaKravet(s: Sak, standpunkter: readonly Standpunkt[], krav = gjeldende(s)): Data {
  const v = {
    kravposter: kravposterI(krav).map((p, i) => ({
      gjelder: p.id,
      aksepterer: true,
      ...(p.oppgjoersform === 'enhetspriser' ? { godtar_justering: true } : {}),
      ...(p.oppgjoersform === 'tilbud' ? { vurdering: 'godkjent' } : iTide(standpunkter[i])),
    })),
  };
  const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
  return {
    type: 'brev',
    svar: [
      svar(
        'vederlag',
        krav.id,
        v,
        regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler)
      ),
    ],
  };
}

const svaretPaaVarselet = (
  hjemmel: Hjemmel,
  varsel: string,
  x: Exclude<Standpunkt, 'ikke nevnt'>
): Data => ({
  type: 'brev',
  svar: [
    svar(
      'vederlag',
      varsel,
      { ...iTide(x), ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}) },
      {},
      null
    ),
  ],
});

/** Brevet innsigelsen mot varselet for hver kravpost står i, eller `null` uten en innsigelse. */
const innsigelsene = (s: Sak): (string | null)[] => {
  const alle = innsigelseneFoer(sakenNaa(s.u()), 'vederlag');
  return idene(s).map((id) => alle.find((i) => i.gjelder === id)?.dokument ?? null);
};

describe.each(HJEMLER)('innsigelsen mot varselet etter § %s', (hjemmel) => {
  it('i svaret bare på varselet står når kravet kommer i ny versjon uten at varselet velges på nytt (VS-U96 punkt 23 og 34)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const brev = s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent')).event_id;
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(innsigelsene(s), 'forutsetning').toEqual([brev]);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }]));
    expect(innsigelsene(s)).toEqual([brev]);
  });

  it('i svaret bare på varselet følger ikke med når posten retter valget til et annet varsel (IV-25)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'));
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(innsigelsene(s)).toEqual([null]);
  });

  it('kommer ikke tilbake etter et trekk når byggherren har gitt den opp, heller ikke i en ny versjon (VS-U96 punkt 10)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'));
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['i tide']));
    expect(innsigelsene(s), 'forutsetning').toEqual([null]);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }]));
    expect(innsigelsene(s)).toEqual([null]);
  });

  it('er gitt opp i det siste av to svar samme dag, også etter et trekk (OV-U104)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'), true);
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
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]), true);
    const foerste = gjeldende(s);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    const dagen = sakenPaaDagen(s.u(), s.journal.at(-1)!.tidsstempel.slice(0, 10));
    const mot = (krav: string) =>
      innsigelseneFoer(dagen, 'vederlag', krav).some((i) => i.gjelder === idene(s)[0]);
    expect([mot(foerste.id), mot(gjeldende(s).id)]).toEqual([true, false]);
  });

  it('står når den siste versjonen før trekket viste til et annet varsel, og det nye kravet viser til det første (VS-U96 punkt 7)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const brev = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(innsigelsene(s)).toEqual([brev]);
  });

  it('viser til brevet som ble sendt først, også når det ble lagt til sist (VS-U96 punkt 6)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const post = { varsel: varsler[0] };
    s.send('TE', kravet(hjemmel, [post, post]));
    const dag = s.journal.at(-1)!.tidsstempel.slice(0, 10);
    const eldre = svaretPaaKravet(s, ['ikke nevnt', 'for sent']);
    s.send('TE', innlegget(s));
    s.send('BH', svaretPaaKravet(s, ['for sent', 'ikke nevnt']));
    const brev = s.send('BH', lagtTil(utenUtdypning(eldre), dag)).event_id;
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [post, post]));
    expect(innsigelsene(s)).toEqual([brev, brev]);
  });

  describe('ett varsel gjelder graving (P1) og spunting (P2), og byggherren gjorde innsigelse bare for gravingen (VS-U132)', () => {
    /** Vederlagskravet er trukket. `p1` og `p2` er kravpostene i det, og `ny` en ny kravpost. */
    function trukket(rekkefoelge: readonly Standpunkt[] = ['for sent', 'ikke nevnt']) {
      const { s, varsler } = medVarsler(hjemmel, 2);
      const [varsel, annet] = varsler;
      s.send('TE', kravet(hjemmel, [{ varsel }, { varsel }]));
      const brev = s.send('BH', svaretPaaKravet(s, rekkefoelge)).event_id;
      const [p1, p2] = idene(s).map((id) => ({ id, varsel }));
      s.send('TE', TREKKET);
      return { s, brev, p1, p2, ny: { varsel }, annet };
    }
    const sendt = (s: Sak, poster: Post[]) => {
      s.send('TE', kravet(hjemmel, poster));
      return innsigelsene(s);
    };
    /** Kravpostene i det gjeldende kravet i en ny versjon, uten å velge varselet på nytt. */
    const videre = (s: Sak): Post[] => idene(s).map((id) => ({ id }));

    it('IV-34: tas begge med igjen, står den mot P1, og ikke mot P2 eller en ny kravpost', () => {
      const { s, brev, p1, p2, ny } = trukket();
      expect(sendt(s, [p1, p2, ny])).toEqual([brev, null, null]);
      expect(kravposterI(gjeldende(s)).map((p) => p.betegnelse)).toEqual(['P1', 'P2', 'P3']);
    });

    it('IV-35: sendes bare spuntingen, som ny kravpost, står den mot den', () => {
      const { s, brev, ny } = trukket();
      expect(sendt(s, [ny])).toEqual([brev]);
    });

    it('IV-36, IV-40: tas bare P2 med igjen, står den ikke mot P2', () => {
      const { s, p2 } = trukket();
      expect(sendt(s, [p2])).toEqual([null]);
    });

    it('IV-37, IV-38: den står mot den nye kravposten til P1 tas med igjen', () => {
      const { s, brev, p1, p2, ny } = trukket();
      expect(sendt(s, [p2, ny])).toEqual([null, brev]);
      expect(sendt(s, [...videre(s), p1])).toEqual([null, null, brev]);
    });

    it('IV-39: viser P1 til et annet varsel, står den verken mot P1 eller P2', () => {
      const { s, p1, p2, annet } = trukket();
      expect(sendt(s, [{ ...p1, varsel: annet }, p2])).toEqual([null, null]);
    });

    it('IV-41, IV-45: gir byggherren den opp mot den nye kravposten, står den heller ikke mot P1 etterpå', () => {
      const { s, brev, p1, ny } = trukket();
      expect(sendt(s, [ny]), 'forutsetning').toEqual([brev]);
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      expect(innsigelsene(s)).toEqual([null]);
      expect(sendt(s, [...videre(s), p1])).toEqual([null, null]);
    });

    it('gir byggherren den opp mot bare én av to nye kravposter, står den mot P1 når den tas med igjen', () => {
      const { s, brev, p1, ny } = trukket();
      expect(sendt(s, [ny, ny]), 'forutsetning').toEqual([brev, brev]);
      s.send('BH', svaretPaaKravet(s, ['i tide', 'for sent']));
      expect(sendt(s, [...videre(s), p1])).toEqual([null, brev, brev]);
    });

    it('IV-44: er begge nye kravposter, står den mot begge, uansett rekkefølge', () => {
      const v: Standpunkt[] = ['for sent', hjemmel === '34.4' ? 'ikke nevnt' : 'i tide'];
      for (const rekkefoelge of [v, [v[1], v[0]]]) {
        const { s, brev, ny } = trukket(rekkefoelge);
        expect(sendt(s, [ny, ny])).toEqual([brev, brev]);
      }
    });

    it('IV-38: tas P1 med igjen etter enda et trekk, står den mot P1, og ikke lenger mot den nye kravposten', () => {
      const { s, brev, p1, p2, ny } = trukket();
      expect(sendt(s, [p2, ny])).toEqual([null, brev]);
      const p3 = { id: idene(s)[1], varsel: ny.varsel };
      s.send('TE', TREKKET);
      expect(sendt(s, [p3, p1, p2])).toEqual([null, brev, null]);
    });

    it('tas bare den nye kravposten med igjen etter enda et trekk, står den mot den', () => {
      const { s, brev, p2, ny } = trukket();
      expect(sendt(s, [p2, ny])).toEqual([null, brev]);
      const p3 = { id: idene(s)[1], varsel: ny.varsel };
      s.send('TE', TREKKET);
      expect(sendt(s, [p3, ny])).toEqual([brev, brev]);
    });

    it('trekkes P1 for seg før kravet, følger den P1 når den tas med igjen, og står ellers mot en ny kravpost', () => {
      for (const medP1 of [true, false]) {
        const { s, varsler } = medVarsler(hjemmel);
        const [varsel] = varsler;
        s.send('TE', kravet(hjemmel, [{ varsel }, { varsel }]));
        const brev = s.send('BH', svaretPaaKravet(s, ['for sent', 'ikke nevnt'])).event_id;
        const [p1, p2] = idene(s);
        s.send('TE', kravet(hjemmel, [{ id: p2 }], [p1]));
        s.send('TE', TREKKET);
        if (medP1)
          expect(sendt(s, [{ id: p2, varsel }, { id: p1, varsel }, { varsel }])).toEqual([
            null,
            brev,
            null,
          ]);
        else expect(sendt(s, [{ id: p2, varsel }, { varsel }])).toEqual([null, brev]);
      }
    });

    it('er den gitt opp for P1, og P1 trekkes for seg før kravet, kommer den ikke tilbake (VS-U96 punkt 12)', () => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      s.send('TE', kravet(hjemmel, [{ varsel }, { varsel }]));
      s.send('BH', svaretPaaKravet(s, ['for sent', 'ikke nevnt']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }, { id: idene(s)[1] }]));
      s.send('BH', svaretPaaKravet(s, ['i tide', 'ikke nevnt']));
      const [p1, p2] = idene(s);
      s.send('TE', kravet(hjemmel, [{ id: p2 }], [p1]));
      s.send('TE', TREKKET);
      expect(sendt(s, [{ id: p1, varsel }, { varsel }])).toEqual([null, null]);
    });

    it('er den gitt opp mellom to trekk, kommer den ikke tilbake (VS-U96 punkt 12)', () => {
      const { s, p1, ny } = trukket();
      sendt(s, [p1]);
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      s.send('TE', TREKKET);
      expect(sendt(s, [p1, ny])).toEqual([null, null]);
    });

    it('en kravpost med fast sum i det trukne kravet er ikke ny når den tas med igjen og viser til varselet (IV-36)', () => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      s.send('TE', kravet(hjemmel, [{ varsel }, { hjemmel: null }]));
      s.send('BH', svaretPaaKravet(s, ['for sent', 'ikke nevnt']));
      const [p1, p2] = idene(s);
      s.send('TE', kravet(hjemmel, [{ id: p1 }], [p2]));
      s.send('TE', TREKKET);
      expect(sendt(s, [{ id: p2, varsel }])).toEqual([null]);
    });

    it('IV-45: er den gitt opp mot den nye kravposten, og den trekkes for seg før kravet, står den ikke mot P1', () => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      s.send('TE', kravet(hjemmel, [{ varsel }, { hjemmel: null }]));
      s.send('BH', svaretPaaKravet(s, ['for sent', 'ikke nevnt']));
      const [p1, p2] = idene(s);
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [{ varsel }, { id: p2, hjemmel: null }]));
      s.send('BH', svaretPaaKravet(s, ['i tide', 'ikke nevnt']));
      s.send('TE', kravet(hjemmel, [{ id: p2, hjemmel: null }], [idene(s)[0]]));
      s.send('TE', TREKKET);
      expect(sendt(s, [{ id: p1, varsel }])).toEqual([null]);
    });
  });

  describe('sto den i svaret bare på varselet, og byggherren tar stilling per kravpost', () => {
    const foerst = () => {
      const { s, varsler } = medVarsler(hjemmel);
      const [varsel] = varsler;
      const brev = s.send('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent')).event_id;
      return { s, varsel, brev };
    };

    it('er den gitt opp for bare én av kravpostene, står den mot en ny kravpost etter et trekk (IV-43, VS-U96 punkt 34)', () => {
      const { s, varsel, brev } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }, { varsel }]));
      s.send('BH', svaretPaaKravet(s, ['for sent', 'i tide']));
      const [p1, p2] = idene(s).map((id) => ({ id, varsel }));
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [p1, { varsel }]));
      expect(innsigelsene(s)).toEqual([brev, brev]);
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }, { id: idene(s)[1] }, p2]));
      expect(innsigelsene(s)).toEqual([brev, brev, null]);
    });

    it('er den gitt opp for alle kravpostene, står den ikke mot en ny kravpost, heller ikke uten et trekk (VS-U96 punkt 10 og 33)', () => {
      const { s, varsel } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }, { varsel }]));
      expect(innsigelsene(s)).toEqual([null, null]);
    });

    it('er den gitt opp for en ny kravpost, står den fortsatt mot P1, som ikke er tatt med (VS-U96 punkt 12 og 34)', () => {
      const { s, varsel, brev } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      const p1 = { id: idene(s)[0], varsel };
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }, p1]));
      expect(innsigelsene(s)).toEqual([null, brev]);
    });
  });

  it('IV-43: sto den i svaret bare på varselet, står den mot hver kravpost som viser til det', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const [varsel] = varsler;
    const brev = s.send('BH', svaretPaaVarselet(hjemmel, varsel, 'for sent')).event_id;
    s.send('TE', kravet(hjemmel, [{ varsel }, { varsel }]));
    const [p1, p2] = idene(s).map((id) => ({ id, varsel }));
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [p1, p2, { varsel }]));
    expect(innsigelsene(s)).toEqual([brev, brev, brev]);
  });
});

it('står mot kravpostene etter § 34.3.3 også når P1 er blitt regningsarbeid før trekket (VS-U132, IV-29)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const [varsel] = varsler;
  s.send('TE', kravet('34.3.3', [{ varsel }, { varsel }]));
  const [p1, p2] = idene(s);
  s.send('TE', kravet('34.3.3', [{ id: p1, hjemmel: '34.4', kravetErVarselet: true }, { id: p2 }]));
  const brev = s.send('BH', svaretPaaKravet(s, ['for sent', 'for sent'])).event_id;
  s.send('TE', TREKKET);
  s.send('TE', kravet('34.3.3', [{ varsel }, { id: p1, varsel }]));
  const alle = innsigelseneFoer(sakenNaa(s.u()), 'vederlag').map((x) => [x.gjelder, x.hjemmel]);
  expect(innsigelsene(s)).toEqual([brev, null]);
  expect(alle).toEqual([[idene(s)[0], '34.3.3']]);
});

it('et svar om et annet varsel og en annen bestemmelse er ikke en gjentakelse for den nye kravposten (IV-29, IV-38)', () => {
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
  const motP2 = innsigelseneFoer(sakenNaa(s.u()), 'vederlag').filter(
    (x) => x.gjelder === idene(s)[0] && x.hjemmel === '34.3.3'
  );
  expect(motP2).toEqual([]);
});

it('IV-42: «i tide» etter § 34.3.3 følger P2 når den tas med igjen (VS-U132, VS-U96 punkt 8)', () => {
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

it('innsigelsen etter § 34.3.3 som er gitt opp i svaret bare på varselet etter trekket, kommer ikke tilbake i en ny versjon (VS-U96 punkt 10)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const post = { varsel: varsler[0] };
  s.send('TE', kravet('34.3.3', [post]));
  s.send('BH', svaretPaaKravet(s, ['for sent']));
  s.send('TE', TREKKET);
  s.send('TE', kravet('34.3.3', [post]));
  expect(innsigelsene(s), 'forutsetning').not.toEqual([null]);
  s.send('BH', svaretPaaVarselet('34.3.3', varsler[0], 'i tide'));
  expect(innsigelsene(s), 'forutsetning').toEqual([null]);
  s.send('TE', kravet('34.3.3', [{ id: idene(s)[0] }]));
  expect(innsigelsene(s)).toEqual([null]);
});

it('innsigelsen etter § 33.4 er gitt opp i det siste av to svar samme dag, også når fristkravet trekkes og sendes på nytt (OV-U104)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const varsel = s.u().spor.frist.varsler['33.4']!.id;
  const fristkravet = utenFelt(FRISTKRAV, 'varsel');
  s.send('TE', fristkravet);
  const staar = () => innsigelseneFoer(sakenNaa(s.u()), 'frist').map((i) => i.hjemmel);
  const paaVarselet = svar('frist', varsel, { varslet_i_tide: false }, {}, null);
  s.send('BH', { type: 'brev', svar: [paaVarselet] }, true);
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
  'innsigelsen mot varselet etter § %s som er gitt opp i svaret på et krav uten kravposter, kommer ikke tilbake når kravet trekkes og sendes på nytt (VS-U96 punkt 10)',
  (hjemmel) => {
    const s = sak();
    const staar = () => innsigelseneFoer(sakenNaa(s.u()), 'vederlag').map((i) => i.hjemmel);
    const krav = {
      type: 'krav',
      spor: 'vederlag',
      innhold: { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } },
    };
    s.send('TE', SVIKT);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    const varsel = s.u().spor.vederlag.varsler[hjemmel]!.id;
    const paaVarselet = svar('vederlag', varsel, { varslet_i_tide: false }, {}, null);
    s.send('BH', { type: 'brev', svar: [paaVarselet] });
    s.send('TE', krav);
    expect(staar(), 'forutsetning').toEqual([hjemmel]);
    const vurderinger = {
      hovedkrav_varslet_i_tide: true,
      produktivitet_vurdering: 'godkjent',
      produktivitet_aksepterer: true,
      produktivitet_varslet_i_tide: true,
    };
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, {}, vurderinger)] });
    expect(staar(), 'forutsetning').toEqual([]);
    s.send('TE', TREKKET);
    expect(staar(), 'etter trekket').toEqual([]);
    s.send('TE', krav);
    expect(staar(), 'etter kravet på nytt').toEqual([]);
  }
);

it.each(HJEMLER)(
  'innsigelsen etter § %s står i lesningen av saken på en dag før kravet ble trukket (OV-U98, OV-U144 punkt 4)',
  (hjemmel) => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const [post] = idene(s);
    const rad = s.send('BH', svaretPaaKravet(s, ['for sent']));
    const paaDagen = () =>
      innsigelseneFoer(sakenPaaDagen(s.u(), rad.tidsstempel.slice(0, 10)), 'vederlag');
    const innsigelsen = [{ gjelder: post, hjemmel, dokument: rad.event_id }];
    expect(paaDagen(), 'forutsetning').toEqual(innsigelsen);
    s.send('TE', TREKKET);
    expect(paaDagen()).toEqual(innsigelsen);
  }
);

/**
 * Tilfeldige forløp med ett varsel etter § 34.1.2 og § 34.1.3 og to etter § 34.3.3 og § 34.4. Etter hvert
 * steg sammenlignes innsigelsene nå, og slik de sto hver dag i forløpet, med fasiten fra vedtakene
 * (`innsigelsesfasit.ts`). Lokalt kjøres flere med `KOE_FORLOEP=300 KOE_FORLOEP_FRA=1000`.
 */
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

  const lesningene = ['nå', 'på en dag før et trekk', 'på en annen dag'] as const;
  const bestemmelsene = ['34.1.2', '34.1.3', '34.3.3', '34.4'] as const;
  type Klasse = `§ ${(typeof bestemmelsene)[number]} ${(typeof lesningene)[number]}`;
  type Utfall =
    | 'innsigelsen mangler'
    | 'innsigelsen står uten grunn'
    | 'feil brev'
    | 'byggherren må ta stilling, og innsigelsen står'
    | 'byggherren må ta stilling, og kjernen sier ingenting';
  /** Det første avviket i hvert forløp, for hver bestemmelse, lesning og utfall. */
  const avvikene = new Map<`${Klasse}: ${Utfall}`, string[]>();
  const proevd = new Set<string>();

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
    const [hovedvarsel, saerskilt] = fellesbestemmelsene.map((hjemmel) => {
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
      return s.u().spor.vederlag.varsler[hjemmel]!.id;
    });
    const fellesvarsel: Record<Felles, string> = { '34.1.2': hovedvarsel, '34.1.3': saerskilt };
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
      const alle = [...varslene.map((v) => v.varsel), ...Object.values(fellesvarsel)];
      const i = alle.indexOf(id);
      return i < 0 ? `P${[...kjente.keys()].indexOf(id) + 1}` : `V${i + 1}`;
    };
    const kaltPost = (q: Post) =>
      `${kalt(q.id)} ${q.hjemmel ?? 'fast'}${q.hjemmel ? ` ${q.varsel ? kalt(q.varsel) : 'kravet'}` : ''}`;

    const sammenlign = (
      u: ReturnType<Sak['u']>,
      dag: string | null,
      lesning: (typeof lesningene)[number]
    ) => {
      const versjonen = hendelser
        .filter((h) => h.art !== 'svar' && (dag === null || h.dag <= dag))
        .at(-1);
      const postene = versjonen?.art === 'krav' ? versjonen.poster : [];
      const varslenes = new Set([...varslene.map((v) => v.varsel), ...Object.values(fellesvarsel)]);
      const lest = innsigelseneFoer(sakenPaaDagen(u, dag), 'vederlag').filter(
        (i) =>
          varslenes.has(i.gjelder) ||
          postene.some((q) => q.id === i.gjelder && q.hjemmel === i.hjemmel)
      );
      const fasit = innsigelseneEtterVedtakene(hendelser, dag);
      for (const hjemmel of bestemmelsene) {
        // VS-U130: innsigelsen etter § 34.1.3 står mot den særskilte justeringen.
        if (hjemmel === '34.1.3' && versjonen?.art === 'krav' && !saerskilte.has(versjonen.id))
          continue;
        const kjernen = new Map(
          lest.filter((i) => i.hjemmel === hjemmel).map((i) => [i.gjelder, i.dokument])
        );
        const vedtakene = new Map(
          fasit.filter((i) => i.hjemmel === hjemmel).map((i) => [i.gjelder, i])
        );
        for (const id of new Set([...kjernen.keys(), ...vedtakene.keys()])) {
          const [k, v] = [kjernen.get(id), vedtakene.get(id)];
          if (k === v?.brev && !v?.maaTaStilling) continue;
          const utfall: Utfall = v?.maaTaStilling
            ? k
              ? 'byggherren må ta stilling, og innsigelsen står'
              : 'byggherren må ta stilling, og kjernen sier ingenting'
            : !k
              ? 'innsigelsen mangler'
              : v
                ? 'feil brev'
                : 'innsigelsen står uten grunn';
          const klasse = `§ ${hjemmel} ${lesning}: ${utfall}` as const;
          if (avvikIForloepet.has(klasse)) continue;
          avvikIForloepet.add(klasse);
          const om = `seed ${seed}, ${dag ?? 'nå'}, ${kalt(id)}`;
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
      const u = s.u();
      sammenlign(u, null, 'nå');
      const trekkene = hendelser.filter((h) => h.art === 'trekk').map((h) => h.dag);
      const siste = dagen(s.journal.at(-1)!);
      for (const dag of new Set(hendelser.map((h) => h.dag)))
        if (dag < siste)
          sammenlign(
            u,
            dag,
            trekkene.some((t) => dag < t) ? 'på en dag før et trekk' : 'på en annen dag'
          );
    };

    const viserTil = (): Omit<Valgt, 'id'> => {
      const x = n(12);
      if (x === 0) return { hjemmel: null, varsel: null, velger: false };
      if (x === 1) return { hjemmel: velg(HJEMLER), varsel: null, velger: true };
      return { ...(n(6) ? vanlig : velg(varslene)), velger: true };
    };
    const send = (
      hva: string,
      poster: Valgt[],
      medSaerskiltNaa: boolean,
      trekker: string[] = []
    ) => {
      const valget = (q: Valgt) =>
        !q.velger || !q.hjemmel ? undefined : q.varsel ? { varsel: q.varsel } : ('kravet' as const);
      const kommando: Data = {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          ...(trekker.length ? { trekker } : {}),
          ...(poster.length && {
            kravposter: poster.map((q, i) => {
              const valgt = valget(q);
              return {
                ...(q.id && { id: q.id }),
                beskrivelse: `Arbeid ${i + 1}`,
                ...oppgjoeret(q.hjemmel),
                ...(valgt && {
                  varsel: valgt === 'kravet' ? { art: 'kravet' } : { art: 'gitt', ...valgt },
                }),
              };
            }),
          }),
          ...(medSaerskiltNaa && {
            saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
          }),
        },
      };
      if (s.avvisning('TE', kommando)) return;
      const rad = s.send('TE', kommando, n(3) === 0);
      const id = idene(s);
      hendelser.push({
        art: 'krav',
        dag: dagen(rad),
        id: gjeldende(s).id,
        poster: poster.map((q, i) => ({ id: id[i], hjemmel: q.hjemmel, valg: valget(q) })),
      });
      naa = poster.map(({ hjemmel, varsel }, i) => ({ id: id[i], hjemmel, varsel }));
      for (const q of naa) kjente.set(q.id, q);
      medSaerskilt = medSaerskiltNaa;
      if (medSaerskilt) saerskilte.add(gjeldende(s).id);
      staarKravet = true;
      kontroller(
        naa.length ? hva : `${hva} uten kravposter`,
        [...naa.map(kaltPost), ...(medSaerskilt ? ['særskilt'] : [])].join(', ')
      );
    };
    const uendret = (poster: readonly Post[]): Valgt[] =>
      poster.map((q) => ({ ...q, velger: false }));
    const trekk = () => {
      const rad = s.send('TE', TREKKET, n(3) === 0);
      hendelser.push({ art: 'trekk', dag: dagen(rad) });
      naa = [];
      staarKravet = false;
      kontroller('trekk av kravet');
    };

    type Svaret = Extract<Hendelse, { art: 'svar' }>;
    const sendSvaret = (
      hva: string,
      kommando: Data,
      om: Pick<Svaret, 'krav' | 'uttalelser'>,
      lagtTilDagen: string | null
    ) => {
      const brevet = lagtTilDagen
        ? lagtTil(om.krav ? utenUtdypning(kommando) : kommando, lagtTilDagen)
        : kommando;
      if (s.avvisning('BH', brevet)) return;
      const rad = s.send('BH', brevet, n(3) === 0);
      hendelser.push({
        art: 'svar',
        dag: lagtTilDagen ?? dagen(rad),
        lagtTil: lagtTilDagen !== null,
        brev: rad.event_id,
        ...om,
      });
      const sagt = om.uttalelser.map(
        (u) =>
          `${u.post ? `${kalt(u.post)} ` : ''}${u.varsel ? `${kalt(u.varsel)} ` : ''}${u.hjemmel} ${u.iTide ? 'i tide' : 'for sent'}`
      );
      kontroller(
        lagtTilDagen ? `${hva} lagt til` : hva,
        `${sagt.join(', ')}${lagtTilDagen ? `, sendt ${lagtTilDagen}` : ''}`
      );
    };
    const svarPaaVarselet = () => {
      const felles = velg(fellesbestemmelsene);
      const { hjemmel, varsel } = n(2)
        ? n(6)
          ? vanlig
          : velg(varslene)
        : { hjemmel: felles, varsel: fellesvarsel[felles] };
      const iTideNaa = n(2) === 0;
      const vurderinger = {
        varslet_i_tide: iTideNaa,
        ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
      };
      const kommando = {
        type: 'brev',
        svar: [svar('vederlag', varsel, vurderinger, {}, null)],
      };
      const dagene = [...new Set(s.journal.slice(8).map(dagen))].slice(-4);
      const dag = n(3) === 0 && dagene.length ? velg(dagene) : null;
      const uttalelser = [{ hjemmel, varsel, iTide: iTideNaa }];
      sendSvaret('svar på varselet', kommando, { krav: null, uttalelser }, dag);
    };
    const svarPaaKravet = () => {
      const krav = gjeldende(s);
      const standpunkt = () =>
        velg(['for sent', 'for sent', 'i tide', 'i tide', 'ikke nevnt'] as const);
      const { poster } = hendelser.flatMap((h) =>
        h.art === 'krav' && h.id === krav.id ? [h] : []
      )[0];
      const harSaerskilt = 'saerskilt' in krav.innhold && krav.innhold.saerskilt !== undefined;
      const x = poster.map(standpunkt);
      const hoved = standpunkt();
      const omSaerskilt = harSaerskilt ? standpunkt() : 'ikke nevnt';
      const v: Data = {
        ...(hoved === 'ikke nevnt' ? {} : { hovedkrav_varslet_i_tide: hoved === 'i tide' }),
        ...(harSaerskilt && {
          produktivitet_aksepterer: true,
          produktivitet_vurdering: 'godkjent',
          ...(omSaerskilt === 'ikke nevnt'
            ? {}
            : { produktivitet_varslet_i_tide: omSaerskilt === 'i tide' }),
          ...(omSaerskilt === 'for sent' ? { produktivitet_begrenset_beloep: 10000 } : {}),
        }),
        ...(poster.length && {
          kravposter: poster.map((q, i) => ({
            gjelder: q.id,
            aksepterer: true,
            ...(q.hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
            ...(q.hjemmel ? iTide(x[i]) : { vurdering: 'godkjent' }),
          })),
        }),
      };
      const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
      let resultat: Data;
      try {
        resultat = regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler) as Data;
      } catch (feil) {
        if (feil instanceof UgyldigVurdering) return;
        throw feil;
      }
      const innhold = svar('vederlag', krav.id, v, resultat);
      const { gjeldendeSvar } = s.u().spor.vederlag;
      const revisjon = gjeldendeSvar;
      const kommando: Data = revisjon
        ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: innhold }
        : { type: 'brev', svar: [innhold] };
      const uttalelser: Svaret['uttalelser'] = [
        ...fellesbestemmelsene.flatMap((hjemmel) => {
          const om = hjemmel === '34.1.2' ? hoved : omSaerskilt;
          return om === 'ikke nevnt'
            ? []
            : [{ hjemmel, varsel: fellesvarsel[hjemmel], iTide: om === 'i tide' }];
        }),
        ...poster.flatMap((q, i) =>
          x[i] === 'ikke nevnt' || !q.hjemmel
            ? []
            : [{ post: q.id, hjemmel: q.hjemmel, varsel: null, iTide: x[i] === 'i tide' }]
        ),
      ];
      const sendtDag = dagen(s.journal.find((r) => r.event_id === krav.dokument)!);
      sendSvaret(
        'svar på kravet',
        kommando,
        { krav: krav.id, uttalelser },
        n(3) === 0 && !revisjon ? sendtDag : null
      );
    };
    for (let steg = 0; steg < 14; steg++) {
      const valg = n(staarKravet ? 11 : 6);
      if (valg === 0) svarPaaVarselet();
      else if (!staarKravet) {
        // Kravpostene fra de trukne kravene kan tas med igjen, og nye kan komme til (VS-U132).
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
      else trekk();
    }
  }

  beforeAll(() => {
    for (let seed = fra; seed < fra + antall; seed++) proevForloepet(seed);
  }, 600_000);

  it.each(lesningene.flatMap((lesning) => bestemmelsene.map((h): Klasse => `§ ${h} ${lesning}`)))(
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

  it('har prøvd hver type hendelse', () => {
    const hver = [
      'krav',
      'krav uten kravposter',
      'krav med kravposter fra før',
      'nytt varsel for en kravpost',
      'ny kravpost',
      'trekk av en kravpost',
      'trekk av kravet',
      'svar på varselet',
      'svar på varselet lagt til',
      'svar på kravet',
      'svar på kravet lagt til',
    ];
    expect(hver.filter((x) => !proevd.has(x))).toEqual([]);
  });
});

describe.each(HJEMLER)('innsigelsen etter § %s som ikke står mot noen kravpost', (hjemmel) => {
  const utenKravpost = (s: Sak) => innsigelserUtenKravpost(sakenNaa(s.u()));

  it('vises når kravposten viser til et annet varsel i en ny versjon (IV-26)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const dokument = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    expect(utenKravpost(s), 'forutsetning').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utenKravpost(s)).toEqual([
      { hjemmel, varsel: varsler[0], dokument, poster: idene(s), viserTil: [] },
    ]);
  });

  it('vises når den sto i svaret bare på varselet, og kravposten viser til et annet (IV-25)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    const dokument = s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent')).event_id;
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(utenKravpost(s), 'forutsetning').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utenKravpost(s)).toEqual([
      { hjemmel, varsel: varsler[0], dokument, poster: [], viserTil: [] },
    ]);
  });

  it('vises når kravet er trukket og sendt på nytt, og det nye kravet selv er varselet (IV-32)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const dokument = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    const poster = idene(s);
    s.send('TE', TREKKET);
    expect(utenKravpost(s), 'uten et krav').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ kravetErVarselet: true }]));
    expect(utenKravpost(s)).toEqual([
      { hjemmel, varsel: varsler[0], dokument, poster, viserTil: [] },
    ]);
  });

  it('vises ikke når den står mot en annen kravpost som viser til det samme varselet', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    const post = { varsel: varsler[0] };
    s.send('TE', kravet(hjemmel, [post, post]));
    s.send('BH', svaretPaaKravet(s, ['for sent', 'for sent']));
    const [p1, p2] = idene(s);
    s.send('TE', kravet(hjemmel, [{ id: p1, varsel: varsler[1] }, { id: p2 }]));
    expect(utenKravpost(s)).toEqual([]);
  });

  it('vises ikke når byggherren har gitt den opp (VS-U96 punkt 10)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['for sent']));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['i tide']));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utenKravpost(s)).toEqual([]);
  });
});
