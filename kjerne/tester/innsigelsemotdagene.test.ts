/**
 * NS 8407 punkt 33.6.1, 33.6.2 og 33.7. VS-U154, VS-U156, VS-U161,
 * VS-U163 nr. 4 og 5 og VS-U167. Tallene er fra RS-tabellen, ikke fra utregningen.
 */
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { partensTekster } from '../format/blanketten.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, svar, tekst as avsnitt } from './brevsak.ts';
import { type Sak, paaberopt, tekst } from './omleggingsforloep.ts';

const gjelder = 'Forsinket levering av tegningene til fundamentet.';
const begrunnelse = 'Vi vet ennå ikke når tegningene kommer.';
const tiDager = 'Pelingen må vente ti dager på tegningene.';

function iBrev(s: Sak) {
  const f = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder });
  const [p] = f.data.utsagn as { id: string }[];
  return { hendelse: f.event_id, element: p.id, dato: '2026-10-03' };
}

type Henvisning = ReturnType<typeof iBrev>;

function krav(s: Sak, dager: number, dato: string, valg: Data = {}, id?: string) {
  const rad = s.send('TE', {
    ...FRISTKRAV,
    innhold: { frister: [{ ...(id && { id }), navn: 'Sluttfristen', dager }], ...valg },
    utdypning: dager === 10 ? tiDager : 'Pelingen må vente fjorten dager på tegningene.',
  });
  const [k] = rad.data.krav as { id: string; frister: { id: string; dager: number }[] }[];
  expect(rad.tidsstempel.slice(0, 10)).toBe(dato);
  expect(k.frister).toMatchObject([{ dager }]);
  return { id: k.id, dato, frister: [{ id: k.frister[0].id, dager }] };
}

function vedForesporselen(
  s: Sak,
  f: Henvisning,
  kilde: 'sendt_herfra' | 'dokument',
  svaret: string | null,
  ...etterfoelgendeKrav: ReturnType<typeof krav>[]
) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  expect.soft(visning(u, KJERNE.regler).spor.frist).toMatchObject({
    foresporsler: [
      { foresporsel: f.element, kilde, sendt: f.dato, svar: svaret, etterfoelgendeKrav },
    ],
  });
}

function brev(s: Sak, v: Data, r: Data) {
  return {
    type: 'brev',
    svar: [
      svar('frist', s.krav('frist'), { frist_varsel_ok: true, vilkar_oppfylt: true, ...v }, r),
    ],
  };
}
const avslag = { resultat: 'avslaatt', godkjent_dager: 0 };

function motSpesifiseringen(
  s: Sak,
  k: ReturnType<typeof krav>,
  forsto: number,
  utenInnsigelse: number
) {
  const rad = s.send(
    'BH',
    brev(
      s,
      {
        foresporsel_svar_ok: true,
        spesifisert_krav_ok: false,
        dager_maatte_forstaa: forsto,
        dager: utenInnsigelse,
      },
      { resultat: 'delvis_godkjent', godkjent_dager: forsto }
    )
  );
  expect(tekst(rad)).toContain('Byggherren gjør gjeldende at kravet om antall dager kom for sent.');
  const svaret = s.u().spor.frist.gjeldendeSvar!;
  expect(svaret.standpunkter).toContainEqual(
    expect.objectContaining({
      art: 'spesifisering',
      gjelder: k.id,
      hjemmel: '33.6.1',
      iTide: false,
    })
  );
  expect(svaret.utregning.frister).toMatchObject([
    {
      gjelder: k.frister[0].id,
      godkjent_dager: forsto,
      subsidiaert_godkjent_dager: utenInnsigelse,
    },
  ]);
}

