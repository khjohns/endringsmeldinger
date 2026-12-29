/** #3629. NS 8407 punkt 33.6.2 første, fjerde og femte ledd. VS-U146, VS-U163 og VS-U167. */
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { FRIST_FULLT, FRISTKRAV, svar } from '#kjerne/tester/brevsak.ts';
import {
  type Sak,
  dokument,
  paaberopt,
  tekst as brevtekst,
} from '#kjerne/tester/omleggingsforloep.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import { valgFraFristsvaret } from '../fristsvar';
import Fristsvar from '../Fristsvar.svelte';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { tekst, visSaken } from './dokumentsak';
import { saken } from './skjemasak';
import { reaktiv } from './reaktiv.svelte';

afterEach(cleanup);
const beOmDagene = (s: Sak) =>
  s.send('BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Pelingen ved østveggen.',
  });

it.each(['TE', 'BH'] as const)(
  'VS-U163 nr. 4. %s ser forbeholdet i første ledd ved forespørselen etter et krav på 20 dager',
  async (part) => {
    const s = paaberopt();
    s.send('TE', FRISTKRAV);
    const brev = beOmDagene(s);
    const foerKravet = /så lenge totalentreprenøren ikke har fremmet krav etter punkt 33\.6\.1/;
    expect(brevtekst(brev)).toContain('allerede krevd 20 dager');
    expect(brevtekst(brev)).toMatch(foerKravet);
    const { kjernesak } = await visSaken(s.journal, part, 'frist');
    expect(kjernesak.visning!.spor.frist.foresporsler).toMatchObject([{ svar: null }]);
    const rad = screen
      .getByRole('button', { name: /Forespørsel om spesifisert krav/i })
      .closest('li');
    expect(tekst(rad)).toContain('Pelingen ved østveggen.');
    // Tapsadvarselen gjelder bare en forespørsel etter første ledd.
    expect.soft(tekst(rad)).toContain('20 dager');
    expect(tekst(rad)).toMatch(foerKravet);
  }
);

async function revisjon(s: Sak) {
  const kjernesak = await saken(s.journal, 'BH');
  const u = kjernesak.utledning!;
  const sist = u.spor.frist.gjeldendeSvar!;
  const valg = reaktiv(
    valgFraFristsvaret(
      sist,
      u.spor.frist.gjeldendeKrav!,
      varsleneSomVelgesPaaNytt(u, 'frist', sist.dokument)
    )
  );
  const tilKontroll: TilBrevkontrollen[] = [];
  render(Fristsvar, {
    kjernesak,
    u,
    valg,
    onforkast: () => {},
    onbrevkontroll: (k) => tilKontroll.push(k),
  });
  return tilKontroll;
}

it.each([true, false])(
  'VS-U95 og VS-U146, V4 og V3. To frister, byggherren mener begrunnelsen ikke er et svar = %s',
  async (ikkeSvar) => {
    const s = paaberopt();
    const rad = beOmDagene(s);
    const f = {
      hendelse: rad.event_id,
      element: (rad.data.utsagn as { id: string }[])[0]!.id,
      dato: '2026-10-03',
    };
    s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [f],
      utdypning: 'Vi venter fremdeles på tegningene.',
    });
    s.send('TE', {
      ...FRISTKRAV,
      innhold: {
        frister: [
          { navn: 'Sluttfristen', dager: 14 },
          { navn: 'Delfrist', dager: 5 },
        ],
      },
    });
    const [slutt, del] = innholdIFristen(s.u().spor.frist.gjeldendeKrav!).frister;
    const brev = (utenDelfrist: boolean) => ({
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          {
            frist_varsel_ok: true,
            vilkar_oppfylt: true,
            spesifisert_krav_ok: true,
            foresporsler: [f],
            ...(ikkeSvar ? { begrunnelse_ikke_svar: true } : { foresporsel_svar_ok: false }),
            frister: [
              { dager: 14 },
              { dager: 5, ...(utenDelfrist && { gjelder_ikke: ['33.6.2'] }) },
            ],
          },
          {
            frister: [
              {
                gjelder: slutt!.id,
                resultat: ikkeSvar ? 'godkjent' : 'avslaatt',
                godkjent_dager: ikkeSvar ? 14 : 0,
              },
              { gjelder: del!.id, resultat: 'godkjent', godkjent_dager: 5 },
            ],
          }
        ),
      ],
    });
    if (ikkeSvar) {
      const foer = structuredClone(s.journal);
      expect(s.avvisning('BH', brev(true))).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('gjelder_ikke'),
      });
      expect(s.journal).toEqual(foer);
    }
    s.send('BH', brev(!ikkeSvar));
    const tilKontroll = await revisjon(s);
    expect(
      screen.getByRole('radio', {
        name: ikkeSvar ? /^Begrunnelsen er ikke et svar/ : /^Svarte for sent/,
      })
    ).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Nei, dagene begrenses' })).toBeEnabled();
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    expect(tilKontroll).toHaveLength(1);
    const nytt = tilKontroll[0]!.kommando;
    expect(nytt).toMatchObject({
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: {
        vurderinger: ikkeSvar ? { begrunnelse_ikke_svar: true } : { foresporsel_svar_ok: false },
      },
    });
    s.send('BH', JSON.parse(JSON.stringify(nytt)));
    const revidert = s.u().spor.frist.gjeldendeSvar!;
    const frister = revidert.standpunkter.filter((p) => p.art === 'dager');
    expect(frister.map((f) => f.gjelderIkke)).toEqual([
      undefined,
      ikkeSvar ? undefined : ['33.6.2'],
    ]);
    expect(revidert.utregning.frister).toMatchObject([
      { godkjent_dager: ikkeSvar ? 14 : 0 },
      { godkjent_dager: 5 },
    ]);
  }
);

it.each([true, false])(
  'VS-U146 nr. 11–12. Ved nytt svar må byggherren vurdere varselet på nytt etter retting av datoen, rettet = %s',
  async (rettet) => {
    const s = paaberopt();
    const v = dokument(s, '33.4', '2026-09-03');
    s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [v] } });
    const foer = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), ...FRIST_FULLT)],
    });
    const opprinnelig = structuredClone(foer);
    if (rettet)
      s.send('TE', { type: 'retting_av_varseldato', varsel: v.varsel, til: '2026-09-04' });
    await revisjon(s);
    expect(foer).toEqual(opprinnelig);
    const varsel = within(screen.getByRole('group', { name: /Ble det varslet/ }));
    const ja = varsel.getByRole('radio', { name: 'Ja' });
    if (rettet) expect(ja).not.toBeChecked();
    else expect(ja).toBeChecked();
  }
);
