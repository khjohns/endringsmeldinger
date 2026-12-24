/**
 * Et forløp med vederlagskravet, varslene for kravpostene (punkt 34.3.3 og 34.4) og byggherrens svar, til
 * radene i beslutningstabellene (`innsigelsestabellen.test.ts` og `innsigelsesregelen.test.ts`). Utfallet
 * prøves mot raden for både fasiten (`innsigelsesfasit.ts`) og kjernen.
 */

import { expect } from 'vitest';
import {
  innsigelseneFoer,
  innsigelserUtenKravpost,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import type { Spor } from '../typer.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import type { Data } from './brevsak.ts';
import { type Hendelse, innsigelseneEtterVedtakene, type Posten } from './innsigelsesfasit.ts';
import {
  gjeldende,
  type Hjemmel,
  idene,
  innlegget,
  kravet,
  lagtTil,
  medVarsler,
  type Sak,
  type Standpunkt,
  svaretBarePaaVarselet,
  svaretPaaKravet,
  svaretPaaVarselet,
  TREKKET,
  utenUtdypning,
} from './innsigelsessak.ts';

/**
 * Varselet kravposten viser til: brevet av 12. oktober, et annet varsel fra før innsigelsen, et varsel
 * sendt senere i forløpet (`varsle`), et tidligere krav eller kravet selv. «Uendret» sier ikke noe om varselet, så valget fra forrige versjon står. En kravpost med fast sum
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
export type Utfall = 'gjelder ikke' | { staar: string } | { maaTaStilling: string };

/**
 * Forløpet i saken og i fasiten. Kravpostene har navnene fra tabellen, og den som har vært med før,
 * tas med igjen med samme betegnelse. Med `bareFasiten` sendes ikke noe til kjernen.
 */
export function forloep(hjemmel: Hjemmel, { bareFasiten = false } = {}) {
  const { s, varsler } = medVarsler(hjemmel, 2);
  const hendelser: Hendelse[] = [];
  const ider = new Map<string, string>();
  const versjoner: { id: string; navn: string[] }[] = [];
  let staarKravet = false;
  let nr = 10;
  const dagen = () => (bareFasiten ? `2026-10-${++nr}` : dagenTil(s));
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
    if (bareFasiten) varsler[2] = 'varsel 3';
    else {
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Arbeid 3' }] });
      varsler[2] = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    }
    hendelser.push({ art: 'varsel', dag: dagen(), id: varsler[2] });
  };

  /** Med `grunner` har kravpostene grunnen til justeringen, som bare fasiten kjenner (#3413). */
  const krav = (poster: Kravposter, grunner: Record<string, string> = {}) => {
    if (Object.keys(grunner).length && !bareFasiten) throw new Error('Kjernen har ikke grunnen');
    const navn = Object.keys(poster);
    const forrige = staarKravet ? versjoner.at(-1)!.navn : [];
    const trekker = forrige.filter((x) => !navn.includes(x)).map((x) => ider.get(x)!);
    if (!bareFasiten) {
      s.send(
        'TE',
        kravet(
          hjemmel,
          navn.map((x) => {
            const valg = varselet(poster[x]);
            return {
              id: ider.get(x),
              ...(poster[x] === 'uendret'
                ? {}
                : valg === undefined
                  ? { hjemmel: null }
                  : valg === 'kravet'
                    ? { kravetErVarselet: true }
                    : { varsel: valg.varsel }),
            };
          }),
          trekker
        )
      );
      idene(s).forEach((id, i) => ider.set(navn[i], id));
    } else for (const x of navn) ider.set(x, ider.get(x) ?? x);
    const id = bareFasiten ? `krav ${versjoner.length + 1}` : gjeldende(s).id;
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
          grunn: grunner[x],
        };
      }),
    });
    versjoner.push({ id, navn });
    staarKravet = true;
  };

  const trekk = () => {
    if (!bareFasiten) s.send('TE', TREKKET);
    hendelser.push({ art: 'trekk', spor: 'vederlag', dag: dagen() });
    staarKravet = false;
  };

  const kommandoen = (sagt: Sagt, sendt: string | null = null) =>
    svaretPaaKravet(
      s,
      versjoner.at(-1)!.navn.map((x) => sagt[x] ?? 'ikke nevnt'),
      gjeldende(s),
      sendt
    );
  const fraLoesningen = (sagt: Sagt): Data => somNyttSvar(s, kommandoen(sagt));
  const epost = (sagt: Sagt): Data => {
    const dag = dagenTil(s);
    return lagtTil(somNyttSvar(s, utenUtdypning(kommandoen(sagt, dag))), dag);
  };
  /** Svaret på kravet fra løsningen, eller i en e-post som legges til. Gir brevet. */
  const svar = (sagt: Sagt, somEpost = false): string => {
    let brev = `brev ${hendelser.length + 1}`;
    if (!bareFasiten) {
      if (somEpost) s.send('TE', innlegget(s));
      brev = s.send('BH', somEpost ? epost(sagt) : fraLoesningen(sagt)).event_id;
    }
    hendelser.push({
      art: 'svar',
      dag: dagen(),
      lagtTil: somEpost,
      brev,
      krav: versjoner.at(-1)!.id,
      uttalelser: uttalelsene(sagt),
    });
    return brev;
  };
  const uttalelsene = (sagt: Sagt) =>
    Object.entries(sagt).flatMap(([x, st]) =>
      st === 'ikke nevnt'
        ? []
        : [{ hjemmel, post: ider.get(x)!, varsel: null, iTide: st === 'i tide' }]
    );
  /** Svaret bare på varselet: brevet av 12. oktober, eller kravet for kravpostene i `sagt`. */
  const svarPaaVarselet = (
    sagt: 'for sent' | 'i tide' | Partial<Record<string, 'for sent' | 'i tide'>> = 'for sent',
    paaNytt = false
  ): string => {
    let brev = `brev ${hendelser.length + 1}`;
    if (!bareFasiten) {
      const kommando =
        typeof sagt === 'object'
          ? svaretBarePaaVarselet(
              s,
              hjemmel,
              Object.entries(sagt).map(([x, st]) => [ider.get(x)!, st!])
            )
          : svaretPaaVarselet(hjemmel, varsler[0], sagt);
      brev = s.send(
        'BH',
        paaNytt
          ? {
              type: 'revisjon',
              erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
              svar: (kommando.svar as Data[])[0],
            }
          : kommando
      ).event_id;
    }
    hendelser.push({
      art: 'svar',
      dag: dagen(),
      lagtTil: false,
      brev,
      ...(typeof sagt === 'object'
        ? { krav: versjoner.at(-1)!.id, bareVarselet: true, uttalelser: uttalelsene(sagt) }
        : { krav: null, uttalelser: [{ hjemmel, varsel: varsler[0], iTide: sagt === 'i tide' }] }),
    });
    return brev;
  };

  const forKravpostene = (
    staar: readonly { gjelder: string; dokument: string }[],
    uavklart: readonly { gjelder: string; dokument: string }[]
  ): Record<string, Utfall> =>
    Object.fromEntries(
      versjoner.at(-1)!.navn.map((x) => {
        const [mot, maa] = [staar, uavklart].map((i) => i.find((y) => y.gjelder === ider.get(x)));
        expect(mot && maa, `${x} kan ikke både ha innsigelsen og være uavklart`).toBeUndefined();
        return [
          x,
          mot ? { staar: mot.dokument } : maa ? { maaTaStilling: maa.dokument } : 'gjelder ikke',
        ];
      })
    );
  /** Utfallet for hver kravpost i kravet er `rad`, både i fasiten og i kjernen. */
  const gir = (rad: Record<string, Utfall>) => {
    const fasit = innsigelseneEtterVedtakene(hendelser, null).map((i) => ({
      ...i,
      dokument: i.brev,
    }));
    expect(
      forKravpostene(
        fasit.filter((i) => !i.maaTaStilling),
        fasit.filter((i) => i.maaTaStilling)
      ),
      'fasiten'
    ).toEqual(rad);
    if (bareFasiten) return;
    const p = sakenNaa(s.u());
    expect(
      forKravpostene(innsigelseneFoer(p, 'vederlag'), uavklarteInnsigelser(p, 'vederlag')),
      'kjernen'
    ).toEqual(rad);
  };
  return {
    s,
    varsle,
    krav,
    trekk,
    svar,
    svarPaaVarselet,
    gir,
    varsler,
    /** Betegnelsen fra tabellen for kravposten med denne ID-en. */
    navnet: (id: string) => [...ider].find(([, x]) => x === id)?.[0],
    /** Regelen som hindrer svaret på kravet fra løsningen, eller `null`. */
    hindrer: (sagt: Sagt) => s.avvist('BH', fraLoesningen(sagt)),
    /** Regelen som hindrer at svaret på kravet legges til som en e-post, eller `null`. */
    hindrerEpost: (sagt: Sagt) => s.avvist('BH', epost(sagt)),
    vises: () => innsigelserUtenKravpost(sakenNaa(s.u())).length > 0,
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

export const IKKE = 'gjelder ikke';
