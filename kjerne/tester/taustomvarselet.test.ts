/**
 * VS-U119 (#2812): et svar byggherren har sendt utenfor løsningen og lagt til, kan la være å si noe
 * om varselet for hele kravet etter punkt 32.2, 33.4, 33.6.1, 33.6.2 og 34.1.2. Står en innsigelse
 * fra et svar før, leses svaret med den (VS-U96 punkt 9 og 12). Står ingen, er ingenting påberopt
 * (VS-U96 punkt 3 og 4). Et svar fra løsningen må fortsatt ta stilling og leses som før. Svaret lagt
 * til som leses med innsigelsen mot varselet etter punkt 33.4, prøves i `rettingogsvaret.test.ts`.
 * VS-U120: et svar lagt til som ikke sier noe om det særskilte varselet etter punkt 34.1.3, leses med
 * påberopelsen uten beløp etter begrensningen.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { innsigelserLestMedILagene } from '../frosset/byggeklosser.ts';
import { innsigelserSvaretLesesMed } from '../frosset/standpunkt.ts';
import { lagForUtkastet } from '../kommandoer/lag.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { grunnerFraForholdet, preklusjonPaaberopt } from '../spor/forhold/frysing.ts';
import { stilteSpoersmaal, ubesvarteSpoersmaal, type Vederlagssvar } from '../regler/vederlag.ts';
import { enighetenOmDagene, forlengelseneISaken } from '../spor/frist/utledning.ts';
import { innsigelseneFoer, uavklarteInnsigelser } from '../utledning/innsigelser.ts';
import { forseringKanVelges, senkningen } from '../utledning/visning.ts';
import type { Standpunkt } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';
import { type Data, justert, medFristen, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { vederlagssak, vederlagssvaret } from './taustsaerskilt.ts';

type Sak = ReturnType<typeof sak>;

const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });
const utsagnet = (rad: { data: Data }): string => (rad.data.utsagn as Data[])[0].id as string;

/** Dagen svaret som legges til, oppgir at det ble sendt. */
const SENDT = '2026-10-04';

/**
 * Varselet etter § 33.4 og kravet om fristforlengelse, lagt til, og med `innsigelse` byggherrens
 * svar på varselet om at det kom for sent.
 */
function fristsak(innsigelse: boolean) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varselet = utsagnet(
    s.send('TE', {
      type: 'registrert_brev',
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      ...lagtTil('2026-09-28'),
    })
  );
  s.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
    ...lagtTil('2026-09-30'),
  });
  if (innsigelse)
    s.send('BH', {
      type: 'brev',
      ...lagtTil('2026-10-02'),
      svar: [svar('frist', varselet, { varslet_i_tide: false }, {}, null)],
    });
  return { s, varselet };
}

/** Svaret på kravet om fristforlengelse, lagt til med `sendt`, eller fra løsningen med `null`. */
function fristsvaret(s: Sak, vurderinger: Data, sendt: string | null) {
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const v = medFristen(vurderinger);
  const regnUt = () =>
    regnUtSvar(
      'frist',
      v,
      {
        krav,
        paaberopelse: u.spor.forhold.gjeldendeKrav,
        staar: innsigelseneFoer(u, 'frist'),
        lagtTil: sendt !== null,
      },
      KJERNE.regler
    );
  expect(regnUt, 'vurderingene er gyldige').not.toThrow();
  const r = regnUt();
  return {
    type: 'brev',
    ...(sendt === null ? {} : lagtTil(sendt)),
    svar: [svar('frist', krav.id, v, r as unknown as Data, sendt === null ? undefined : null)],
  };
}

const UTEN_VARSELET = { spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 };

