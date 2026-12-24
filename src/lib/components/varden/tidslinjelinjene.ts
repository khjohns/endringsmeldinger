/**
 * Datoene i tidslinja ved siden av et skjema (U-10 til U-14 i BF-52): alt som er datert i forholdet og
 * i kravet brevet gjelder. Datoene leses av kjernen som i tabellene i skjemaet (`varselsdatoene.ts`,
 * G-10), på dagen for et svar lagt til. Modulen avgjør ingenting selv.
 */

import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import type { OppgittDatofelt, Spor, Varselhjemmel } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  akseptfristen,
  datoeneVedVarselet,
  utsagnetMedDatoen,
  type SakenPaaDagen,
} from '#lib/kjernesak/kontekst.svelte.ts';
import {
  brevene,
  dagenSendt,
  datoopplysningene,
  datorettingene,
  kunnskapsdatoenSvaretLesesMed,
  type Brevet,
  type Brevref,
} from './lesing';
import { OPPGITT, TIDSLINJE, kl } from './tekster';
import {
  akseptfristene,
  varsellinjeneIForholdet,
  varsellinjeneIFristen,
  varsellinjeneIVederlaget,
  type Fristlinje,
} from './varsellinjene';

export interface Datolinje {
  noekkel: string;
  /** Kalenderdagen. */
  naar: string;
  merke: 'oppgitt' | 'sendt' | 'registrert';
  hva: string;
  /** Varselet brevet også er, trekket av kravet eller beskrivelsen av korrespondansen (U-11, U-12). */
  tillegg: string[];
  kilde: string;
  /** Datoen står også når tidslinja er kortet ned (U-13). */
  hoved: boolean;
}

/** Et varsel eller et krav i brevet, med datoen som gjaldt på dagen. */
interface Element {
  id: string;
  dato: string;
  hjemmel: Varselhjemmel | null;
}

/** Datoene totalentreprenøren har oppgitt i forholdet, og i vederlaget datoen etter punkt 34.1.3. */
function oppgitteLinjer(p: SakenPaaDagen, spor: Spor): Datolinje[] {
  const linja = (
    hva: OppgittDatofelt | 'klar_over_utgiftene',
    o: { dato: string; brev: Brevref; forrige: { dato: string; brev: Brevref } | null } | null
  ): Datolinje[] =>
    o
      ? [
          {
            noekkel: `oppgitt-${hva}`,
            naar: o.dato,
            merke: 'oppgitt',
            hva: OPPGITT[hva],
            tillegg: [],
            kilde: o.forrige
              ? TIDSLINJE.endret(o.brev, o.forrige)
              : TIDSLINJE.oppgitt('TE', o.brev),
            hoved: true,
          },
        ]
      : [];
  const opplysningene = datoopplysningene(p.saken);
  const siste = (felt: OppgittDatofelt) => {
    const id = datoeneVedVarselet(p, '32.2', undefined, felt).klarOver?.id;
    return opplysningene.find((o) => o.id === id) ?? null;
  };
  return [
    ...linja('paalegg_mottatt', siste('paalegg_mottatt')),
    ...linja('klar_over_forholdet', siste('klar_over_forholdet')),
    ...(spor === 'vederlag'
      ? linja('klar_over_utgiftene', kunnskapsdatoenSvaretLesesMed(p.saken, p.dag))
      : []),
  ];
}

/** Hva brevet er etter kontrakten, også når det er lagt til (U-11). */
const artenAv = (b: Brevet): Brevet['art'] =>
  b.art === 'registrert' && b.kategori !== null && b.kategori !== 'dokumentasjon'
    ? b.kategori
    : b.art;

/** Kravene og varslene i brevet, også i motpartens registrering av samme korrespondanse (OV-U132). */
function elementeneI(p: SakenPaaDagen, b: Brevet): Element[] {
  const ider = new Set([b.id, ...b.ogsaaLagtTil.map((o) => o.id)]);
  return p.saken.journal.flatMap((h) => {
    if (h.art !== 'dokument' || !ider.has(h.dokument.id)) return [];
    const varslene = h.dokument.utsagn.filter((x) => x.art === 'varsel');
    return [
      ...h.dokument.krav.map((k) => ({ id: k.id, hjemmel: null })),
      ...varslene.map((v) => ({ id: v.id, hjemmel: v.hjemmel })),
    ].map((e) => ({ ...e, dato: utsagnetMedDatoen(p, e.id)?.dato ?? dagenSendt(b) }));
  });
}

/**
 * Linjene for brevene i forholdet og sporet. Et brev har én linje, og én til når bare noen av varslene
 * i det har fått en rettet dato.
 */
