/**
 * Datoene i tidslinja i skjemaene (#3363): alt som er datert i forholdet og i kravet brevet gjelder.
 * Hver dato er etter rettingene, som i tabellene i skjemaet, og hvert brev står én gang.
 */
import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  brevene,
  datoopplysningene,
  datorettingene,
  kunnskapsdatoene,
  type Brevet,
} from './lesing';
import {
  akseptfristene,
  varsellinjeneIForholdet,
  varsellinjeneIFristen,
  varsellinjeneIVederlaget,
} from './varsellinjene';
import { OPPGITT, TIDSLINJE, VARSLENE, brevref, dato } from './tekster';

export interface Datolinje {
  noekkel: string;
  naar: string;
  merke: 'oppgitt' | 'sendt' | 'registrert';
  hva: string;
  tillegg?: string;
  kilde: string;
  /** Datoen brevet bygger på, som står også når tidslinja er kortet ned. */
  hoved: boolean;
}

/** Datoen brevet ble sendt etter rettingen av et varsel eller krav i det, og brevet med rettingen. */
function rettingenAv(u: Utledning, b: Brevet) {
  for (const id of Object.keys(u.elementer)) {
    if (u.elementer[id]?.hendelse !== b.id) continue;
    const r = datorettingene(u, id);
    if (r && r.datoene.length > 1) return { foer: r.datoene[0], naa: r.datoene.at(-1)! };
  }
  return null;
}

export function datolinjene2(u: Utledning, spor: Spor, regler?: Regelsett): Datolinje[] {
  const alle = brevene(u);
  const vist = alle.filter(
    (b) => b.vistI === null && (b.spor.includes(spor) || b.spor.includes('forhold'))
  );
  const varsler = [
    ...varsellinjeneIForholdet(u, alle, regler),
    ...(spor === 'frist' ? varsellinjeneIFristen(u, alle) : []),
    ...(spor === 'vederlag' ? varsellinjeneIVederlaget(u, alle) : []),
  ];
  const siste = (art: Brevet['art'], s: Spor) =>
    vist.filter((b) => b.art === art && b.spor.includes(s)).at(-1)?.id;
  const hoved = new Set([
    ...varsler.map((v) => v.brev.id),
    ...(['forhold', spor] as const).flatMap((s) => [
      u.spor[s].gjeldendeKrav?.dokument,
      // S-9: det første kravet står også, fordi skjemaet spør om det ble spesifisert i tide.
      u.spor[s].krav[0]?.dokument,
      siste('krav', s),
      siste('svar', s),
      siste('trekk', s),
    ]),
  ]);
  const oppgitte: Datolinje[] = [
    ...datoopplysningene(u),
    ...(spor === 'vederlag'
      ? kunnskapsdatoene(u).map((k) => ({ ...k, hva: 'klar_over_utgiftene' as const, forrige: null }))
      : []),
  ]
    .filter((o) => o.siste)
    .map((o) => ({
      noekkel: `oppgitt-${o.hva}`,
      naar: o.dato,
      merke: 'oppgitt',
      hva: OPPGITT[o.hva],
      kilde: o.forrige
        ? `Oppgitt i ${brevref(o.brev)}. I ${brevref(o.forrige.brev)} sto det ${dato(o.forrige.dato)}`
        : TIDSLINJE.oppgitt('TE', o.brev),
      hoved: true,
    }));
  return [
    ...oppgitte,
    ...vist.map((b): Datolinje => {
      const r = rettingenAv(u, b);
      const v = varsler.filter((x) => x.brev.id === b.id);
      const navnene = [...new Set(v.map((x) => VARSLENE.navn(x.hjemmel)))];
      const bareVarsel = b.art === 'varsel' || (b.art === 'registrert' && navnene.length > 0 && !kravI(u, b));
      const krav = b.art === 'registrert' ? kravI(u, b) : null;
      return {
        noekkel: b.id,
        naar: r?.naa.dato ?? b.sendt ?? b.registrert,
        merke: b.art === 'registrert' ? 'registrert' : 'sendt',
        hva: bareVarsel
          ? navnene.join(' og ') || TIDSLINJE.hva(b)
          : krav
            ? TIDSLINJE.hva({ ...b, art: 'krav', spor: [krav] })
            : TIDSLINJE.hva(b),
        tillegg:
          !bareVarsel && navnene.length
            ? `Med ${navnene.map((n) => n[0].toLowerCase() + n.slice(1)).join(' og ')}`
            : b.art === 'registrert' && !krav && !bareVarsel
              ? (b.beskrivelse ?? undefined)
              : undefined,
        kilde: r
          ? `Datoen er rettet i ${brevref(r.naa.brev)}. Før sto det ${dato(r.foer.dato)}`
          : b.art === 'registrert'
            ? TIDSLINJE.registrert(b.lagtTilAv, b.registrert)
            : TIDSLINJE.sendt(b.avsender, b),
        hoved: hoved.has(b.id),
      };
    }),
  ].sort((a, b) => a.naar.slice(0, 10).localeCompare(b.naar.slice(0, 10)));
}

/** Sporet til kravet i et brev lagt til, eller `null` når det ikke har noe krav. */
function kravI(u: Utledning, b: Brevet): Spor | null {
  for (const s of ['forhold', 'vederlag', 'frist'] as const)
    if ([...u.spor[s].krav, ...u.spor[s].kravUtenforRekken].some((k) => k.dokument === b.id))
      return s;
  return null;
}

export const fristlinjene = (u: Utledning, spor: Spor) =>
  spor === 'forhold' ? [] : akseptfristene(u, [spor], brevene(u));