describe('svaret på fristen (VS-U119)', () => {
  it('et svar fra løsningen som ikke sier noe om varselet etter punkt 33.4, avvises som før', () => {
    const { s } = fristsak(true);
    const k = {
      type: 'brev',
      svar: [svar('frist', s.u().spor.frist.gjeldendeKrav!.id, medFristen(UTEN_VARSELET), {})],
    };
    expect(s.avvisning('BH', k)).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('frist_varsel_ok: mangler (punkt 33.4)'),
    });
  });

  it('et svar fra løsningen leses som før: frysingen leser ikke innsigelsen mot varselet for hele kravet', () => {
    const { s, varselet } = fristsak(true);
    const krav = s.u().spor.frist.gjeldendeKrav!;
    const foer = innsigelseneFoer(s.u(), 'frist');
    expect(
      foer.map((x) => [x.hjemmel, x.gjelder]),
      'forutsetning'
    ).toEqual([['33.4', varselet]]);
    const taus = { spor: 'frist' as const, standpunkter: [] as Standpunkt[], utregning: {} };
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
    expect(innsigelserSvaretLesesMed(taus, krav, foer)).toEqual([]);
    expect(
      innsigelserSvaretLesesMed(taus, krav, foer, { paaberopelse, regler: KJERNE.regler })
    ).toEqual([{ gjelder: varselet, hjemmel: '33.4' }]);
  });

  it('et svar fra løsningen med «for sent» lagres uten innsigelser lest med, som før', () => {
    const { s } = fristsak(true);
    s.send('BH', fristsvaret(s, { ...UTEN_VARSELET, frist_varsel_ok: false }, null));
    const g = s.u().spor.frist.gjeldendeSvar!;
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(g.beslutningsgrunnlag.linje).not.toContain('tidligere svar');
  });

  it('et svar lagt til som ikke sier noe om varselet, uten innsigelse før, påberoper ingenting (VS-U96 punkt 3 og 4)', () => {
    const { s } = fristsak(false);
    s.send('BH', fristsvaret(s, UTEN_VARSELET, SENDT));
    const g = s.u().spor.frist.gjeldendeSvar!;
    expect(g.standpunkter.some((p) => p.art === 'rettidighet')).toBe(false);
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(g.utregning).toMatchObject({ frister: [{ godkjent_dager: 20 }] });
    expect(g.utregning).not.toHaveProperty('frister.0.subsidiaert_godkjent_dager');
  });

  it('kontrollsak: med innsigelse før leses det samme svaret med den, med 0 dager prinsipalt', () => {
    const { s, varselet } = fristsak(true);
    s.send('BH', fristsvaret(s, UTEN_VARSELET, SENDT));
    const g = s.u().spor.frist.gjeldendeSvar!;
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([
      { gjelder: varselet, hjemmel: '33.4' },
    ]);
    expect(g.utregning).toMatchObject({
      frister: [{ godkjent_dager: 0, subsidiaert_godkjent_dager: 20 }],
    });
  });
});

