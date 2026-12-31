/**
 * Flere forespørsler i samme sak. VS-U163 nr. 4–5, VS-U146 nr. 12–13 med
 * endringstabellen, VS-U154, VS-U156, VS-U167. FM-27, FM-41, FM-76, D-9 og K-1.
 */
import { randomUUID } from 'node:crypto';
import { utledJournal } from '../kommandoer/skriving.ts';
import { describe, expect, it } from 'vitest';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { svar, type Data } from './brevsak.ts';
import { paaberopt, tekst, type Sak } from './omleggingsforloep.ts';

type Henvisning = { hendelse: string; element: string; dato: string };

function spoer(s: Sak, gjelder: string, sammeDag = false): Henvisning {
  const rad = s.send(
    'BH',
    { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder },
    sammeDag
  );
  const [f] = rad.data.utsagn as { id: string }[];
  return { hendelse: rad.event_id, element: f.id, dato: rad.tidsstempel.slice(0, 10) };
}
const krav = (dager: number, svarerPaa?: Henvisning[], id?: string) => ({
  type: 'krav',
  spor: 'frist',
  innhold: {
    frister: [{ ...(id && { id }), navn: 'Sluttfristen', dager }],
    ...(svarerPaa && { svarer_paa: svarerPaa }),
  },
  utdypning: `Pelingen tar ${dager} dager lenger.`,
});
const innsigelse = (s: Sak, dager: number, foresporsler: Henvisning[]) => ({
  type: 'brev',
  svar: [
    svar(
      'frist',
      s.krav('frist'),
      {
        frist_varsel_ok: true,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: true,
        dager,
        foresporsel_svar_ok: false,
        foresporsler,
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    ),
  ],
});
const begrunnelse = 'Vi vet ennå ikke når tegningene kommer.';

describe('Når byggherren spør om både tegningene og pelingen', () => {
  it.each(['tegningene', 'pelingen', 'begge'] as const)(
    'innsigelsen mot svaret om %s gjentas etter en ny kravversjon',
    (mot) => {
      const s = paaberopt();
      const f1 = spoer(s, 'Tegningene.');
      const f2 = spoer(s, 'Pelingen.');
      const b = s.send('TE', {
        type: 'foresporselssvar',
        svarer_paa: [f1],
        utdypning: begrunnelse,
      });
      const [begrunnet] = b.data.utsagn as { id: string }[];
      const a = s.send('TE', krav(10, [f2]));
      const [ti] = a.data.krav as { id: string; frister: { id: string }[] }[];
      const valgt = { tegningene: [f1], pelingen: [f2], begge: [f1, f2] }[mot];
      const foerst = s.send('BH', innsigelse(s, 10, valgt));
      expect(tekst(foerst).includes('brev 2 av 3. oktober 2026')).toBe(mot !== 'pelingen');
      expect(tekst(foerst).includes('brev 3 av 4. oktober 2026')).toBe(mot !== 'tegningene');
      expect(foerst.tidsstempel.slice(0, 10)).toBe('2026-10-07');
      const foer = structuredClone(s.journal);
      const frist = ti.frister[0].id;
      s.send('TE', krav(14, undefined, frist));
      const fjorten = s.krav('frist');
      const nytt = s.send('BH', innsigelse(s, 14, [...valgt].reverse()));
      const u = s.u();
      expect(u.begrensninger).toEqual([]);
      expect(s.journal.slice(0, foer.length)).toEqual(foer);
      const etterfoelgendeKrav = [
        { id: ti.id, dato: '2026-10-06', frister: [{ id: frist, dager: 10 }] },
        { id: fjorten, dato: '2026-10-08', frister: [{ id: frist, dager: 14 }] },
      ];
      expect(visning(u, KJERNE.regler).spor.frist).toMatchObject({
        foresporsler: [
          {
            foresporsel: f1.element,
            svar: begrunnet.id,
            svardato: '2026-10-05',
            medKrav: false,
            etterfoelgendeKrav,
          },
          {
            foresporsel: f2.element,
            svar: ti.id,
            svardato: '2026-10-06',
            medKrav: true,
            etterfoelgendeKrav,
          },
        ],
      });
      expect(u.spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
        { gjelder: frist, godkjent_dager: 0, subsidiaert_godkjent_dager: 14 },
      ]);
      expect(tekst(nytt).includes('brev 2 av 3. oktober 2026')).toBe(mot !== 'pelingen');
      expect(tekst(nytt).includes('brev 3 av 4. oktober 2026')).toBe(mot !== 'tegningene');
      expect(tekst(nytt)).not.toContain('jf. innsigelsen i brev 6 av 7. oktober 2026');
    }
  );

  it('ett brev kan forklare hvorfor dagene ennå ikke kan beregnes for begge forespørslene (FM-27 og FM-41)', () => {
    const s = paaberopt();
    const f1 = spoer(s, 'Tegningene til fasaden.');
    const f2 = spoer(s, 'Tegningene til taket.');
    const rad = s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [f1, f2],
      utdypning: begrunnelse,
    });
    const [b] = rad.data.utsagn as { id: string }[];
    expect(s.u().spor.frist.foresporsler).toMatchObject([
      { foresporsel: f1.element, svar: b.id, medKrav: false },
      { foresporsel: f2.element, svar: b.id, medKrav: false },
    ]);
  });

  it('samme dag. Kravet kom etter den første forespørselen, før den andre, og svarer bare på den første', () => {
    const s = paaberopt();
    const f1 = spoer(s, 'Pelingen.', true);
    s.send('TE', krav(10, [f1]), true);
    const ti = s.krav('frist');
    const f2 = spoer(s, 'Tegningene.');
    expect(f1.dato).toBe('2026-10-03');
    expect(f2.dato).toBe('2026-10-03');
    expect(s.u().spor.frist.foresporsler).toMatchObject([
      { foresporsel: f1.element, svar: ti, etterfoelgendeKrav: [{ id: ti, dato: '2026-10-03' }] },
      { foresporsel: f2.element, svar: null, etterfoelgendeKrav: [] },
    ]);
  });
});

