/**
 * De korte brevene om varslene i vederlaget, gjennom skjemaet, brevkontrollen og kjernen: byttet og rettingen for en
 * kravpost (VS-U146 punkt 11), henvisningen etter punkt 34.1.2 (VS-U163 punkt 2, VS-U164), og svaret på et varsel for
 * seg (VS-U146 punkt 14 og 16).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/svelte';
import { opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { medEposten, tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const svikt = skrevet([opprettet], 'TE', {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'prosjektering',
    klar_over_forholdet: '2026-10-01',
  },
  utdypning: 'Tegningen kom for sent.',
});
const varslet = (j: Journalrad[], varsel: object) =>
  skrevet(j, 'TE', { type: 'send_varsel', varsler: [varsel] });
const GRAVING = { hjemmel: '34.4', arbeid: 'Graving' };
const krevd = (j: Journalrad[], varsler?: object[]) =>
  skrevet(j, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          beskrivelse: 'Graving',
          oppgjoersform: 'regningsarbeid',
          ...(varsler ? { varsler } : {}),
        },
      ],
    },
  });
const kravet = (j: Journalrad[]) => utledJournal(j, KJERNE).spor.vederlag.gjeldendeKrav!;
const varselet = (j: Journalrad[]) => kravposterI(kravet(j))[0]!.varsler![0]!;
const EPOST = (hjemmel: string) =>
  [{ avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel }] as Parameters<
    typeof medEposten
  >[2];

const klikk = async (rolle: string, name: string | RegExp) =>
  fireEvent.click(await screen.findByRole(rolle, { name }));
/** Kommandoen skjemaet sender, som kjernen har tatt imot i brevkontrollen. */
async function sendt(s: { tilServeren: Record<string, unknown>[] }, knapp: string) {
  await klikk('button', 'Se brevet før sending');
  await klikk('checkbox', 'Jeg har kontrollert brevet');
  await klikk('button', knapp);
  await waitFor(() => expect(s.tilServeren).toHaveLength(1));
  return s.tilServeren[0]!;
}

describe('varslene vederlagskravet bygger på', () => {
  it('totalentreprenøren bytter varselet en kravpost bygger på', async () => {
    const j = medEposten(krevd(svikt), 'TE', EPOST('34.4'));
    const s = await visSaken(j, 'TE', 'vederlag');
    await klikk('button', /^Bytt varselet P1 bygger på/);
    expect(tekst(document.body)).toContain('kravet sendes ikke på nytt');
    await klikk('radio', /e-post av 5\. oktober 2026/);
    const k = await sendt(s, 'Send byttet til byggherren');
    expect(k).toMatchObject({ type: 'bytte_av_varsel', fra: varselet(j).id });
    expect(varselet(skrevet(j, 'TE', k)).henvisning).toHaveProperty('dokument');
  });

  it('totalentreprenøren viser til et varsel etter punkt 34.1.2 uten en ny versjon av kravet', async () => {
    const j = medEposten(krevd(svikt), 'TE', EPOST('34.1.2'));
    const s = await visSaken(j, 'TE', 'vederlag');
    await klikk('button', /^Vis til et varsel etter punkt\s34\.1\.2/);
    await klikk('checkbox', /e-post av 5\. oktober 2026/);
    const k = await sendt(s, 'Send henvisningen til byggherren');
    expect(k).toMatchObject({ type: 'viser_til_varsel' });
    expect(kravet(skrevet(j, 'TE', k)).id).toBe(kravet(j).id);
  });
});

describe('byggherrens svar på et varsel for seg', () => {
  it('har de fire svarene, og «Varselet kom for sent» sendes', async () => {
    const s = await visSaken(varslet(svikt, GRAVING), 'BH', 'vederlag');
    await klikk('button', /^Svar på varselet/);
    expect((await screen.findAllByRole('radio')).map((r) => tekst(r.closest('label')))).toEqual([
      'Ingen innsigelse',
      'Varselet kom for sent',
      'Varselet mangler',
      'Varselet mangler, og kom uansett for sent',
    ]);
    await klikk('radio', 'Varselet kom for sent');
    await klikk('button', 'Se brevet før sending');
    await screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
    expect(s.tilServeren).toHaveLength(0);
  });

  it('«Ingen innsigelse» kan ikke sendes når byggherren ikke har hatt en', async () => {
    await visSaken(varslet(svikt, GRAVING), 'BH', 'vederlag');
    await klikk('button', /^Svar på varselet/);
    await klikk('radio', 'Ingen innsigelse');
    await klikk('button', 'Se brevet før sending');
    expect((await screen.findAllByText(/Ingenting å sende/)).length).toBeGreaterThan(0);
  });
});
