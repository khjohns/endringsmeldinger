/**
 * Utleggingen av et brev i blankettform på PDF-sidene (#3166): rutene, rammene, tabellene og
 * sidebruddene. Formen er prototypen og BL-1 til BL-27 i `docs/design/prototyper/`.
 *
 * Teksten settes i leserekkefølgen i `deleneIBlanketten`, celle for celle, så PDF-en leses tilbake
 * med de frosne ordene i samme rekkefølge.
 */

import { talletISammendraget, type Tallet, tekstenILeddene } from '../kjerne/format/blanketten.ts';
import type {
  Blankettcelle,
  Blankettledd,
  Blankettrad,
  Blankettradrute,
  Blankettramme,
  Blankettrute,
  Referansefelt,
} from '../kjerne/typer.ts';

/** Vekten på skriften. En brevprofil uten vekten bruker den nærmeste den har. */
export type Vekt = 'normal' | 'medium' | 'halvfet';

export interface Tekststil {
  str: number;
  vekt: Vekt;
  /** Gråtonen, fra 0 for svart til 1 for hvitt. */
  graa: number;
  kursiv?: boolean;
}

/** En del av brevteksten i blankettform, med overskriften og rutene. */
export interface Blankettdel {
  overskrift?: string;
  /** Delnummeret, som også står først i overskriften (BL-17). */
  nummer?: number;
  ruter: Blankettrute[];
}

/** Hodet og avslutningen i et brev i blankettform, slik de ble frosset (BL-14–BL-16). */
export interface Blanketthode {
  tittel: string | null;
  ramme: Blankettramme;
}

/** Siden blanketten tegnes på. Høydene er i punkter fra bunnen av siden. */
export interface Lerret {
  venstre: number;
  bredde: number;
  /** Øverst på en ny side. */
  topp: number;
  /** Laveste punkt innholdet kan nå. */
  bunn: number;
  /** Størrelsen på brødteksten. */
  stoerrelse: number;
  maal(tekst: string, stil: Tekststil): number;
  tekst(tekst: string, x: number, y: number, stil: Tekststil): void;
  flate(x: number, y: number, bredde: number, hoeyde: number, graa: number): void;
  strek(fra: [number, number], til: [number, number], tykkelse: number, graa: number): void;
  /** Skiller teksten før og etter, så lesingen ikke slår sammen to celler på samme høyde. */
  skille(): void;
  /** Tegner en linje som slutter midt i et ord. */
  delt(tegn: () => void): void;
  /** Tegner noe som ikke er en del av brevet, som kolonnenavnene gjentatt på en ny side. */
  artefakt(tegn: () => void): void;
  nySide(): void;
}

// ---------- Målene i prototypen, i forhold til brødteksten på 10,5 pt ----------

/** Bredden på oppgjørsformen for en kravpost, i punkter ved full størrelse. */
const OPPGJOERSBREDDE = 112.5;
const GRUNNSTOERRELSE = 10.5;
const LINJE = 1.3;
const SVART = 0.07;
const DEMPET = 0.33;
const HVIT = 1;
const GRAA_HODE = 0.937;
const GRAA_VILKAAR = 0.957;
const GRAA_PARTEN = 0.969;
const RAMME = 1.1;
const SKILLE = 0.75;
/** Høyden på versalene i forhold til størrelsen, som teksten sentreres etter i linjen. */
const VERSAL = 0.7;
/** Så mange linjer av en delt rute står minst på hver side av et sidebrudd. */
const MINST_FOER = 2;
const MINST_ETTER = 3;

interface Bit {
  tekst: string;
  vekt?: Vekt;
  graa?: number;
  /** Teksten brytes ikke på mellomrom når den får plass på en linje. */
  samlet?: boolean;
}

/** Ett avsnitt i en celle, før det er brutt i linjer. */
interface Avsnittet {
  biter: Bit[];
  str?: number;
  graa?: number;
  kursiv?: boolean;
  hoeyre?: boolean;
  /** Avsnittet står på siste linje i avsnittet foran når det er plass. */
  paaLinjen?: boolean;
  /** Avsnittet er en ledetekst eller et navn og står på samme side som teksten under. */
  medNeste?: boolean;
  /** Avstanden over avsnittet. */
  over?: number;
}

interface Linje {
  biter: { tekst: string; stil: Tekststil; bredde: number }[];
  bredde: number;
  hoeyde: number;
  over: number;
  delt: boolean;
  hoeyre: boolean;
  medNeste: boolean;
}

interface Celle {
  x: number;
  bredde: number;
  linjer: Linje[];
}

interface Radvalg {
  /** Rader med samme ramme står i samme rute. Uten ramme har raden ingen streker rundt. */
  ramme?: number;
  grunn?: number;
  /** Avstanden over raden, når den ikke står øverst på siden. */
  over?: number;
  /** Raden står på samme side som raden over når de får plass. */
  medForrige?: boolean;
  /** Streker mellom cellene. */
  loddrett?: boolean;
  polstring?: [loddrett: number, vannrett: number];
  /** Cellene står nederst i raden. */
  nedtil?: boolean;
  /** En strek over eller under en rad uten ramme. */
  strekOver?: number;
  strekUnder?: number;
}

interface Rad extends Radvalg {
  celler: Celle[];
  hoeyde: number;
  over: number;
  polstring: [loddrett: number, vannrett: number];
  /** Raden med kolonnenavnene, som gjentas når tabellen fortsetter på en ny side. */
  kolonnenavn?: Rad;
}

const sum = (tall: readonly number[]) => tall.reduce((a, b) => a + b, 0);

/** Teksten slik PDF-en setter den: CR som linjeskift, og tabulator, FF og VT som mellomrom. */
export const normaliser = (tekst: string) =>
  tekst.replace(/\r\n?/g, '\n').replace(/[\t\f\v]/g, ' ');

const paaLinjer = (tekst: string) => normaliser(tekst).split('\n');

