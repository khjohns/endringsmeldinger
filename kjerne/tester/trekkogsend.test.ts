/**
 * Vederlagskravet trekkes for seg og sendes på nytt med det samme varselet etter § 34.3.3 eller § 34.4:
 * byggherren har de samme innsigelsene mot varslene som før trekket (IV-31, VS-U96 punkt 6 og 7, #3324).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { varseletForKravposten } from '../spor/vederlag/utledning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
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

type Sak = ReturnType<typeof sak>;
type Hjemmel = '34.3.3' | '34.4';
type Standpunkt = 'for sent' | 'i tide' | 'ikke nevnt';

const HJEMLER: readonly Hjemmel[] = ['34.3.3', '34.4'];
const OPPGJOERET: Record<Hjemmel, Data> = {
  '34.3.3': { oppgjoersform: 'enhetspriser', justert: true },
  '34.4': { oppgjoersform: 'regningsarbeid' },
};

interface Post {
  id?: string;
  /** Varselet valgt i denne versjonen, eller `undefined` når versjonen ikke sier noe om det. */
  varsel?: string;
  /** Versjonen sier at kravet er varselet. */
  kravetErVarselet?: boolean;
}

/** Saken med påberopelsen og `antall` varsler om hvert sitt arbeid. */
function medVarsler(hjemmel: Hjemmel, antall = 1) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  for (let i = 0; i < antall; i++)
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: `Arbeid ${i + 1}` }] });
  return { s, varsler: s.u().spor.vederlag.kravpostvarsler.map((v) => v.id) };
}

const kravet = (hjemmel: Hjemmel, poster: readonly Post[]): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: poster.map(({ id, varsel, kravetErVarselet }, i) => ({
      ...(id ? { id } : {}),
      beskrivelse: `Arbeid ${i + 1}`,
      ...OPPGJOERET[hjemmel],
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
function svaretPaaKravet(
  s: Sak,
  hjemmel: Hjemmel,
  standpunkter: readonly Standpunkt[],
  krav = gjeldende(s)
): Data {
  const v = {
    kravposter: kravposterI(krav).map((p, i) => ({
      gjelder: p.id,
      aksepterer: true,
      ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
      ...iTide(standpunkter[i]),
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
    s.send('BH', svaretPaaKravet(s, hjemmel, ['i tide']));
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
    s.send('BH', svaretPaaKravet(s, hjemmel, ['i tide']));
    expect(innsigelsene(s), 'forutsetning').toEqual([null]);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    expect(innsigelsene(s)).toEqual([null]);
  });

  it('regnes mot kravversjonen svaret gjelder, også når den neste versjonen viser til et annet varsel (OV-U123 punkt 16)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, hjemmel, ['for sent']));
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
    const brev = s.send('BH', svaretPaaKravet(s, hjemmel, ['for sent'])).event_id;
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
    const eldre = svaretPaaKravet(s, hjemmel, ['ikke nevnt', 'for sent']);
    s.send('TE', innlegget(s));
    s.send('BH', svaretPaaKravet(s, hjemmel, ['for sent', 'ikke nevnt']));
    const brev = s.send('BH', lagtTil(utenUtdypning(eldre), dag)).event_id;
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [post, post]));
    expect(innsigelsene(s)).toEqual([brev, brev]);
  });

  it.each<[Standpunkt, Standpunkt]>([
    ['for sent', 'i tide'],
    ['i tide', 'for sent'],
  ])(
    `mot én av to kravposter med det samme varselet etter punkt ${hjemmel} («%s» og «%s») står etter trekket mot begge, uansett rekkefølge`,
    (foerste, andre) => {
      const { s, varsler } = medVarsler(hjemmel);
      const post = { varsel: varsler[0] };
      s.send('TE', kravet(hjemmel, [post, post]));
      const v = [foerste, andre].map((x) =>
        hjemmel === '34.4' && x === 'i tide' ? 'ikke nevnt' : x
      );
      const brev = s.send('BH', svaretPaaKravet(s, hjemmel, v as Standpunkt[])).event_id;
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [post, post]));
      expect(innsigelsene(s)).toEqual([brev, brev]);
    }
  );
});

