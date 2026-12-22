import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';

/**
 * Setter stilen til komponenten inn i dokumentet, uten avgrensningen til komponenten. jsdom leser
 * ikke stilen i en Svelte-komponent selv. Svaret fjerner den igjen.
 */
export function settInnStilen(komponent: string): () => void {
  const fil = `src/lib/components/varden/${komponent}.svelte`;
  const css = compile(readFileSync(fil, 'utf8'), { css: 'external', filename: fil }).css!.code;
  const stil = document.createElement('style');
  stil.textContent = css.replace(/:where\(\.svelte-\w+\)|\.svelte-\w+/g, '');
  document.head.append(stil);
  return () => stil.remove();
}
