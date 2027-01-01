/**
 * Standpunktet etter punkt 34.1.2 i kommandoen fra skjemaene for svaret, mot det kjernen krever og
 * leser av samme journal (punkt 6 i andre runde i #2763). Kilden er VS-U146 punkt 8, 12, 13 og 16.
 *
 * `Varselsvar` og `Varselbrevsvar` har ikke noe svar lagt til, så kommandoen derfra
 * sendes alltid fra løsningen. Testene kjører `varselsvaret` (`Varselsvar`). `varselbrevsvaret`
 * bruker samme utfylling og er ikke kjørt her. Et svar lagt til åpner
 * svarskjemaet for kravet, og den siste gruppen kjører `vederlagssvaret` (`Vederlagssvar`).
 */

import { describe, expect, it } from 'vitest';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { tidligereSvar } from '#kjerne/utledning/innsigelser.ts';
import { KLAR_OVER, laast, PAABEROPELSE, sak, svar, tilbud } from '#kjerne/tester/brevsak.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { sisteVarselsvar, varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import type { SvarOmVarselet } from '../forholdssvar';
import {
  somNyttSvar,
  tomPost,
  tomtSvar,
  tomtVarselsvar,
  valgFraSvaret,
  vederlagssvaret,
  varselsvaret,
} from '../kommandoer';

type Sak = ReturnType<typeof sak>;

/** Svikt, varselet V fra løsningen, og byggherrens første svar S1 på V med innsigelsen. */
function medForsteSvar(varselet: Record<string, unknown>) {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  const v = s.send('TE', { type: 'send_varsel', varsler: [varselet] });
  const varsel = (v.data.utsagn as { id: string }[])[0]!.id;
  const s1 = s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
  }).event_id;
  return { s, varsel, s1 };
}

/** Det nye svaret skjemaet bygger når byggherren gjentar innsigelsen mot varselet. */
const nyttSvar = (s: Sak, varsel: string) =>
  varselsvaret(
    { ...tomtVarselsvar(), omVarselet: 'for_sent' },
    varseletSvaretPaa(s.u(), varsel)!,
    KJERNE.regler
  );

const etter3412 = (s: Sak) => tidligereSvar(s.u()).filter((x) => x.standpunkt.hjemmel === '34.1.2');

describe('punkt 6 i #2763: svaret på et varsel gjelder bare det varselet (VS-U146 punkt 8 og 16)', () => {
  it('svaret på varselet etter punkt 34.4 har ikke noe standpunkt etter punkt 34.1.2, og kjernen avviser et svar med det', () => {
    const { s, varsel } = medForsteSvar({ hjemmel: '34.4', arbeid: 'Graving' });
    const kommandoen = nyttSvar(s, varsel) as unknown as {
      svar: { vurderinger: Record<string, unknown> };
    };
    expect(kommandoen).toMatchObject({ type: 'revisjon' });
    expect(kommandoen.svar.vurderinger).toEqual({ varslet_i_tide: false });
    const medStandpunktet = { ...kommandoen.svar.vurderinger, hovedkrav_varslet_i_tide: false };
    expect(
      s.avvisning('BH', {
        ...kommandoen,
        svar: { ...kommandoen.svar, vurderinger: medStandpunktet },
      })
    ).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('varselet.hovedkrav_varslet_i_tide'),
    });
    s.send('BH', kommandoen);
    expect(etter3412(s)).toEqual([]);
  });

  it('svaret på varselet etter punkt 34.1.2 viser begge brevene når innsigelsen gjentas (VS-U178)', () => {
    const { s, varsel, s1 } = medForsteSvar({ hjemmel: '34.1.2' });
    expect(etter3412(s)).toMatchObject([
      { standpunkt: { gjelder: varsel, iTide: false }, dokument: s1 },
    ]);
    const kommandoen = nyttSvar(s, varsel);
    expect(kommandoen).toMatchObject({
      type: 'revisjon',
      svar: { vurderinger: { varslet_i_tide: false } },
    });
    const rad = s.send('BH', kommandoen);
    expect(etter3412(s)).toMatchObject(
      [s1, rad.event_id].map((dokument) => ({
        standpunkt: { gjelder: varsel, iTide: false },
        dokument,
      }))
    );
    expect(laast(rad).join('\n')).toContain('punkt\u00a034.1.2');
  });
});

