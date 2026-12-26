/** Varslene totalentreprenøren kan velge for påberopelsen (VS-U146 punkt 9 og 10). */

import { registrertDato } from '../../format/leser.ts';
import type { Varselvalg } from '../../kommandoer/kommando.ts';
import type { Dokument, Spor, Varselhjemmel, Varselsted } from '../../typer.ts';
import { gjeldendeDokumenter } from '../../utledning/dokumentene.ts';
import type { DokumentISaken, Utledning } from '../../utledning/typer.ts';
import { stedet } from './format.ts';
import { brevene, varsleneEtterDato, varsleneISaken } from './utledning.ts';

export interface ValgbartVarsel {
  /** Valget slik kommandoen tar det. `valg.varsel` er entydig i lista. */
  valg: Exclude<Varselvalg, 'paaberopelsen'>;
  /** Brevet eller dokumentet varselet står i. */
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
        dato,
        valg: 'dokument' in v.valg ? { ...v.valg, dato } : v.valg,
        brukt: naa ? { id: naa.id } : null,
      };
    })
    .sort((a, b) => a.dato.localeCompare(b.dato));
}