it('innsigelsen etter § 34.3.3 som er gitt opp i svaret bare på varselet etter trekket, kommer ikke tilbake i en ny versjon (VS-U96 punkt 10)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const post = { varsel: varsler[0] };
  s.send('TE', kravet('34.3.3', [post]));
  s.send('BH', svaretPaaKravet(s, '34.3.3', ['for sent']));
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
 * Tilfeldige forløp, der et trekk og det samme kravet på nytt skal gi de samme innsigelsene. Lokalt
 * kjøres flere med `KOE_FORLOEP=300 KOE_FORLOEP_FRA=1000`.
 */
describe('tilfeldige forløp med trekk av vederlagskravet', () => {
  const antall = Number(process.env.KOE_FORLOEP ?? 20);
  const fra = Number(process.env.KOE_FORLOEP_FRA ?? 1);

  function tilfeldig(seed: number) {
    let x = seed;
    return (n: number) => {
      x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
      return (x >> 12) % n;
    };
  }

  it.each(HJEMLER)('§ %s', { timeout: 600_000 }, (hjemmel) => {
    let proevd = 0;
    for (let seed = fra; seed < fra + antall; seed++) {
      const n = tilfeldig(seed * 7919);
      const { s, varsler } = medVarsler(hjemmel, n(4) ? 2 : 1);
      const logg: string[] = [];
      const standpunkt = () => (['for sent', 'i tide', 'ikke nevnt'] as const)[n(3)];
      const proev = (navn: string, part: 'TE' | 'BH', kommando: Data, sammeDag = n(3) === 0) => {
        if (s.avvisning(part, kommando)) return false;
        s.send(part, kommando, sammeDag);
        logg.push(navn);
        return true;
      };
      const varselet = (id: string) => varseletForKravposten(sakenNaa(s.u()), gjeldende(s), id);
      const poster = (nye: boolean): Post[] =>
        idene(s).map((id) => {
          const varsel = varselet(id);
          return nye
            ? varsler.includes(varsel!)
              ? { varsel }
              : { kravetErVarselet: true }
            : { id };
        });
      const kontroll = (navn: string, kommando: Data, ventet: (string | null)[]) => {
        if (!proev(navn, 'TE', kommando, false)) throw new Error(`${navn} ble avvist: ${logg}`);
        expect(innsigelsene(s), `seed ${seed}: ${logg.join(' | ')}`).toEqual(ventet);
        proevd++;
      };
      /** Innsigelsene i det nye kravet: står den mot én av postene med varselet, står den mot alle. */
      const etterTrekket = () => {
        const foer = innsigelsene(s);
        const plass = (id: string) => s.journal.findIndex((r) => r.event_id === id);
        return idene(s).map((id) => {
          const varsel = varselet(id)!;
          if (!varsler.includes(varsel)) return null;
          const brev = idene(s).flatMap((q, i) =>
            varselet(q) === varsel && foer[i] ? [foer[i]] : []
          );
          return brev.sort((a, b) => plass(a) - plass(b))[0] ?? null;
        });
      };
      /** Et trekk og et nytt krav gir det samme som en ny versjon som retter posten til varselet. */
      const sammeSomRettet = () => {
        const rad = s.journal.length;
        const kanVelges = varsler.filter(
          (varsel) => !s.avvisning('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel }]))
        );
        const utfall = kanVelges.map((varsel) =>
          [kravet(hjemmel, [{ id: idene(s)[0], varsel }]), kravet(hjemmel, [{ varsel }])].map(
            (nytt, i) => {
              if (i) s.send('TE', TREKKET, true);
              s.send('TE', nytt, true);
              const [x] = innsigelsene(s);
              s.journal.length = rad;
              return x;
            }
          )
        );
        for (const [rettet, sendtPaaNytt] of utfall)
          expect(sendtPaaNytt, `seed ${seed}: ${logg.join(' | ')}`).toBe(rettet);
      };
      for (let steg = 0; steg < 9; steg++) {
        if (s.u().spor.vederlag.gjeldendeKrav && idene(s).length === 1) sammeSomRettet();
        const harKrav = s.u().spor.vederlag.gjeldendeKrav !== null;
        const v = varsler[n(varsler.length)];
        const valg = n(harKrav ? 7 : 3);
        if (valg === 0) {
          const x = n(2) ? 'for sent' : 'i tide';
          const svaret = svaretPaaVarselet(hjemmel, v, x);
          const dag = s.journal.at(-1 - n(2))!.tidsstempel.slice(0, 10);
          if (n(3)) proev(`svar på varsel ${varsler.indexOf(v)}: ${x}`, 'BH', svaret);
          else
            proev(
              `lagt til svar på varsel ${varsler.indexOf(v)}: ${x}`,
              'BH',
              lagtTil(svaret, dag)
            );
        } else if (!harKrav) {
          const nyePoster = n(2) ? 1 : 2 + n(2);
          const post = (): Post =>
            n(4) ? { varsel: varsler[n(varsler.length)] } : { kravetErVarselet: true };
          proev('krav', 'TE', kravet(hjemmel, Array.from({ length: nyePoster }, post)));
        } else if (valg <= 2) {
          const x = idene(s).map(standpunkt);
          const svaret = svaretPaaKravet(s, hjemmel, x);
          const [krav] = s.journal.filter((r) => r.event_id === gjeldende(s).dokument);
          const dag = krav.tidsstempel.slice(0, 10);
          if (n(3)) proev(`svar på kravet: ${x.join(', ')}`, 'BH', svaret);
          else
            proev(
              `lagt til svar på kravet: ${x.join(', ')}`,
              'BH',
              lagtTil(utenUtdypning(svaret), dag)
            );
        } else if (valg === 3) {
          const nye = poster(false);
          const i = n(nye.length);
          nye[i].varsel = varsler.find((x) => x !== varselet(idene(s)[i])) ?? v;
          proev('retter varselet', 'TE', kravet(hjemmel, nye));
        } else if (valg === 4) {
          proev('ny post', 'TE', kravet(hjemmel, [...poster(false), { varsel: v }]));
        } else if (valg === 5) {
          kontroll('samme krav i ny versjon', kravet(hjemmel, poster(false)), innsigelsene(s));
        } else {
          const [ventet, nye] = [etterTrekket(), poster(true)];
          proev('trekk', 'TE', TREKKET);
          kontroll('samme krav etter trekket', kravet(hjemmel, nye), ventet);
        }
      }
    }
    expect(proevd).toBeGreaterThanOrEqual(antall);
  });
});