const ord = (tekst: string) => paaLinjer(tekst).join(' ');

type Tegnet = { tekst: string; stil: Tekststil };

const bredden = (l: Lerret, biter: readonly Tegnet[]) =>
  sum(biter.map((b) => l.maal(b.tekst, b.stil)));

/**
 * Ordene i avsnittet, med stilen på mellomrommet foran hvert av dem. Et ord kan gå over flere
 * biter, som «(del 1)». En samlet bit er ett ord når den får plass innenfor `bredde`.
 */
function ordeneI(l: Lerret, a: Avsnittet, bredde: number) {
  const stilen = (b: Bit): Tekststil => ({
    str: a.str ?? l.stoerrelse,
    vekt: b.vekt ?? 'normal',
    graa: b.graa ?? a.graa ?? SVART,
    ...(a.kursiv ? { kursiv: true } : {}),
  });
  const ordene: { biter: Tegnet[]; foran: Tekststil | null }[] = [];
  let mellomrom: Tekststil | null = null;
  let aapent = false;
  const leggTil = (tekst: string, stil: Tekststil) => {
    if (aapent) ordene.at(-1)!.biter.push({ tekst, stil });
    else
      ordene.push({ biter: [{ tekst, stil }], foran: ordene.length ? (mellomrom ?? stil) : null });
    aapent = true;
  };
  for (const b of a.biter) {
    const stil = stilen(b);
    const tekst = ord(b.tekst);
    const samlet = b.samlet && l.maal(tekst, stil) <= bredde;
    for (const del of samlet ? [tekst] : tekst.split(/( +)/)) {
      if (!del) continue;
      if (!samlet && /^ +$/.test(del)) {
        aapent = false;
        mellomrom = stil;
      } else leggTil(del, stil);
    }
  }
  return ordene;
}

/**
 * Avsnittet brutt i linjer innenfor `bredde`, på mellomrommene. Et ord som er bredere enn linjen,
 * deles, og linjen er da `delt`.
 */
function bryt(l: Lerret, a: Avsnittet, bredde: number): Linje[] {
  const str = a.str ?? l.stoerrelse;
  const maal = (biter: Tegnet[]) => bredden(l, biter);
  const linjer: Linje[] = [];
  let linje: Tegnet[] = [];
  let naa = 0;
  const avslutt = (delt: boolean) => {
    const biter = linje.map((b) => ({ ...b, bredde: l.maal(b.tekst, b.stil) }));
    linjer.push({
      biter,
      bredde: sum(biter.map((b) => b.bredde)),
      hoeyde: str * LINJE,
      over: linjer.length ? 0 : (a.over ?? 0),
      delt,
      hoeyre: a.hoeyre === true,
      medNeste: a.medNeste === true,
    });
    linje = [];
    naa = 0;
  };
  for (const { biter, foran } of ordeneI(l, a, bredde)) {
    let rest = biter;
    const b = maal(rest);
    const luft = foran && linje.length ? l.maal(' ', foran) : 0;
    if (linje.length && naa + luft + b > bredde) avslutt(false);
    else if (luft) {
      linje.push({ tekst: ' ', stil: foran! });
      naa += luft;
    }
    if (b > bredde) {
      const tegnene = rest.flatMap((x) => [...x.tekst].map((tekst) => ({ tekst, stil: x.stil })));
      let fra = 0;
      for (;;) {
        let til = fra;
        for (let w = 0; til < tegnene.length && (w += maal([tegnene[til]!])) <= bredde; ) til++;
        til = Math.max(til, fra + 1);
        if (til >= tegnene.length) break;
        linje = tegnene.slice(fra, til);
        avslutt(true);
        fra = til;
      }
      rest = tegnene.slice(fra);
    }
    linje.push(...rest);
    naa += maal(rest);
  }
  if (linje.length) avslutt(false);
  return linjer.map((x) => ({ ...x, biter: slaattSammen(x.biter) }));
}

/** Naboer med samme stil som én bit. */
function slaattSammen(biter: Linje['biter']): Linje['biter'] {
  const ut: Linje['biter'] = [];
  for (const b of biter) {
    const sist = ut.at(-1);
    if (sist && sist.stil.vekt === b.stil.vekt && sist.stil.graa === b.stil.graa) {
      sist.tekst += b.tekst;
      sist.bredde += b.bredde;
    } else ut.push({ ...b });
  }
  return ut;
}

const linjehoeyden = (linjer: readonly Linje[]) => sum(linjer.map((x) => x.hoeyde + x.over));

// ---------- Teksten i rutene ----------

const erTallet = (x: Blankettledd) => x.art === 'beloep' || x.art === 'dager';
/** Cellen har bare nummeret på kravposten, som «P1». */
const erNummeret = (c: Blankettcelle, noekkel: string) => tekstenILeddene(c.tekst) === noekkel;
const harTall = (ledd: readonly Blankettledd[]) => ledd.some(erTallet);

/**
 * Leddene som biter. Standpunktet står i halvfet (BL-2), og tallet og «brev 2» brytes ikke over to
 * linjer (BL-20).
 */
function biterI(ledd: readonly Blankettledd[], vekt: Vekt = 'normal'): Bit[] {
  return ledd.flatMap((x): Bit[] => {
    const v: Vekt = x.standpunkt ? 'halvfet' : vekt;
    if (x.art === 'delhenvisning') return [{ tekst: String(x.del), vekt: v }];
    if (erTallet(x)) return [{ tekst: x.tekst, vekt: v, samlet: true }];
    if (x.art !== 'brevhenvisning') return [{ tekst: x.tekst, vekt: v }];
    return x.tekst
      .split(/(\bbrev \d+)/i)
      .flatMap((tekst, i): Bit[] =>
        !tekst
          ? []
          : i % 2
            ? [{ tekst, vekt: v === 'normal' ? 'medium' : v, samlet: true }]
            : [{ tekst, vekt: v }]
      );
  });
}

