/** Kravene i sporet, også dem som er falt bort eller trukket (OV-U144, VS-U137 punkt 22). */

import type { Krav, Kravspor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { alleKravene, falletVedEgetTrekk } from '#kjerne/utledning/visning.ts';

/** Kravet et utkast bygger på, også når det er falt bort siden (OV-U144). */
export const kravetMedId = (u: Utledning, spor: Kravspor, id: string | null): Krav | null =>
  alleKravene(u, spor).find((k) => k.id === id) ?? null;

/** Vederlagskravene som står, og dem totalentreprenøren har trukket for seg (VS-U137 punkt 22). */
export const kraveneMedTrukne = (u: Utledning): Krav[] =>
  alleKravene(u, 'vederlag').filter(
    ({ id }) => !u.bortfall[id] || falletVedEgetTrekk(u, 'vederlag', id)
  );

export { varsleneForFristkravet } from './kontekst.svelte.ts';
export { kraveneSomStaar } from '#kjerne/utledning/bestridelsen.ts';
export {
  foerstSendt,
  punktnavnForFristvarsel,
  fristvarslerHenvisningenKanVelge,
  fristvarslerIDokumenter,
  sendteFristvarsler,
  varslerSelv,
} from '#kjerne/innganger/varselvalget.ts';
