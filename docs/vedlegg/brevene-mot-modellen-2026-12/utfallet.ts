/**
 * Utfallet av en sak på én felles form, lest av dagens kjerne og av JSON fra modellen. Navnet på posten er plassen i kravet, og
 * beløpene er i kroner. Prøvekode, ikke produksjon.
 */
import { kravposterI } from '../../../kjerne/spor/vederlag/format.ts';
import { innholdIFristen } from '../../../kjerne/spor/frist/format.ts';
import type { Krav, Svar } from '../../../kjerne/typer.ts';
import type { Utledning } from '../../../kjerne/utledning/typer.ts';
import { avsluttetAvTe, enighetensVirkning } from '../../../kjerne/utledning/predikater.ts';
import type { Data } from './kjernen.ts';

/** Tilfellene for én post, i rekkefølge: «innsigelsen → det som gjelder hvis den fører fram», og til slutt «ellers → …». */
export type Tilfellene = string[];
export type Sporet = {
  krav: string[] | null;
  svar: Tilfellene[] | null;
  /** Det første tilfellet i hver post: det partene er enige om når svaret er godtatt eller er kravet. */
  sammenfall: string[] | null;
  avklart: boolean;
};
export type Utfallet = {
  forholdet: { staar: boolean; avklart: boolean };
  vederlaget: Sporet;
  fristen: Sporet;
  avsluttet: boolean;
};

const verdi = (t: Tilfellene) => t[0]!.split(' → ')[1]!;
const FORM: Data = {
  enhetspriser: 'kontraktens enhetspriser',
  regningsarbeid: 'regning',
  regning: 'regning',
  justerteEnhetspriser: 'justerte enhetspriser',
};

// ---- Modellen ----

function oppgjoer(o: unknown, slag: 'vederlaget' | 'fristen'): string {
  if (typeof o === 'number') return slag === 'vederlaget' ? `${o * 1000} kr` : `${o} dager`;
  if (typeof o === 'string') return FORM[o];
  const b = (o as Data).begrenset;
  return `${FORM[typeof b === 'string' ? b : b.form]} med begrensning`;
}
const innsigelsen = (i: any): string =>
  i === 'ikkeHindret' ? 'ikke hindret' : i === 'annenForm' ? 'annen form' : i.forSent.slice(1).replaceAll('_', '.');

export const modellensLedd = (t: Data, slag: 'vederlaget' | 'fristen'): Tilfellene => [
  ...(t.hvis as Data[]).map((h) => `${innsigelsen(h.innsigelse)} → ${oppgjoer(h.svar, slag)}`),
  `ellers → ${t.berOmTilbud ? 'ber om tilbud' : oppgjoer(t.ellers, slag)}`,
  ...(t.merknad344 ? ['merknad 34.4 → uten følge'] : []),
];

export function modellensUtfall(u: Data): Utfallet {
  const spor = (slag: 'vederlaget' | 'fristen'): Sporet => ({
    krav: u[slag].krav?.map((p: Data) => oppgjoer(p.oppgjoer, slag)) ?? null,
    svar: u[slag].svar?.map((t: Data) => modellensLedd(t, slag)) ?? null,
    sammenfall: u[slag].sammenfall?.map((p: Data) => oppgjoer(p.oppgjoer, slag)) ?? null,
    avklart: u[slag].avklart !== null,
  });
  return {
    forholdet: { staar: u.forholdetStaar, avklart: u.forholdetAvklart },
    vederlaget: spor('vederlaget'),
    fristen: spor('fristen'),
    avsluttet: u.avsluttet,
  };
}

// ---- Kjernen ----

function kravet(k: Krav): { id: string; verdi: string }[] {
  if (k.spor === 'frist')
    return (innholdIFristen(k).frister as Data[]).map((f) => ({ id: f.id, verdi: `${f.dager} dager` }));
  const s = (k.innhold as Data).saerskilt?.produktivitet;
  return [
    ...([...kravposterI(k)] as Data[]).map((p) => ({
      id: p.id as string,
      verdi:
        p.oppgjoersform === 'tilbud'
          ? `${p.beloep} kr`
          : p.justert
            ? 'justerte enhetspriser'
            : FORM[p.oppgjoersform],
    })),
    ...(s ? [{ id: 'saerskilt', verdi: `${s.beloep} kr` }] : []),
  ];
}