/** Rutene i brevet som rader, i grupper som står samlet på en side når de får plass. */
function radene(l: Lerret) {
  const s = l.stoerrelse / GRUNNSTOERRELSE;
  const POLSTRING: [number, number] = [3 * s, 5.25 * s];
  const LITEN = 9 * s;
  const NOTE = 8.25 * s;
  const TALLBREDDE = 90 * s;
  const sidehoeyde = l.topp - l.bunn;
  let sisteRamme = 0;
  const nyRamme = () => ++sisteRamme;

  const ledetekst = (tekst: string, hoeyre = false): Avsnittet => ({
    biter: [{ tekst, vekt: 'medium' }],
    str: LITEN,
    graa: DEMPET,
    medNeste: true,
    hoeyre,
  });

  /** Partens egen tekst med linjeskiftene parten satte. Et tomt avsnitt blir avstand. */
  const partens = (tekst: string): Avsnittet[] => {
    const ut: Avsnittet[] = [];
    let over = 0;
    for (const linje of paaLinjer(tekst)) {
      if (!linje.trim()) over += (l.stoerrelse * LINJE) / 2;
      else {
        ut.push({ biter: [{ tekst: linje }], over });
        over = 0;
      }
    }
    return ut;
  };

  function linjene(avsnitt: Avsnittet[], bredde: number): Linje[] {
    const ut: Linje[] = [];
    for (const a of avsnitt) {
      const nye = bryt(l, a, bredde);
      const [siste, foerste] = [ut.at(-1), nye[0]];
      const plass =
        a.paaLinjen &&
        siste &&
        foerste &&
        nye.length === 1 &&
        siste.bredde + POLSTRING[1] + foerste.bredde <= bredde;
      ut.push(...(plass ? [{ ...foerste, over: -siste.hoeyde }] : nye));
    }
    return ut;
  }

  /**
   * En rad med cellene i `innhold`. En rad som er nær sidehøyden, får cellene under hverandre, så
   * rekkefølgen i teksten er den samme når den går over flere sider.
   */
  function rad(bredder: number[], innhold: Avsnittet[][], valg: Radvalg = {}): Rad[] {
    const polstring = valg.polstring ?? POLSTRING;
    const lag = (b: number[], celler: Avsnittet[][]): Rad => {
      let x = l.venstre;
      const ut = celler.map((avsnitt, i) => {
        const celle = {
          x,
          bredde: b[i]!,
          linjer: linjene(avsnitt, b[i]! - 2 * polstring[1]),
        };
        x += b[i]!;
        return celle;
      });
      const hoeyde = Math.max(...ut.map((c) => linjehoeyden(c.linjer))) + 2 * polstring[0];
      return { over: 0, ...valg, polstring, celler: ut, hoeyde };
    };
    const hel = lag(bredder, innhold);
    if (hel.hoeyde <= 0.8 * sidehoeyde || innhold.length === 1) return [hel];
    return innhold
      .filter((c) => c.length)
      .map((c, i) => ({
        ...lag([sum(bredder)], [c.map((a) => ({ ...a, hoeyre: false }))]),
        ...(i ? { medForrige: true, over: 0 } : {}),
      }));
  }

  const hel = (innhold: Avsnittet[], valg?: Radvalg) => rad([l.bredde], [innhold], valg);

  const naturlig = (avsnitt: Avsnittet[]) =>
    Math.max(0, ...avsnitt.flatMap((a) => bryt(l, a, Infinity)).map((x) => x.bredde)) +
    2 * POLSTRING[1] +
    0.5;

  /** Bredden en kolonne trenger for at ingen ord i den deles. */
  const minste = (avsnitt: Avsnittet[]) =>
    Math.max(
      0,
      ...avsnitt.flatMap((a) => ordeneI(l, a, Infinity)).map(({ biter }) => bredden(l, biter))
    ) +
    2 * POLSTRING[1] +
    0.01;

  /**
   * Breddene der ingen kolonne er smalere enn i `minst`. Det som mangler, tas fra de andre etter
   * hvor mye de har å gå på. Får ikke alle plass ved siden av hverandre, deler de bredeste det de
   * andre ikke trenger.
   */
  function medPlass(bredder: number[], minst: number[]): number[] {
    const stigende = [...minst].sort((a, b) => a - b);
    // Når alle får plass, er taket minst like bredt som det bredeste.
    const tak = Math.max(
      ...stigende.map((_, i) => (sum(bredder) - sum(stigende.slice(0, i))) / (minst.length - i))
    );
    const krav = minst.map((m) => Math.min(m, tak));
    const mangler = sum(bredder.map((b, i) => Math.max(0, krav[i]! - b)));
    const ledig = sum(bredder.map((b, i) => Math.max(0, b - krav[i]!)));
    if (!mangler || !ledig) return bredder;
    return bredder.map((b, i) =>
      b < krav[i]! ? krav[i]! : b - ((b - krav[i]!) * mangler) / ledig
    );
  }

  /** Bredden på en høyrestilt kolonne med innholdet, høyst `andel` av bredden. */
  const tallbredde = (avsnitt: Avsnittet[], andel = 0.3) =>
    Math.min(Math.max(TALLBREDDE, naturlig(avsnitt)), l.bredde * andel);

  function overskriften(del: Blankettdel, ramme: number): Rad[] {
    if (del.overskrift === undefined) return [];
    const str = l.stoerrelse;
    const tittel = (tekst: string): Avsnittet => ({
      biter: [{ tekst, vekt: 'halvfet' }],
      graa: HVIT,
      str,
    });
    const valg = { ramme, grunn: SVART, loddrett: false };
    const nummer = String(del.nummer ?? '');
    if (!nummer || !del.overskrift.startsWith(`${nummer} `))
      return hel([tittel(del.overskrift)], valg);
    const b = Math.max(1.65 * str + POLSTRING[1], naturlig([tittel(nummer)]));
    return rad(
      [b, l.bredde - b],
      [[tittel(nummer)], [tittel(del.overskrift.slice(nummer.length + 1))]],
      valg
    );
  }

  /** En rute under en kravpost eller en frist, eller for seg. `innrykk` er kolonnen den står etter. */
  function radrute(r: Blankettradrute, ramme: number, innrykk = 0): Rad[] {
    const bredde = l.bredde - innrykk;
    const med = (bredder: number[], innhold: Avsnittet[][], valg: Radvalg) =>
      innrykk
        ? rad([innrykk, ...bredder], [[], ...innhold], { ramme, ...valg })
        : rad(bredder, innhold, { ramme, ...valg });
    if (r.art === 'utdypning')
      return med(
        [bredde],
        [
          [
            ledetekst(r.ledetekst),
            ...r.tekster.flatMap((t, i): Avsnittet[] => {
              const tekst = partens(t.tekst);
              if (t.navn === undefined) return tekst;
              const navn: Avsnittet = {
                biter: [{ tekst: t.navn, vekt: 'halvfet' }],
                medNeste: true,
                over: i ? 5.25 * s : 0,
              };
              return [navn, ...tekst];
            }),
          ],
        ],
        { grunn: GRAA_PARTEN, medForrige: true }
      );
    if (r.art === 'tallrad') {
      const verdi: Avsnittet[] = [{ biter: biterI(r.verdi, 'halvfet'), hoeyre: true }];
      const b = tallbredde(verdi);
      const tekst = [r.ledetekst, r.vilkaar].filter(Boolean).join(' ');
      return med([bredde - b, b], [[{ biter: [{ tekst }] }], verdi], {
        ...(r.vilkaar ? { grunn: GRAA_VILKAAR } : {}),
      });
    }
    const tekst: Avsnittet = { biter: biterI(r.tekst) };
    const verdi: Avsnittet[] = r.verdi?.length
      ? [{ biter: biterI(r.verdi, 'halvfet'), hoeyre: true }]
      : [];
    // Et standpunkt har ledeteksten til venstre. En opplysning har den over teksten.
    const vedSiden =
      r.tillegg !== undefined || verdi.length > 0 || r.tekst.some((x) => x.standpunkt);
    if (!vedSiden)
      return med([bredde], [[...(r.ledetekst ? [ledetekst(r.ledetekst)] : []), tekst]], {});
    const foran: Avsnittet[] = [r.ledetekst, r.tillegg]
      .filter((t) => t !== undefined)
      .map((t) => ({ biter: [{ tekst: t }], str: NOTE, graa: DEMPET }));
    const f = foran.length ? OPPGJOERSBREDDE * s : 0;
    const v = verdi.length ? tallbredde(verdi) : 0;
    return med(
      [...(f ? [f] : []), bredde - f - v, ...(v ? [v] : [])],
      [...(f ? [foran] : []), [tekst], ...(v ? [verdi] : [])],
      {}
    );
  }

  /** Teksten i en celle. En høyrestilt celle uten tall, som «Etter regning», er dempet. */
  const celletekst = (c: Blankettcelle, vekt: Vekt, hoeyre: boolean): Avsnittet[] => [
    ...(c.ledetekst ? [ledetekst(c.ledetekst, hoeyre)] : []),
    ...(c.tekst.length || c.merke
      ? [
          {
            biter: [...biterI(c.tekst, vekt), ...(c.merke ? [{ tekst: c.merke, vekt }] : [])],
            hoeyre,
            ...(hoeyre && !harTall(c.tekst) ? { graa: DEMPET } : {}),
          },
        ]
      : []),
    ...(c.tillegg ? [{ biter: [{ tekst: c.tillegg }], graa: DEMPET, hoeyre }] : []),
  ];

  /** Cellene i linjen for en kravpost eller en frist: nummeret, navnet, oppgjøret og det krevde. */
  function postlinjen(r: Blankettrad, ramme: number, grunn?: number): Rad[] {
    const siste = r.celler.length - 1;
    const innhold = r.celler.map((c, i) =>
      i > 0 && i === siste
        ? celletekst(c, 'medium', true)
        : celletekst(c, erNummeret(c, r.noekkel) || siste === 1 ? 'halvfet' : 'normal', false)
    );
    const faste = innhold.map((a, i) =>
      i > 0 && i === siste
        ? tallbredde(a)
        : i === 0 && siste > 1 && erNummeret(r.celler[0]!, r.noekkel)
          ? Math.min(Math.max(30 * s, naturlig(a)), l.bredde * 0.2)
          : i > 1
            ? OPPGJOERSBREDDE * s
            : null
    );
    const fri = (l.bredde - sum(faste.map((b) => b ?? 0))) / faste.filter((b) => b === null).length;
    return rad(
      faste.map((b) => b ?? fri),
      innhold,
      { ramme, grunn }
    );
  }

  function tabell(t: Extract<Blankettrute, { art: 'tabell' }>, ramme: number): Rad[] {
    const rader = [...t.rader.map((r) => r.celler), ...(t.sum ? [t.sum] : [])];
    const sistekolonne = t.kolonner.length - 1;
    // Tallene står til høyre under hverandre. I et sammendrag har delene ulike opplysninger.
    const tallkolonne = t.kolonner.map(
      (k, i) =>
        i > 0 &&
        t.gjelder !== 'del' &&
        (i === sistekolonne ||
          k.vilkaar !== undefined ||
          rader.some((celler) => harTall(celler[i]?.tekst ?? [])))
    );
    const medTallet = ({ navn, tall }: Tallet): Avsnittet[] => [
      ...(navn.length ? [{ biter: biterI(navn) }] : []),
      { biter: biterI([tall], 'halvfet'), hoeyre: true, paaLinjen: true },
    ];
    // Det krevde for hver frist står i halvfet, og navnet ikke (#3165).
    const kravetsFrister = t.gjelder === 'frist' && sistekolonne === 1;
    const navnene = t.kolonner.map((k, i): Avsnittet[] => [
      {
        biter: [{ tekst: k.overskrift + (k.merke ?? ''), vekt: 'medium' }],
        str: NOTE,
        graa: DEMPET,
        hoeyre: tallkolonne[i]!,
      },
    ]);
    const innholdet = (celler: Blankettcelle[], noekkel: string | null) =>
      celler.map((c, i) => {
        const tallet =
          t.gjelder === 'del' && i === 1 && sistekolonne === 1
            ? talletISammendraget(c.tekst)
            : null;
        if (tallet) return medTallet(tallet);
        const hoeyre = tallkolonne[i]!;
        if (kravetsFrister) return celletekst(c, i === 0 ? 'normal' : 'halvfet', hoeyre);
        const vekt: Vekt =
          noekkel === null || (i === 0 && (t.gjelder !== 'kravpost' || erNummeret(c, noekkel)))
            ? 'halvfet'
            : hoeyre
              ? 'medium'
              : 'normal';
        return celletekst(c, vekt, hoeyre);
      });
    const innhold = [
      ...t.rader.map((r) => innholdet(r.celler, r.noekkel)),
      ...(t.sum ? [innholdet(t.sum, null)] : []),
    ];
    const nummerkolonne =
      t.gjelder === 'kravpost' &&
      t.kolonner.length > 2 &&
      t.rader.some((r) => erNummeret(r.celler[0]!, r.noekkel)) &&
      // Den særskilte vederlagsjusteringen har ikke noe nummer.
      t.rader.every((r) => !r.celler[0]!.tekst.length || erNummeret(r.celler[0]!, r.noekkel));

    const iKolonnene = (maal: (avsnitt: Avsnittet[]) => number) =>
      t.kolonner.map((_, i) =>
        Math.max(maal(navnene[i]!), ...innhold.map((celler) => maal(celler[i] ?? [])))
      );
    const maalt = iKolonnene(naturlig);
    const andel = Math.min(0.3, 0.7 / Math.max(1, tallkolonne.filter(Boolean).length));
    const faste = maalt.map((b, i): number | null =>
      tallkolonne[i]
        ? Math.min(Math.max(b, 80 * s), l.bredde * andel)
        : i === 0 && nummerkolonne
          ? Math.min(Math.max(b, 30 * s), l.bredde * 0.2)
          : i === 0 && t.gjelder === 'del'
            ? l.bredde * 0.3
            : // «Oppgjør» har samme bredde som i kravlinjen, så et langt postnavn ikke deler ordene.
              i > 1 && t.gjelder === 'kravpost'
              ? OPPGJOERSBREDDE * s
              : null
    );
    if (!faste.includes(null)) faste[0] = null;
    const rest = l.bredde - sum(faste.map((b) => b ?? 0));
    const frie = sum(maalt.filter((_, i) => faste[i] === null));
    const bredder = medPlass(
      faste.map((b, i) => b ?? (rest * maalt[i]!) / frie),
      iKolonnene(minste)
    );

    const hode = rad(bredder, navnene, { ramme, grunn: GRAA_HODE });
    const kropp = innhold.flatMap((celler, i): Rad[] => {
      const r = t.rader[i];
      const linje = rad(bredder, celler, {
        ramme,
        medForrige: i === 0 || r === undefined,
        ...(r === undefined ? { grunn: GRAA_HODE } : {}),
      });
      const under = (r?.ruter ?? []).flatMap((x) =>
        radrute(x, ramme, nummerkolonne ? bredder[0] : 0)
      );
      return [...linje, ...foelger(under)];
    });
    const fotnoter = (t.fotnoter ?? []).flatMap((f, i) =>
      hel([{ biter: [{ tekst: `${f.merke} ` }, ...biterI(f.tekst)], str: NOTE, graa: DEMPET }], {
        polstring: [0, POLSTRING[1]],
        over: i ? 0 : 3 * s,
        medForrige: true,
      })
    );
    return [
      ...hode,
      ...kropp.map((x) => (hode.length === 1 ? { ...x, kolonnenavn: hode[0]! } : x)),
      ...fotnoter,
    ];
  }

  /** En kravpost eller frist med egen svarrute. Har cellene ledetekster, står den i delens rute. */
  const erEgenPost = (rute: Blankettrute) =>
    rute.art === 'post' && rute.rad.celler[0]?.ledetekst === undefined;

  /** Radene i en del, delt i grupper. Hver kravpost og frist med egen svarrute er en gruppe. */
  function delen(del: Blankettdel): Rad[][] {
    const mellom = 6.75 * s;
    let ramme = nyRamme();
    const grupper: Rad[][] = [overskriften(del, ramme)];
    for (const [i, rute] of del.ruter.entries()) {
      const forrige = i ? del.ruter[i - 1] : undefined;
      const etterFotnoter = forrige?.art === 'tabell' && !!forrige.fotnoter?.length;
      const nyRute = erEgenPost(rute) || etterFotnoter || (forrige && erEgenPost(forrige));
      if (nyRute) ramme = nyRamme();
      const rader = raderI(rute, ramme);
      if (nyRute) rader[0] = { ...rader[0]!, over: mellom };
      // Overskriften følger første rute, og begrunnelsene for fristene følger tabellen (BL-5).
      if (i === 0) rader[0] = { ...rader[0]!, medForrige: true };
      else if (nyRute && !(etterFotnoter && rute.art === 'utdypning')) grupper.push([]);
      grupper.at(-1)!.push(...rader);
    }
    return grupper.filter((g) => g.length).map((g) => [{ ...g[0]!, over: mellom }, ...g.slice(1)]);
  }

  function raderI(rute: Blankettrute, ramme: number): Rad[] {
    if (rute.art === 'forutsetning')
      return hel([{ biter: biterI(rute.tekst, 'halvfet') }], { ramme, grunn: GRAA_VILKAAR });
    if (rute.art === 'tabell') return tabell(rute, ramme);
    if (rute.art !== 'post') return radrute(rute, ramme);
    return [
      ...postlinjen(rute.rad, ramme, erEgenPost(rute) ? GRAA_HODE : undefined),
      ...foelger((rute.rad.ruter ?? []).flatMap((x) => radrute(x, ramme))),
    ];
  }

  /** Radene med den første bundet til raden over. */
  const foelger = (rader: Rad[]) => rader.map((x, i) => (i ? x : { ...x, medForrige: true }));

  const feltet = (f: Referansefelt): Avsnittet[] => [
    ledetekst(f.etikett),
    ...f.verdier.map((tekst) => ({ biter: [{ tekst }] })),
  ];

  /** BL-14: prosjektet og kontrakten, tittelen og ruten med opplysningene om brevet. */
  function hodet({ tittel, ramme: r }: Blanketthode): Rad[] {
    const toDelt = (venstre: Avsnittet | null, hoeyre: Avsnittet | null, valg: Radvalg): Rad[] => {
      if (!venstre && !hoeyre) return [];
      if (!venstre || !hoeyre) return hel([(venstre ?? hoeyre)!], valg);
      const b = Math.min(naturlig([hoeyre]), l.bredde / 2);
      return rad([l.bredde - b, b], [[venstre], [hoeyre]], valg);
    };
    const ramme = nyRamme();
    const [c3, c2] = [l.bredde / 3.65, l.bredde / 2];
    return [
      ...toDelt(
        r.prosjekt ? { biter: [{ tekst: r.prosjekt, vekt: 'halvfet' }] } : null,
        r.kontrakt ? { biter: [{ tekst: r.kontrakt }], str: 10 * s, hoeyre: true } : null,
        { polstring: [2.25 * s, 0], strekUnder: 1.5, loddrett: false }
      ),
      ...toDelt(
        tittel ? { biter: [{ tekst: tittel, vekt: 'halvfet' }], str: 17 * s } : null,
        r.merknad
          ? { biter: [{ tekst: r.merknad }], str: LITEN, graa: DEMPET, hoeyre: true }
          : null,
        { polstring: [0, 0], over: 9 * s, loddrett: false, nedtil: true }
      ),
      ...rad([1.65 * c3, c3, c3], [r.sak, r.brev, r.dato].map(feltet), { ramme, over: 9 * s }),
      ...rad([c2, c2], [r.fra, r.til].map(feltet), { ramme }),
      ...r.viser_til.flatMap((v) =>
        hel([ledetekst(v.etikett), ...v.linjer.map((x) => ({ biter: biterI(x) }))], { ramme })
      ),
    ].map((x, i) => (i ? { ...x, medForrige: true } : x));
  }

  /** BL-15 og BL-16: underskriften, som følger siste rute, og vedleggene og kopien. */
  function avslutningen({ underskrift: u, vedlegg, kopi }: Blankettramme): Rad[] {
    const personer = u.navn.map((n): Avsnittet[] => [
      ...(n.etikett ? [ledetekst(n.etikett)] : []),
      { biter: [{ tekst: n.navn, vekt: 'halvfet' }] },
      ...[n.stilling, n.telefon]
        .filter((t) => t !== null)
        .map((tekst) => ({ biter: [{ tekst }], str: 10 * s, graa: 0.27 })),
    ]);
    const uten: Radvalg = { polstring: [2.6 * s, 0], loddrett: false, medForrige: true };
    const par = personer.flatMap((p, i) => (i % 2 ? [] : [[p, ...personer.slice(i + 1, i + 2)]]));
    return [
      ...hel([{ biter: [{ tekst: u.overskrift, vekt: 'halvfet' }], str: 11 * s }], {
        ...uten,
        over: 13.5 * s,
        strekOver: 1.5,
        polstring: [5 * s, 0],
      }),
      ...par.flatMap((p) =>
        p.length === 1 ? hel(p[0]!, uten) : rad([l.bredde / 2, l.bredde / 2], p, uten)
      ),
      ...(u.bekreftelse
        ? hel([{ biter: [{ tekst: u.bekreftelse }], str: 9.5 * s, kursiv: true }], uten)
        : []),
      ...[vedlegg, kopi]
        .filter((f) => f !== null)
        .flatMap((f, i) =>
          rad(
            [66 * s, l.bredde - 66 * s],
            [[ledetekst(f.etikett)], [{ biter: [{ tekst: verdiene(f) }] }]],
            { polstring: [2.6 * s, 0], loddrett: false, over: i ? 0 : 10 * s }
          )
        ),
    ];
  }

  /** Bunnteksten, med dokumentkoden i halvfet og sidetallet til høyre (BL-16). */
  function bunnteksten({ bunntekst, brev }: Blankettramme, sidetall: string): Rad {
    const felt = [...bunntekst, sidetall].map((tekst, i, alle): Avsnittet[] => [
      {
        biter: [{ tekst, vekt: brev.verdier.includes(tekst) ? 'halvfet' : 'normal' }],
        str: 8.5 * s,
        graa: 0.27,
        hoeyre: i > 0 && i === alle.length - 1,
      },
    ]);
    const luft = 10.5 * s;
    const maalt = felt.map((a) => naturlig(a) - 2 * POLSTRING[1] + luft);
    const [, ...andre] = maalt;
    const rest = l.bredde - sum(andre);
    // Adressen brytes når feltene ikke får plass på én linje.
    const bredder =
      rest < 0.25 * l.bredde
        ? felt.map(() => l.bredde / felt.length)
        : [Math.min(maalt[0]!, rest), ...andre];
    const luftImellom = (l.bredde - sum(bredder)) / Math.max(1, felt.length - 1);
    return rad(
      bredder.map((b, i) => (i < felt.length - 1 ? b + luftImellom : b)),
      felt,
      { polstring: [5.25 * s, 0] }
    )[0]!;
  }

  return { delen, hodet, avslutningen, bunnteksten };
}

