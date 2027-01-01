import { randomUUID } from 'node:crypto';
import { begrunnelsenKanAvvisesSomSvar } from '../spor/frist/utledning.ts';
import { describe, expect, it } from 'vitest';
import { visning } from '../utledning/visning.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, FRIST_FULLT, svar } from './brevsak.ts';
import { paaberopt, tekst } from './omleggingsforloep.ts';

function medToForesporsler() {
  const s = paaberopt();
  const beOm = (gjelder: string) => {
    const rad = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder });
    return {
      hendelse: rad.event_id,
      element: (rad.data.utsagn as { id: string }[])[0].id,
      dato: rad.tidsstempel.slice(0, 10),
    };
  };
  const a = beOm('Tegningene til fasaden.');
  const b = beOm('Tegningene til taket.');
  const somSvar = (valg: unknown) => ({
    ...FRISTKRAV,
    innhold: { ...FRISTKRAV.innhold, svarer_paa: valg },
  });
  return { s, a, b, somSvar };
}

describe('Henvisningene etter punkt 33.6.2', () => {
  it('VS-U161: bare kvitteringen for brevet gir leveringsdag', () => {
    const { s, a } = medToForesporsler();
    const u = s.u();
    const uten = visning(u, KJERNE.regler).spor.frist.foresporsler!;
    expect(uten[0]).not.toHaveProperty('levert');
    const med = visning(u, KJERNE.regler, [
      { event_id: a.hendelse, levert: '2026-10-06T22:15:00.000Z' },
    ]).spor.frist.foresporsler!;
    expect(med[0]).toMatchObject({ sendt: '2026-10-03', levert: '2026-10-07' });
    expect(med[1]).not.toHaveProperty('levert');
    expect(uten[0]).not.toHaveProperty('levert');
  });

  it('VS-U163: kravet svarer bare på valgte forespørsler. Hendelse, punkt og dato må høre sammen', () => {
    const { s, a, b, somSvar } = medToForesporsler();
    const foer = structuredClone(s.journal);
    for (const feil of [
      [a, a],
      [{ ...a, dato: b.dato }],
      [{ ...a, hendelse: b.hendelse }],
      [{ ...a, element: b.element }],
    ])
      expect(s.avvist('TE', somSvar(feil))).toBe('INGEN_FORESPORSEL');
    expect(s.journal).toEqual(foer);
    s.send('TE', somSvar([b]));
    expect(s.u().spor.frist.foresporsler.map((f) => f.svar)).toEqual([null, s.krav('frist')]);
  });

  it('ett krav kan besvare to forespørsler uten at dagene telles to ganger', () => {
    const { s, a, b, somSvar } = medToForesporsler();
    s.send('TE', somSvar([a, b]));
    const k = s.krav('frist');
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', k, { ...FRIST_FULLT[0], foresporsel_svar_ok: true }, FRIST_FULLT[1])],
    });
    expect(tekst(rad)).not.toContain('forespørsel');
    expect(rad.data.svar).toMatchObject([
      { standpunkter: expect.arrayContaining([expect.objectContaining({ foresporsler: [a, b] })]) },
    ]);
    const u = s.u();
    expect(u.spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([{ godkjent_dager: 20 }]);
    const vis = visning(u, KJERNE.regler).spor.frist.foresporsler!;
    expect(vis.map((f) => f.svar)).toEqual([k, k]);
    for (const f of vis) {
      expect(f.svardato).toBe('2026-10-05');
      expect(f.opplysninger).toEqual([expect.stringContaining('33.6.2 fjerde ledd')]);
      expect(f.etterfoelgendeKrav).toMatchObject([{ id: k, frister: [{ dager: 20 }] }]);
    }
  });

  it('RS-44: en innsigelse mot manglende svar kan gjentas og etterfølges av svar uten innsigelse', () => {
    const { s, a, b } = medToForesporsler();
    s.send('TE', FRISTKRAV);
    const vurder = (valg: unknown, ok: boolean) =>
      svar(
        'frist',
        s.krav('frist'),
        {
          ...FRIST_FULLT[0],
          foresporsel_svar_ok: ok,
          foresporsler: valg,
          ...(!ok ? { mener_om_svaret: 'mangler' } : {}),
        },
        ok ? FRIST_FULLT[1] : { resultat: 'avslaatt', godkjent_dager: 0 }
      );
    expect(
      s.avvist('BH', { type: 'brev', svar: [vurder([{ ...a, element: b.element }], false)] })
    ).toBe('UGYLDIG_VURDERING');
    const rad = s.send('BH', { type: 'brev', svar: [vurder([a], false)] });
    expect(tekst(rad)).toContain('totalentreprenøren ikke har svart på forespørselen i brev 2');
    const opprinnelig = structuredClone(rad);
    const revider = (ok: boolean) =>
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.frist.gjeldendeSvar!.id,
        svar: vurder([a], ok),
      });
    expect(tidligereSvar(s.u())).toMatchObject([
      { standpunkt: { hjemmel: '33.6.2', iTide: false } },
    ]);
    expect(tekst(revider(false))).not.toContain('innsigelsen i brev');
    expect(tekst(revider(true))).toContain('ingen innsigelse etter punkt 33.6.2');
    expect(tidligereSvar(s.u()).map((x) => x.standpunkt)).toMatchObject([
      { iTide: false },
      { iTide: false },
      { iTide: true },
    ]);
    expect(s.journal.find((r) => r.event_id === rad.event_id)).toEqual(opprinnelig);
    const [svaret] = rad.data.svar as Data[];
    const p = (svaret.standpunkter as Data[]).find((p) => p.hjemmel === '33.6.2')!;
    p.foresporsler = [{ ...a, dato: b.dato }];
    expect(s.u().forstaatt).toBe(false);
  });
});