function brevlinjene(p: SakenPaaDagen, spor: Spor, regler?: Regelsett): Datolinje[] {
  const u: Utledning = p.dag === null ? p.saken : { ...p.saken, rettinger: [...p.rettinger] };
  const alle = brevene(u);
  const vist = alle.filter(
    (b) =>
      b.vistI === null &&
      (b.spor.includes(spor) || b.spor.includes('forhold')) &&
      (p.dag === null || dagenSendt(b) <= p.dag)
  );
  const varslene = [
    ...varsellinjeneIForholdet(u, alle, regler),
    ...(spor === 'frist' ? varsellinjeneIFristen(u, alle) : []),
    ...(spor === 'vederlag' ? varsellinjeneIVederlaget(u, alle) : []),
  ];
  // U-13: det første og det siste kravet, det siste svaret og det siste trekket, i forholdet og i kravet.
  const siste = (art: Brevet['art'], s: Spor) =>
    vist.findLast((b) => artenAv(b) === art && b.spor.includes(s))?.id;
  const hovedbrev = new Set(
    (['forhold', spor] as const).flatMap((s) => [
      u.spor[s].krav[0]?.dokument,
      siste('krav', s),
      siste('svar', s),
      siste('trekk', s),
    ])
  );
  const trukketI = (id: string) => {
    const trekket = u.bortfall[id];
    return trekket?.art === 'trekk' ? vist.find((b) => b.id === trekket.dokument) : undefined;
  };

  return vist.flatMap((b): Datolinje[] => {
    const art = artenAv(b);
    const felles = {
      merke: b.art === 'registrert' ? ('registrert' as const) : ('sendt' as const),
      kilde:
        b.art === 'registrert'
          ? TIDSLINJE.registrert(b.lagtTilAv, b.registrert)
          : `${TIDSLINJE.sendt(b.avsender, b)} ${kl(b.registrert)}`,
    };
    const perDato = Map.groupBy(elementeneI(p, b), (e) => e.dato);
    if (!perDato.size)
      return [
        {
          ...felles,
          noekkel: b.id,
          naar: dagenSendt(b),
          hva: TIDSLINJE.hva({ ...b, art }),
          tillegg: b.beskrivelse && art === 'registrert' ? [b.beskrivelse] : [],
          hoved: hovedbrev.has(b.id),
        },
      ];
    return [...perDato].map(([naar, elementer]) => {
      const kravene = elementer.filter((e) => e.hjemmel === null);
      const hjemler = [...new Set(elementer.flatMap((e) => e.hjemmel ?? []))];
      const varsler = varslene.filter((v) => elementer.some((e) => e.id === v.id));
      const hva = kravene.length
        ? TIDSLINJE.hva({ ...b, art: 'krav' })
        : hjemler.length === 1
          ? TIDSLINJE.varsel(hjemler[0]!)
          : TIDSLINJE.hva({ ...b, art: 'varsel', varselhjemler: hjemler });
      // Varslene navnet ikke sier, som varselet kravet også er.
      const ogsaa = [...new Set([...hjemler, ...varsler.map((v) => v.hjemmel)])]
        .map((h) => TIDSLINJE.varsel(h))
        .filter((navn, i, navnene) => navn !== hva && navnene.indexOf(navn) === i);
      const trekket = kravene.map((k) => trukketI(k.id)).find((t) => t);
      const rettet = elementer
        .map((e) => datorettingene(u, e.id)?.datoene ?? [])
        .find((d) => d.length > 1);
      return {
        ...felles,
        ...(rettet ? { kilde: TIDSLINJE.rettet(rettet.at(-1)!.brev, rettet.at(-2)!.dato) } : {}),
        noekkel: `${b.id}:${naar}`,
        naar,
        hva,
        tillegg: [
          ...(ogsaa.length ? [TIDSLINJE.medVarsel(ogsaa)] : []),
          ...(trekket ? [TIDSLINJE.trukket(trekket)] : []),
        ],
        hoved: hjemler.length > 0 || varsler.length > 0 || hovedbrev.has(b.id),
      };
    });
  });
}

/** Linjene for forholdet og sporet på dagen. Samme dag står de oppgitte datoene først. */
export const tidslinjelinjene = (p: SakenPaaDagen, spor: Spor, regler?: Regelsett): Datolinje[] =>
  [...oppgitteLinjer(p, spor), ...brevlinjene(p, spor, regler)].sort((a, b) =>
    a.naar.localeCompare(b.naar)
  );

/**
 * U-14: akseptfristen i det siste svaret i sporet, når svaret var sendt på dagen.
 */
export function akseptfristlinjen(p: SakenPaaDagen, spor: Spor): Fristlinje[] {
  if (spor === 'forhold') return [];
  const alle = brevene(p.saken);
  const svaret = alle.find((b) => b.id === akseptfristen(p.saken, spor)?.brev);
  return svaret && (p.dag === null || dagenSendt(svaret) <= p.dag)
    ? akseptfristene(p.saken, [spor], alle)
    : [];
}
