/**
 * BF-53 U-6, U-7 og U-12. Svaret står per frist både i tabellen og i lista.
 * VS-U169 og GR-U34 punkt 9–12. Vilkåret om forholdet gjelder alle dagene
 * byggherren oppgir i svaret på fristkravet.
 */
import { render } from '@testing-library/svelte';
import { expect, it } from 'vitest';
import { FRISTKRAV, svar } from '#kjerne/tester/brevsak.ts';
import { forhold, svikt, tekst } from '#kjerne/tester/omleggingsforloep.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import Rapportcelle from '../Rapportcelle.svelte';
import { rapportvisning } from '../rapporten';

const tre = {
  frist_varsel_ok: false,
  spesifisert_krav_ok: false,
  vilkar_oppfylt: true,
  frister: [{ hvis_tapt: 4, dager_maatte_forstaa: 8, dager: 14 }],
};
const to = {
  ...tre,
  frist_varsel_ok: true,
  frister: [{ dager_maatte_forstaa: 8, dager: 14 }],
};
const ett = { ...to, spesifisert_krav_ok: true, frister: [{ dager: 14 }] };
const fire = { resultat: 'delvis_godkjent', godkjent_dager: 4 };
const aatte = { resultat: 'delvis_godkjent', godkjent_dager: 8 };
const fjorten = { resultat: 'godkjent', godkjent_dager: 14 };

it.each([
  ['godkjent', tre, fire, [4, 8, 14]],
  ['avslaatt', tre, fire, [4, 8, 14]],
  ['ubesvart', tre, fire, [4, 8, 14]],
  ['ubesvart', to, aatte, [8, 14]],
  ['godkjent', to, aatte, [8, 14]],
  ['ubesvart', ett, fjorten, [14]],
  ['godkjent', ett, fjorten, [14]],
] as const)(
  'Når forholdet er %s, viser svarcellen alle dagene i byggherrens svar (%o)',
  (stilling, vurdering, resultat, tall) => {
    const s = svikt();
    if (stilling !== 'ubesvart') forhold(s, { resultat: stilling });
    s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] } });
    const brev = { type: 'brev', svar: [svar('frist', s.krav('frist'), vurdering, resultat)] };
    expect(s.avvisning('BH', brev)).toBeNull();
    const sendt = tekst(s.send('BH', brev));
    for (const dager of tall) expect(sendt).toMatch(new RegExp(`\\b${dager} dager\\b`));
    expect(s.u().begrensninger).toEqual([]);
    const r = rapportsvaret(
      [
        {
          sakId: s.journal[0]!.sak_id,
          opprettet: '2026-10-01T08:00:00Z',
          sakskode: { kode: 'koe', loepenummer: 17 },
          journal: s.journal,
        },
      ],
      new Date('2026-10-31'),
      KJERNE
    );
    const v = rapportvisning(r);
    const rad = v.grupper[0]!.rader[0]!;
    for (const valg of ['alle', 'liste'] as const) {
      const celle = render(Rapportcelle, { verdier: v.celle(rad, 'svarFrist', valg) });
      const innhold = [...celle.container.children].map((l) => l.textContent).join(' ');
      celle.unmount();
      if (stilling !== 'godkjent') expect(innhold).toContain('forholdet gir grunnlag for kravet');
      if (stilling === 'ubesvart') expect(innhold).not.toMatch(/avslått|\b0 dager/i);
      if (stilling === 'avslaatt') expect(innhold).toMatch(/avslått/i);
      // Et dagtall kan stå alene eller i en oppramsing. Punkt 33.4 er ikke fire dager.
      for (const dager of [4, 8, 14]) {
        const omtalt = new RegExp(`(?<![.\\d])${dager}\\b`).test(innhold);
        expect
          .soft(omtalt, `${valg}, ${dager} dager i «${innhold}»`)
          .toBe(tall.some((d) => d === dager));
      }
    }
  }
);
