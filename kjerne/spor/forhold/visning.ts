/**
 * Visningen i forholdssporet: frafallet av pålegget, etikettene for svaret og enigheten, og varslene
 * totalentreprenøren kan velge for påberopelsen.
 * `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { paaberopelsenErTrukket } from '../../utledning/bortfallet.ts';
import { slikDenVises } from '../../utledning/slikdenvises.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import { registrertDato } from '../../format/leser.ts';
import type {
  Dokument,
  MenerOmVarselet,
  Spor,
  Svar,
  Varselhjemmel,
  Varselsted,
} from '../../typer.ts';
import { gjeldendeDokumenter } from '../../utledning/dokumentene.ts';
import type { DokumentISaken, Utledning } from '../../utledning/typer.ts';
import type { Sporsvisning } from '../../utledning/visning.ts';
import { stedet } from './format.ts';
import { preklusjonPaaberopt } from './frysing.ts';
import { brevene, varsleneEtterDato, varsleneISaken } from './utledning.ts';

export const VISNING_I_FORHOLDET = {
  varseletikett: () => null,
  paaleggFrafalt: (u) => u.frafalt,
  svaretsEtiketter: (u, virkning) => {
    const ut: string[] = [];
    if (u.frafalt) ut.push('paalegg_frafalt');
    if (u.forholdAvvist) ut.push('avslaatt');
    if (virkning && !paaberopelsenErTrukket(u)) ut.push('enige');
    // VS-U146 punkt 11: svaret som kan godtas, gjelder varslene slik de var da det ble sendt.
    const svaret = u.spor.forhold.sisteSvar;
    if (svaret) ut.push(...u.svar[svaret.id]!.varselendringer.map((x) => `${x}_etter_svaret`));
    return ut;
  },
  kravetErEtterspurt: () => false,
} satisfies Sporsvisning;

/** Byggherrens gjeldende svar på forholdet, eller avslaget som er godtatt etter en ny versjon (KA-U92). */
const svaretSomGjelder = (u: Utledning): Svar | null =>
  slikDenVises(u).spor.forhold.gjeldendeSvar ??
  (u.forholdAvvist ? slikDenVises(u).spor.forhold.sisteSvar : null);

/** Svaret på forholdet i sakslisten (`svaretSomGjelder`, #1022). */
export interface ForholdetISakslisten {
  svar: { resultat: Forholdsresultat } | null;
}

export function forholdetISakslisten(u: Utledning): ForholdetISakslisten {
  const g = svaretSomGjelder(u)?.standpunkter.find((p) => p.art === 'forhold');
  return { svar: g?.art === 'forhold' ? { resultat: g.resultat } : null };
}

/** Svaret på forholdet i rapporten (`svaretSomGjelder`, #3098, U-7 i BF-53). */
export interface ForholdetIRapporten {
  /**
   * `subsidiaert` når byggherren prinsipalt gjør innsigelsen etter punkt 32.2 gjeldende, så
   * resultatet er det subsidiære standpunktet. `mener_om_varselet` står bare da.
   */
  svar: {
    resultat: Forholdsresultat;
    subsidiaert: boolean;
    mener_om_varselet?: MenerOmVarselet;
  } | null;
}

export function forholdetIRapporten(u: Utledning): ForholdetIRapporten {
  const { svar } = forholdetISakslisten(u);
  const g = svaretSomGjelder(u);
  if (!svar || !g) return { svar: null };
  const subsidiaert = preklusjonPaaberopt(g, g.beslutningsgrunnlag);
  const mener = g.standpunkter.find((p) => p.art === 'rettidighet')?.mener;
  return {
    svar: {
      resultat: svar.resultat,
      subsidiaert,
      ...(subsidiaert && mener ? { mener_om_varselet: mener } : {}),
    },
  };
}

