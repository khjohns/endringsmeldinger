/**
 * Påberopelsen av for sent varsel er oppgitt etter et svar byggherren har sendt utenfor løsningen
 * og lagt til som svar, når svaret uttrykkelig sier at varselet kom i tide (VS-U96 punkt 12,
 * OV-U105, #2904). Et lagt til svar som ikke sier noe om varselet, leses med påberopelsen (punkt
 * 9), og en ny påberopelse etter oppgivelsen er et nytt utsagn med sitt eget tidspunkt (punkt 6).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { innsigelsenMotFristvarselet } from '../spor/frist/kommando.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  FRISTKRAV,
  KLAR_OVER,
  PAABEROPELSE,
  fastSum,
  laast,
  medFristen,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
  type Data,
} from './brevsak.ts';

type Saken = ReturnType<typeof sak>;

const dagen = (s: Saken) => s.journal.at(-1)!.tidsstempel.slice(0, 10);
const brevet = (s: Saken) => laast(s.journal.at(-1)!).join('\n\n');
const iBrev = (n: number) => `brev K201-KOE-017-0${n}`;

/** Svaret `svarene` lagt til, oppgitt sendt `sendt` (OV-U123 punkt 5). Et registrert svar har ingen utdypning. */
const lagtTil = (sendt: string, svarene: Data[]) => ({
  type: 'brev',
  svar: svarene.map((s) =>
    Object.fromEntries(Object.entries(s).filter(([n]) => n !== 'utdypning' && n !== 'utdypninger'))
  ),
  ...SOM_BREV,
  sendt,
  dokumentasjon: [randomUUID()],
});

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

  const omVarselet = `varselet om fristforlengelse etter NS 8407 punkt\u00a033.4 i ${iBrev(2)} av 3. oktober 2026`;

  it.each([
    ['et lagt til svar som sier at varselet kom i tide, gir opp påberopelsen', true, null],
    ['kontrollsak: uten det lagte til svaret står påberopelsen med brev 4', false, 4],
  ])('%s (punkt 12)', (_, medSvaret, brev) => {
    const s = medPaaberopelsen();
    const brev4 = s.u().spor.frist.svar[0]!.dokument;
    if (medSvaret) s.send('BH', lagtTil(dagen(s), [fristsvar(s, true)]));
    s.send('TE', { ...kravet, utdypning: 'Seks uker.' });
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))?.dokument ?? null).toBe(
      brev === null ? null : brev4
    );
  });

  it('neste svar fra løsningen gjentar ikke påberopelsen som er gitt opp, og en ny påberopelse viser ikke til brev 4 (punkt 6 og 12)', () => {
    const s = medPaaberopelsen();
    s.send('BH', lagtTil(dagen(s), [fristsvar(s, true)]));
    s.send('TE', { ...kravet, utdypning: 'Seks uker.' });
    s.send('BH', { type: 'brev', svar: [fristsvar(s, false)] });
    expect(brevet(s)).toContain(`Byggherren gjør gjeldende at ${omVarselet} kom for sent.`);
    expect(brevet(s)).not.toContain('jf. innsigelsen');
  });

  it('kontrollsak: uten det lagte til svaret viser neste svar til påberopelsen i brev 4 (punkt 9)', () => {
    const s = medPaaberopelsen();
    s.send('TE', { ...kravet, utdypning: 'Seks uker.' });
    s.send('BH', { type: 'brev', svar: [fristsvar(s, false)] });
    expect(brevet(s)).toContain(
      `Byggherren gjør gjeldende at ${omVarselet} kom for sent, jf. innsigelsen i ${iBrev(4)} av 5. oktober 2026.`
    );
  });

  it('et lagt til «i tide» oppgitt sendt før svaret med påberopelsen, gir den ikke opp: påberopelsen leses som oppgitt fra datoen svaret ble sendt (punkt 12)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', kravet);
    const foer = dagen(s);
    const iTide = fristsvar(s, true);
    s.send('BH', { type: 'brev', svar: [fristsvar(s, false)] });
    const brev4 = s.u().spor.frist.svar[0]!.dokument;
    s.send('BH', lagtTil(foer, [iTide]));
    s.send('TE', { ...kravet, utdypning: 'Fem uker.' });
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))?.dokument).toBe(brev4);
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

  it.each([
    [
      'et lagt til svar som sier at varselet kom i tide, gir opp innsigelsen',
      { grunnlag_varslet_i_tide: true },
      false,
    ],
    ['et lagt til svar som ikke sier noe om varselet, leses med innsigelsen (punkt 9)', {}, true],
  ])('%s', (_, vurderinger, staar) => {
    const s = medInnsigelsen();
    const brev2 = s.u().spor.forhold.svar[0]!.dokument;
    s.send('BH', lagtTil(dagen(s), [forholdssvar(s, vurderinger)]));
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget gjaldt også kjelleren.' });
    expect(innsigelseneFoer(sakenNaa(s.u()), 'forhold').map((x) => x.dokument)).toEqual(
      staar ? [brev2] : []
    );
  });
});

describe('vederlaget: innsigelsen i svaret på varselet etter punkt 34.1.2 som står alene (VS-U96 punkt 7 og 12)', () => {
  /** Svikt i byggherrens medvirkning, varselet etter § 34.1.2 i brev 2, innsigelsen i brev 3 og kravet i brev 4. */
  function medInnsigelsen() {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = s.u().spor.vederlag.varsler['34.1.2']!.id;
    s.send('BH', {
      type: 'brev',
      svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
    });
    s.send('TE', vederlagskrav([fastSum('Spunt', 100000)]));
    return s;
  }

  const kravsvar = (s: Saken, iTide: boolean) =>
    vederlagssvar(
      s,
      { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 50000 } },
      { hovedkrav_varslet_i_tide: iTide }
    );

  it.each([
    ['et lagt til svar på kravet som sier at varselet kom i tide, gir opp innsigelsen', true],
    ['kontrollsak: uten det lagte til svaret står innsigelsen med brev 3', false],
  ])('%s (punkt 12)', (_, medSvaret) => {
    const s = medInnsigelsen();
    const brev3 = s.u().spor.vederlag.svarPaaVarsler[0]!.dokument;
    if (medSvaret) s.send('BH', lagtTil(dagen(s), [kravsvar(s, true)]));
    const post = (s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as { id: string }[])[0];
    s.send('TE', vederlagskrav([{ ...fastSum('Spunt', 80000), id: post.id }]));
    expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag').map((x) => x.dokument)).toEqual(
      medSvaret ? [] : [brev3]
    );
  });
});