type Sak = ReturnType<typeof paaberopt>;
type Valg = ReturnType<typeof medToForesporsler>['a'];

function fristsvar(s: Sak, vurdering: Data) {
  return {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], ...vurdering },
        vurdering.foresporsel_svar_ok === false
          ? { resultat: 'avslaatt', godkjent_dager: 0 }
          : FRIST_FULLT[1]
      ),
    ],
  };
}

function epost(s: Sak, dato: string, retter?: Valg) {
  const d = s.send('BH', {
    type: 'registrert_brev',
    korrespondansetype: 'e_post',
    sendt: dato,
    beskrivelse: 'Når er tegningene klare?',
    dokumentasjon: [randomUUID()],
    innhold: [
      { avsender: 'BH', art: 'foresporsel', spor: 'frist', ...(retter && { id: retter.element }) },
    ],
    ...(retter && { retter: retter.hendelse }),
  });
  return { hendelse: d.event_id, element: (d.data.innhold as { id: string }[])[0].id, dato };
}

const begrunn = (svarerPaa: Valg[]) => ({
  type: 'foresporselssvar',
  svarer_paa: svarerPaa,
  utdypning: 'Vi mangler dato for leveringen.',
});

describe('Forespørslene og det partene har sagt ved hvert brev', () => {
  it('bokstav b kontrollerer også den andre kilden ved skriving og lesing', () => {
    const { s, a, b } = medToForesporsler();
    const feil = { ...b, dato: a.dato };
    expect(s.avvist('TE', begrunn([a, feil]))).toBe('INGEN_FORESPORSEL');
    expect(s.avvist('TE', begrunn([a, a]))).toBe('INGEN_FORESPORSEL');
    const rad = s.send('TE', begrunn([a, b]));
    expect(rad.data.utsagn).toMatchObject([{ svarer_paa: [a, b] }]);
    expect(s.avvist('TE', begrunn([b]))).toBe('FORESPORSEL_BESVART');
    expect(s.u().forstaatt).toBe(true);
    (rad.data.utsagn as Data[])[0].svarer_paa = [a, feil];
    expect(s.u().forstaatt).toBe(false);
  });

  it.each([true, false])(
    'et senere svar b endrer ikke det tidligere kravet (svar a %s)',
    (medSvar) => {
      const { s, a, somSvar } = medToForesporsler();
      const tidlig = s.send('TE', medSvar ? somSvar([a]) : FRISTKRAV);
      const foer = structuredClone(tidlig);
      const brev = s.send('BH', {
        type: 'foresporsel',
        hjemmel: '33.6.2',
        spor: 'frist',
        gjelder: 'Pelingen.',
      });
      const f = {
        hendelse: brev.event_id,
        element: (brev.data.utsagn as { id: string }[])[0].id,
        dato: brev.tidsstempel.slice(0, 10),
      };
      s.send('TE', begrunn([f]));
      expect(begrunnelsenKanAvvisesSomSvar(s.u())).toBe(false);
      expect(s.avvist('BH', fristsvar(s, { begrunnelse_ikke_svar: true }))).toBe(
        'UGYLDIG_VURDERING'
      );
      expect(begrunnelsenKanAvvisesSomSvar(s.u(), s.u().spor.frist.gjeldendeKrav, [f])).toBe(true);
      expect(
        s.avvist('BH', fristsvar(s, { begrunnelse_ikke_svar: true, foresporsler: [f] }))
      ).toBeNull();
      const rad = s.send('BH', fristsvar(s, medSvar ? { foresporsel_svar_ok: true } : {}));
      expect(tekst(rad)).not.toContain('forespørsel');
      const punkter = s.u().spor.frist.gjeldendeSvar!.standpunkter;
      const valgt = punkter.filter((p) => p.art === 'rettidighet' && p.hjemmel === '33.6.2');
      expect(valgt).toMatchObject(medSvar ? [{ foresporsler: [a] }] : []);
      expect(tidlig).toEqual(foer);
      expect(s.u().begrensninger).toEqual([]);
    }
  );

  it('en uttalelse uten innsigelse er ikke en bekreftelse av svar eller rekkefølge samme dag', () => {
    const s = paaberopt();
    const krav = s.send('TE', FRISTKRAV);
    const f = epost(s, krav.tidsstempel.slice(0, 10));
    const rad = s.send('BH', fristsvar(s, { foresporsel_svar_ok: true, foresporsler: [f] }));
    expect(tekst(rad)).not.toContain('33.6.2');
    expect(visning(s.u(), KJERNE.regler).spor.frist.foresporsler).toMatchObject([
      {
        svar: null,
        svardato: null,
        etterfoelgendeKrav: [],
        kravMedUkjentRekkefoelge: [{ id: s.krav('frist'), frister: [{ dager: 20 }] }],
        opplysninger: expect.arrayContaining([expect.stringContaining('ukjent hva som kom først')]),
      },
    ]);
  });

  it.each(['ingen kobling', 'svar a', 'rettet dokument'])(
    'en innsigelse mot en e-post står ved ny kravversjon med %s',
    (valg) => {
      const s = paaberopt();
      const f = epost(s, '2026-10-01');
      s.send('TE', FRISTKRAV);
      const innsigelse = { foresporsel_svar_ok: false, mener_om_svaret: 'mangler' };
      const rad = s.send('BH', fristsvar(s, { ...innsigelse, foresporsler: [f] }));
      const foer = structuredClone(s.journal);
      const valgt = valg === 'rettet dokument' ? epost(s, '2026-10-02', f) : f;
      const id = (s.u().spor.frist.gjeldendeKrav!.innhold.frister as { id: string }[])[0].id;
      s.send('TE', {
        ...FRISTKRAV,
        innhold: {
          frister: [{ id, navn: 'Sluttfristen', dager: 20 }],
          ...(valg === 'ingen kobling' ? {} : { svarer_paa: [valgt] }),
        },
      });
      expect(tidligereSvar(s.u())).toMatchObject([
        { dokument: rad.event_id, standpunkt: { hjemmel: '33.6.2', foresporsler: [f] } },
      ]);
      const nytt = s.send('BH', fristsvar(s, innsigelse));
      expect(tekst(nytt)).not.toContain('jf. innsigelsen i brev 3');
      expect(tekst(nytt)).toContain(
        valg === 'rettet dokument' ? '2. oktober 2026' : '1. oktober 2026'
      );
      expect(s.u().spor.frist.foresporsler).toMatchObject([
        {
          hendelse: valgt.hendelse,
          svar: valg === 'ingen kobling' ? null : s.krav('frist'),
        },
      ]);
      expect(s.u().begrensninger).toEqual([]);
      expect(s.journal.slice(0, foer.length)).toEqual(foer);
    }
  );
});