describe('svaret lagt til på fristen, som ikke sier noe om antall dager (VS-U96 punkt 2, 9 og 12, VS-U119, #3222)', () => {
  const taust = { frist_varsel_ok: true, vilkar_oppfylt: true };
  const forSent = { ...taust, spesifisert_krav_ok: false };
  const lagene = (s: Sak) =>
    (s.u().spor.frist.gjeldendeSvar!.utregning.frister as Data[]).map((r) =>
      (r.lag as Data[]).map((l) => l.dager ?? null)
    );
  const linjen = (s: Sak) =>
    s.u().spor.frist.gjeldendeSvar!.beslutningsgrunnlag.linje.replace(/\u00a0/g, ' ');
  const revider = (s: Sak, v: Data, sendt: string | null) => {
    const brevet = fristsvaret(s, v, sendt);
    return s.send('BH', {
      ...brevet,
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: brevet.svar[0],
    });
  };
  /** Kravet om 20 dager og svaret som gjør gjeldende at det kom for sent, med 3 dager. */
  function medInnsigelsen() {
    const { s } = fristsak(false);
    s.send('BH', fristsvaret(s, { ...forSent, dager_maatte_forstaa: 3, dager: 20 }, '2026-10-02'));
    return s;
  }

  it('leses med innsigelsen: prinsipalt uten tall og subsidiært de godkjente dagene, og partene er ikke enige', () => {
    const s = medInnsigelsen();
    const krav = s.u().spor.frist.gjeldendeKrav!.id;
    revider(s, { ...taust, dager: 20 }, SENDT);
    const sporet = s.u().spor.frist;
    expect(s.u().forstaatt).toBe(true);
    expect(sporet.gjeldendeSvar!.beslutningsgrunnlag).toMatchObject({
      sammenfall: false,
      innsigelser_lest_med: [{ gjelder: krav, hjemmel: '33.6.1' }],
    });
    expect(lagene(s)).toEqual([[null, 20]]);
    expect(sporet.gjeldendeSvar!.utregning).not.toHaveProperty('frister.0.godkjent_dager');
    expect(sporet.enighet).toBeNull();
    expect(linjen(s)).toBe(
      'Byggherrens standpunkt: prinsipalt kravet om antall dager etter punkt 33.6.1 kom for sent, som gjort gjeldende i et tidligere svar, subsidiært godkjent med 20 dager for frist Sluttfristen.'
    );
  });

  it('er innsigelsen gitt opp, leses svaret uten den, og partene er enige om alle dagene (punkt 10)', () => {
    const s = medInnsigelsen();
    revider(s, { ...taust, spesifisert_krav_ok: true, dager: 10 }, '2026-10-03');
    revider(s, { ...taust, dager: 20 }, SENDT);
    const { gjeldendeSvar: g, enighet } = s.u().spor.frist;
    expect(g!.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(lagene(s)).toEqual([[20]]);
    expect(enighet).not.toBeNull();
  });

  it('etter at fremdriften ikke ble hindret, står innsigelsen i laget foran dagene (VS-U88 punkt 16)', () => {
    const s = medInnsigelsen();
    revider(s, { ...taust, vilkar_oppfylt: false, dager: 20 }, SENDT);
    expect(lagene(s)).toEqual([[0, null, 20]]);
  });

  it('med innsigelsen mot varselet i samme svar står laget uten tall etter det tapte kravet (LV-U85 punkt 11)', () => {
    const s = medInnsigelsen();
    revider(s, { ...taust, frist_varsel_ok: false, dager: 20 }, SENDT);
    expect(s.u().forstaatt).toBe(true);
    expect(lagene(s)).toEqual([[0, null, 20]]);
  });

  it('innsigelsen mot en tidligere kravversjon følger ikke med til den nye', () => {
    const s = medInnsigelsen();
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
      ...lagtTil('2026-10-03'),
    });
    s.send('BH', fristsvaret(s, { ...taust, dager: 25 }, SENDT));
    expect(s.u().spor.frist.gjeldendeSvar!.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(lagene(s)).toEqual([[25]]);
  });

  it('svaret kan si at kravet kom for sent uten å oppgi dagene, og står da uten tall (VS-U88 punkt 11)', () => {
    const { s } = fristsak(false);
    s.send('BH', fristsvaret(s, { ...forSent, dager: 20 }, SENDT));
    const { gjeldendeSvar: g, enighet } = s.u().spor.frist;
    expect(s.u().forstaatt).toBe(true);
    expect(lagene(s)).toEqual([[null, 20]]);
    expect(g!.beslutningsgrunnlag.sammenfall).toBe(false);
    expect(enighet).toBeNull();
    expect(linjen(s)).toContain(
      'prinsipalt kravet om antall dager etter punkt 33.6.1 kom for sent, uten at svaret oppgir dagene byggherren måtte forstå'
    );
  });

  const fristene = [
    { fristId: 1, nummer: '1', navn: 'Delfristen' },
    { fristId: 2, nummer: '2', navn: 'Sluttfristen' },
  ];
  /**
   * Kravet om 6 dager for hver frist, lagt til, og svaret på det, lagt til, som godkjenner 6 dager.
   * `dager` er dagene byggherren måtte forstå for hver frist, eller `utenTall`.
   */
  function medFrister(dager: Record<number, number>, vurderinger: Data) {
    const s = sak(undefined, undefined, undefined, undefined, fristene);
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'registrert_brev',
      innhold: [varselpunktet({ hjemmel: '33.4' })],
      ...lagtTil('2026-09-28'),
    });
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: Object.keys(dager).map((id) => ({ frist_id: Number(id), dager: 6 })) },
      ...lagtTil('2026-09-30'),
    });
    const krav = s.u().spor.frist.gjeldendeKrav!;
    const frister = (krav.innhold.frister as Data[]).map((f) => ({
      dager: 6,
      ...(dager[f.frist_id as number] >= 0
        ? { dager_maatte_forstaa: dager[f.frist_id as number] }
        : {}),
    }));
    s.send('BH', fristsvaret(s, { ...vurderinger, frister }, SENDT));
    return s;
  }
  const utenTall = -1;
  const aksepter = (s: Sak) =>
    s.send('TE', {
      type: 'aksept',
      spor: 'frist',
      svar: s.u().spor.frist.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });

  it('oppgir svaret dagene for bare en av fristene, står bare den andre uten tall (VS-U88 punkt 11 og 12)', () => {
    const s = medFrister({ 1: 2, 2: utenTall }, forSent);
    expect(s.u().forstaatt).toBe(true);
    expect(lagene(s)).toEqual([
      [2, 6],
      [null, 6],
    ]);
    expect(linjen(s)).toMatch(
      /prinsipalt godkjent med 2 dager for frist .+ \(punkt 33\.6\.1\), uten at svaret oppgir dagene byggherren måtte forstå for frist .+, subsidiært godkjent/
    );
  });

  it('godtar totalentreprenøren svaret, er partene enige uten et antall dager, og fristen forlenges ikke (GR-U38, VS-U88 punkt 15)', () => {
    const s = medFrister({ 1: utenTall }, forSent);
    aksepter(s);
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    const [f] = u.spor.frist.enighet!.grunnlag.utfall.frister!;
    expect(f).not.toHaveProperty('dager');
    expect(enighetenOmDagene(u)).toBeNull();
    expect(forlengelseneISaken(u, new Set())).toEqual({ tattMed: [], ikkeTattMed: [] });
  });

  it('oppgir svaret totalentreprenøren godtar, dagene for en av to fristene, forlenges bare den', () => {
    const s = medFrister({ 1: 2, 2: utenTall }, forSent);
    aksepter(s);
    expect(enighetenOmDagene(s.u())).toBeNull();
    expect(forlengelseneISaken(s.u(), new Set()).tattMed).toEqual([
      { fristId: 1, dager: 2, grunnlag: 'avtalt' },
    ]);
  });

  it('uten aksept er dagene bare subsidiære, og forsering kan velges til svaret er godtatt (FO-U10 punkt 1)', () => {
    const s = medFrister({ 1: utenTall }, forSent);
    expect(forlengelseneISaken(s.u(), new Set())).toEqual({
      tattMed: [],
      ikkeTattMed: [{ fristId: 1, dager: 6, grunnlag: 'subsidiaert_i_fristen' }],
    });
    expect(forseringKanVelges(s.u())).toBe(true);
    aksepter(s);
    expect(forseringKanVelges(s.u())).toBe(false);
  });

  it('kontrollsak: godkjenner svaret alle dagene uten innsigelse, kan ikke forsering velges', () => {
    const s = medFrister({ 1: utenTall }, { ...taust, spesifisert_krav_ok: true });
    expect(forseringKanVelges(s.u())).toBe(false);
  });

  it('svaret uten tall senker laget svaret før oppga dager i, uten et nytt tall (HF-U29 punkt 8)', () => {
    const s = medInnsigelsen();
    revider(s, { ...taust, dager: 20 }, SENDT);
    expect(senkningen(s.u(), 'frist')?.senket).toEqual([
      expect.objectContaining({ lag: 1, foer: 3, naa: null }),
    ]);
  });

  it('gir et senere svar fra løsningen opp innsigelsen, sier brevet det, også når svaret imellom ikke sa noe (VS-U96 punkt 10, VS-U108)', () => {
    const s = medInnsigelsen();
    revider(s, { ...taust, dager: 20 }, SENDT);
    const rad = revider(s, { ...taust, spesifisert_krav_ok: true, dager: 20 }, null);
    expect(JSON.stringify(rad.data)).toMatch(/gir opp innsigelsen|gjør ikke lenger gjeldende/);
    expect(lagene(s)).toEqual([[20]]);
  });

  it('en ny kravversjon er et nytt varsel om dagene, også fra samme dag, så byggherren må ta stilling, og et svar lagt til gir ikke enighet før det (VS-U137 punkt 2 og 5)', () => {
    const s = medInnsigelsen();
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
      ...lagtTil('2026-09-30'),
    });
    const p = s.u();
    expect(innsigelseneFoer(p, 'frist')).toEqual([]);
    expect(uavklarteInnsigelser(p, 'frist').map((x) => [x.hjemmel, x.gjelder])).toEqual([
      ['33.6.1', s.u().spor.frist.gjeldendeKrav!.id],
    ]);
    s.send('BH', fristsvaret(s, { ...taust, dager: 25 }, SENDT));
    expect(lagene(s)).toEqual([[25]]);
    expect(s.u().spor.frist.gjeldendeSvar!.beslutningsgrunnlag.sammenfall).toBe(false);
  });
});

