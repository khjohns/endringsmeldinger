/**
 * API Client Types
 *
 * Type definitions for API requests and responses.
 * These types define the contract between frontend and backend.
 */

import type { Sakslinje } from '#kjerne/utledning/visning.ts';

/** Sakslisten fra `GET /api/projects/<p>/saker` (#1022, #1029), med linjene fra kjernen (#2263). */
export interface CaseListResponse {
  success: boolean;
  /** Leserens kontraktsside fra serveren. Rollevalget i klienten gjelder bare visningen. */
  part: 'TE' | 'BH' | null;
  /** `inngaar_i_endringsordre` er EO-saken KOE-saken inngår i (`Listelinje` i `server/saksliste.ts`). */
  saker: (Sakslinje & { inngaar_i_endringsordre: string | null })[];
}
