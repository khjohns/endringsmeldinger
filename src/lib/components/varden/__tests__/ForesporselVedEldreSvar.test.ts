/** C5. MM-U9, OV-U150 nr. 1–3, VS-U163 nr. 4–5. */
import { expect, it } from 'vitest';
import { render } from '@testing-library/svelte';
import {
  FRIST_FULLT,
  FRISTKRAV,
  INNLEGGET,
  PAABEROPELSE,
  sak,
  svar,
} from '#kjerne/tester/brevsak.ts';
import { tekst } from '#kjerne/tester/omleggingsforloep.ts';
import { foresporselsvalg } from '#kjerne/utledning/foresporsler.ts';
import { betegnelse, visning } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Foresporselshenvisning, Journalrad } from '#kjerne/typer.ts';
import Fristoversikt from '../Fristoversikt.svelte';

it('I brevtråden ser TE e-posten 5. oktober ved første svar og rettelsen 22. oktober ved revisjonen', () => {
  const s = sak(undefined, undefined, undefined, undefined, [], 19);
  s.send('TE', PAABEROPELSE);
  const krav = s.send('TE', {
    ...FRISTKRAV,
    innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
    utdypning: 'Tegningene forsinket pelingen i to uker.',
  });
  function epost(gammel?: Foresporselshenvisning) {
    s.send('BH', {
      type: 'registrert_brev',
      korrespondansetype: 'e_post',
      sendt: gammel ? '2026-10-22' : '2026-10-05',
      beskrivelse: gammel ? 'Pelingen i nord' : 'Pelingen ved skolen',
      innhold: [
        {
          art: 'foresporsel',
          avsender: 'BH',
          spor: 'frist',
          ...(gammel && { id: gammel.element }),
        },
      ],
      ...(gammel && { retter: gammel.hendelse }),
      dokumentasjon: [crypto.randomUUID()],
    });
    return foresporselsvalg(s.u(), 'BH')[0]!.valg;
  }
  const mot = (f: Foresporselshenvisning) =>
    svar(
      'frist',
      s.krav('frist'),
      {
        ...FRIST_FULLT[0],
        dager: 14,
        foresporsler: [f],
        foresporsel_svar_ok: false,
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
  const e = epost();
  const foerste = s.send('BH', { type: 'brev', svar: [mot(e)] });
  const foer = structuredClone(s.journal);
  const rad = (brev: Journalrad) => {
    const u = s.u();
    const v = render(Fristoversikt, {
      u,
      part: 'TE',
      vist: brev.event_id,
      onles: () => {},
      sporvisning: visning(u, KJERNE.regler).spor.frist,
      betegnelser: {
        forhold: betegnelse(u, 'forhold'),
        frist: betegnelse(u, 'frist'),
        vederlag: betegnelse(u, 'vederlag'),
      },
    });
    const tekst = v.container
      .querySelector('li[data-brev-id="' + brev.event_id + '"]')!
      .textContent!.replace(/\s+/g, ' ');
    v.unmount();
    return tekst;
  };
  const vedFoerste =
    /e-post av 5\. oktober 2026.*Pelingen ved skolen.*krevde 14 dager for Overtakelse 20\. oktober 2026/;
  expect(rad(foerste)).toMatch(vedFoerste);
  const ny = epost(e);
  expect(ny.element).toBe(e.element);
  s.send('TE', { ...INNLEGGET, gjelder: krav.event_id });
  const revisjon = s.send('BH', {
    type: 'revisjon',
    erstatter: s.u().spor.frist.gjeldendeSvar!.id,
    svar: mot(ny),
  });
  expect(revisjon.tidsstempel.slice(0, 10)).toBe('2026-10-25');
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
  expect(tekst(foerste)).toContain('5. oktober 2026');
  expect(tekst(revisjon)).toContain('22. oktober 2026');
  expect(rad(revisjon)).toMatch(/e-post av 22\. oktober 2026.*Pelingen i nord/);
  const historisk = rad(foerste);
  expect(historisk).not.toContain('Pelingen i nord');
  expect(historisk).toMatch(vedFoerste);
});
