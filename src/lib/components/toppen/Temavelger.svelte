<script lang="ts">
  import { Sun, Moon, SunMoon } from 'lucide-svelte';
  import { TOPPLINJA } from '#lib/components/varden/tekster/index.ts';
  import { tema, velgTema } from './tema.svelte.ts';

  const valg = [
    { verdi: 'light', ikon: Sun },
    { verdi: 'dark', ikon: Moon },
    { verdi: 'system', ikon: SunMoon },
  ] as const;
  const id = $props.id();
</script>

<div class="utseende" role="radiogroup" aria-labelledby={id}>
  <div>
    <span {id}>{TOPPLINJA.utseende}</span>
    <span class="aktiv">{TOPPLINJA[tema.valg]}</span>
  </div>
  <div class="spor" style:--plass={valg.findIndex((v) => v.verdi === tema.valg)}>
    {#each valg as { verdi, ikon: Ikon } (verdi)}
      <label>
        <input
          type="radio"
          name={id}
          value={verdi}
          aria-label={TOPPLINJA[verdi]}
          checked={tema.valg === verdi}
          onchange={() => velgTema(verdi)}
        />
        <Ikon size={16} aria-hidden="true" />
      </label>
    {/each}
  </div>
</div>

<style>
  .utseende {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-2);
    padding-block: var(--spacing-3);
    margin-top: var(--spacing-3);
    border-block: var(--rule);
    font-size: 14px;
    line-height: 1.5;
  }
  .aktiv {
    display: block;
    color: var(--ink-3);
    font-size: 12px;
  }
  .spor::before {
    content: '';
    position: absolute;
    width: var(--bredde);
    height: var(--hoeyde);
    box-sizing: border-box;
    border-radius: var(--r-felt);
    background: var(--surface);
    border: 1px solid var(--ink);
    transform: translateX(calc(var(--plass) * 100%));
  }
  @media (prefers-reduced-motion: no-preference) {
    .spor::before {
      transition: transform 150ms ease-out;
    }
  }
  .spor {
    position: relative;
    --bredde: 34px;
    --hoeyde: 32px;
    display: flex;
    padding: 3px;
    border: var(--control-border);
    background: var(--knapperad-spor);
    border-radius: var(--r-felt);
  }
  label {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--bredde);
    height: var(--hoeyde);
    color: var(--ink-3);
    cursor: pointer;
  }
  label input[type='radio'] {
    position: absolute;
    inset: 0;
    margin: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    border-radius: var(--r-felt);
  }
  label :global(svg) {
    position: relative;
    pointer-events: none;
  }
  label:hover,
  label:has(:checked) {
    color: var(--ink);
  }
  label:has(:focus-visible) {
    border-radius: var(--r-felt);
    outline: 2px solid var(--control-focus);
    outline-offset: 1px;
  }
  @media (any-pointer: coarse) {
    .spor {
      --bredde: 44px;
      --hoeyde: 44px;
    }
  }
</style>