function epost(sendt: string, mer: Data = {}, id?: string) {
  return {
    type: 'registrert_brev',
    korrespondansetype: 'e_post',
    sendt,
    beskrivelse: 'Når kan pelingen begynne?',
    innhold: [{ avsender: 'BH', art: 'foresporsel', spor: 'frist', ...(id && { id }) }],
    dokumentasjon: [randomUUID()],
    ...mer,
  };
}
function leggTil(s: Sak, sendt: string, retter?: Henvisning): Henvisning {
  const d = s.send('BH', epost(sendt, retter ? { retter: retter.hendelse } : {}, retter?.element));
  const [punkt] = d.data.innhold as { id: string }[];
  return { hendelse: d.event_id, element: punkt.id, dato: sendt };
}

describe('Forespørsel i e-post. Dokument, punkt og dato må høre sammen (OV-U150 nr. 1–3 og VS-U156)', () => {
  it('det er datoen dokumentet ble lagt til som setter grensen for en fremtidig dato', () => {
    const s = paaberopt();
    const d = epost('2026-10-04');
    expect(s.avvisning('BH', d)).toMatchObject({
      regel: 'DATO_ETTER_BREVET',
      melding: expect.stringContaining('4. oktober 2026'),
    });
    s.send('BH', { ...d, sendt: '2026-10-03' });
    expect(s.u().spor.frist.foresporsler).toEqual([]);
  });

  it('en ukjent forespørsel som nummer to avvises også når første er gyldig', () => {
    const s = paaberopt();
    const f1 = spoer(s, 'Tegningene.');
    const f2 = leggTil(s, '2026-10-01');
    s.send('TE', krav(14));
    const foer = structuredClone(s.journal);
    const feil = { ...f2, element: randomUUID() };
    expect(s.avvisning('BH', innsigelse(s, 14, [f1, feil]))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringMatching(/forespørsel/i),
    });
    expect(s.journal).toEqual(foer);
    const rad = s.send('BH', innsigelse(s, 14, [f1, f2]));
    expect(tekst(rad)).toContain('brev 2 av 3. oktober 2026');
    expect(tekst(rad)).toMatch(/e-post[^.]*1\. oktober 2026/i);
    expect(s.u().spor.frist.foresporsler).toMatchObject([
      { foresporsel: f1.element, svar: null, etterfoelgendeKrav: [{ id: s.krav('frist') }] },
      { foresporsel: f2.element, svar: null, etterfoelgendeKrav: [{ id: s.krav('frist') }] },
    ]);
  });

  it.each(['TE', 'BH'] as const)(
    '%s må vise til rettingen når ingen har vist til dokumentet før',
    (part) => {
      const s = paaberopt();
      const d1 = leggTil(s, '2026-10-01');
      const d2 = leggTil(s, '2026-10-02', d1);
      expect(d2.element).toBe(d1.element);
      expect(d2.hendelse).not.toBe(d1.hendelse);
      if (part === 'BH') s.send('TE', krav(14));
      const velg = (f: Henvisning) => (part === 'TE' ? krav(14, [f]) : innsigelse(s, 14, [f]));
      const foer = structuredClone(s.journal);
      expect(s.avvisning(part, velg(d1))).toMatchObject({
        regel: part === 'TE' ? 'INGEN_FORESPORSEL' : 'UGYLDIG_VURDERING',
        melding: expect.stringMatching(/forespørsel|rettet/i),
      });
      expect(s.journal).toEqual(foer);
      const rad = s.send(part, velg(d2));
      expect(tekst(rad)).toMatch(/e-post[^.]*2\. oktober 2026/i);
      expect(s.u().spor.frist.foresporsler).toMatchObject([
        { foresporsel: d2.element, hendelse: d2.hendelse, sendt: d2.dato },
      ]);
    }
  );
});

