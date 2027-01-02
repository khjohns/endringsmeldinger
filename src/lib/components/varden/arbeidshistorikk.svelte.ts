import { goto } from '$app/navigation';
import { page } from '$app/state';
import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

type Steg<T> = { visning: T; forrige: string | undefined };

/**
 * Nettleseren lagrer bare en nøkkel. Selve utkastet står i saksvisningen. Mens `sendes` er sann, blir
 * parten i visningen også ved Tilbake og Fram i nettleseren.
 */
export function arbeidshistorikk<T>(vis: (visning: T) => void, sendes: () => boolean) {
  const trinn = new SvelteMap<string, Steg<T>>();
  const sesjon = crypto.randomUUID();
  let nummer = 0;
  let rot: T | undefined;
  let aktiv: string | undefined;
  let tilbakeVenter = false;

  $effect(() => {
    const id = page.state?.vardenArbeid;
    untrack(() => {
      if (id === aktiv) return;
      if (aktiv && sendes()) return bliI(aktiv, id);
      // En nøkkel fra en tidligere montering er roten i denne.
      const steg = id ? trinn.get(id) : undefined;
      aktiv = steg ? id : undefined;
      tilbakeVenter = false;
      const visning = steg ? steg.visning : rot;
      if (visning) vis(visning);
    });
  });

  /** SvelteKit kan ikke stoppe et steg i historikken i siden, så steget legges til på nytt fra `fra`. */
  function bliI(id: string, fra: string | undefined) {
    trinn.set(id, { ...trinn.get(id)!, forrige: fra && trinn.has(fra) ? fra : undefined });
    void gaaTil(id, false);
  }
  const gaaTil = (id: string, erstatt: boolean) =>
    goto(page.url.href, {
      state: { ...page.state, vardenArbeid: id },
      shallow: true,
      replace: erstatt,
    });

  function lagre(forrige: T, neste: T, erstatt = false) {
    if (!page.route?.id || tilbakeVenter) return;
    rot ??= forrige;
    if (erstatt && !aktiv) {
      rot = neste;
      return;
    }
    const id = sesjon + '-' + ++nummer;
    const forelder = erstatt && aktiv ? trinn.get(aktiv)?.forrige : aktiv;
    trinn.set(id, { visning: neste, forrige: forelder });
    aktiv = id;
    void gaaTil(id, erstatt);
  }

  function tilbake(hvor: (visning: T) => boolean): boolean {
    if (!aktiv || tilbakeVenter) return false;
    const forelder = trinn.get(aktiv)?.forrige;
    const forrige = forelder ? trinn.get(forelder)?.visning : rot;
    if (!forrige || !hvor(forrige)) return false;
    tilbakeVenter = true;
    window.history.back();
    return true;
  }

  return { lagre, tilbake };
}
