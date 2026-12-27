import type { Kravspor } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { KRAVET, brevref } from './felles';
import { haerdet } from './format';

/**
 * Merknaden i sporhodet for vederlaget og fristen når kravet er trukket eller falt bort (#2642), som
 * `FORHOLDET.trukket` for påberopelsen. Trekket av påberopelsen trekker kravet (GR-U5).
 */
export const KRAVET_TRUKKET = haerdet({
  kravet: (b: Brevref | null) => (b ? `Kravet er trukket i ${brevref(b)}.` : 'Kravet er trukket.'),
  /** Under kravet, der siden ellers sier at det ikke er besvart. */
  faltBort: 'Kravet er falt bort.',
  medPaaberopelsen: (b: Brevref) =>
    `Påberopelsen er trukket i ${brevref(b)}, og dermed også kravet.`,
  /** VS-U146 punkt 20. */
  medAvslaget: (b: Brevref | null) =>
    `Avslaget på forholdet er godtatt${b ? ` i ${brevref(b)}` : ''}, så kravet er falt bort.`,
  /** VS-U146 punkt 12. Uten `kravene` gjelder merknaden kravet på siden. */
  medInnsigelsen: (b: Brevref | null, kravene: readonly Kravspor[] = []) =>
    `Innsigelsen etter punkt 32.2 er godtatt${b ? ` i ${brevref(b)}` : ''}, så ${kravene.length ? `${kravene.length > 1 ? 'kravene' : 'kravet'} om ${kravene.map((s) => KRAVET[s]).join(' og ')}` : 'kravet'} er falt bort.`,
});
