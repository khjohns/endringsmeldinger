/**
 * VS-U119 (#2812): et svar byggherren har sendt utenfor løsningen og lagt til, kan la være å si noe
 * om varselet for hele kravet etter punkt 32.2, 33.4, 33.6.1, 33.6.2 og 34.1.2. Står en innsigelse
 * fra et svar før, leses svaret med den (VS-U96 punkt 9 og 12). Står ingen, er ingenting påberopt
 * (VS-U96 punkt 3 og 4). Et svar fra løsningen må fortsatt ta stilling og leses som før. Svaret lagt
 * til som leses med innsigelsen mot varselet etter punkt 33.4, prøves i `rettingogsvaret.test.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { innsigelserSvaretLesesMed } from '../frosset/standpunkt.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { grunnerFraForholdet, preklusjonPaaberopt } from '../spor/forhold/frysing.ts';
import { stilteSpoersmaal, ubesvarteSpoersmaal, type Vederlagssvar } from '../regler/vederlag.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import type { Standpunkt } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, medFristen, PAABEROPELSE, sak, svar } from './brevsak.ts';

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
    s.send('TE', { type: 'varsel', varsler: [{ hjemmel: '33.4' }], ...lagtTil('2026-09-28') })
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
  const r = regnUtSvar(
    'frist',
    v,
    {
      krav,
      paaberopelse: u.spor.forhold.gjeldendeKrav,
      staar: innsigelseneFoer(sakenPaaDagen(u, sendt), 'frist'),
      lagtTil: sendt !== null,
    },
    KJERNE.regler
  );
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
    const foer = innsigelseneFoer(sakenPaaDagen(s.u(), SENDT), 'frist');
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