describe('svaret på forholdet (VS-U119)', () => {
  const svaret = (s: Sak, v: Data, sendt: string | null) => ({
    type: 'brev',
    ...(sendt === null ? {} : lagtTil(sendt)),
    svar: [
      svar(
        'forhold',
        s.u().spor.forhold.gjeldendeKrav!.id,
        v,
        {},
        sendt === null ? undefined : null
      ),
    ],
  });

  it('et svar fra løsningen som ikke sier noe om varselet etter punkt 32.2, avvises som før', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvisning('BH', svaret(s, { resultat: 'godkjent' }, null))).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('grunnlag_varslet_i_tide: mangler (punkt 32.2)'),
    });
  });

  it('et svar lagt til som ikke sier noe om varselet, uten innsigelse før, påberoper ingenting', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'avslaatt' }, '2026-10-02'));
    const g = s.u().spor.forhold.gjeldendeSvar!;
    expect(g.standpunkter.map((p) => p.art)).toEqual(['forhold']);
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(g.beslutningsgrunnlag.virkninger.map((v) => v.virkning)).toEqual([1]);
  });

  it('et svar lagt til på en ny versjon av påberopelsen, som ikke sier noe om varselet, leses med innsigelsen og avslaget står subsidiært', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }, '2026-10-02'));
    const innsigelsen = s
      .u()
      .spor.forhold.gjeldendeSvar!.standpunkter.find((p) => p.art === 'rettidighet');
    const varselet = innsigelsen && 'gjelder' in innsigelsen ? innsigelsen.gjelder : undefined;
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'avslaatt' }, '2026-10-04'));
    const g = s.u().spor.forhold.gjeldendeSvar!;
    expect(g.standpunkter.map((p) => p.art)).toEqual(['forhold']);
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([
      { gjelder: varselet, hjemmel: '32.2' },
    ]);
    expect(g.beslutningsgrunnlag.virkninger.map((v) => v.virkning)).toEqual([2]);
    expect(g.beslutningsgrunnlag.linje.replace(/\u00a0/g, ' ')).toBe(
      'Byggherrens standpunkt: prinsipalt varselet etter punkt 32.2 kom for sent, som gjort gjeldende i et tidligere svar, subsidiært avslått.'
    );
  });

  it.each([
    ['ikke sier noe om varselet', {}],
    ['uttrykkelig sier at varselet kom for sent', { grunnlag_varslet_i_tide: false }],
  ])(
    'et svar lagt til som godkjenner en ny versjon av påberopelsen og %s, påberoper preklusjonen prinsipalt, så forholdet ikke er avklart',
    (_, varselet) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send(
        'BH',
        svaret(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }, '2026-10-02')
      );
      s.send('TE', PAABEROPELSE);
      s.send('BH', svaret(s, { resultat: 'godkjent', ...varselet }, '2026-10-04'));
      const u = s.u();
      const g = u.spor.forhold.gjeldendeSvar!;
      expect(u.forholdAvklart).toBe(false);
      expect(preklusjonPaaberopt(g, g.beslutningsgrunnlag)).toBe(true);
      expect(grunnerFraForholdet(g, g.beslutningsgrunnlag)).toEqual(['prekludert']);
    }
  );

  // VS-U96 punkt 9: svaret som ikke sier noe om varselet, leses med påberopelsen, så det kan ikke
  // frafalle pålegget (GR-U41 punkt 2) eller bli en endringsordre (OV-U6) mer enn et svar som
  // uttrykkelig sier at varselet kom for sent. Kontrollsaken sier at varselet kom i tide.
  const medInnsigelsen = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }, '2026-10-02'));
    s.send('TE', PAABEROPELSE);
    return s;
  };
  const varselvalgene = [
    ['ikke sier noe om varselet', {}, 'UGYLDIG_VURDERING'],
    ['sier at varselet kom i tide', { grunnlag_varslet_i_tide: true }, null],
  ] as const;

  it.each(varselvalgene)(
    'et svar lagt til som frafaller pålegget i en ny versjon av påberopelsen og %s, mens innsigelsen etter punkt 32.2 står, avvises bare når det leses med innsigelsen',
    (_, varselet, regel) => {
      const s = medInnsigelsen();
      const v = { resultat: 'paalegg_frafalt', ...varselet };
      expect(s.avvist('BH', svaret(s, v, '2026-10-04'))).toBe(regel);
    }
  );

  it.each(varselvalgene)(
    'en endringsordre lagt til som svar på en ny versjon av påberopelsen som %s, mens innsigelsen etter punkt 32.2 står, avvises bare når svaret leses med innsigelsen',
    (_, varselet, regel) => {
      const s = medInnsigelsen();
      const v = { resultat: 'godkjent', ...varselet };
      expect(s.avvist('BH', { ...svaret(s, v, '2026-10-04'), endringsordre: true })).toBe(regel);
    }
  );
});

