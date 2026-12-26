/**
 * Innsigelsen om for sent varsel etter et nytt svar som ikke har den (VS-U146 punkt 12 og 13).
 */

import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { FRISTKRAV, PAABEROPELSE, laast, medFristen, sak, svar, type Data } from './brevsak.ts';
import { innsigelsenMotFristvarselet } from './innsigelsestilfeller.ts';

type Saken = ReturnType<typeof sak>;

const brevet = (s: Saken) => laast(s.journal.at(-1)!).join('\n\n');

describe('fristen: påberopelsen etter punkt 33.4 i svaret på kravet (VS-U96 punkt 7 og 12)', () => {
  const kravet = {
    type: 'krav',
    spor: 'frist',
    innhold: FRISTKRAV.innhold,
    utdypning: 'Fire uker.',
  };

  /** Svaret på gjeldende fristkrav med standpunktet `iTide` etter § 33.4 og utregningen fra kjernen. */
  function fristsvar(s: Saken, iTide: boolean): Data {
    const u = s.u();
    const k = u.spor.frist.gjeldendeKrav!;
    const v = medFristen({
      frist_varsel_ok: iTide,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      dager: 20,
    });
    const r = regnUtSvar(
      'frist',
      v,
      { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    return svar('frist', k.id, v, r as unknown as Data);
  }

  /** Varselet i brev 2, kravet i brev 3 og påberopelsen i byggherrens svar i brev 4, og en ny kravversjon i brev 5. */
  function medPaaberopelsen() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', kravet);
    s.send('BH', { type: 'brev', svar: [fristsvar(s, false)] });
    s.send('TE', { ...kravet, utdypning: 'Fem uker.' });
    return s;
  }

  const omVarselet = 'varselet i brev 2 av 3. oktober 2026';

  it.each([
    ['et nytt svar som sier at varselet kom i tide, gir opp påberopelsen', true, null],
    ['kontrollsak: uten det nye svaret står påberopelsen med brev 4', false, 4],
  ])('%s (punkt 12)', (_, medSvaret, brev) => {
    const s = medPaaberopelsen();
    const brev4 = s.u().spor.frist.svar[0]!.dokument;
    if (medSvaret) s.send('BH', { type: 'brev', svar: [fristsvar(s, true)] });
    s.send('TE', { ...kravet, utdypning: 'Seks uker.' });
    expect(innsigelsenMotFristvarselet(s.u())?.dokument ?? null).toBe(brev === null ? null : brev4);
  });

  it('neste svar fra løsningen gjentar ikke påberopelsen som er gitt opp, og en ny påberopelse viser ikke til brev 4 (punkt 6 og 12)', () => {
    const s = medPaaberopelsen();
    s.send('BH', { type: 'brev', svar: [fristsvar(s, true)] });
    s.send('TE', { ...kravet, utdypning: 'Seks uker.' });
    s.send('BH', { type: 'brev', svar: [fristsvar(s, false)] });
    expect(brevet(s)).toContain(`Byggherren gjør gjeldende at ${omVarselet} kom for sent.`);
    expect(brevet(s)).not.toContain('jf. innsigelsen');
  });

  it('kontrollsak: uten det nye svaret viser neste svar til påberopelsen i brev 4 (punkt 9)', () => {
    const s = medPaaberopelsen();
    s.send('TE', { ...kravet, utdypning: 'Seks uker.' });
    s.send('BH', { type: 'brev', svar: [fristsvar(s, false)] });
    expect(brevet(s)).toContain(
      `Byggherren gjør gjeldende at ${omVarselet} kom for sent, jf. innsigelsen i brev 4 av 5. oktober 2026.`
    );
  });
});

describe('forholdet: påberopelsen etter punkt 32.2 (VS-U96 punkt 9 og 12)', () => {
  const forholdssvar = (s: Saken, vurderinger: Data) =>
    svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', ...vurderinger });

  /** Påberopelsen i brev 1, byggherrens innsigelse i brev 2 og en ny versjon av påberopelsen. */
  function medInnsigelsen() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', { type: 'brev', svar: [forholdssvar(s, { grunnlag_varslet_i_tide: false })] });
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget gjaldt hele fundamentet.' });
    return s;
  }

  it('et nytt svar som sier at varselet kom i tide, gir opp innsigelsen', () => {
    const s = medInnsigelsen();
    const brev2 = s.u().spor.forhold.svar[0]!.dokument;
    const staar = () => innsigelseneFoer(s.u(), 'forhold').map((x) => x.dokument);
    expect(staar(), 'kontrollsak').toEqual([brev2]);
    s.send('BH', { type: 'brev', svar: [forholdssvar(s, { grunnlag_varslet_i_tide: true })] });
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget gjaldt også kjelleren.' });
    expect(staar()).toEqual([]);
  });
});

describe('vederlaget: innsigelsen i svaret på varselet etter punkt 34.1.2 som står alene (VS-U96 punkt 7 og 12)', () => {});
