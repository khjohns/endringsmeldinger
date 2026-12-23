/**
 * Standpunktet etter punkt 34.1.2 som skjemaet for svaret på varselet fyller ut i kommandoen, mot det
 * kjernen krever og leser av samme journal (punkt 6 i andre runde i #2763). Kildene er VS-U96 punkt 6
 * og 9 og VS-U104.
 *
 * `Varselsvar`, `Varslenesvar` og `Varselbrevsvar` har ikke noe svar lagt til, så kommandoen derfra
 * sendes alltid fra løsningen. Testene kjører `varselsvaret` (`Varselsvar`). `varslenesvaret` og
 * `varselbrevsvaret` bruker samme utfylling og er ikke kjørt her. Et svar lagt til åpner
 * svarskjemaet for kravet, og den siste gruppen kjører `vederlagssvaret` (`Vederlagssvar`).
 */

import { describe, expect, it } from 'vitest';
import { standpunkteneTilVarslene } from '#kjerne/utledning/innsigelser.ts';
import { randomUUID } from 'node:crypto';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { KLAR_OVER, laast, PAABEROPELSE, sak, svar, tilbud } from '#kjerne/tester/brevsak.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import {
  somNyttSvar,
  tomPost,
  tomtVarselsvar,
  valgFraSvaret,
  vederlagssvaret,
  varselsvaret,
} from '../kommandoer';
import { sakenNaa } from '#kjerne/utledning/rettingen.ts';

type Sak = ReturnType<typeof sak>;

const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });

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

describe('punkt 6 i #2763, svaret lagt til: et svar lagt til åpner svarskjemaet for kravet, ikke for varselet (`videreFraKorrespondansen`)', () => {
  /** Svikt, vederlagskravet og byggherrens svar S1 med innsigelsen etter punkt 34.1.2. */
  function medSvaretPaaKravet() {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(100000) });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          krav.id,
          {
            hovedkrav_varslet_i_tide: false,
            kravposter: kravposterI(krav).map((p) => ({
              gjelder: p.id,
              aksepterer: true,
              vurdering: 'godkjent',
              godkjent_beloep: 100000,
            })),
          },
          { resultat: 'avslaatt', godkjent_beloep: 0 }
        ),
      ],
    });
    return s;
  }
  /** Det nye svaret skjemaet bygger med valget `iTide` etter punkt 34.1.2, lagt til når `sendt` er satt. */
  const nyttSvarPaaKravet = (s: Sak, sendt: string | null, iTide: boolean | null) => {
    const u = s.u();
    const valg = {
      ...valgFraSvaret(u.spor.vederlag.gjeldendeSvar!, u.spor.vederlag.gjeldendeKrav!, new Map()),
      iTide,
    };
    const k = somNyttSvar(vederlagssvaret(valg, u, KJERNE.regler, [], sendt)!, valg.erstatter);
    return {
      ...(k as unknown as { svar: { vurderinger: Record<string, unknown> } }),
      ...(sendt ? lagtTil(sendt) : {}),
    };
  };

  it('et svar fra løsningen uten valg gjentar innsigelsen etter punkt 34.1.2 fra svaret før, og kjernen avviser kommandoen uten standpunktet (VS-U96 punkt 9, #3207)', () => {
    const s = medSvaretPaaKravet();
    const kommandoen = nyttSvarPaaKravet(s, null, null);
    expect(kommandoen.svar.vurderinger).toHaveProperty('hovedkrav_varslet_i_tide', false);
    expect(s.avvisning('BH', kommandoen)).toBeNull();
    const uten = { ...kommandoen.svar.vurderinger };
    delete uten.hovedkrav_varslet_i_tide;
    expect(
      s.avvisning('BH', { ...kommandoen, svar: { ...kommandoen.svar, vurderinger: uten } })
    ).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('hovedkrav_varslet_i_tide: mangler'),
    });
  });

  it('et svar lagt til uten valg sier ikke noe om varselet etter punkt 34.1.2, og kjernen godtar det (VS-U119)', () => {
    const s = medSvaretPaaKravet();
    const kommandoen = nyttSvarPaaKravet(s, '2026-10-05', null);
    expect(kommandoen.svar.vurderinger).not.toHaveProperty('hovedkrav_varslet_i_tide');
    expect(s.avvisning('BH', kommandoen)).toBeNull();
  });

  /** Innsigelsen etter punkt 34.1.2 i svaret S1 på varselet V, og så vederlagskravet. */
  function medInnsigelsenFraVarselsvaret() {
    const { s } = medForsteSvar(false);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(100000) });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const valg = {
      iTide: null,
      poster: Object.fromEntries(
        kravposterI(krav).map((p) => [
          p.betegnelse,
          { ...tomPost(), form: 'godtar' as const, beloep: 'hele' as const },
        ])
      ),
      begrunnelser: {},
      forbehold: '',
    };
    return { s, valg };
  }

  it('et svar lagt til uten valg gjentar ikke innsigelsen etter punkt 34.1.2 fra svaret på varselet (U-7 i BF-49, VS-U96 punkt 12)', () => {
    const { s, valg } = medInnsigelsenFraVarselsvaret();
    const k = vederlagssvaret(valg, s.u(), KJERNE.regler, [], '2026-10-05')!;
    expect(k.svar[0]!.vurderinger).not.toHaveProperty('hovedkrav_varslet_i_tide');
  });

  it('et svar lagt til uten valg leses med innsigelsen etter punkt 34.1.2 fra svaret på varselet, og beløpet står subsidiært (VS-U96 punkt 12, VS-U119)', () => {
    const { s, valg } = medInnsigelsenFraVarselsvaret();
    const k = vederlagssvaret(valg, s.u(), KJERNE.regler, [], '2026-10-05')!;
    s.send('BH', { ...k, ...lagtTil('2026-10-05') });
    const g = s.u().spor.vederlag.gjeldendeSvar!;
    expect(g.beslutningsgrunnlag.innsigelser_lest_med.map((x) => x.hjemmel)).toEqual(['34.1.2']);
    expect(g.utregning).toMatchObject({ godkjent_beloep: 0, subsidiaert_godkjent_beloep: 100000 });
  });

  it('kontrollsak: fra løsningen gjentar kommandoen innsigelsen etter punkt 34.1.2 fra svaret på varselet (VS-U96 punkt 9)', () => {
    const { s, valg } = medInnsigelsenFraVarselsvaret();
    const k = vederlagssvaret(valg, s.u(), KJERNE.regler, [], null)!;
    expect(k.svar[0]!.vurderinger).toHaveProperty('hovedkrav_varslet_i_tide', false);
  });

  it('kontrollsak: med innsigelsen valgt godtar kjernen svaret lagt til', () => {
    const s = medSvaretPaaKravet();
    expect(s.avvisning('BH', nyttSvarPaaKravet(s, '2026-10-05', false))).toBeNull();
  });
});
