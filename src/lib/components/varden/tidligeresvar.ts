/**
 * Linjene om det tidligere svaret når byggherren har sendt, eller skal sende, et nytt svar på
 * kravet: senkningen etter HF-U29 punkt 8 og HF-U33, og enighetene om eldre svar etter OV-U110
 * (S-1 og S-2 i #2014). Kjernen gir dataene (`Visning.spor[spor].senkning` og
 * `.enigheterOmEldreSvar`). Modulen setter navn på postene, fristene og lagene og avgjør ingenting.
 */
import { etikett } from '#kjerne/frosset/byggeklosser.ts';
import { betegnelsen, dageneILagene, innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { beloepeneILagene } from '#kjerne/spor/vederlag/format.ts';
import { posteneIOversikten } from '#kjerne/spor/vederlag/tekst.ts';
import type { Krav, Spor, Svar } from '#kjerne/typer.ts';
import { slikDenVises } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { EnighetOmEldreSvar, Senkning } from '#kjerne/utledning/visning.ts';
import { forskyvningIBrevet } from '#lib/kjernesak/kontekst.svelte.ts';
import { brevet, brevMedElement, type Brevet } from './lesing';
import { TIDLIGERE_SVAR } from './tekster';

/** Navnet på hver post eller frist i kravet, når kravet har flere enn én. */
function navnene(spor: Spor, krav: Krav): Map<string, string> {
  const navn: [string, string][] =
    spor === 'frist'
      ? innholdIFristen(krav).frister.map((f) => [f.id, betegnelsen(f)])
      : posteneIOversikten(krav).map((p) => [p.kravpost?.id ?? p.post, p.navn]);
  return navn.length > 1 ? new Map(navn) : new Map();
}

/** Antall lag i sporet i svaret, for den posten eller fristen som har flest. */
const lageneI = (spor: Spor, svar: Svar) =>
  Math.max(
    0,
    ...[
      ...(spor === 'frist' ? dageneILagene(svar.utregning) : beloepeneILagene(svar.utregning)),
    ].map(([, l]) => l.length)
  );

/**
 * Senkningen i byggherrens gjeldende svar i `u`, som linjer. `svaret` begynner setningene: «Svaret»
 * før sendingen, og brevet med svaret etter. Laget er det i brevet med det nye svaret, med lagene
 * svaret på forholdet opptar foran sporet (`forskyvningIBrevet`, OV-U32).
 */
export function senkningslinjer(
  u: Utledning,
  spor: Spor,
  s: Senkning | null,
  svaret: string
): string[] {
  const ny = slikDenVises(u).spor[spor].gjeldendeSvar;
  const tidligere = brevMedElement(u, s?.tidligereSvar ?? '');
  const krav = slikDenVises(u).spor[spor].krav.find((k) => k.id === ny?.gjelder);
  if (!s || !ny || !tidligere || !krav) return [];
  const navn = navnene(spor, krav);
  const forskyvning = forskyvningIBrevet(ny, u);
  const ordnet = forskyvning > 0 || lageneI(spor, ny) > 1;
  return [
    ...s.senket.map((x) =>
      TIDLIGERE_SVAR.senket(
        spor === 'frist',
        svaret,
        {
          navn: navn.get(x.gjelder) ?? null,
          lag: ordnet ? etikett(x.lag + forskyvning) : null,
          foer: x.foer ?? 0,
          naa: x.naa,
        },
        tidligere
      )
    ),
    ...s.justeringIkkeGodtatt.map((p) =>
      TIDLIGERE_SVAR.justering(svaret, navn.get(p) ?? null, tidligere)
    ),
    ...(s.bestemmelse ? [TIDLIGERE_SVAR.bestemmelse(s.bestemmelse)] : []),
  ];
}

/** Brevet med aksepten, ut fra hendelsen som holder enigheten (`Enighet.holder` i kjernen). */
function akseptbrevet(u: Utledning, hendelse: string): Brevet | null {
  const h = u.journal.find((x) => x.id === hendelse);
  return h?.art === 'dokument' ? brevet(u, h.dokument.id) : null;
}

/**
 * Enighetene om eldre svar, hver med det det nye svaret gjør med den når `svaret` er gitt og
 * kjernen sammenlikner dem (`gjeldendeSvar`). `bare` velger enighetene som tas med.
 */
export function enighetslinjer(
  u: Utledning,
  spor: Spor,
  enigheter: readonly EnighetOmEldreSvar[],
  svaret: string | null,
  bare: (e: EnighetOmEldreSvar) => boolean = () => true
): string[][] {
  return enigheter.filter(bare).flatMap((e) => {
    const svarbrev = brevMedElement(u, e.svar);
    if (!svarbrev) return [];
    const aksepten = e.kilde === 'aksept' ? akseptbrevet(u, e.holder) : null;
    if (e.kilde === 'aksept' && !aksepten) return [];
    return [
      [
        TIDLIGERE_SVAR.enighet(svarbrev, aksepten, e.akseptertEtterFristen, spor === 'forhold'),
        ...(svaret && e.gjeldendeSvar
          ? [
              e.gjeldendeSvar === 'avviker'
                ? TIDLIGERE_SVAR.avviker(svaret)
                : TIDLIGERE_SVAR.stemmer(svaret),
            ]
          : []),
      ],
    ];
  });
}