export function kjernensSvar(s: Svar, krav: Krav): Tilfellene[] {
  const p = s.standpunkter as Data[];
  const sent = (hjemmel: string, gjelder?: string) =>
    p.find((x) => x.art === 'rettidighet' && x.hjemmel === hjemmel && !x.iTide && (gjelder === undefined || x.gjelder === gjelder));
  if (s.spor === 'frist') {
    const spes = p.find((x) => x.art === 'spesifisering' && !x.iTide);
    return kravet(krav).map(({ id }) => [
      ...(sent('33.4') ? ['33.4 → 0 dager'] : []),
      ...(sent('33.6.2') ? ['33.6.2 → 0 dager'] : []),
      ...(p.some((x) => x.art === 'hindring' && !x.oppfylt) ? ['ikke hindret → 0 dager'] : []),
      ...(spes ? [`33.6.1 → ${spes.maatteForstaa.find((x: Data) => x.frist === id).dager} dager`] : []),
      `ellers → ${p.find((x) => x.art === 'dager' && x.gjelder === id)!.vurdert} dager`,
    ]);
  }
  const poster = [...kravposterI(krav)] as Data[];
  return kravet(krav).map(({ id }) => {
    const saerskilt = id === 'saerskilt';
    const post = poster.find((x) => x.id === id);
    const min = (x: Data) => (saerskilt ? x.saerskilt === 'produktivitet' : x.gjelder === id);
    const beloep = p.find((x) => x.art === 'beloep' && min(x));
    const form = p.find((x) => x.art === 'oppgjoersform' && min(x));
    const justering = p.find((x) => x.art === 'justering' && min(x));
    const v3413 = saerskilt ? sent('34.1.3') : undefined;
    const v3433 = post?.justert ? sent('34.3.3', id) : undefined;
    const v344 = post?.oppgjoersform === 'regningsarbeid' ? sent('34.4', id) : undefined;
    const ellers = form?.kreverTilbud
      ? 'ber om tilbud'
      : form && !form.aksepterer
        ? FORM[form.oensket]
        : beloep?.godkjent !== undefined
          ? `${beloep.godkjent} kr`
          : post?.justert && justering?.godtar
            ? 'justerte enhetspriser'
            : FORM[post!.oppgjoersform];
    return [
      ...(sent('34.1.2') ? ['34.1.2 → 0 kr'] : []),
      ...(v3413 ? [`34.1.3 → ${v3413.begrenset} kr`] : []),
      ...(v3433 ? ['34.3.3 → justerte enhetspriser med begrensning'] : []),
      `ellers → ${ellers}`,
      ...(v344 ? ['merknad 34.4 → uten følge'] : []),
    ];
  });
}

export function kjernensUtfall(u: Utledning): Utfallet {
  const spor = (n: 'vederlag' | 'frist'): Sporet => {
    const x = u.spor[n];
    const krav = x.gjeldendeKrav;
    const svar = krav && x.gjeldendeSvar && !x.gjeldendeSvar.bareVarselet ? kjernensSvar(x.gjeldendeSvar, krav) : null;
    const virkning = enighetensVirkning(u, n);
    return {
      krav: krav && kravet(krav).map((p) => p.verdi),
      svar,
      sammenfall: x.enighet && svar ? svar.map(verdi) : null,
      avklart: virkning === 'virksom',
    };
  };
  return {
    forholdet: { staar: !!u.spor.forhold.gjeldendeKrav && !u.forholdAvvist, avklart: u.forholdAvklart },
    vederlaget: spor('vederlag'),
    fristen: spor('frist'),
    avsluttet: avsluttetAvTe(u),
  };
}

/** Feltene der to utfall er ulike, med begge verdiene. */
export function ulikheter(a: Utfallet, b: Utfallet): { felt: string; a: string; b: string }[] {
  const flat = (x: Utfallet) => ({
    'forholdet staar': x.forholdet.staar,
    'forholdet avklart': x.forholdet.avklart,
    ...Object.fromEntries(
      (['vederlaget', 'fristen'] as const).flatMap((s) =>
        (['krav', 'svar', 'sammenfall', 'avklart'] as const).map((f) => [`${s} ${f}`, x[s][f]])
      )
    ),
    avsluttet: x.avsluttet,
  });
  const [x, y] = [flat(a), flat(b)] as Data[];
  return Object.keys(x!).flatMap((felt) => {
    const [p, q] = [JSON.stringify(x![felt]), JSON.stringify(y![felt])];
    return p === q ? [] : [{ felt, a: p!, b: q! }];
  });
}
