/**
 * SvelteKit bruker den samme siden når parten går fra den i ett prosjekt til den i et annet, for eksempel
 * med tilbakeknappen. Teksten i et skjema følger ikke med til det andre prosjektet (#3465).
 */
import { cleanup, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, expect, it } from 'vitest';
import Prosjektlayout from '../../../../routes/[prosjektId]/+layout.svelte';

afterEach(cleanup);

const data = (id: string) => ({ project: { id } }) as never;

it('siden bygges på nytt når prosjektet skifter, og ikke når det er det samme', async () => {
  let nr = 0;
  const children = createRawSnippet(() => ({ render: () => `<p>Side ${++nr}</p>` }));
  const { rerender } = render(Prosjektlayout, { data: data('p-1'), children });
  await rerender({ data: data('p-1') });
  expect(screen.getByText('Side 1')).toBeVisible();
  await rerender({ data: data('p-2') });
  expect(screen.getByText('Side 2')).toBeVisible();
});
