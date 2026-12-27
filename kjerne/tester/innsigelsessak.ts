/**
 * Saken med vederlagskrav, varsler etter § 34.3.3 og § 34.4 og byggherrens svar på dem, til testene av
 * innsigelsene (`trekkogsend.test.ts` og `innsigelsestabellen.test.ts`).
 */

import { UgyldigVurdering } from '../regler/feil.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import type { InnsigelseFoer } from '../frosset/standpunkt.ts';
import { innsigelseneFoer, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, KLAR_OVER, PAABEROPELSE, sak, svar } from './brevsak.ts';

export type Sak = ReturnType<typeof sak>;
export type Hjemmel = '34.3.3' | '34.4';
export type Standpunkt = 'for sent' | 'i tide' | 'ikke nevnt';

export const HJEMLER: readonly Hjemmel[] = ['34.3.3', '34.4'];
export const OPPGJOERET: Record<Hjemmel, Data> = {
  '34.3.3': { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
  '34.4': { oppgjoersform: 'regningsarbeid' },
};

/** Oppgjørsformen for en kravpost, også en som ikke trenger varsel. */
export const oppgjoeret = (hjemmel: Hjemmel | null): Data =>
  hjemmel ? OPPGJOERET[hjemmel] : { oppgjoersform: 'tilbud', beloep: 1000 };

export interface Post {
  id?: string;
  /** Varselet valgt i denne versjonen, eller `undefined` når versjonen ikke sier noe om det. */
  varsel?: string;
  /** Versjonen sier at kravet er varselet. */
  kravetErVarselet?: boolean;
  /** Oppgjørsformen når den ikke følger bestemmelsen testen prøver, og `null` for fast sum. */
  hjemmel?: Hjemmel | null;
}

/** Saken med påberopelsen og `antall` varsler om hvert sitt arbeid. */
export function medVarsler(hjemmel: Hjemmel, antall = 1) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  for (let i = 0; i < antall; i++)
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: `Arbeid ${i + 1}` }] });
  return { s, varsler: s.u().spor.vederlag.kravpostvarsler.map((v) => v.id) };
}

export const kravet = (
  hjemmel: Hjemmel,
  poster: readonly Post[],
  trekker: string[] = []
): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    ...(trekker.length ? { trekker } : {}),
    kravposter: poster.map(({ id, varsel, kravetErVarselet, hjemmel: egen }, i) => ({
      ...(id ? { id } : {}),
      beskrivelse: `Arbeid ${i + 1}`,
      ...oppgjoeret(egen === undefined ? hjemmel : egen),
      ...(varsel ? { varsler: [{ hjemmel: egen ?? hjemmel, varsel }] } : {}),
      ...(kravetErVarselet ? { varsler: [{ hjemmel: egen ?? hjemmel, kravet: true }] } : {}),
    })),
  },
});

/** Påberopelsen av et forhold som krever varsel etter § 34.1.2. */
export const SVIKT = {
  type: 'krav',
  spor: 'forhold',
  innhold: { hovedkategori: 'svikt', underkategori: 'prosjektering', ...KLAR_OVER },
  utdypning: 'Tegningene er endret.',
};

export const TREKKET = { type: 'trekk', spor: 'vederlag' };

export const gjeldende = (s: Sak) => s.u().spor.vederlag.gjeldendeKrav!;
export const idene = (s: Sak) => kravposterI(gjeldende(s)).map((p) => p.id);

export const iTide = (x: Standpunkt) =>
  x === 'ikke nevnt' ? {} : { varslet_i_tide: x === 'i tide' };

/** Svaret på det gjeldende vederlagskravet, eller på `krav`, med ett standpunkt per kravpost. */
export function svaretPaaKravet(
  s: Sak,
  standpunkter: readonly Standpunkt[],
  krav = gjeldende(s),
  proevAvvisning = false
): Data {
  const v = {
    kravposter: kravposterI(krav).map((p, i) => ({
      gjelder: p.id,
      aksepterer: true,
      ...(p.oppgjoersform === 'enhetspriser' ? { godtar_justering: true } : {}),
      ...(p.oppgjoersform === 'tilbud' ? { vurdering: 'godkjent' } : iTide(standpunkter[i])),
    })),
  };
  const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
  let resultat: Data;
  try {
    resultat = regnUtSvar(
      'vederlag',
      v,
      { krav, paaberopelse, staar: innsigelseneFoer(s.u(), 'vederlag', krav.id) },
      KJERNE.regler
    );
  } catch (feil) {
    if (!proevAvvisning || !(feil instanceof UgyldigVurdering)) throw feil;
    resultat = {};
  }
  return { type: 'brev', svar: [svar('vederlag', krav.id, v, resultat)] };
}

export const svaretPaaVarselet = (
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

/** Svaret bare på varselet i det gjeldende kravet, for kravpostene i `sagt` (VS-U96 punkt 38). */
export const svaretBarePaaVarselet = (
  s: Sak,
  hjemmel: Hjemmel,
  sagt: readonly (readonly [post: string, Exclude<Standpunkt, 'ikke nevnt'>])[]
): Data => ({
  type: 'brev',
  svar: [
    {
      ...svar(
        'vederlag',
        gjeldende(s).id,
        {
          kravposter: sagt.map(([gjelder, x]) => ({
            gjelder,
            ...iTide(x),
            ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
          })),
        },
        {},
        null
      ),
      bare_varselet: true,
    },
  ],
});

const brevene = (s: Sak, alle: readonly InnsigelseFoer[]): (string | null)[] =>
  idene(s).map((id) => alle.find((i) => i.gjelder === id)?.dokument ?? null);

/** Brevet innsigelsen som står mot varselet for hver kravpost, er i, eller `null` uten en innsigelse. */
export const innsigelsene = (s: Sak) => brevene(s, innsigelseneFoer(s.u(), 'vederlag'));

/** Brevet innsigelsen byggherren må ta stilling til for hver kravpost, er i, eller `null`. */
export const uavklarte = (s: Sak) => brevene(s, uavklarteInnsigelser(s.u(), 'vederlag'));