describe('Innsigelsene etter punkt 33.6.1 og 33.6.2', () => {
  it.each([4, 10])(
    'RS-14. Svaret gjaldt 10 dager. Byggherren mener de måtte forstå %i av de 14 dagene i neste krav',
    (forsto) => {
      const s = paaberopt();
      const f = iBrev(s);
      const ti = krav(s, 10, '2026-10-04', { svarer_paa: [f] });
      const fjorten = krav(s, 14, '2026-10-05', {}, ti.frister[0].id);
      expect(fjorten.frister[0].id).toBe(ti.frister[0].id);
      vedForesporselen(s, f, 'sendt_herfra', ti.id, ti, fjorten);
      motSpesifiseringen(s, fjorten, forsto, 14);
      vedForesporselen(s, f, 'sendt_herfra', ti.id, ti, fjorten);
    }
  );

  it('RS-15. Byggherren kan gjøre innsigelse også mot de 10 dagene i selve svaret', () => {
    const s = paaberopt();
    const f = iBrev(s);
    const k = krav(s, 10, '2026-10-04', { svarer_paa: [f] });
    vedForesporselen(s, f, 'sendt_herfra', k.id, k);
    motSpesifiseringen(s, k, 4, 10);
    vedForesporselen(s, f, 'sendt_herfra', k.id, k);
  });

  it('RS-15a. Totalentreprenøren viser til e-posten. Begge ser dokumentet og den oppgitte datoen', () => {
    const s = paaberopt();
    const rad = s.send('BH', {
      type: 'registrert_brev',
      korrespondansetype: 'e_post',
      sendt: '2026-10-01',
      beskrivelse: 'Byggherren ber om antallet dager.',
      innhold: [{ avsender: 'BH', art: 'foresporsel', spor: 'frist' }],
      dokumentasjon: [randomUUID()],
    });
    const [p] = rad.data.innhold as { id: string }[];
    const f = { hendelse: rad.event_id, element: p.id, dato: '2026-10-01' };
    const k = krav(s, 10, '2026-10-04', { svarer_paa: [f] });
    vedForesporselen(s, f, 'dokument', k.id, k);
    motSpesifiseringen(s, k, 6, 10);
    vedForesporselen(s, f, 'dokument', k.id, k);
  });

  it('RS-15b. Begrunnelsen uten dager er svaret. Først dagen etter kreves 10 dager', () => {
    const s = paaberopt();
    const f = iBrev(s);
    const b = s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [f],
      utdypning: begrunnelse,
    });
    const [p] = b.data.utsagn as { id: string }[];
    const k = krav(s, 10, '2026-10-05');
    vedForesporselen(s, f, 'sendt_herfra', p.id, k);
    motSpesifiseringen(s, k, 6, 10);
    vedForesporselen(s, f, 'sendt_herfra', p.id, k);
  });

  it('Begge innsigelser i samme brev. Ved rettidig svar mener byggherren de måtte forstå 4 av 10 dager', () => {
    const s = paaberopt();
    const f = iBrev(s);
    const k = krav(s, 10, '2026-10-04', { svarer_paa: [f] });
    const rad = s.send(
      'BH',
      brev(
        s,
        {
          foresporsel_svar_ok: false,
          foresporsler: [f],
          spesifisert_krav_ok: false,
          dager_maatte_forstaa: 4,
          dager: 10,
        },
        avslag
      )
    );
    const svaret = s.u().spor.frist.gjeldendeSvar!;
    expect(svaret.standpunkter).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ hjemmel: '33.6.2', iTide: false }),
        expect.objectContaining({ hjemmel: '33.6.1', iTide: false }),
      ])
    );
    expect(svaret.utregning.frister).toMatchObject([
      { gjelder: k.frister[0].id, godkjent_dager: 0, subsidiaert_godkjent_dager: 10 },
    ]);
    expect(tekst(rad)).toContain('33.6.2');
    expect(tekst(rad)).toContain('33.6.1');
    expect(tekst(rad)).toMatch(/\b4 dager\b/);
  });

  it('RS-44. Kravet på 14 dager angir ikke at det er svar. Bare byggherren hevder at svaret mangler', () => {
    const s = paaberopt();
    const f = iBrev(s);
    const k = krav(s, 14, '2026-10-04');
    vedForesporselen(s, f, 'sendt_herfra', null, k);
    const foer = structuredClone(s.journal);
    const v = {
      foresporsler: [f],
      mener_om_svaret: 'mangler',
      spesifisert_krav_ok: true,
      dager: 14,
    };
    expect
      .soft(
        s.avvisning(
          'BH',
          brev(s, { ...v, foresporsel_svar_ok: true }, { resultat: 'godkjent', godkjent_dager: 14 })
        )
      )
      .toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringMatching(
          /mener_om_svaret.*(?:foresporsel_svar_ok|i tide|rettidig|innsigelse)/i
        ),
      });
    expect(s.journal).toEqual(foer);
    const rad = s.send('BH', brev(s, { ...v, foresporsel_svar_ok: false }, avslag));
    expect(tekst(rad)).toContain('33.6.2');
    expect(tekst(rad)).toMatch(/svar[^.]*mangler|ikke (?:har )?(?:svart|besvart|mottatt svar)/i);
    const svaret = s.u().spor.frist.gjeldendeSvar!;
    expect(svaret.standpunkter).toContainEqual(
      expect.objectContaining({ hjemmel: '33.6.2', iTide: false, mener: 'mangler' })
    );
    expect(svaret.utregning.frister).toMatchObject([
      { gjelder: k.frister[0].id, godkjent_dager: 0, subsidiaert_godkjent_dager: 14 },
    ]);
    vedForesporselen(s, f, 'sendt_herfra', null, k);
  });
});

describe('Begrunnelse med tre mellomrom og med reell tekst', () => {
  it('KO-44. Hvorfor dagene ennå ikke kan beregnes (33.6.2 annet ledd b)', () => {
    const s = paaberopt();
    const f = iBrev(s);
    const foer = structuredClone(s.journal);
    const b = { type: 'foresporselssvar', svarer_paa: [f] };
    expect
      .soft(s.avvisning('TE', { ...b, utdypning: '   ' }))
      .toMatchObject({ regel: 'UGYLDIG_FORM', melding: expect.stringContaining('utdypning') });
    expect(s.journal).toEqual(foer);
    const rad = s.send('TE', { ...b, utdypning: begrunnelse });
    expect(
      avsnitt(rad)
        .flatMap(partensTekster)
        .map((t) => t.tekst)
    ).toEqual([begrunnelse]);
  });

  it('Hvorfor det kreves 10 dager (33.6.2 annet ledd a)', () => {
    const s = paaberopt();
    const f = iBrev(s);
    const foer = structuredClone(s.journal);
    const k = {
      ...FRISTKRAV,
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }], svarer_paa: [f] },
    };
    expect.soft(s.avvisning('TE', { ...k, utdypning: '   ' })).toMatchObject({
      regel: 'BEGRUNNELSE_MANGLER',
      melding: expect.stringContaining('antallet dager'),
    });
    expect(s.journal).toEqual(foer);
    const rad = s.send('TE', { ...k, utdypning: tiDager });
    expect(
      avsnitt(rad)
        .flatMap(partensTekster)
        .map((t) => t.tekst)
    ).toEqual([tiDager]);
  });
});
