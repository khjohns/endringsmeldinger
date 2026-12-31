import { svaretGjelderEtVarsel } from '../spor/vederlag/format.ts';
/** Varsler, krav og sendte svar i forløpene fra IV- og IM-tabellene. */

import { expect } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import type { Spor } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import type { Data } from './brevsak.ts';
import { type Hendelse, meddelt, type Posten } from './innsigelsesfasit.ts';
import {
  gjeldende,
  type Hjemmel,
  idene,
  kravet,
  medVarsler,
  type Sak,
  type Standpunkt,
  svaretPaaKravet,
  svaretPaaVarselet,
  TREKKET,
} from './innsigelsessak.ts';

/**
 * Varselet kravposten viser til: brevet av 12. oktober, et annet varsel fra før innsigelsen, et varsel
 * sendt senere i forløpet (`varsle`), et tidligere krav eller kravet selv. «Uendret» viser til varselet fra forrige versjon. En kravpost med fast sum
 * trenger ikke varsel.
 */
export type Valg =
  | 'uendret'
  | 'varselet'
  | 'annet varsel'
  | 'senere varsel'
  | 'første krav'
  | 'kravet'
  | 'fast sum';
export type Kravposter = Record<string, Valg>;
type Sagt = Partial<Record<string, Standpunkt>>;

/** Sammenlign hele det meddelte innholdet per brev med valgene som ble sendt i prøven. */
export function lest(s: Sak) {
  return tidligereSvar(s.u()).map(({ dokument: brev, dato: dag, svar, standpunkt: p }) => ({
    brev,
    dag,
    hjemmel: p.hjemmel,
    iTide: p.art !== 'ikke_svar' && p.iTide,
    post:
      !svaretGjelderEtVarsel(svar) &&
      (p.hjemmel === '34.1.3' || p.hjemmel === '34.3.3' || p.hjemmel === '34.4')
        ? p.gjelder
        : undefined,
  }));
}

/**
 * Forløpet i saken og i fasiten. Kravpostene har navnene fra tabellen, og den som har vært med før,
 * tas med igjen med samme betegnelse.
 */
