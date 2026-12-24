import { beforeNavigate } from '$app/navigation';

/** Så lenge venter serveren på transaksjonen (`TRANSAKSJONSFRIST_MS` i `server/datalag.ts`). */
const FRIST_MS = 30_000;

/**
 * Parten blir på siden mens `sender` er sann, så siden som sender, får svaret og fjerner sitt eget
 * utkast (#3465). Er nettet borte, kan parten gå videre etter fristen.
 */
export function bliMensDetSendes(sender: () => boolean) {
  let startet = 0;
  $effect.pre(() => {
    if (sender()) startet = Date.now();
  });
  beforeNavigate(({ type, shallow, willUnload, cancel }) => {
    if (type === 'leave' || shallow || willUnload) return;
    if (sender() && Date.now() - startet < FRIST_MS) cancel();
  });
}