it('samme svar på begge forespørsler gir ikke samme innsigelse ved bytte av utvalg', () => {
  const { s, a, b, somSvar } = medToForesporsler();
  s.send('TE', somSvar([a, b]));
  const mot = (f: Valg) => fristsvar(s, { foresporsel_svar_ok: false, foresporsler: [f] });
  const revider = (f: Valg) =>
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: mot(f).svar[0],
    });
  const foer = s.send('BH', mot(a));
  const ny = revider(b);
  expect(tekst(ny)).toContain('forespørselen i brev 3');
  expect(tekst(ny)).not.toContain('jf. innsigelsen');
  expect(tidligereSvar(s.u()).at(-1)).toMatchObject({
    dokument: ny.event_id,
    standpunkt: { hjemmel: '33.6.2', foresporsler: [b] },
  });
  expect(tekst(revider(b))).not.toContain('jf. innsigelsen i brev 6');
  expect(tekst(revider(a))).not.toContain('jf. innsigelsen');
  expect(tekst(foer)).toContain('forespørselen i brev 2');
  expect(s.u().begrensninger).toEqual([]);
});

it('retting alene flytter ikke innsigelsen eller endrer den tidligere e-posten i et nytt svar', () => {
  const s = paaberopt();
  const f = epost(s, '2026-10-01');
  s.send('TE', FRISTKRAV);
  const mot = { foresporsel_svar_ok: false, mener_om_svaret: 'mangler' };
  const rad = s.send('BH', fristsvar(s, { ...mot, foresporsler: [f] }));
  const opprinnelig = structuredClone(rad);
  epost(s, '2026-10-02', f);
  const ny = s.send('BH', {
    type: 'revisjon',
    erstatter: s.u().spor.frist.gjeldendeSvar!.id,
    svar: fristsvar(s, mot).svar[0],
  });
  expect(tekst(ny)).toMatch(/e-post[^.]*1\. oktober 2026/);
  expect(tekst(ny)).not.toContain('jf. innsigelsen i brev 3');
  expect(s.u().begrensninger).toEqual([]);
  expect(rad).toEqual(opprinnelig);
});