it.each(['eget brev', 'selve kravet'] as const)(
  'etter trekk reviderer skjemaet svaret på varselet etter punkt 34.1.2 i %s (VS-U146 punkt 16, VS-U164)',
  (kilde) => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    if (kilde === 'eget brev')
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(100000) });
    const id =
      kilde === 'eget brev' ? s.u().spor.vederlag.varsler['34.1.2']!.id : s.krav('vederlag');
    s.send('TE', { type: 'trekk', spor: 'vederlag' });

    const foerste = nyttSvar(s, id);
    expect(foerste.type).toBe('brev');
    s.send('BH', foerste);
    const u = s.u();
    const del = kilde === 'eget brev' ? u.spor : u.bortfalt;
    const forrige = del.vederlag.svarPaaVarsler[0]!;
    expect(forrige.gjelder).toBe(id);
    expect(s.avvist('BH', foerste)).toBe('ALLEREDE_SVART');

    const revisjon = nyttSvar(s, id);
    expect(revisjon).toMatchObject({
      type: 'revisjon',
      erstatter: forrige.id,
      svar: { gjelder: id },
    });
    const vist = s.visRad('BH', revisjon)!;
    const etter = utledJournal([...s.journal, vist], KJERNE);
    expect(sisteVarselsvar(etter, { id, hjemmel: '34.1.2' })).toMatchObject({
      dokument: vist.event_id,
      erstatter: forrige.id,
    });
    const sendt = s.send('BH', revisjon);
    expect(s.u().forstaatt).toBe(true);
    expect(varseletSvaretPaa(s.u(), id)?.forrigeSvar).toBe(
      (sendt.data.svar as { id: string }[])[0]!.id
    );
  }
);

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
            mener_om_varselet: 'for_sent',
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
  /** Det nye svaret skjemaet bygger med valget `omVarselet`, eller uten et valg, etter punkt 34.1.2. */
  const nyttSvarPaaKravet = (s: Sak, omVarselet?: SvarOmVarselet) => {
    const u = s.u();
    const valg = {
      ...valgFraSvaret(u.spor.vederlag.gjeldendeSvar!, u.spor.vederlag.gjeldendeKrav!, new Set()),
      ...(omVarselet ? { omVarselet } : {}),
    };
    const k = somNyttSvar(vederlagssvaret(valg, u, KJERNE.regler, [])!, valg.erstatter);
    return {
      ...(k as unknown as { svar: { vurderinger: Record<string, unknown> } }),
    };
  };

  it('et nytt svar gjentar ikke innsigelsen etter punkt 34.1.2 av seg selv, og kjernen avviser det til byggherren har tatt stilling (VS-U178)', () => {
    const s = medSvaretPaaKravet();
    const uten = nyttSvarPaaKravet(s);
    expect(uten.svar.vurderinger).not.toHaveProperty('hovedkrav_varslet_i_tide');
    expect(s.avvisning('BH', uten)).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('hovedkrav_varslet_i_tide: mangler'),
    });
    const gjentatt = nyttSvarPaaKravet(s, 'for_sent');
    expect(gjentatt.svar.vurderinger).toHaveProperty('hovedkrav_varslet_i_tide', false);
    expect(s.avvisning('BH', gjentatt)).toBeNull();
    const utenInnsigelse = nyttSvarPaaKravet(s, 'ingen');
    expect(utenInnsigelse.svar.vurderinger).toHaveProperty('hovedkrav_varslet_i_tide', true);
    expect(s.avvisning('BH', utenInnsigelse)).toBeNull();
  });

  /** Innsigelsen etter punkt 34.1.2 i svaret S1 på varselet V, og så vederlagskravet. */
  function medInnsigelsenFraVarselsvaret() {
    const { s } = medForsteSvar({ hjemmel: '34.1.2' });
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(100000) });
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const valg = {
      ...tomtSvar(),
      poster: Object.fromEntries(
        kravposterI(krav).map((p) => [
          p.betegnelse,
          { ...tomPost(), form: 'godtar' as const, beloep: 'hele' as const },
        ])
      ),
    };
    return { s, valg };
  }

  it('innsigelsen etter punkt 34.1.2 fra svaret på varselet gjentas heller ikke av seg selv i svaret på kravet (VS-U146 punkt 12)', () => {
    const { s, valg } = medInnsigelsenFraVarselsvaret();
    const k = vederlagssvaret(valg, s.u(), KJERNE.regler, [])!;
    expect(k.svar[0]!.vurderinger).not.toHaveProperty('hovedkrav_varslet_i_tide');
    expect(s.avvisning('BH', k)).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('hovedkrav_varslet_i_tide: mangler'),
    });
  });
});
