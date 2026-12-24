/**
 * Vederlagskravet trekkes for seg og sendes på nytt med det samme varselet etter § 34.3.3 eller § 34.4:
 * byggherren har de samme innsigelsene mot varslene som før trekket (IV-31, VS-U137 punkt 5, 6 og 22, #3324).
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import {
  innsigelseneFoer,
  innsigelserUtenKravpost,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  utenFelt,
  vederlagssvar,
} from './brevsak.ts';
import { type Hendelse, innsigelseneEtterVedtakene } from './innsigelsesfasit.ts';
import {
  gjeldende,
  type Hjemmel,
  HJEMLER,
  idene,
  innlegget,
  innsigelsene,
  iTide,
  kravet,
  lagtTil,
  medVarsler,
  oppgjoeret,
  type Sak,
  svaretBarePaaVarselet,
  svaretPaaKravet,
  svaretPaaVarselet,
  SVIKT,
  TREKKET,
  utenUtdypning,
} from './innsigelsessak.ts';

/** Utfallet for hver kravpost i kravet, med brevet innsigelsen først sto i, eller `null`. */
const utfallene = (s: Sak) => {
  const uavklart = uavklarteInnsigelser(sakenNaa(s.u()), 'vederlag');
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
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }]));
    expect(utfallene(s)).toEqual([{ staar: brev }]);
  });

  // Uklart 3: byggherren har ikke svart for kravposten før den fikk et annet varsel. Enten må byggherren ta
  // stilling, fordi innsigelsen ikke er avklart for den (VS-U137 punkt 5), eller så vises den bare, som i
  // IV-25. Testen prøver bare det begge lesningene gir.
  it('uklart 3: i svaret bare på varselet står den ikke av seg selv når posten retter valget til et annet varsel (IV-25)', () => {
    const { s, varsler } = medVarsler(hjemmel, 2);
    s.send('BH', svaretPaaVarselet(hjemmel, varsler[0], 'for sent'));
    s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    expect(innsigelsene(s)).toEqual([null]);
  });

  it('kommer ikke tilbake etter et trekk når byggherren har gitt den opp, heller ikke i en ny versjon (VS-U137 punkt 3)', () => {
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
    const [post] = idene(s);
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, [{ id: post, varsel: varsler[0] }]), true);
    const foerste = gjeldende(s);
    s.send('TE', kravet(hjemmel, [{ id: idene(s)[0], varsel: varsler[1] }]));
    const dagen = sakenPaaDagen(s.u(), s.journal.at(-1)!.tidsstempel.slice(0, 10));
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

  it('viser til brevet som ble sendt først, også når det ble lagt til sist (VS-U96 punkt 6)', () => {
    const { s, varsler } = medVarsler(hjemmel);
    const post = { varsel: varsler[0] };
    s.send('TE', kravet(hjemmel, [post, post]));
    const dag = s.journal.at(-1)!.tidsstempel.slice(0, 10);
    const eldre = svaretPaaKravet(s, ['for sent', 'for sent']);
    s.send('TE', innlegget(s));
    s.send('BH', svaretPaaKravet(s, ['for sent', 'ikke nevnt']));
    const brev = s.send('BH', lagtTil(utenUtdypning(eldre), dag)).event_id;
    const poster = idene(s).map((id) => ({ id, ...post }));
    s.send('TE', TREKKET);
    s.send('TE', kravet(hjemmel, poster));
    expect(innsigelsene(s)).toEqual([brev, brev]);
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
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }, { id: idene(s)[1] }, p2]));
      expect(utfallene(s)).toEqual([staar, maa, null]);
    });

    it('er den gitt opp for alle kravpostene, står den ikke mot en ny kravpost, heller ikke uten et trekk (VS-U137 punkt 3, IV-79)', () => {
      const { s, varsel } = foerst();
      s.send('TE', kravet(hjemmel, [{ varsel }]));
      s.send('BH', svaretPaaKravet(s, ['i tide']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0] }, { varsel }]));
      expect(innsigelsene(s)).toEqual([null, null]);
    });

    it('er den gitt opp for en ny kravpost, står den fortsatt mot P1, som ikke er tatt med (VS-U137 punkt 12)', () => {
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
});