it('to ulike begrunnelser gir ikke et automatisk valg av den første eller den siste', () => {
  const { s, a, b } = medToForesporsler();
  const brev = s.send('TE', begrunn([a]));
  s.send('TE', begrunn([b]));
  s.send('TE', FRISTKRAV);
  expect(begrunnelsenKanAvvisesSomSvar(s.u())).toBe(false);
  expect(s.avvist('BH', fristsvar(s, { begrunnelse_ikke_svar: true }))).toBe('UGYLDIG_VURDERING');
  const rad = s.send('BH', fristsvar(s, { begrunnelse_ikke_svar: true, foresporsler: [a] }));
  const [svaret] = rad.data.svar as Data[];
  expect(svaret.standpunkter).toContainEqual(
    expect.objectContaining({
      art: 'ikke_svar',
      gjelder: (brev.data.utsagn as Data[])[0].id,
      foresporsler: [a],
    })
  );
  expect(tekst(rad)).toContain('begrunnelse i brev 4');
  expect(s.u().begrensninger).toEqual([]);
});

it('et felles standpunkt viser ikke automatisk til tidligere svar på forespørslene', () => {
  const { s, a, b, somSvar } = medToForesporsler();
  s.send('TE', somSvar([a, b]));
  const mot = (foresporsler: Valg[]) => fristsvar(s, { foresporsel_svar_ok: false, foresporsler });
  s.send('BH', mot([a]));
  const revider = (valg: Valg[]) =>
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: mot(valg).svar[0],
    });
  revider([a, b]);
  const rad = revider([b, a]);
  expect(tekst(rad)).not.toContain('jf. innsigelsen i brev 5');
  expect(tekst(rad)).not.toContain('jf. innsigelsen i brev 6');
  expect(s.u().begrensninger).toEqual([]);
  expect(
    s
      .u()
      .spor.frist.gjeldendeSvar!.standpunkter.filter(
        (p) => p.art === 'rettidighet' && p.hjemmel === '33.6.2'
      )
  ).toHaveLength(1);
});
