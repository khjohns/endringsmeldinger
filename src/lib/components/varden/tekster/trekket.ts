import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { haerdet } from './format';

/**
 * Merknaden i sporhodet for vederlaget og fristen når kravet er trukket (#2642), som
 * `FORHOLDET.trukket` for påberopelsen. Trekket av påberopelsen trekker kravet (GR-U5).
 */
export const KRAVET_TRUKKET = haerdet({
  kravet: (b: Brevref | null) => (b ? `Kravet er trukket i ${brevref(b)}.` : 'Kravet er trukket.'),
  medPaaberopelsen: (b: Brevref) =>
    `Påberopelsen er trukket i ${brevref(b)}, og dermed også kravet.`,
  /** VS-U146 punkt 20. */
  medAvslaget: (b: Brevref | null) =>
    `Avslaget på forholdet er godtatt${b ? ` i ${brevref(b)}` : ''}, så kravet er falt bort.`,
});