it('byggherren må ta stilling til innsigelsen etter § 34.3.3 for en ny kravpost, også når P1 er blitt regningsarbeid før trekket (VS-U137 punkt 1 og 5, IV-29)', () => {
  const { s, varsler } = medVarsler('34.3.3');
  const [varsel] = varsler;
  s.send('TE', kravet('34.3.3', [{ varsel }, { varsel }]));
  const [p1, p2] = idene(s);
  const gjortGjeldendeFor = [p2];
  s.send('TE', kravet('34.3.3', [{ id: p1, hjemmel: '34.4', kravetErVarselet: true }, { id: p2 }]));
  const brev = s.send('BH', svaretPaaKravet(s, ['for sent', 'for sent'])).event_id;
  s.send('TE', TREKKET);
  s.send('TE', kravet('34.3.3', [{ varsel }, { id: p1, varsel }]));
  expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag')).toEqual([]);
  // Innsigelsen etter § 34.3.3 gjaldt P2, og byggherren har ikke svart på P1 med den oppgjørsformen.
  expect(uavklarteInnsigelser(sakenNaa(s.u()), 'vederlag')).toEqual(
    idene(s).map((gjelder) => ({ gjelder, hjemmel: '34.3.3', dokument: brev, gjortGjeldendeFor }))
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
  expect(uavklarteInnsigelser(sakenNaa(s.u()), 'vederlag')).toEqual([
    { gjelder: idene(s)[0], hjemmel: '34.3.3', dokument: brev, gjortGjeldendeFor: [p1.id] },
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
  s.send('TE', kravet('34.3.3', [{ id, ...post }]));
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
  'innsigelsen mot varselet etter § %s som er gitt opp i svaret på et krav uten kravposter, kommer ikke tilbake når kravet trekkes og sendes på nytt (VS-U137 punkt 3)',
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
 * Tilfeldige forløp med ett varsel etter § 34.1.2 og § 34.1.3 om gangen og to etter § 34.3.3 og § 34.4. Etter hvert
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
    | 'byggherren må ta stilling, og kjernen sier ingenting'
    | 'byggherren må ta stilling uten grunn';
  /** Det første avviket i hvert forløp, for hver bestemmelse, lesning og utfall. */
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
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
      egneFellesvarsler[hjemmel] = s.u().spor.vederlag.varsler[hjemmel]!.id;
    }
    /** VS-U98: uten et eget varsel etter § 34.1.2 er varselet etter § 34.1.3 også det. */
    const fellesvarselet = (hjemmel: Felles) =>
      egneFellesvarsler[hjemmel] ?? egneFellesvarsler['34.1.3']!;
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

    const sammenlign = (
      u: ReturnType<Sak['u']>,
      dag: string | null,
      lesning: (typeof lesningene)[number]
    ) => {
      const versjonen = hendelser
        .filter((h) => h.art !== 'svar' && (dag === null || h.dag <= dag))
        .at(-1);
      // Utfallet i VS-U137 gjelder kravet eller kravposten, så det prøves bare når et krav står.
      if (versjonen?.art !== 'krav') return;
      const krav = versjonen.id;
      const p = sakenPaaDagen(u, dag);
      const lest = [
        ...innsigelseneFoer(p, 'vederlag', krav),
        ...uavklarteInnsigelser(p, 'vederlag', krav).map((i) => ({ ...i, maaTaStilling: true })),
      ];
      const fasit = innsigelseneEtterVedtakene(hendelser, dag);
      for (const hjemmel of bestemmelsene) {
        // VS-U137 punkt 2: innsigelsen etter § 34.1.3 gjelder utgiftene i den særskilte posten.
        if (hjemmel === '34.1.3' && !saerskilte.has(krav)) continue;
        const kjernen = new Map(
          lest
            .filter((i) => i.hjemmel === hjemmel)
            .map(({ gjelder, dokument, ...i }) => [
              gjelder,
              { brev: dokument, maaTaStilling: 'maaTaStilling' in i },
            ])
        );
        const vedtakene = new Map(
          fasit.filter((i) => i.hjemmel === hjemmel).map((i) => [i.gjelder, i])
        );
        for (const id of new Set([...kjernen.keys(), ...vedtakene.keys()])) {
          const [k, v] = [kjernen.get(id), vedtakene.get(id)];
          if (v?.uklart === 'utfall') continue;
          const likt = k?.brev === v?.brev || (k && v?.uklart === 'dato');
          if (likt && !!k?.maaTaStilling === !!v?.maaTaStilling) continue;
          const utfall = utfallet(k, v);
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
        spor: 'vederlag',
        dag: dagen(rad),
        id: gjeldende(s).id,
        poster: poster.map((q, i) => ({ id: id[i], hjemmel: q.hjemmel, valg: valget(q) })),
        felles: fellesbestemmelsene
          .filter((hjemmel) => hjemmel === '34.1.2' || medSaerskiltNaa)
          .map((hjemmel) => ({ hjemmel, varsel: fellesvarselet(hjemmel) })),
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
      hendelser.push({ art: 'trekk', spor: 'vederlag', dag: dagen(rad) });
      naa = [];
      staarKravet = false;
      kontroller('trekk av kravet');
    };

    type Svaret = Extract<Hendelse, { art: 'svar' }>;
    const sendSvaret = (
      hva: string,
      kommando: Data,
      om: Pick<Svaret, 'krav' | 'bareVarselet' | 'uttalelser'>,
      lagtTilDagen: string | null
    ) => {
      const brevet = lagtTilDagen
        ? lagtTil(om.krav && !om.bareVarselet ? utenUtdypning(kommando) : kommando, lagtTilDagen)
        : kommando;
      const avvist = s.avvisning('BH', brevet);
      const skal = om.krav && !om.bareVarselet ? forventet(om, lagtTilDagen) : null;
      if (skal && avvist?.regel === 'UGYLDIG_VURDERING' && skal.kanSendes === true)
        avvikISvaret('avvist uten grunn', avvist.melding);
      if (skal && !avvist && skal.kanSendes === false)
        avvikISvaret('tatt imot uten at byggherren tok stilling');
      if (avvist) return;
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
      const { gjeldendeSvar } = s.u().spor.vederlag;
      const sammenfall = gjeldendeSvar?.beslutningsgrunnlag.sammenfall;
      if (skal && gjeldendeSvar?.dokument === rad.event_id && sammenfall !== skal.enighet)
        avvikISvaret(sammenfall ? 'enighet uten grunn' : 'ingen enighet');
      kontroller(
        lagtTilDagen ? `${hva} lagt til` : hva,
        `${sagt.join(', ')}${lagtTilDagen ? `, sendt ${lagtTilDagen}` : ''}`
      );
    };
    const avvikISvaret = (hva: string, melding = '') =>
      omSvarene.set(hva, [
        ...(omSvarene.get(hva) ?? []),
        `seed ${seed} ${melding}\n    ${logg.join('\n    ')}`,
      ]);
    /**
     * Om svaret på kravet kan sendes, og om det gir enighet uten aksept: ikke når det tier om et varsel
     * der innsigelsen står eller byggherren må ta stilling (VS-U137 punkt 3, 10, 14 og 18). Etter § 34.4
     * kan byggherren bare gi opp en innsigelse (punkt 3). `null` når et svar som legges til, tier om en
     * innsigelse som står: bekreftelsen er ikke bygget ennå (punkt 14 til 16).
     */
    const forventet = (
      { krav, uttalelser }: Pick<Svaret, 'krav' | 'uttalelser'>,
      dag: string | null
    ) => {
      const kravet = hendelser.find((h) => h.art === 'krav' && h.id === krav);
      const { poster } = kravet as Extract<Hendelse, { art: 'krav' }>;
      const foer = innsigelseneEtterVedtakene(hendelser, dag).filter(
        (i) =>
          poster.some((q) => q.id === i.gjelder) ||
          i.hjemmel === '34.1.2' ||
          (i.hjemmel === '34.1.3' && saerskilte.has(krav!))
      );
      const sagt = (i: { hjemmel: string; gjelder: string }) =>
        uttalelser.some((u) => u.hjemmel === i.hjemmel && (u.post ?? u.varsel) === i.gjelder);
      const sierAlt = uttalelser.some((u) => u.hjemmel === '34.1.2');
      const sierOmSaerskilt = uttalelser.some((u) => u.hjemmel === '34.1.3');
      const girOppIngenting = uttalelser.some(
        (u) => u.hjemmel === '34.4' && u.iTide && !foer.some((i) => i.gjelder === u.post)
      );
      return {
        kanSendes:
          dag === null
            ? !girOppIngenting &&
              foer.every(sagt) &&
              sierAlt &&
              (sierOmSaerskilt || !saerskilte.has(krav!))
            : girOppIngenting || foer.some((i) => i.maaTaStilling && !sagt(i))
              ? false
              : foer.every(sagt) || null,
        enighet: foer.every(sagt) && uttalelser.every((u) => u.iTide),
      };
    };
    const svarBarePaaVarselet = () => {
      const kravet = hendelser.filter((h) => h.art === 'krav').at(-1)!;
      const poster = (kravet as Extract<Hendelse, { art: 'krav' }>).poster.filter(
        (q) => q.hjemmel !== null && q.valg === 'kravet' && n(3)
      );
      const hjemmel = poster[0]?.hjemmel;
      const valgte = poster.filter((q) => q.hjemmel === hjemmel);
      if (!hjemmel) return;
      const sagt = valgte.map(
        (q) => [q.id, velg(['for sent', 'for sent', 'i tide'] as const)] as const
      );
      sendSvaret(
        'svar bare på varselet i kravet',
        svaretBarePaaVarselet(s, hjemmel, sagt),
        {
          krav: kravet.id,
          bareVarselet: true,
          uttalelser: sagt.map(([post, x]) => ({
            hjemmel,
            post,
            varsel: null,
            iTide: x === 'i tide',
          })),
        },
        null
      );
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
      const revisjon = s.u().spor.vederlag.gjeldendeSvar;
      const sendtDag = dagen(s.journal.find((r) => r.event_id === krav.dokument)!);
      const dag = n(3) === 0 && !revisjon ? sendtDag : null;
      const x = poster.map(standpunkt);
      // Uklart 1: et svar fra løsningen etter § 34.3.3 som bare nevner noen av kravpostene, prøves ikke her.
      const etter3433 = (i: number) => poster[i].hjemmel === '34.3.3';
      if (dag === null && x.some((sagt, i) => etter3433(i) && sagt === 'for sent'))
        x.forEach((sagt, i) => {
          if (etter3433(i) && sagt === 'ikke nevnt') x[i] = 'i tide';
        });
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
      const staar = innsigelseneFoer(sakenPaaDagen(s.u(), dag), 'vederlag', krav.id);
      let resultat: Data;
      try {
        resultat = regnUtSvar(
          'vederlag',
          v,
          { krav, paaberopelse, staar, lagtTil: dag !== null },
          KJERNE.regler
        ) as Data;
      } catch (feil) {
        if (feil instanceof UgyldigVurdering) return;
        throw feil;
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
            : [{ hjemmel, varsel: fellesvarselet(hjemmel), iTide: om === 'i tide' }];
        }),
        ...poster.flatMap((q, i) =>
          x[i] === 'ikke nevnt' || !q.hjemmel
            ? []
            : [{ post: q.id, hjemmel: q.hjemmel, varsel: null, iTide: x[i] === 'i tide' }]
        ),
      ];
      sendSvaret('svar på kravet', kommando, { krav: krav.id, uttalelser }, dag);
    };
    for (let steg = 0; steg < 14; steg++) {
      const valg = n(staarKravet ? 14 : 6);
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
      else if (valg <= 10) svarBarePaaVarselet();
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
      'krav uten kravposter',
      'krav med kravposter fra før',
      'nytt varsel for en kravpost',
      'ny kravpost',
      'trekk av en kravpost',
      'trekk av kravet',
      'svar på varselet',
      'svar på varselet lagt til',
      'svar bare på varselet i kravet',
      'svar på kravet',
      'svar på kravet lagt til',
    ];
    expect(hver.filter((x) => !proevd.has(x))).toEqual([]);
  });
});

describe.each(HJEMLER)('innsigelsen etter § %s som ikke står mot noen kravpost', (hjemmel) => {
  const utenKravpost = (s: Sak) => innsigelserUtenKravpost(sakenNaa(s.u()));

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
    s.send('TE', kravet(hjemmel, [{ id: p1, varsel: varsler[1] }, { id: p2 }]));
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
