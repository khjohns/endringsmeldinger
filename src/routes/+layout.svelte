<script lang="ts">
  import { afterNavigate, refreshAll } from '$app/navigation';
  import { Tooltip } from 'bits-ui';
  import '#lib/termino.css';
  import '../app.css';
  import '#lib/components/varden/skjemaelementer.css';
  import { logout } from '#lib/api/auth.ts';
  import { foelgInnlogget, merkInnlogget } from '#lib/components/varden/lagredeutkast.ts';
  import { brukermenyen } from '#lib/components/toppen/brukermenyen.svelte.ts';
  import {
    glemTilGodkjenning,
    hentTilGodkjenning,
  } from '#lib/components/toppen/tilgodkjenning.svelte.ts';
  import { foelgTema } from '#lib/components/toppen/tema.svelte.ts';
  import Feilside from '#lib/components/varden/Feilside.svelte';
  import { FEILSIDEN, TOPPLINJA } from '#lib/components/varden/tekster/index.ts';
  let { children, data } = $props();
  let logoutError = $state('');
  let loggingOut = $state(false);
  $effect(foelgTema);
  const brukerId = $derived(data.user?.id);
  // Før innholdet, som leser utkastene til brukeren. `load` kjøres også når pekeren går over en lenke, og
  // kan da ha fått en annen bruker enn den siden viser.
  $effect.pre(() => {
    if (brukerId) merkInnlogget(brukerId);
  });
  // Et brev fra den forrige brukeren sendes ikke med sesjonen til den nye (#3465).
  $effect(() => (brukerId ? foelgInnlogget(brukerId, () => location.reload()) : undefined));
  // Svaret kan være hentet da pekeren gikk over lenken, lenge før klikket, så det hentes på nytt.
  afterNavigate(({ type }) => {
    if (type !== 'enter' && data.innloggingenSvarerIkke) void refreshAll();
  });
  // Antallet i topplinja følger navigeringen, men ikke et bytte av `?spor=` på den samme siden.
  afterNavigate(({ from, to }) => {
    if (brukerId && from?.url.pathname !== to?.url.pathname) void hentTilGodkjenning();
  });
  $effect(() => (brukerId ? glemTilGodkjenning : undefined));
  async function signOut() {
    loggingOut = true;
    try {
      await logout();
    } catch {
      logoutError = TOPPLINJA.utloggingsfeil;
      loggingOut = false;
    }
  }
</script>

<Tooltip.Provider delayDuration={300}>
  {#if data.innloggingenSvarerIkke}
    <Feilside
      tittel={FEILSIDEN.innloggingen}
      forklaring={FEILSIDEN.innloggingenForklaring}
      onproevIgjen={() => location.reload()}
    />
  {:else}
    {@render children()}
  {/if}
  <!-- Utloggingen står i brukermenyen i topplinja (#2966), og her bare på sidene uten den. -->
  {#if data.user && !brukermenyen.vises}
    <div class="session-control">
      {#if logoutError}<span role="alert">{logoutError}</span>{/if}
      <button onclick={signOut} disabled={loggingOut}>{TOPPLINJA.loggUt}</button>
    </div>
  {/if}
</Tooltip.Provider>

<style>
  .session-control {
    position: fixed;
    bottom: 8px;
    right: 12px;
    z-index: 20;
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 12px;
  }
  .session-control button {
    color: var(--color-ink-secondary);
    background: var(--color-canvas);
    border: 1px solid var(--color-wire);
    border-radius: var(--radius-sm);
    padding: 4px 10px;
    cursor: pointer;
  }
  .session-control span {
    background: var(--color-canvas);
    color: var(--color-score-low);
  }
</style>