describe('svaret på vederlaget i regelsettet (VS-U119)', () => {
  const svaret = (rest: Partial<Vederlagssvar>): Vederlagssvar => ({
    hovedkategori: 'svikt',
    poster: [{ saerskilt: 'produktivitet', krevd: 100, vurdering: 'godkjent', aksepterer: true }],
    ...rest,
  });
  const ubesvarteVarsler = (svar: Vederlagssvar) =>
    ubesvarteSpoersmaal(svar, KJERNE.regler)
      .filter((x) => x.felt === 'varslet_i_tide')
      .map((x) => (x.post === null ? '34.1.2' : '34.1.3'));

  it('et svar fra løsningen må ta stilling til varselet etter punkt 34.1.2 og 34.1.3', () => {
    expect(ubesvarteVarsler(svaret({}))).toEqual(['34.1.2', '34.1.3']);
  });

  it('et svar lagt til kan tie om varslene det kan tie om, og spørsmålene stilles fortsatt', () => {
    expect(ubesvarteVarsler(svaret({ kan_tie_om: ['34.1.2', '34.1.3'] }))).toEqual([]);
    expect(ubesvarteVarsler(svaret({ kan_tie_om: ['34.1.2'] }))).toEqual(['34.1.3']);
    expect(
      stilteSpoersmaal(svaret({ kan_tie_om: ['34.1.2', '34.1.3'] }), KJERNE.regler).filter(
        (x) => x.felt === 'varslet_i_tide'
      )
    ).toHaveLength(2);
  });
});

