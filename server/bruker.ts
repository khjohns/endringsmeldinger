/**
 * Det `autorisasjon.ts` og `sesjon.ts` begge trenger, så de ikke importerer
 * hverandre (#707 punkt 6).
 */

export interface Bruker {
  id: string;
  email: string;
  name: string;
}
