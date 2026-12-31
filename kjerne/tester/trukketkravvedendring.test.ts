/** Varselet etter punkt 34.1.2 når saken gjelder en endring (V5 i VS-U146, OV-U15 og VS-U173). */
import { expect, it } from 'vitest';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { varsleneForVederlagskravet } from '../utledning/varslene.ts';
import { DELVIS, svarVederlag, tekst } from './omleggingsforloep.ts';
import { PAABEROPELSE, sak, tilbud, KLAR_OVER, type Data } from './brevsak.ts';

const KRAV = { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) };
const SVIKT = {
  ...PAABEROPELSE,
  innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
};

function forloepet(paaberopelse: Data, medEgetVarsel = true, trukket = true) {
  const s = sak();
  s.send('TE', paaberopelse);
  const krav = trukket ? s.send('TE', KRAV) : null;
  if (trukket) s.send('TE', { type: 'trekk', spor: 'vederlag' });
  const rad = medEgetVarsel
    ? s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] })
    : null;
  return { s, krav, varsel: rad?.event_id ?? null };
}

it('endring: skjemaet for det nye kravet viser det egne varselet, ikke det trukne kravet', () => {
  const { s, varsel } = forloepet(PAABEROPELSE);
  expect.soft(datoeneVedVarselet(s.u(), '34.1.2').varselet?.dokument).toBe(varsel);
  s.send('TE', KRAV);
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet?.dokument).toBe(varsel);
});
it('kontrollsak: endring uten eget varsel har ikke noe varsel', () => {
  expect(datoeneVedVarselet(forloepet(PAABEROPELSE, false).s.u(), '34.1.2').varselet).toBeNull();
});
it('kontrollsak: endring uten det trukne kravet viser det egne varselet', () => {
  const { s, varsel } = forloepet(PAABEROPELSE, true, false);
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet?.dokument).toBe(varsel);
});
it('kontrollsak: ved svikt er det trukne kravet det første varselet (VS-U173)', () => {
  const { s, krav } = forloepet(SVIKT);
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet?.dokument).toBe(krav!.event_id);
});

it.each([true, false])(
  'endring: innsigelsen gjelder det egne varselet, og ellers det nye kravet, ikke det trukne (eget varsel: %s)',
  (medEgetVarsel) => {
    const { s } = forloepet(PAABEROPELSE, medEgetVarsel);
    s.send('TE', KRAV);
    expect(varsleneForVederlagskravet(s.u(), s.u().spor.vederlag.gjeldendeKrav!)).toHaveLength(1);
    const brev = tekst(
      svarVederlag(s, { P2: { ...DELVIS, hvis_for_sent: 0 } }, { hovedkrav_varslet_i_tide: false })
    );
    expect(brev).not.toContain('brev 2 av 3. oktober 2026');
    expect(s.u().begrensninger).toEqual([]);
  }
);
it('endring: et krav totalentreprenøren har valgt som varsel, er det også etter trekket (VS-U164, VS-U173)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const krav = s.send('TE', {
    ...KRAV,
    innhold: { ...KRAV.innhold, viser_til: [{ kravet: true }] },
  });
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  expect(datoeneVedVarselet(s.u(), '34.1.2').varselet?.dokument).toBe(krav.event_id);
});
