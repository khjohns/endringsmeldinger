<script lang="ts" generics="T extends string | boolean">
  import type { Icon } from 'lucide-svelte';
  interface SegmentOption {
    id: T;
    label: string;
    icon?: typeof Icon;
    tone?: 'success' | 'danger' | 'warning' | 'neutral';
  }

  interface Props {
    value: T | undefined;
    options: SegmentOption[];
    onchange: (value: T) => void;
    disabled?: boolean;
    label?: string;
    onclear?: () => void;
  }

  let { value, options, onchange, disabled = false, label, onclear }: Props = $props();

  function handleKeydown(event: KeyboardEvent, index: number) {
    if (disabled) return;
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
      next = (index + 1) % options.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    else return;
    event.preventDefault();
    const button = event.currentTarget as HTMLButtonElement;
    button.parentElement?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
    onchange(options[next].id);
  }
</script>

<div
  class="segment-container"
  class:segment-disabled={disabled}
  role="radiogroup"
  aria-label={label}
>
  {#each options as option, index (option.id)}
    <button
      type="button"
      class="segment-option"
      data-tone={option.tone}
      class:segment-active={value === option.id}
      role="radio"
      aria-checked={value === option.id}
      aria-disabled={disabled}
      {disabled}
      tabindex={value === option.id || (!options.some((item) => item.id === value) && index === 0)
        ? 0
        : -1}
      onkeydown={(event) => handleKeydown(event, index)}
      onclick={() => {
        if (!disabled) {
          if (value === option.id && onclear) onclear();
          else onchange(option.id);
        }
      }}
    >
      {#if option.icon}<option.icon size={14} />{/if}
      {option.label}
    </button>
  {/each}
</div>

<style>
  .segment-container {
    display: inline-flex;
    background: var(--color-felt);
    border: 1px solid var(--color-wire);
    border-radius: var(--radius-md);
    padding: 3px;
  }

  .segment-option {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: var(--spacing-2) var(--spacing-4);
    font-family: var(--font-ui);
    font-size: 12px;
    font-weight: 500;
    color: var(--color-ink-secondary);
    background: transparent;
    border: none;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition:
      background-color 0.15s,
      color 0.15s,
      font-weight 0.15s;
    letter-spacing: -0.005em;
  }

  .segment-option:hover:not(.segment-active) {
    color: var(--color-ink);
  }

  .segment-option:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--color-vekt-bg);
  }

  .segment-active {
    background: var(--color-vekt-bg-strong);
    color: var(--color-vekt);
    font-weight: 600;
  }

  .segment-disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