/** Vedleggene og kopimottakerne på én linje, som i prototypen (BL-16). */
const verdiene = (f: Referansefelt) => f.verdier.join(' · ');

// ---------- Teksten i hodet og avslutningen ----------

const feltlinjene = (f: Referansefelt) => [f.etikett, ...f.verdier];

/** Linjene i hodet i den rekkefølgen PDF-en setter dem. */
export const blanketthodelinjene = ({ tittel, ramme: r }: Blanketthode): string[] => [
  ...[r.prosjekt, r.kontrakt, tittel, r.merknad].filter((t) => t !== null),
  ...[r.sak, r.brev, r.dato, r.fra, r.til].flatMap(feltlinjene),
  ...r.viser_til.flatMap((v) => [v.etikett, ...v.linjer.map(tekstenILeddene)]),
];

/** Linjene etter siste rute i den rekkefølgen PDF-en setter dem. */
export const blankettsluttlinjene = ({ ramme: r }: Blanketthode): string[] => [
  r.underskrift.overskrift,
  ...r.underskrift.navn.flatMap((n) =>
    [n.etikett, n.navn, n.stilling, n.telefon].filter((t) => t !== null)
  ),
  ...(r.underskrift.bekreftelse === null ? [] : [r.underskrift.bekreftelse]),
  ...[r.vedlegg, r.kopi].flatMap((f) => (f ? [f.etikett, verdiene(f)] : [])),
];

