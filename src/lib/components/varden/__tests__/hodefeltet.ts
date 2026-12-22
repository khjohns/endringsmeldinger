import { within } from '@testing-library/svelte';

/** Første linje i feltet `navn` i hodet på blanketten `brev` (BL-14). */
export const hodefeltet = (navn: string, brev: HTMLElement = document.body): string =>
  within(brev)
    .getByText(navn, { selector: 'dt' })
    .nextElementSibling!.textContent!.replaceAll('\u00ad', '');
