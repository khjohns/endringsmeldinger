/**
 * Vederlagskravet trekkes for seg og sendes på nytt med det samme varselet etter § 34.3.3 eller § 34.4:
 * byggherren har de samme innsigelsene mot varslene som før trekket (IV-31, VS-U96 punkt 6 og 7, #3324).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innsigelseneFoer, innsigelserUtenKravpost } from '../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  INNLEGGET,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  utenFelt,
} from './brevsak.ts';
import { innsigelseneEtterVedtakene, type Posten, type Svaret } from './innsigelsesfasit.ts';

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

/**
 * Tilfeldige forløp med to varsler etter hver bestemmelse. Etter hvert steg sammenlignes innsigelsene med
 * fasiten fra vedtakene (`innsigelsesfasit.ts`), og det samme kravet på nytt gir de samme innsigelsene.
 * Lokalt kjøres flere med `KOE_FORLOEP=300 KOE_FORLOEP_FRA=1000`.
 */
describe('tilfeldige forløp med trekk av vederlagskravet og kravpostene', () => {
  const antall = Number(process.env.KOE_FORLOEP ?? 35);
  const fra = Number(process.env.KOE_FORLOEP_FRA ?? 1);

  function tilfeldig(seed: number) {
    let x = seed;
    return (n: number) => {
      x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
      return (x >> 12) % n;
    };
  }

  /** Kravposten i forløpet, og om kravet selv er varselet. */
  interface Post extends Posten {
    kravetErVarselet: boolean;
  }

  it('følger vedtakene', { timeout: 600_000 }, () => {
    const proevd: Record<string, number> = {};
    for (let seed = fra; seed < fra + antall; seed++) {
      const n = tilfeldig(seed * 7919);
      const velg = <T>(liste: readonly T[]): T => liste[n(liste.length)];
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const varslene = HJEMLER.flatMap((hjemmel) =>
        [1, 2].map((nr) => {
          s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: `Arbeid ${nr}` }] });
          return { hjemmel, varsel: s.u().spor.vederlag.kravpostvarsler.at(-1)!.id };
        })
      );
      // De fleste kravpostene viser til det samme varselet.
      const vanlig = velg(varslene);
      const versjoner: { krav: number; poster: Post[] }[] = [];
      const svarene: Svaret[] = [];
      const logg: string[] = [];
      let kravnummer = 0;
      const naa = (): Post[] => versjoner.at(-1)?.poster ?? [];
      const staarKravet = () => s.u().spor.vederlag.gjeldendeKrav !== null;
      const kalt = (id: string) => {
        const alle = [...new Set(versjoner.flatMap((v) => v.poster.map((q) => q.id)))];
        return `P${alle.indexOf(id) + 1}`;
      };

      const kontroller = (hva: string) => {
        proevd[hva] = (proevd[hva] ?? 0) + 1;
        logg.push(hva);
        if (!staarKravet()) return;
        const fasit = innsigelseneEtterVedtakene(versjoner, svarene);
        const alle = innsigelseneFoer(sakenNaa(s.u()), 'vederlag');
        const kjernen = naa().map(
          (q) => alle.find((i) => i.gjelder === q.id && i.hjemmel === q.hjemmel)?.dokument ?? null
        );
        expect(kjernen, `seed ${seed}: ${logg.join(' | ')}`).toEqual(fasit);
      };

      /** Et krav med kravpostene, der `ny` er en kravpost uten ID. */
      const send = (
        hva: string,
        poster: (Omit<Post, 'id'> & { id?: string })[],
        trekker: string[] = []
      ) => {
        const forrige = staarKravet() ? naa() : [];
        const uendret = (q: Omit<Post, 'id'> & { id?: string }) =>
          forrige.some((x) => x.id === q.id && x.varsel === q.varsel);
        const kommando: Data = {
          type: 'krav',
          spor: 'vederlag',
          innhold: {
            ...(trekker.length ? { trekker } : {}),
            kravposter: poster.map((q, i) => ({
              ...(q.id ? { id: q.id } : {}),
              beskrivelse: `Arbeid ${i + 1}`,
              ...oppgjoeret(q.hjemmel),
              ...(uendret(q) || !q.hjemmel
                ? {}
                : {
                    varsel: q.kravetErVarselet
                      ? { art: 'kravet' }
                      : { art: 'gitt', varsel: q.varsel },
                  }),
            })),
          },
        };
        if (s.avvisning('TE', kommando)) return false;
        s.send('TE', kommando, n(3) === 0);
        const id = idene(s);
        versjoner.push({
          krav: kravnummer,
          poster: poster.map((q, i) => ({ ...q, id: id[i] })),
        });
        kontroller(
          `${hva} (${naa()
            .map((q) => `${kalt(q.id)} ${q.hjemmel ?? 'fast'} ${q.varsel.slice(0, 4)}`)
            .join(', ')})`.replace(/ \(.*/, (x) => (process.env.KOE_FORLOEP ? x : ''))
        );
        return true;
      };
      const viserTil = (): Omit<Post, 'id'> => {
        const x = n(12);
        if (x === 0) return { hjemmel: null, varsel: 'ingen', kravetErVarselet: false };
        if (x === 1)
          return {
            hjemmel: velg(HJEMLER),
            varsel: `kravet ${versjoner.length}`,
            kravetErVarselet: true,
          };
        return { ...(n(6) ? vanlig : velg(varslene)), kravetErVarselet: false };
      };
      const trekk = () => {
        s.send('TE', TREKKET, n(3) === 0);
        kravnummer++;
        kontroller('trekk av kravet');
      };

      /** Trekk og det samme kravet med de samme kravpostene gir de samme innsigelsene. */
      const sammeKravPaaNytt = () => {
        const rad = s.journal.length;
        /** Innsigelsene mot kravpostene som viser til et eget varsel. */
        const motVarslene = () => {
          const alle = innsigelsene(s);
          return naa().map((q, j) => (q.hjemmel && !q.kravetErVarselet ? alle[j] : null));
        };
        const foer = motVarslene();
        const poster = kravet('34.4', []);
        const nytt: Data = {
          ...poster,
          innhold: {
            kravposter: naa().map((q, i) => ({
              id: q.id,
              beskrivelse: `Arbeid ${i + 1}`,
              ...oppgjoeret(q.hjemmel),
              ...(q.hjemmel && {
                varsel: q.kravetErVarselet ? { art: 'kravet' } : { art: 'gitt', varsel: q.varsel },
              }),
            })),
          },
        };
        s.send('TE', TREKKET, true);
        s.send('TE', nytt, true);
        const etter = motVarslene();
        s.journal.length = rad;
        expect(etter, `seed ${seed}: ${logg.join(' | ')}, og kravet på nytt`).toEqual(foer);
      };

      const svarPaaVarselet = () => {
        const { hjemmel, varsel } = n(6) ? vanlig : velg(varslene);
        const x = n(2) ? 'for sent' : 'i tide';
        const kommando = svaretPaaVarselet(hjemmel, varsel, x);
        return { kommando, uttalelser: [{ hjemmel, varsel, iTide: x === 'i tide' }] };
      };
      const svarPaaKravet = () => {
        const x = naa().map(() =>
          velg(['for sent', 'for sent', 'i tide', 'i tide', 'ikke nevnt'] as const)
        );
        const krav = gjeldende(s);
        const v = {
          kravposter: naa().map((q, i) => ({
            gjelder: q.id,
            aksepterer: true,
            ...(q.hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
            ...(q.hjemmel ? iTide(x[i]) : { vurdering: 'godkjent' }),
          })),
        };
        const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
        const { gjeldendeSvar } = s.u().spor.vederlag;
        const innhold = svar(
          'vederlag',
          krav.id,
          v,
          regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler)
        );
        const kommando: Data = gjeldendeSvar
          ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: innhold }
          : { type: 'brev', svar: [innhold] };
        const uttalelser = naa().flatMap((q, i) =>
          x[i] === 'ikke nevnt' || !q.hjemmel
            ? []
            : [{ post: q.id, hjemmel: q.hjemmel, varsel: q.varsel, iTide: x[i] === 'i tide' }]
        );
        return { kommando, uttalelser };
      };
      const besvar = (
        hva: string,
        { kommando, uttalelser }: { kommando: Data; uttalelser: Svaret['uttalelser'] }
      ) => {
        const paaKravet = uttalelser.some((u) => u.post !== undefined);
        const siste = paaKravet
          ? s.journal.find((r) => r.event_id === gjeldende(s).dokument)!
          : s.journal.at(-1 - n(2))!;
        const dag = siste.tidsstempel.slice(0, 10);
        const lagt = n(3) === 0 && kommando.type === 'brev';
        const brevet = lagt
          ? lagtTil(paaKravet ? utenUtdypning(kommando) : kommando, dag)
          : kommando;
        if (s.avvisning('BH', brevet)) return;
        const rad = s.send('BH', brevet, n(3) === 0);
        svarene.push({
          brev: rad.event_id,
          dag: lagt ? dag : rad.tidsstempel.slice(0, 10),
          lagtTil: lagt,
          versjon: paaKravet ? versjoner.length - 1 : versjoner.length,
          uttalelser,
        });
        const sagt = uttalelser.map((u) => {
          const post =
            'post' in u && u.post ? `${kalt(u.post as string)} ` : `${u.varsel.slice(0, 4)} `;
          return `${process.env.KOE_FORLOEP ? post : ''}${u.iTide ? 'i tide' : 'for sent'}`;
        });
        kontroller(process.env.KOE_FORLOEP ? `${lagt ? 'lagt til ' : ''}${hva}: ${sagt}` : hva);
      };

      for (let steg = 0; steg < 14; steg++) {
        const valg = n(staarKravet() ? 10 : 4);
        if (valg === 0) besvar('svar på varselet', svarPaaVarselet());
        else if (!staarKravet()) {
          // Kravpostene fra de trukne kravene kan tas med igjen, og nye kan komme til (VS-U132).
          const kjente = new Map(versjoner.flatMap((v) => v.poster.map((q) => [q.id, q])));
          const igjen = [...kjente.values()].filter(() => n(2));
          const medVarsel = igjen.map((q) =>
            q.kravetErVarselet || n(6) === 0 ? { ...q, ...viserTil() } : q
          );
          const nye = Array.from({ length: n(3) + (igjen.length ? 0 : 1) }, viserTil);
          send(igjen.length ? 'krav med kravposter fra før' : 'krav', [...medVarsel, ...nye]);
        } else if (valg <= 3) besvar('svar på kravet', svarPaaKravet());
        else if (valg === 4) {
          const i = n(naa().length);
          const valgt = { ...naa()[i], ...viserTil() };
          // Hvilket varsel kravposten har når den skifter tilbake til en oppgjørsform den har hatt i
          // kravet, og kravet er varselet, avgjøres av `kravpostvarslene` og prøves ikke her.
          const skifterTilbake =
            valgt.kravetErVarselet &&
            valgt.hjemmel !== naa()[i].hjemmel &&
            versjoner.some(
              (v) =>
                v.krav === kravnummer &&
                v.poster.some((q) => q.id === valgt.id && q.hjemmel === valgt.hjemmel)
            );
          if (!skifterTilbake)
            send(
              'nytt varsel for en kravpost',
              naa().map((q, j) => (i === j ? valgt : q))
            );
        } else if (valg === 5) send('ny kravpost', [...naa(), viserTil()]);
        else if (valg === 6 && naa().length > 1) {
          const { id } = velg(naa());
          send(
            'trekk av en kravpost',
            naa().filter((q) => q.id !== id),
            [id]
          );
        } else if (valg === 7 && n(3) === 0) send('samme krav i ny versjon', naa());
        else if (valg === 8 && n(2)) sammeKravPaaNytt();
        else trekk();
      }
    }
    for (const hva of ['krav med kravposter fra før', 'trekk av en kravpost', 'trekk av kravet'])
      expect(
        Object.entries(proevd).filter(([x]) => x.startsWith(hva)),
        `${hva} er prøvd`
      ).not.toEqual([]);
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
    expect(utenKravpost(s)).toEqual([{ hjemmel, varsel: varsler[0], dokument, forKravpost: true }]);
  });

  it('vises når den sto i svaret bare på varselet, og kravposten viser til et annet (IV-25)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    const dokument = s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent')).event_id;
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(utenKravpost(s), 'forutsetning').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(utenKravpost(s)).toEqual([
      { hjemmel, varsel: varsler[0], dokument, forKravpost: false },
    ]);
  });

  it('vises når kravet er trukket og sendt på nytt, og det nye kravet selv er varselet (IV-32)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    const dokument = s.send('BH', svaretPaaKravet(s, ['for sent'])).event_id;
    s.send('TE', TREKKET);
    expect(utenKravpost(s), 'uten et krav').toEqual([]);
    s.send('TE', kravet(hjemmel, [{ kravetErVarselet: true }]));
    expect(utenKravpost(s)).toEqual([{ hjemmel, varsel: varsler[0], dokument, forKravpost: true }]);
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