it('to punkter i ett møtereferat. TE viser til sitt varsel og BHs forespørsel med ett vedlegg (OV-U150 nr. 2 og 3)', () => {
  const s = paaberopt();
  const dato = '2026-10-02';
  const d = s.send('TE', {
    type: 'registrert_brev',
    korrespondansetype: 'moetereferat',
    sendt: dato,
    beskrivelse: 'Pelingen og tegningene.',
    innhold: [
      { avsender: 'TE', art: 'varsel', spor: 'frist', hjemmel: '33.4' },
      { avsender: 'BH', art: 'foresporsel', spor: 'frist' },
    ],
    dokumentasjon: [randomUUID()],
  });
  const [v, f] = d.data.innhold as [{ id: string; varsel_id: string }, { id: string }];
  const velg = (element: string) => {
    const k = krav(14, [{ hendelse: d.event_id, element, dato }]);
    return {
      ...k,
      innhold: { ...k.innhold, viser_til: [{ dokument: d.event_id, varsel: v.varsel_id, dato }] },
    };
  };
  expect(s.avvisning('TE', velg(v.id))).toMatchObject({
    regel: 'INGEN_FORESPORSEL',
    melding: expect.stringMatching(/forespørsel/i),
  });
  const rad = s.send('TE', velg(f.id));
  expect(rad.data.dokumentasjon).toEqual(d.data.dokumentasjon);
  expect(s.u().spor.frist.foresporsler).toMatchObject([
    { foresporsel: f.id, svar: s.krav('frist'), medKrav: true },
  ]);
});

it.each(['krav', 'innsigelse', 'begrunnelse'] as const)(
  'kildefilen følger brevet ved uttrykkelig henvisning i %s (OV-U150 nr. 3)',
  (art) => {
    const s = paaberopt();
    const f = leggTil(s, '2026-10-01');
    const filer = s.journal.at(-1)!.data.dokumentasjon;
    if (art === 'innsigelse') expect(s.send('TE', krav(14)).data.dokumentasjon).toBeUndefined();
    const rad =
      art === 'krav'
        ? s.send('TE', krav(14, [f]))
        : art === 'innsigelse'
          ? s.send('BH', innsigelse(s, 14, [f]))
          : s.send('TE', { type: 'foresporselssvar', svarer_paa: [f], utdypning: begrunnelse });
    expect(filer).toHaveLength(1);
    expect(rad.data.dokumentasjon).toEqual(filer);
    expect(s.u().forstaatt).toBe(true);
    const uten = structuredClone(s.journal);
    delete uten.at(-1)!.data.dokumentasjon;
    expect(utledJournal(uten, KJERNE).begrensninger).toContainEqual({
      hendelse: rad.event_id,
      grunn: expect.stringMatching(/vedlegg/i),
    });
  }
);

it('begrunnelse uten dager må identifisere brevet og punktet, ikke bare en løs ID', () => {
  const s = paaberopt();
  const f = spoer(s, 'Tegningene.');
  const foer = structuredClone(s.journal);
  const b = { type: 'foresporselssvar', utdypning: begrunnelse };
  expect(s.avvist('TE', { ...b, gjelder: f.element })).toBe('UGYLDIG_FORM');
  expect(s.avvist('TE', { ...b, svarer_paa: [{ ...f, dato: '2026-10-02' }] })).toBe(
    'INGEN_FORESPORSEL'
  );
  expect(s.journal).toEqual(foer);
  s.send('TE', { ...b, svarer_paa: [f] });
});