export function forloep(hjemmel: Hjemmel) {
  const { s, varsler } = medVarsler(hjemmel, 2);
  const hendelser: Hendelse[] = [];
  const ider = new Map<string, string>();
  const versjoner: { id: string; navn: string[]; poster: Kravposter }[] = [];
  let staarKravet = false;
  const dagen = () => dagenTil(s);
  /** Varselet hver kravpost i det første kravet selv var (VS-U146 punkt 8). */
  const iFoersteKrav = new Map<string, string>();
  const varseletIFoersteKrav = (navn: string) =>
    iFoersteKrav.get(navn) ?? [...iFoersteKrav.values()][0];
  const varselet = (valg: Valg): Posten['valg'] =>
    valg === 'fast sum' || valg === 'uendret'
      ? undefined
      : valg === 'kravet'
        ? 'kravet'
        : {
            varsel: {
              varselet: varsler[0],
              'annet varsel': varsler[1],
              'senere varsel': varsler[2],
              'første krav': versjoner[0]?.id,
            }[valg],
          };

  /** Totalentreprenøren sender et varsel til. */
  const varsle = () => {
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Arbeid 3' }] });
    varsler[2] = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    hendelser.push({ art: 'varsel', dag: dagen(), id: varsler[2] });
  };

  const krav = (poster: Kravposter) => {
    const navn = Object.keys(poster);
    const forrige = staarKravet ? versjoner.at(-1)!.navn : [];
    const trekker = forrige.filter((x) => !navn.includes(x)).map((x) => ider.get(x)!);
    s.send(
      'TE',
      kravet(
        hjemmel,
        navn.map((x) => {
          const valg = varselet(poster[x]);
          return {
            id: ider.get(x),
            ...(poster[x] === 'uendret'
              ? {
                  varsel: kravposterI(gjeldende(s))
                    .find((p) => p.id === ider.get(x))
                    ?.varsler?.find((v) => v.hjemmel === hjemmel)?.id,
                }
              : valg === undefined
                ? { hjemmel: null }
                : valg === 'kravet'
                  ? { kravetErVarselet: true }
                  : {
                      varsel: poster[x] === 'første krav' ? varseletIFoersteKrav(x) : valg.varsel,
                    }),
          };
        }),
        trekker
      )
    );
    idene(s).forEach((id, i) => ider.set(navn[i], id));
    if (!versjoner.length)
      kravposterI(gjeldende(s)).forEach((p, i) => {
        const eget = p.varsler?.find((v) => v.hjemmel === hjemmel);
        if (eget) iFoersteKrav.set(navn[i], eget.id);
      });
    const id = gjeldende(s).id;
    hendelser.push({
      art: 'krav',
      spor: 'vederlag',
      dag: dagen(),
      id,
      poster: navn.map((x) => {
        const valg = varselet(poster[x]);
        return {
          id: ider.get(x)!,
          hjemmel: poster[x] === 'fast sum' ? null : hjemmel,
          valg,
        };
      }),
    });
    versjoner.push({ id, navn, poster });
    staarKravet = true;
  };

  const trekk = () => {
    s.send('TE', TREKKET);
    hendelser.push({ art: 'trekk', spor: 'vederlag', dag: dagen() });
    staarKravet = false;
  };

  const svaret = (sagt: Sagt, proevAvvisning = false): Data =>
    somNyttSvar(
      s,
      svaretPaaKravet(
        s,
        versjoner.at(-1)!.navn.map((x) => sagt[x] ?? 'ikke nevnt'),
        gjeldende(s),
        proevAvvisning
      )
    );
  /** Svaret på kravet. Gir brevet. */
  const svar = (sagt: Sagt): string => {
    const fullstendig: Sagt = Object.fromEntries(
      versjoner
        .at(-1)!
        .navn.filter((x) => versjoner.at(-1)!.poster[x] !== 'fast sum')
        .map((x) => [x, sagt[x] ?? 'i tide'])
    );
    const brev = s.send('BH', svaret(fullstendig)).event_id;
    hendelser.push({
      art: 'svar',
      dag: dagen(),
      brev,
      krav: versjoner.at(-1)!.id,
      uttalelser: uttalelsene(fullstendig),
    });
    return brev;
  };
  const uttalelsene = (sagt: Sagt) =>
    Object.entries(sagt).flatMap(([x, st]) =>
      st === 'ikke nevnt'
        ? []
        : [{ hjemmel, post: ider.get(x)!, varsel: null, iTide: st === 'i tide' }]
    );
  /** Svaret på varselet i brevet av 12. oktober. */
  const svarPaaVarselet = (sagt: 'for sent' | 'i tide' = 'for sent', paaNytt = false): string => {
    const kommando = svaretPaaVarselet(hjemmel, varsler[0], sagt);
    const brev = s.send(
      'BH',
      paaNytt
        ? {
            type: 'revisjon',
            erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
            svar: (kommando.svar as Data[])[0],
          }
        : kommando
    ).event_id;
    hendelser.push({
      art: 'svar',
      dag: dagen(),
      brev,
      krav: null,
      uttalelser: [{ hjemmel, varsel: varsler[0], iTide: sagt === 'i tide' }],
    });
    return brev;
  };

  return {
    s,
    varsle,
    krav,
    trekk,
    svar,
    svarPaaVarselet,
    sjekk: () => expect(lest(s)).toEqual(meddelt(hendelser)),
    varsler,
    /** Betegnelsen fra tabellen for kravposten med denne ID-en. */
    navnet: (id: string) => [...ider].find(([, x]) => x === id)?.[0],
    /** Regelen som hindrer svaret på kravet, eller `null`. */
    hindrer: (sagt: Sagt) => s.avvist('BH', svaret(sagt, true)),
    enighet: () => s.u().spor.vederlag.enighet !== null,
    godta: () =>
      s.send('TE', {
        type: 'aksept',
        spor: 'vederlag',
        svar: s.u().spor.vederlag.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      }),
  };
}

/** Er det svart på kravversjonen før, er svaret en revisjon. */
export function somNyttSvar(s: Sak, { svar, ...brev }: Data, spor: Spor = 'vederlag'): Data {
  const { gjeldendeSvar } = s.u().spor[spor];
  return gjeldendeSvar
    ? { ...brev, type: 'revisjon', erstatter: gjeldendeSvar.id, svar: (svar as Data[])[0] }
    : { ...brev, svar };
}

export const dagenTil = (s: Sak) => s.journal.at(-1)!.tidsstempel.slice(0, 10);

/** Kravpostene viser til varselet av 12. oktober. */
export const med = (...navn: string[]): Kravposter =>
  Object.fromEntries(navn.map((x) => [x, 'varselet' as const]));
