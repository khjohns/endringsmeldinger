/** Kommandoer for de åtte bestemmelsene, brukt i kjernen og i svarskjemaene. */
import { regnUtSvar } from '../frosset/utregning.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import type { Spor } from '../typer.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import type { Utledning } from '../utledning/typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  utenFelt,
  somSvar,
} from './brevsak.ts';
import { dagenTil, somNyttSvar } from './innsigelsesforloep.ts';
import { type Sak, SVIKT } from './innsigelsessak.ts';
import { dokument } from './omleggingsforloep.ts';

const FRISTKRAVET = utenFelt(FRISTKRAV, 'varsel');
export const fristkrav = (dager: number): Data => ({
  ...FRISTKRAVET,
  innhold: { frister: [{ navn: 'Sluttfristen', dager }] },
});
export const fastSum = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [{ betegnelse: 'P1', beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep }],
  },
});
export const produktivitet = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      {
        betegnelse: 'P1',
        beskrivelse: 'Nedsatt produktivitet',
        saerskilt: 'produktivitet',
        varsler: [{ hjemmel: '34.1.3', kravet: true }],
        oppgjoersform: 'tilbud',
        beloep,
      },
    ],
  },
});
export const trekk = (spor: Spor): Data => ({ type: 'trekk', spor });
export const FORESPORSELEN = {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
  gjelder: 'Forsinket levering av tegninger.',
};

/** Svaret på det gjeldende kravet i sporet. */
export function svaret(s: Sak, spor: Spor, vurderinger: Data): Data {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const v = spor === 'frist' ? medFristen(vurderinger) : vurderinger;
  const resultat = regnUtSvar(
    spor,
    v,
    {
      krav,
      paaberopelse: spor === 'forhold' ? krav : u.spor.forhold.gjeldendeKrav,
      ...(spor === 'frist' ? { foresporsel: foresporselForFristsvar(u) } : {}),
    },
    KJERNE.regler
  ) as Data;
  return somNyttSvar(s, { type: 'brev', svar: [svar(spor, krav.id, v, resultat)] }, spor);
}
/** Med `sammeDag` sendes det neste brevet samme dag. */
export const svarer = (s: Sak, spor: Spor, vurderinger: Data, sammeDag = false) =>
  s.send('BH', svaret(s, spor, vurderinger), sammeDag).event_id;

export const vederlaget = (s: Sak, rest: Data, hoved?: boolean): Data => ({
  ...(hoved === undefined ? {} : { hovedkrav_varslet_i_tide: hoved }),
  kravposter: kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => ({
    gjelder: p.id,
    vurdering: 'godkjent',
    aksepterer: true,
    ...rest,
  })),
});
export const nedsattProduktivitet = (s: Sak, iTide: boolean): Data => ({
  hovedkrav_varslet_i_tide: true,
  kravposter: kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => ({
    gjelder: p.id,
    vurdering: 'godkjent',
    aksepterer: true,
    saerskilt_varslet_i_tide: iTide,
    ...(iTide ? {} : { begrenset_beloep: 10000 }),
  })),
});
export const fristen = (rest: Data): Data => ({
  frist_varsel_ok: true,
  spesifisert_krav_ok: true,
  vilkar_oppfylt: true,
  dager: 20,
  ...rest,
});

/** Bestemmelsene med ett varsel for hele kravet, med kravet, en ny versjon av det og svaret på det. */
export const FELLES = {
  '32.2': {
    spor: 'forhold',
    foerst: [],
    krav: PAABEROPELSE,
    nyVersjon: { ...PAABEROPELSE, utdypning: 'Byggherren har også pålagt andre peler.' },
    svar: (_: Sak, iTide: boolean): Data => ({
      resultat: 'godkjent',
      grunnlag_varslet_i_tide: iTide,
    }),
  },
  '33.4': {
    spor: 'frist',
    foerst: [['TE', PAABEROPELSE]],
    krav: fristkrav(20),
    nyVersjon: fristkrav(25),
    svar: (_: Sak, iTide: boolean): Data => fristen({ frist_varsel_ok: iTide }),
  },
  '33.6.2': {
    spor: 'frist',
    foerst: [
      ['TE', PAABEROPELSE],
      ['BH', FORESPORSELEN],
    ],
    krav: fristkrav(20),
    nyVersjon: fristkrav(25),
    svar: (_: Sak, iTide: boolean): Data => ({
      frist_varsel_ok: true,
      foresporsel_svar_ok: iTide,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      dager: 20,
    }),
  },
  '34.1.2': {
    spor: 'vederlag',
    foerst: [['TE', SVIKT]],
    krav: fastSum(80000),
    nyVersjon: fastSum(90000),
    svar: (s: Sak, iTide: boolean): Data => vederlaget(s, {}, iTide),
  },
  '34.1.3': {
    spor: 'vederlag',
    foerst: [['TE', SVIKT]],
    krav: produktivitet(40000),
    nyVersjon: produktivitet(60000),
    svar: (s: Sak, iTide: boolean): Data => nedsattProduktivitet(s, iTide),
  },
} as const satisfies Record<
  string,
  {
    spor: Spor;
    foerst: readonly (readonly ['TE' | 'BH', Data])[];
    krav: Data;
    nyVersjon: Data;
    svar: (s: Sak, iTide: boolean) => Data;
  }