/** Et varsel totalentreprenøren kan velge for påberopelsen (VS-U146 punkt 9 og 10). */
export interface ValgbartVarsel {
  /** Valget slik kommandoen tar det. `valg.varsel` er entydig i lista. */
  valg: { varsel: string } | { varsel: string; dokument: string; dato: string };
  /** Brevet eller dokumentet varselet står i, og det påberopelsen viser til når varselet er brukt. */
  sted: Varselsted;
  dato: string;
  art: 'varsel' | 'krav';
  hjemmel: Varselhjemmel | null;
  /** Sporet for et krav, og for et varsel i et dokument når det er oppgitt. */
  spor: Spor | null;
  /** Hva varselet gjelder, med totalentreprenørens egne ord, når de har sagt det i dokumentet. */
  gjelder: string | null;
  /** Den gjeldende påberopelsen bygger på varselet. `id` er ID-en det har der. */
  brukt: { id: string } | null;
}

type Lest = Omit<ValgbartVarsel, 'brukt'>;

/** Varslene og kravene i et brev. En påberopelse som selv er varselet, står som varselet. */
function iBrevet(d: Dokument): Lest[] {
  if (d.avsender !== 'TE') return [];
  const felles = { sted: { hendelse: d.id }, dato: registrertDato(d), gjelder: null };
  return [
    ...d.krav.map((k): Lest => {
      const eget = k.varsler?.find((v) => stedet(v) === d.id);
      return eget
        ? { ...felles, valg: { varsel: eget.id }, art: 'varsel', hjemmel: '32.2', spor: k.spor }
        : { ...felles, valg: { varsel: k.id }, art: 'krav', hjemmel: null, spor: k.spor };
    }),
    ...d.utsagn.flatMap((u): Lest[] =>
      u.art === 'varsel'
        ? [{ ...felles, valg: { varsel: u.id }, art: 'varsel', hjemmel: u.hjemmel, spor: null }]
        : []
    ),
  ];
}

const iDokumentet = (d: DokumentISaken): Lest[] =>
  d.innhold.flatMap((p) =>
    p.avsender === 'TE' && p.varsel_id !== undefined
      ? [
          {
            valg: { dokument: d.id, varsel: p.varsel_id, dato: d.sendt },
            sted: { dokument: d.id },
            dato: d.sendt,
            art: 'varsel' as const,
            hjemmel: p.hjemmel ?? null,
            spor: p.spor ?? null,
            gjelder: p.gjelder ?? null,
          },
        ]
      : []
  );

/**
 * Varslene totalentreprenøren kan velge, det som ble sendt først, først: varslene i dokumentene, og varslene
 * og kravene i brevene. Et varsel i et dokument som en påberopelse har brukt, har datoen fra påberopelsen, og det
 * den gjeldende bygger på, kan velges også når det er rettet bort fra dokumentet (OV-U150 punkt 2).
 */
export function varsleneSomKanVelges(u: Utledning): ValgbartVarsel[] {
  const kjente = [...varsleneISaken(u).values()].map((k) => k.varsel);
  const gjeldende = varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav);
  const lest = [...gjeldendeDokumenter(u).flatMap(iDokumentet), ...brevene(u).flatMap(iBrevet)];
  for (const { id, henvisning } of gjeldende) {
    const varsel = henvisning.element ?? id;
    if (!('dokument' in henvisning) || lest.some((v) => v.valg.varsel === varsel)) continue;
    const d = u.dokumentene.find((x) => x.id === henvisning.dokument);
    if (d) lest.push(...iDokumentet(d).filter((v) => v.valg.varsel === varsel));
  }
  return lest
    .map((v): ValgbartVarsel => {
      const erDette = (x: (typeof kjente)[number]) =>
        (x.henvisning.element ?? x.id) === v.valg.varsel;
      const bruktFoer = kjente.find(erDette);
      const naa = gjeldende.find(erDette);
      const dato = bruktFoer?.henvisning.dato ?? v.dato;
      return {
        ...v,
        sted:
          bruktFoer && 'dokument' in bruktFoer.henvisning
            ? { dokument: stedet(bruktFoer) }
            : v.sted,
        dato,
        valg: 'dokument' in v.valg ? { ...v.valg, dato } : v.valg,
        brukt: naa ? { id: naa.id } : null,
      };
    })
    .sort((a, b) => a.dato.localeCompare(b.dato));
}