// ---------- Sidebruddene ----------

const vannrett = (l: Lerret, y: number, tykkelse: number, graa = SVART) =>
  l.strek([l.venstre, y], [l.venstre + l.bredde, y], tykkelse, graa);

function tegnLinjene(l: Lerret, c: Celle, r: Rad, toppen: number) {
  let naa = toppen;
  for (const linje of c.linjer) {
    naa -= linje.over;
    // Linjen står på samme høyde som den foran og er et eget felt når PDF-en leses.
    if (linje.over < 0) l.skille();
    const grunnlinje = naa - linje.hoeyde / 2 - (VERSAL / 2) * linje.biter[0]!.stil.str;
    let x = linje.hoeyre ? c.x + c.bredde - r.polstring[1] - linje.bredde : c.x + r.polstring[1];
    const tegn = () => {
      for (const b of linje.biter) {
        l.tekst(b.tekst, x, grunnlinje, b.stil);
        x += b.bredde;
      }
    };
    if (linje.delt) l.delt(tegn);
    else tegn();
    naa -= linje.hoeyde;
  }
}

/** Målene på innholdet i et brev i blankettform, fra prototypen: margene er 15, 16 og 18 mm. */
const MM = 72 / 25.4;
export const blankettmaal = ([bredde, hoeyde]: readonly [number, number]) => ({
  venstre: 16 * MM,
  bredde: bredde - 32 * MM,
  topp: hoeyde - 15 * MM,
  bunn: 18 * MM,
  stoerrelse: GRUNNSTOERRELSE,
});

