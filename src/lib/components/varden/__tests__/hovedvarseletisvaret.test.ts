/**
 * Standpunktet etter punkt 34.1.2 som skjemaet for svaret på varselet fyller ut i kommandoen, mot det
 * kjernen krever og leser av samme journal (punkt 6 i andre runde i #2763). Kildene er VS-U96 punkt 6
 * og 9 og VS-U104.
 *
 * `Varselsvar`, `Varslenesvar` og `Varselbrevsvar` har ikke noe svar lagt til, så kommandoen derfra
 * sendes alltid fra løsningen. Testene kjører `varselsvaret` (`Varselsvar`). `varslenesvaret` og
 * `varselbrevsvaret` bruker samme utfylling og er ikke kjørt her.
 */

import { describe, expect, it } from 'vitest';
import { standpunkteneTilVarslene } from '#kjerne/utledning/innsigelser.ts';
import { KLAR_OVER, laast, PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import { tomtVarselsvar, varselsvaret } from '../kommandoer';
import { sakenNaa } from '#kjerne/utledning/rettingen.ts';

type Sak = ReturnType<typeof sak>;

/** Svikt, varselet V etter punkt 34.4 fra løsningen, og byggherrens første svar S1 på V. */
function medForsteSvar(hovedvarseletITide: boolean) {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Graving' }] });
  const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
  const s1 = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'vederlag',
        varsel,
        { hovedkrav_varslet_i_tide: hovedvarseletITide, varslet_i_tide: false },
        {},
        null
      ),
    ],
  }).event_id;
  return { s, varsel, s1 };
}

/** Det nye svaret skjemaet bygger når byggherren bare har valgt standpunktet etter punkt 34.4. */
const nyttSvar = (s: Sak, varsel: string) =>
  varselsvaret(
    { ...tomtVarselsvar(), varsletITide: false },
    varseletSvaretPaa(s.u(), varsel)!,
    KJERNE.regler
  );

const etter3412 = (s: Sak, varsel: string) =>
  standpunkteneTilVarslene(sakenNaa(s.u())).find(
    (x) => x.hjemmel === '34.1.2' && x.gjelder === varsel
  );

describe('punkt 6 i #2763: standpunktet etter punkt 34.1.2 som skjemaet fyller ut (VS-U96 punkt 9, VS-U104)', () => {
  it('skjemaet leser den stående innsigelsen fra S1, som kjernen', () => {
    const { s, varsel, s1 } = medForsteSvar(false);
    expect(varseletSvaretPaa(s.u(), varsel)?.hovedvarseletFoer).toEqual({
      gjelder: varsel,
      hjemmel: '34.1.2',
      iTide: false,
      dokument: s1,
    });
    expect(etter3412(s, varsel)).toMatchObject({ iTide: false, dokument: s1 });
  });

  it('uten valg gjentar kommandoen innsigelsen, kjernen godtar den, og innsigelsen står med S1 (VS-U96 punkt 6)', () => {
    const { s, varsel, s1 } = medForsteSvar(false);
    const kommandoen = nyttSvar(s, varsel);
    expect(kommandoen).toMatchObject({
      type: 'revisjon',
      svar: { vurderinger: { hovedkrav_varslet_i_tide: false, varslet_i_tide: false } },
    });
    expect(kommandoen).not.toHaveProperty('sendt');
    const rad = s.send('BH', kommandoen);
    expect(etter3412(s, varsel)).toMatchObject({ iTide: false, dokument: s1 });
    expect(laast(rad).join('\n')).toContain('punkt 34.1.2');
  });

  it('kjernen avviser det nye svaret fra løsningen uten standpunktet etter punkt 34.1.2 (VS-U104)', () => {
    const { s, varsel } = medForsteSvar(false);
    const kommandoen = nyttSvar(s, varsel) as unknown as {
      svar: { vurderinger: Record<string, unknown> };
    };
    const uten = { ...kommandoen.svar.vurderinger };
    delete uten.hovedkrav_varslet_i_tide;
    expect(
      s.avvisning('BH', { ...kommandoen, svar: { ...kommandoen.svar, vurderinger: uten } })
    ).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('varselet.hovedkrav_varslet_i_tide: mangler'),
    });
  });

  it('kontrollsak: sa S1 at varselet kom i tide, fyller skjemaet ikke ut noe standpunkt etter punkt 34.1.2', () => {
    const { s, varsel, s1 } = medForsteSvar(true);
    const kommandoen = nyttSvar(s, varsel) as unknown as {
      svar: { vurderinger: Record<string, unknown> };
    };
    expect(kommandoen.svar.vurderinger).not.toHaveProperty('hovedkrav_varslet_i_tide');
    expect(s.avvisning('BH', kommandoen)).toBeNull();
    s.send('BH', kommandoen);
    expect(etter3412(s, varsel), 'fastholder: standpunktet fra S1 står').toMatchObject({
      iTide: true,
      dokument: s1,
    });
  });
});
