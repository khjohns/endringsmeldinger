<!--
  En seksjon som kan foldes. Overskriften står utenfor knappen og kan nås med
  overskriftsnavigasjon. En overskrift i `<summary>` flates ut av VoiceOver i Safari (WCAG 1.3.1).
  Hele hoderaden er treffflate for knappen. Innholdet står i DOM-en også når det er skjult, så
  lenker og feilmeldinger kan åpne seksjonen og gå til et felt i den.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ChevronDown, ChevronRight } from 'lucide-svelte';

  let {
    id,
    nivaa = 3,
    aapen = $bindable(false),
    retning = 'ned',
    status,
    tittel,
    children,
  }: {
    /** ID-en til overskriften. Seksjonen rundt navngis med den. */
    id: string;
    nivaa?: 2 | 3;
    aapen?: boolean;
    /** Pilen peker ned og snus når seksjonen er åpen, eller mot høyre og dreies ned. */
    retning?: 'ned' | 'hoeyre';
    /** En dempet linje etter overskriften, som «2 varsler i brevet». */
    status?: string;
    tittel: Snippet;
    children: Snippet;
  } = $props();
</script>

<div class="foldhode" class:aapen>
  <svelte:element this={`h${nivaa}`} class="foldtittel" {id}>
    <button
      type="button"
      aria-expanded={aapen}
      aria-controls={`${id}-innhold`}
      aria-describedby={status ? `${id}-status` : undefined}
      onclick={() => (aapen = !aapen)}>{@render tittel()}</button
    >
  </svelte:element>
  <!-- Pilen følger teksten når den brytes på smal skjerm. -->
  <span class="slutt"
    >{#if status}<span class="status" id={`${id}-status`}>{status}</span>{/if}<span
      class="pil {retning}"
      aria-hidden="true"
      >{#if retning === 'ned'}<ChevronDown size={16} />{:else}<ChevronRight size={16} />{/if}</span
    ></span
  >
</div>
<div id={`${id}-innhold`} hidden={!aapen}>{@render children()}</div>

<style>
  .foldhode {
    position: relative;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--spacing-2);
  }
  .foldhode:hover {
    color: var(--brand);
  }
  .foldtittel {
    margin-right: auto;
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
  .foldhode:hover .foldtittel {
    color: inherit;
  }
  button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: start;
    cursor: pointer;
  }
  button::after {
    content: '';
    position: absolute;
    inset: 0;
  }
  button:focus-visible {
    outline: none;
  }
  .foldhode:has(button:focus-visible) {
    outline: 2px solid var(--control-focus);
  }
  .slutt {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    margin-left: auto;
  }
  .status {
    font-size: 12px;
    color: var(--ink-3);
  }
  .pil {
    display: flex;
    flex: none;
    color: var(--ink-3);
  }
  .aapen .pil.ned {
    transform: rotate(180deg);
  }
  .aapen .pil.hoeyre {
    transform: rotate(90deg);
  }
</style>