describe('svaret lagt til på vederlaget, som ikke sier noe om det særskilte varselet (VS-U120)', () => {
  const lagene = (s: Sak) =>
    Object.fromEntries(
      (s.u().spor.vederlag.gjeldendeSvar!.utregning.poster as Data[]).map((p) => [
        (p.gjelder as string | undefined) ? 'kravposten' : p.saerskilt,
        (p.lag as Data[]).map((l) => l.beloep ?? null),
      ])
    );

  it('med innsigelsen står begrensningen uten beløp prinsipalt, og beløpet for posten subsidiært', () => {
    const s = vederlagssak(true);
    s.send('BH', vederlagssvaret(s, {}, SENDT));
    const g = s.u().spor.vederlag.gjeldendeSvar!;
    expect(g.beslutningsgrunnlag.innsigelser_lest_med.map((x) => x.hjemmel)).toEqual(['34.1.3']);
    expect(lagene(s)).toEqual({ kravposten: [125000, 125000], produktivitet: [null, 20000] });
    expect(g.beslutningsgrunnlag.linje.replace(/\u00a0/g, ' ')).toBe(
      'Byggherrens standpunkt: godkjent med 125 000 kr for justeringen ellers, prinsipalt varselet etter punkt 34.1.3 kom for sent, som gjort gjeldende i et tidligere svar, subsidiært godkjent med 20 000 kr for særskilt justering (punkt 34.1.3 annet ledd).'
    );
    expect(g.utregning.godkjent_beloep).toBe(125000);
    expect(g.utregning.subsidiaert_godkjent_beloep).toBe(145000);
  });

  it('kontrollsak: et svar lagt til som sier at varselet kom for sent, står med beløpet etter begrensningen prinsipalt', () => {
    const s = vederlagssak(true);
    s.send(
      'BH',
      vederlagssvaret(
        s,
        { produktivitet_varslet_i_tide: false, produktivitet_begrenset_beloep: 10000 },
        SENDT
      )
    );
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(lagene(s)).toEqual({ kravposten: [125000, 125000], produktivitet: [10000, 20000] });
  });

  it('uten innsigelse før er ingenting påberopt, og posten har ett lag (VS-U96 punkt 3 og 4)', () => {
    const s = vederlagssak(false);
    s.send('BH', vederlagssvaret(s, {}, SENDT));
    const g = s.u().spor.vederlag.gjeldendeSvar!;
    expect(g.beslutningsgrunnlag.innsigelser_lest_med).toEqual([]);
    expect(lagene(s)).toEqual({ kravposten: [125000], produktivitet: [20000] });
  });

  it('et svar lagt til som ikke sier noe om varselet, men oppgir beløpet etter begrensningen, avvises', () => {
    const s = vederlagssak(true);
    expect(s.avvist('BH', vederlagssvaret(s, { produktivitet_begrenset_beloep: 10000 }))).toBe(
      'UGYLDIG_VURDERING'
    );
  });

  it('et svar fra løsningen som ikke sier noe om varselet etter punkt 34.1.3, avvises som før', () => {
    const s = vederlagssak(true);
    expect(s.avvist('BH', vederlagssvaret(s, {}))).toBe('UGYLDIG_VURDERING');
    expect(
      s.avvist('BH', vederlagssvaret(s, { produktivitet_varslet_i_tide: true })),
      'kontrollsak'
    ).toBeNull();
  });

  describe('laget innsigelsen etter punkt 34.1.3 står i, i oversikten og utkastet (#2825)', () => {
    const lest = (s: Sak) => {
      const g = s.u().spor.vederlag.gjeldendeSvar!;
      return innsigelserLestMedILagene(
        g.beslutningsgrunnlag.virkninger,
        g.beslutningsgrunnlag.innsigelser_lest_med,
        g.standpunkter
      );
    };
    const utkastet = (s: Sak, kravposten: Data = { aksepterer: true, vurdering: 'godkjent' }) =>
      lagForUtkastet(
        svar('vederlag', s.u().spor.vederlag.gjeldendeKrav!.id, {
          kravposter: kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => ({
            gjelder: p.id,
            ...kravposten,
          })),
          produktivitet_aksepterer: true,
          produktivitet_vurdering: 'delvis',
          produktivitet_godkjent_beloep: 20000,
        }) as Svarutkast & { spor: 'vederlag' },
        s.u(),
        KJERNE.regler
      ).standpunkter;
    const forutsetningene = (lagene: ReturnType<typeof utkastet>, saerskilt: boolean) =>
      lagene.find((l) => l.art === 'beloep' && !!l.saerskilt === saerskilt)?.forutsetninger;

    it('alene står innsigelsen i det første laget, foran posten (VS-U120)', () => {
      const s = vederlagssak(true);
      s.send('BH', vederlagssvaret(s, {}, SENDT));
      expect(lest(s)).toEqual([{ hjemmel: '34.1.3', lag: 1 }]);
    });

    it('med innsigelsen etter punkt 34.1.2 står den i laget med de andre postene, foran den særskilte posten, ikke i det første tomme laget (VS-U119, VS-U120)', () => {
      const s = vederlagssak(true, true);
      s.send('BH', vederlagssvaret(s, {}, SENDT));
      expect(
        s
          .u()
          .spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.innsigelser_lest_med.map(
            (x) => x.hjemmel
          ),
        'forutsetning: svaret er lest med begge innsigelsene'
      ).toEqual(['34.1.2', '34.1.3']);
      expect(lest(s)).toEqual([
        { hjemmel: '34.1.2', lag: 1 },
        { hjemmel: '34.1.3', lag: 2 },
      ]);
    });

    it('i utkastet gjelder beløpet for den særskilte posten hvis innsigelsen ikke fører frem, og beløpet for kravposten ikke (VS-U120, OV-U22)', () => {
      const s = vederlagssak(true);
      const lagene = utkastet(s);
      expect(forutsetningene(lagene, true)).toEqual([{ innsigelse: '34.1.3' }]);
      expect(forutsetningene(lagene, false)).toEqual([]);
    });

    it('i utkastet med begge innsigelsene gjelder beløpet for kravposten bare den etter punkt 34.1.2 (VS-U119, VS-U120)', () => {
      const s = vederlagssak(true, true);
      const lagene = utkastet(s);
      expect(forutsetningene(lagene, true)).toEqual([
        { innsigelse: '34.1.2' },
        { innsigelse: '34.1.3' },
      ]);
      expect(forutsetningene(lagene, false)).toEqual([{ innsigelse: '34.1.2' }]);
    });

    it('i utkastet rammer innsigelsen ikke justeringen for kravposten i laget etter den (VS-U120, OV-U22, OV-U117)', () => {
      const s = vederlagssak(true, false, justert('Ny fundamentering'));
      const lagene = utkastet(s, {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
        vurdering: 'godkjent',
      });
      expect(lagene.find((l) => l.art === 'justering')).toMatchObject({
        virkning: 2,
        forutsetninger: [{ innsigelse: '34.3.3' }],
      });
      expect(forutsetningene(lagene, true)).toEqual([{ innsigelse: '34.1.3' }]);
    });

    it('kontrollsak: uten innsigelse før har utkastet ingen forutsetning for den særskilte posten', () => {
      const lagene = utkastet(vederlagssak(false));
      expect(forutsetningene(lagene, true)).toEqual([]);
    });
  });
});