>;
export type Fellesbestemmelse = keyof typeof FELLES;
export const FELLESBESTEMMELSENE = Object.keys(FELLES) as Fellesbestemmelse[];

function nyVersjon(s: Sak, hjemmel: Fellesbestemmelse): Data {
  if (hjemmel !== '34.1.3') return FELLES[hjemmel].nyVersjon;
  const p = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0];
  const innhold = FELLES[hjemmel].nyVersjon.innhold as Data;
  return {
    ...FELLES[hjemmel].nyVersjon,
    innhold: {
      kravposter: (innhold.kravposter as Data[]).map((post) => ({
        ...post,
        varsler: [{ hjemmel, varsel: p.varsler![0].id }],
      })),
    },
  };
}

/** Kravet er selv varselet, og byggherren har svart at det kom for sent. */
export function forSent(hjemmel: Fellesbestemmelse, sammeDag = false) {
  const x = FELLES[hjemmel];
  const s = sak();
  for (const [part, kommando] of x.foerst) s.send(part, kommando);
  s.send('TE', hjemmel === '33.6.2' ? somSvar(s, x.krav) : x.krav);
  const dokument = svarer(s, x.spor, x.svar(s, false), sammeDag);
  return {
    s,
    dokument,
    dag: dagenTil(s),
    nyVersjon: () => s.send('TE', nyVersjon(s, hjemmel)),
    svarer: (iTide: boolean) => svarer(s, x.spor, x.svar(s, iTide)),
    svaret: (iTide: boolean) => svaret(s, x.spor, x.svar(s, iTide)),
  };
}

/** Siste meddelte standpunkt etter 33.4, når det er en innsigelse. */
export function innsigelsenMotFristvarselet(u: Utledning) {
  const x = tidligereSvar(u)
    .reverse()
    .find(({ standpunkt: p }) => p.hjemmel === '33.4');
  return x && x.standpunkt.art === 'rettidighet' && !x.standpunkt.iTide ? x : null;
}
/** Saken med innsigelsen, brevet den sto i og dagen det ble sendt. */
export interface Tilfellet {
  s: Sak;
  dokument: string;
  dag: string;
}
/** Kravet som viser til varselet i dokumentet. */
export const kravetMedDokumentet = (hjemmel: '33.4' | '34.1.2', varsel: Data): Data => {
  const { krav } = FELLES[hjemmel];
  return { ...krav, innhold: { ...(krav.innhold as Data), viser_til: [varsel] } };
};

/** Kravet viser til et varsel i et dokument, og byggherren har svart at det kom for sent. */
export function medVarselIDokumentet(hjemmel: '33.4' | '34.1.2'): Tilfellet & { varsel: Data } {
  const { spor, foerst, svar } = FELLES[hjemmel];
  const s = sak();
  for (const [part, kommando] of foerst) s.send(part, kommando);
  const varsel = dokument(s, hjemmel, '2026-09-02') as Data;
  s.send('TE', kravetMedDokumentet(hjemmel, varsel));
  return { s, dokument: svarer(s, spor, svar(s, false)), dag: dagenTil(s), varsel };
}

/** Innsigelsen mot dagene i det første fristkravet (§ 33.6.1). */
export function motDagene(): Tilfellet {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', fristkrav(20));
  const vurderingene = fristen({ spesifisert_krav_ok: false, dager_maatte_forstaa: 4 });
  return { s, dokument: svarer(s, 'frist', vurderingene), dag: dagenTil(s) };
}