/** Ordene i bunnteksten, med alle sifrene i sidetallet. */
export const ordeneIBunnteksten = ({ ramme }: Blanketthode): string[] => [
  ...ramme.bunntekst,
  'Side 0123456789 av',
];

/**
 * Setter et helt brev i blankettform, med bunnteksten på hver side. `paaHverSide` kaller funksjonen
 * den får, med nummeret på siden og antallet, når sidene er kjent.
 */
export function settBlanketten(
  l: Lerret,
  deler: Blankettdel[],
  hode: Blanketthode,
  paaHverSide: (tegn: (side: number, av: number) => void) => void
): void {
  const { bunn } = l;
  const { bunnteksten } = radene(l);
  l.bunn += bunnteksten(hode.ramme, 'Side 99 av 99').hoeyde + l.stoerrelse;
  tegnBlanketten(l, deler, l.topp, hode);
  paaHverSide((side, av) => {
    const raden = bunnteksten(hode.ramme, `Side ${side} av ${av}`);
    l.artefakt(() => tegnBunnteksten(l, raden, bunn + raden.hoeyde));
  });
}

function tegnBunnteksten(l: Lerret, r: Rad, topp: number): void {
  vannrett(l, topp, SKILLE, 0.53);
  for (const c of r.celler) {
    l.skille();
    tegnLinjene(l, c, r, topp - r.polstring[0]);
  }
}

