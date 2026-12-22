import { untrack } from 'svelte';
import { afterNavigate, beforeNavigate, goto, snapshot } from '$app/navigation';
import { page } from '$app/state';
import { lesRapportvalg, skrivRapportvalg, type Rapportvalg } from './rapportvalg';

/**
 * Valgene i rapporten, holdt i adressen (T-6 i BF-53), og saken leseren kommer tilbake fra (U-5).
 * Adressen byttes ut uten et nytt steg i historikken, så tilbakeknappen fører ut av rapporten og
 * ikke gjennom hvert valg. Ruten til saken må ha `sakId` som parameter.
 */
export function rapportadresse() {
  // Byttes søkedelen uten navigering, står `page.url` som den var, og adressen i `page.shallow`.
  const adressen = () => page.shallow?.url ?? page.url;
  let valg = $state.raw<Rapportvalg>(untrack(() => lesRapportvalg(adressen().searchParams)));
  let tilbakeTil = $state.raw<string | null>(null);
  let aapnet: string | null = null;

  // En lenke til rapporten, som fanen, kan føre hit uten at siden monteres på nytt.
  afterNavigate(({ shallow }) => {
    if (!shallow) valg = lesRapportvalg(adressen().searchParams);
  });
  beforeNavigate(({ to, shallow }) => {
    if (!shallow) aapnet = to?.params?.sakId ?? null;
  });
  snapshot({
    id: 'rapporten',
    capture: () => aapnet,
    restore: (sakId: string | null) => (tilbakeTil = sakId),
  });

  return {
    get valg() {
      return valg;
    },
    set valg(neste: Rapportvalg) {
      valg = neste;
      const { pathname, hash } = adressen();
      void goto(`${pathname}${skrivRapportvalg(neste)}${hash}`, {
        shallow: true,
        replace: true,
        state: page.state,
      });
    },
    get tilbakeTil() {
      return tilbakeTil;
    },
  };
}
