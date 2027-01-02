import { beforeNavigate } from '$app/navigation';

/**
 * Parten blir på siden mens `sender` er sann, så siden som sender, får svaret (#3465, 8 A i #3670).
 * Sendingen har en frist (`sendefrist`). Historikken i en sak stoppes av `arbeidshistorikk`.
 */
export function bliMensDetSendes(sender: () => boolean) {
  beforeNavigate(({ type, shallow, willUnload, cancel }) => {
    if (type === 'leave' || shallow || willUnload) return;
    if (sender()) cancel();
  });
}