/**
 * Tegner delene på lerretet fra høyden `y`, med hodet og avslutningen når brevet har dem, og gir
 * høyden under den siste raden.
 *
 * En gruppe som ikke får plass på resten av siden, flyttes til en ny. En gruppe som er høyere enn en
 * side, deles mellom radene, og en rad som er høyere enn en side, mellom linjene. Underskriften
 * følger den siste ruten.
 */
export function tegnBlanketten(
  l: Lerret,
  deler: Blankettdel[],
  y: number,
  hode?: Blanketthode
): number {
  const lag = radene(l);
  const grupper = [...(hode ? [lag.hodet(hode)] : []), ...deler.flatMap(lag.delen)];
  if (hode) {
    const slutt = lag.avslutningen(hode.ramme);
    if (grupper.length) grupper.at(-1)!.push(...slutt);
    else grupper.push(slutt);
  }
  const sidehoeyde = l.topp - l.bunn;
  const hoeyden = (rader: readonly Rad[], fraToppen: boolean) =>
    sum(rader.map((r, i) => r.hoeyde + (i === 0 && fraToppen ? 0 : r.over)));

  let paaSiden = y < l.topp;
  /** Siden har ikke noe av brevet ennå, bare kolonnenavnene som er gjentatt. */
  let tomSide = !paaSiden;
  let ramme: { id: number; topp: number } | null = null;
  const lukkRammen = () => {
    if (!ramme) return;
    vannrett(l, ramme.topp, RAMME);
    vannrett(l, y, RAMME);
    for (const x of [l.venstre, l.venstre + l.bredde])
      l.strek([x, ramme.topp], [x, y], RAMME, SVART);
    ramme = null;
  };
  const nySide = () => {
    lukkRammen();
    l.nySide();
    y = l.topp;
    paaSiden = false;
    tomSide = true;
  };

  const tegnRaden = (r: Rad) => {
    if (ramme && ramme.id !== r.ramme) lukkRammen();
    if (paaSiden) y -= r.over;
    const topp = y;
    const bunn = y - r.hoeyde;
    if (r.grunn !== undefined) l.flate(l.venstre, bunn, l.bredde, r.hoeyde, r.grunn);
    if (r.strekOver) vannrett(l, topp, r.strekOver);
    for (const c of r.celler) {
      if (!c.linjer.length) continue;
      l.skille();
      const luft = r.nedtil ? r.hoeyde - 2 * r.polstring[0] - linjehoeyden(c.linjer) : 0;
      tegnLinjene(l, c, r, topp - r.polstring[0] - luft);
    }
    if (r.ramme !== undefined) {
      if (ramme) vannrett(l, topp, SKILLE);
      else ramme = { id: r.ramme, topp };
      if (r.loddrett !== false)
        for (const c of r.celler.slice(1)) l.strek([c.x, topp], [c.x, bunn], SKILLE, SVART);
    }
    y = bunn;
    if (r.strekUnder) vannrett(l, y, r.strekUnder);
    paaSiden = true;
    tomSide = false;
  };

  /** Ny side i en gruppe. En tabell som fortsetter, får kolonnenavnene igjen som artefakt. */
  const nySideFor = (r: Rad) => {
    nySide();
    if (r.kolonnenavn) l.artefakt(() => tegnRaden(r.kolonnenavn!));
    tomSide = true;
  };

  const delbar = (r: Rad) =>
    r.celler.filter((c) => c.linjer.length).length === 1 &&
    r.celler.at(-1)!.linjer.length > MINST_FOER + MINST_ETTER;

  const medLinjer = (r: Rad, linjer: Linje[], fortsetter: boolean): Rad => ({
    ...r,
    celler: r.celler.map((c) => (c.linjer.length ? { ...c, linjer } : c)),
    hoeyde: linjehoeyden(linjer) + 2 * r.polstring[0],
    ...(fortsetter ? { over: 0 } : {}),
  });

  /** Linjene som må stå på samme side som ledeteksten og navnet over dem. */
  const foersteLinjer = (linjer: Linje[]) => {
    let n = 0;
    while (n < linjer.length && linjer[n]!.medNeste) n++;
    return Math.min(n + MINST_FOER, linjer.length);
  };

  /** Høyden som må få plass under raden `i`: radene som følger den, eller starten på en delbar. */
  const hoeydenEtter = (rader: readonly Rad[], i: number): number => {
    let h = 0;
    for (const r of rader.slice(i + 1)) {
      if (!r.medForrige) break;
      if (delbar(r)) {
        const { linjer } = r.celler.at(-1)!;
        return h + r.over + medLinjer(r, linjer.slice(0, foersteLinjer(linjer)), false).hoeyde;
      }
      h += r.over + r.hoeyde;
    }
    return h;
  };

  const plass = () => y - l.bunn;
  const over = (r: Rad) => (paaSiden ? r.over : 0);

  const tegnDelt = (r: Rad, etter: number) => {
    let { linjer } = r.celler.at(-1)!;
    let fortsetter = false;
    for (;;) {
      const naa = medLinjer(r, linjer, fortsetter);
      if (over(naa) + naa.hoeyde + etter <= plass()) return tegnRaden(naa);
      const rom = plass() - over(naa) - 2 * r.polstring[0];
      let faar = 0;
      for (let h = 0; faar < linjer.length; faar++)
        if ((h += linjer[faar]!.hoeyde + linjer[faar]!.over) > rom) break;
      let n = Math.min(faar, linjer.length - MINST_ETTER);
      while (n > 0 && linjer[n - 1]!.medNeste) n--;
      if (n < Math.min(MINST_FOER, foersteLinjer(linjer))) {
        if (!tomSide) {
          nySideFor(r);
          continue;
        }
        n = Math.max(1, faar);
      }
      if (n >= linjer.length) return tegnRaden(naa);
      tegnRaden(medLinjer(r, linjer.slice(0, n), fortsetter));
      linjer = linjer.slice(n);
      fortsetter = true;
      nySideFor(r);
    }
  };

  const tegnRadvis = (rader: Rad[]) => {
    for (const [i, r] of rader.entries()) {
      const etter = hoeydenEtter(rader, i);
      const samlet = r.hoeyde + etter <= sidehoeyde ? etter : 0;
      if (over(r) + r.hoeyde + samlet <= plass()) tegnRaden(r);
      else if (delbar(r)) tegnDelt(r, etter + 6 * l.stoerrelse <= sidehoeyde ? etter : 0);
      else {
        if (!tomSide) nySideFor(r);
        tegnRaden(r);
      }
    }
  };

  for (const gruppe of grupper) {
    if (hoeyden(gruppe, !paaSiden) <= plass()) gruppe.forEach(tegnRaden);
    else if (hoeyden(gruppe, true) <= sidehoeyde) {
      nySide();
      gruppe.forEach(tegnRaden);
    } else {
      const enheter: Rad[][] = [];
      for (const r of gruppe)
        if (r.medForrige && enheter.length) enheter.at(-1)!.push(r);
        else enheter.push([r]);
      for (const enhet of enheter) {
        if (hoeyden(enhet, !paaSiden) <= plass()) enhet.forEach(tegnRaden);
        else if (hoeyden(enhet, true) + (enhet[0]!.kolonnenavn?.hoeyde ?? 0) <= sidehoeyde) {
          nySideFor(enhet[0]!);
          enhet.forEach(tegnRaden);
        } else tegnRadvis(enhet);
      }
    }
  }
  lukkRammen();
  return y;
}
