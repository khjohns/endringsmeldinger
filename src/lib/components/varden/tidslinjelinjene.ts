/**
 * Datoene i tidslinja ved siden av et skjema (U-10 til U-14 i BF-52): alt som er datert i forholdet og
 * i kravet brevet gjelder. Datoene leses av kjernen som i tabellene i skjemaet (`varselsdatoene.ts`,
 * G-10). Modulen avgjør ingenting selv.
 */

import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import type { OppgittDatofelt, Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { datoenForDokumentet, sisteDatoopplysning } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  brevene,
  dagenSendt,
  datoopplysningene,
  dokumentene,
  kunnskapsdatoene,
  type Brevet,
  type Brevref,
} from './lesing';
import { iDagIOslo } from './dagen.svelte';
import { utgifteneIVarselet } from '#lib/kjernesak/vederlagskrav.ts';
import { KRAVSKJEMA, TIDSLINJE, VARSLENE, kl, oppgittDato } from './tekster';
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
  /** Står ikke når tidslinja er kortet ned (U-13). */
  kanSkjules: boolean;
}

/** En dato parten fyller ut i skjemaet, eller dagen brevet sendes. */
export type Utfyltlinje = Pick<Datolinje, 'naar' | 'hva' | 'kilde'>;

/** Dagen brevet sendes. */
export const sendelinjen = (hva: string): Utfyltlinje => ({
  naar: iDagIOslo(),
  hva,
  kilde: KRAVSKJEMA.naarDuSender,
});

/** Merket og kilden for et brev i tidslinja. */
const brevkilden = (b: Brevet): Pick<Datolinje, 'merke' | 'kilde'> =>
  b.art === 'registrert'
    ? { merke: 'registrert', kilde: TIDSLINJE.registrert(b.lagtTilAv, b.registrert) }
    : { merke: 'sendt', kilde: `${TIDSLINJE.sendt(b.avsender, b)} ${kl(b.registrert)}` };

/** Datoene totalentreprenøren har oppgitt i forholdet, og i vederlaget datoen etter punkt 34.1.3. */
function oppgitteLinjer(u: Utledning, spor: Spor): Datolinje[] {
  const linja = (
    hva: OppgittDatofelt | 'klar_over_utgiftene',
    o: {
      dato: string;
      brev: Brevref;
      forrige: { dato: string; brev: Brevref } | null;
      varsel?: string;
    } | null
  ): Datolinje[] =>
    o
      ? [
          {
            noekkel: `oppgitt-${hva}-${o.varsel ?? ''}`,
            naar: o.dato,
            merke: 'oppgitt',
            hva: oppgittDato({
              hva,
              utgifter: o.varsel ? utgifteneIVarselet(u, o.varsel) : undefined,
            }),
            tillegg: [],
            kilde: o.forrige
              ? TIDSLINJE.endret(o.brev, o.forrige)
              : TIDSLINJE.oppgitt('TE', o.brev),
            kanSkjules: false,
          },
        ]
      : [];
  const opplysningene = datoopplysningene(u);
  const siste = (felt: OppgittDatofelt) => {
    const id = sisteDatoopplysning(u, felt)?.id;
    return opplysningene.find((o) => o.id === id) ?? null;
  };
  return [
    ...linja('paalegg_mottatt', siste('paalegg_mottatt')),
    ...linja('klar_over_forholdet', siste('klar_over_forholdet')),
    ...(spor === 'vederlag'
      ? kunnskapsdatoene(u).flatMap((o) => (o.siste ? linja('klar_over_utgiftene', o) : []))
      : []),
  ];
}

/** Linjene for brevene i forholdet og sporet, én for hvert brev. */
function brevlinjene(u: Utledning, spor: Spor, regler?: Regelsett, gjelder?: string): Datolinje[] {
  const alle = brevene(u);
  const vist = alle.filter(
    (b) => b.vistI === null && (b.spor.includes(spor) || b.spor.includes('forhold'))
  );
  const varslene = [
    ...varsellinjeneIForholdet(u, alle, regler),
    ...(spor === 'frist' ? varsellinjeneIFristen(u, alle) : []),
    ...(spor === 'vederlag' ? varsellinjeneIVederlaget(u, alle) : []),
  ];
  // U-13: brevet skjemaet gjelder, og det første og det siste kravet, det siste svaret og det siste
  // trekket, i forholdet og i kravet.
  const siste = (art: Brevet['art'], s: Spor) =>
    vist.findLast((b) => b.art === art && b.spor.includes(s))?.id;
  const hovedbrev = new Set([
    gjelder,
    ...(['forhold', spor] as const).flatMap((s) => [
      u.spor[s].krav[0]?.dokument,
      siste('krav', s),
      siste('svar', s),
      siste('trekk', s),
    ]),
  ]);
  const trukketI = (id: string) => {
    const trekket = u.bortfall[id];
    return trekket?.art === 'trekk' ? vist.find((b) => b.id === trekket.dokument) : undefined;
  };
  const kravene = Map.groupBy(
    dokumentene(u).flatMap((d) => d.krav),
    (k) => k.dokument
  );

  return vist.map((b): Datolinje => {
    const hjemler = [...new Set(b.varselhjemler)];
    const hva =
      b.art === 'varsel' && hjemler.length === 1
        ? VARSLENE.navn(hjemler[0]!)
        : TIDSLINJE.hva({
            ...b,
            varselhjemler: hjemler,
            brevtittel: b.traadtittel ?? b.brevtittel,
          });
    // Varslene navnet ikke sier, som varselet kravet også er.
    const ogsaa = [
      ...new Set([...hjemler, ...varslene.filter((v) => v.brev.id === b.id).map((v) => v.hjemmel)]),
    ]
      .map((h) => VARSLENE.navn(h))
      .filter((navn) => navn !== hva);
    const trekket = (kravene.get(b.id) ?? []).map((k) => trukketI(k.id)).find((t) => t);
    return {
      ...brevkilden(b),
      noekkel: b.id,
      naar: (b.lagtTilAv === 'TE' && datoenForDokumentet(u, b.id)) || dagenSendt(b),
      hva,
      tillegg: [
        ...(b.beskrivelse ? [b.beskrivelse] : []),
        ...(ogsaa.length ? [TIDSLINJE.medVarsel(ogsaa)] : []),
        ...(trekket ? [TIDSLINJE.trukket(trekket)] : []),
      ],
      kanSkjules:
        !b.varselhjemler.length &&
        !varslene.some((v) => v.brev.id === b.id) &&
        !hovedbrev.has(b.id),
    };
  });
}

/**
 * Linjene for forholdet og sporet. Samme dag står de oppgitte datoene først. `gjelder` er brevet
 * skjemaet gjelder, som ikke skjules (U-13).
 */
export const tidslinjelinjene = (
  u: Utledning,
  spor: Spor,
  regler?: Regelsett,
  gjelder?: string
): Datolinje[] =>
  [...oppgitteLinjer(u, spor), ...brevlinjene(u, spor, regler, gjelder)].sort((a, b) =>
    a.naar.localeCompare(b.naar)
  );

/** U-14: akseptfristen i det siste svaret i sporet. */
export const akseptfristlinjen = (u: Utledning, spor: Spor): Fristlinje[] =>
  spor === 'forhold' ? [] : akseptfristene(u, [spor], brevene(u));
