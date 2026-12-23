<!-- Lenken «Oppdater siden» i en melding om noe som ikke kunne hentes eller beregnes (system.md, «Meldingene har tre former»). -->
<script lang="ts">
  import { tick } from 'svelte';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import Knapp from './Knapp.svelte';
  import { fokuser } from './mangler';
  import { SAKEN } from './tekster';

  let {
    kjernesak,
    fokus,
  }: {
    kjernesak: Pick<Kjernesakkontekst, 'last'>;
    /** ID-en til overskriften som får fokus når meldingen, og lenken i den, forsvinner. */
    fokus: string;
  } = $props();

  let opptatt = $state(false);

  async function oppdater() {
    opptatt = true;
    try {
      await kjernesak.last();
    } finally {
      opptatt = false;
    }
    await tick();
    if (document.activeElement && document.activeElement !== document.body) return;
    await fokuser(() => {
      const overskrift = document.getElementById(fokus);
      if (overskrift) overskrift.tabIndex = -1;
      return overskrift;
    });
  }
</script>

<Knapp variant="lenke" kompakt {opptatt} onclick={oppdater}
  >{opptatt ? SAKEN.proever : SAKEN.oppdater}</Knapp
>
