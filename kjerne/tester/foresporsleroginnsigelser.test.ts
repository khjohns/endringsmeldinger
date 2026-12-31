/**
 * #3629, punkt 33.6.2. VS-U146 nr. 12–13, 16 og V4, VS-U163 nr. 4–5,
 * VS-U95, OV-U150 nr. 1–3. FM-27, FM-41, FM-55 og FM-76.
 */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { Foresporselshenvisning as F, Journalrad } from '../typer.ts';
import { foresporselsvalg } from '../utledning/dokumentene.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { foresporsleneIVisningen } from '../spor/frist/visning.ts';
import { FRIST_FULLT, svar, type Data } from './brevsak.ts';
import { paaberopt, type Sak, tekst } from './omleggingsforloep.ts';

function spoer(s: Sak, gjelder: string, sammeDag = false): F {
  const rad = s.send(
    'BH',
    { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder },
    sammeDag
  );
  const [f] = rad.data.utsagn as { id: string }[];
  return { hendelse: rad.event_id, element: f!.id, dato: rad.tidsstempel.slice(0, 10) };
}

function begrunn(s: Sak, ...valg: F[]) {
  const rad = s.send('TE', {
    type: 'foresporselssvar',
    svarer_paa: valg,
    utdypning: 'Vi vet ennå ikke når tegningene kommer.',
  });
  return (rad.data.utsagn as { id: string }[])[0]!.id;
}

function krev(s: Sak, valg?: F[], id?: string) {
  const rad = s.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: {
      frister: [{ ...(id && { id }), navn: 'Sluttfristen', dager: 20 }],
      ...(valg && { svarer_paa: valg }),
    },
    utdypning: 'Tegningene forsinket pelingen med 20 dager.',
  });
  return (rad.data.krav as { frister: { id: string }[] }[])[0]!.frister[0]!.id;
}

function brev(s: Sak, valg: F[] | undefined, vurdering: Data) {
  const v = { ...FRIST_FULLT[0], ...(valg && { foresporsler: valg }), ...vurdering };
  const resultat =
    vurdering.foresporsel_svar_ok === false
      ? { resultat: 'avslaatt', godkjent_dager: 0 }
      : FRIST_FULLT[1];
  const nytt = svar('frist', s.krav('frist'), v, resultat);
  const sist = s.u().spor.frist.gjeldendeSvar;
  return sist
    ? { type: 'revisjon', erstatter: sist.id, svar: nytt }
    : { type: 'brev', svar: [nytt] };
}

const sent = { foresporsel_svar_ok: false };
const iTide = { foresporsel_svar_ok: true };
const ikkeSvar = { begrunnelse_ikke_svar: true };
const punkt = (rad: Journalrad) =>
  (rad.data.svar as { standpunkter: Data[] }[])[0]!.standpunkter.find(
    (p) => p.hjemmel === '33.6.2'
  );

function toKrav() {
  const s = paaberopt();
  const a = spoer(s, 'Tegningene.');
  const id = krev(s, [a]);
  const foerste = s.send('BH', brev(s, [a], sent));
  const b = spoer(s, 'Pelingen.');
  krev(s, [b], id);
  return { s, a, b, foerste, id };
}

it('en innsigelse mot det første svaret kan gjentas når et nytt krav svarer på en annen forespørsel', () => {
  const { s, a, foerste } = toKrav();
  const foer = structuredClone(foerste);
  const rad = s.send('BH', brev(s, [a], sent));
  expect(s.u().begrensninger).toEqual([]);
  expect(tekst(rad)).toContain('brev 2 av 3. oktober 2026');
  expect(tekst(rad)).not.toContain('brev 4 av 5. oktober 2026');
  expect(tekst(rad)).toContain('kom for sent');
  expect(punkt(rad)).toMatchObject({ foresporsler: [a], i_tide: false });
  expect(foerste).toEqual(foer);
});

it.each([true, false])(
  'innsigelsen mot første forespørsel er ikke en innsigelse mot den andre, uttrykkelig valg = %s',
  (valgt) => {
    const { s, b } = toKrav();
    const foer = structuredClone(s.journal);
    expect(s.avvisning('BH', brev(s, undefined, {}))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('33.6.2'),
    });
    expect(s.journal).toEqual(foer);
    const rad = s.send('BH', brev(s, valgt ? [b] : undefined, iTide));
    expect(s.u().begrensninger).toEqual([]);
    expect(punkt(rad)).toMatchObject({ foresporsler: [b], i_tide: true });
    expect(tekst(rad)).toContain('ingen innsigelse etter punkt 33.6.2');
    expect(tekst(rad)).toContain('brev 5 av 6. oktober 2026');
    expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
      { godkjent_dager: 20 },
    ]);
  }
);

it.each([false, true])(
  'begge forespørslene vises uten automatisk henvisning til innsigelsene, motsatt rekkefølge = %s',
  (omvendt) => {
    const { s, a, b, id } = toKrav();
    const begge = [a, b];
    s.send('BH', brev(s, begge, sent));
    // Ny kravversjon så en ren henvisning til et revidert svar ikke lar prøven passere.
    krev(s, undefined, id);
    const foer = structuredClone(s.journal);
    const valg = omvendt ? [b, a] : begge;
    expect(tidligereSvar(s.u()).map((x) => x.standpunkt)).toMatchObject([
      { hjemmel: '33.6.2', foresporsler: [a] },
      { hjemmel: '33.6.2', foresporsler: begge },
    ]);
    const rad = s.send('BH', brev(s, valg, sent));
    expect(s.u().begrensninger).toEqual([]);
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
    expect(tekst(rad)).toContain('brev 2 av 3. oktober 2026');
    expect(tekst(rad)).toContain('brev 5 av 6. oktober 2026');
    expect(tekst(rad)).not.toContain('brev 4 av 5. oktober 2026');
    expect(tekst(rad)).not.toContain('brev 7 av 8. oktober 2026');
  }
);

function epost(s: Sak, dato: string, gammel?: F): F {
  const rad = s.send('BH', {
    type: 'registrert_brev',
    korrespondansetype: 'e_post',
    sendt: dato,
    beskrivelse: 'Når kan pelingen begynne?',
    innhold: [
      { avsender: 'BH', art: 'foresporsel', spor: 'frist', ...(gammel && { id: gammel.element }) },
    ],
    ...(gammel && { retter: gammel.hendelse }),
    dokumentasjon: [randomUUID()],
  });
  return { hendelse: rad.event_id, element: (rad.data.innhold as { id: string }[])[0]!.id, dato };
}

it.each(['retting', 'feil sak'])(
  'henvisningen i kravet overlever at dokumentet endres (%s)',
  (variant) => {
    const s = paaberopt();
    const d1 = epost(s, '2026-10-01');
    krev(s, [d1]);
    const foer = structuredClone(s.journal);
    if (variant === 'retting') epost(s, '2026-10-02', d1);
    else s.send('BH', { type: 'ikke_i_saken', retter: d1.hendelse });
    const rad = s.send('BH', brev(s, undefined, sent));
    expect(s.u().begrensninger).toEqual([]);
    expect(punkt(rad)).toMatchObject({ foresporsler: [d1] });
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  }
);

it.each(['rettidighet', 'ikke_svar'])(
  'BH viser til rettet e-post om det samme punktet i et nytt brev (%s)',
  (art) => {
    const s = paaberopt();
    const d1 = epost(s, '2026-10-01');
    const b = begrunn(s, d1);
    const d2 = epost(s, '2026-10-02', d1);
    expect(d2.element).toBe(d1.element);
    expect(foresporselsvalg(s.u(), 'BH')).toMatchObject([{ valg: d2, svar: b }]);
    expect(foresporselsvalg(s.u(), 'BH', [d1])).toMatchObject([{ valg: d1, svar: b }]);
    expect(foresporselsvalg(s.u())).toMatchObject([{ valg: d2, svar: b }]);
    krev(s);
    const vis = () => foresporsleneIVisningen(s.u(), []);
    expect(vis()).toMatchObject([{ hendelse: d1.hendelse, sendt: d1.dato, svar: b }]);
    const foer = structuredClone(s.journal);
    const rad = s.send('BH', brev(s, [d2], art === 'ikke_svar' ? ikkeSvar : sent));
    expect(punkt(rad)).toMatchObject({ gjelder: b, foresporsler: [d2] });
    expect(s.u().begrensninger).toEqual([]);
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
    expect(vis()).toMatchObject([{ hendelse: d2.hendelse, sendt: d2.dato, svar: b }]);
  }
);

it.each(['felles', 'hver for seg'])(
  'begge begrunnelsene kan omtales uten å tape dager når TE svarer %s',
  (variant) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.');
    const b = spoer(s, 'Pelingen.');
    if (variant === 'felles') begrunn(s, a, b);
    else {
      begrunn(s, a);
      begrunn(s, b);
    }
    krev(s);
    expect(s.avvist('BH', brev(s, [a], ikkeSvar))).toBeNull();
    expect(s.avvist('BH', brev(s, [b], ikkeSvar))).toBeNull();
    expect(s.avvisning('BH', brev(s, [a, b], ikkeSvar))).toBeNull();
    const rad = s.send('BH', brev(s, [a, b], ikkeSvar));
    expect(s.u().begrensninger).toEqual([]);
    expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
      { godkjent_dager: 20 },
    ]);
    expect(tekst(rad)).toContain('brev 4 av 5. oktober 2026');
    if (variant !== 'felles') expect(tekst(rad)).toContain('brev 5 av 6. oktober 2026');
  }
);

it('kravsvaret omtaler 33.6.2 når BH gjør innsigelsen gjeldende og når BH deretter ikke har noen innsigelse', () => {
  const s = paaberopt();
  const a = spoer(s, 'Tegningene.');
  krev(s, [a]);
  const frister = () => s.u().spor.frist.gjeldendeSvar!.utregning.frister;
  const uten = s.send('BH', brev(s, [a], iTide));
  expect(tekst(uten)).not.toContain('forespørsel');
  expect(tekst(uten)).toContain('3 Forbehold');
  expect(punkt(uten)).toMatchObject({ foresporsler: [a], i_tide: true });
  expect(frister()).toMatchObject([{ godkjent_dager: 20 }]);

  const ny = s.send('BH', brev(s, [a], sent));
  expect(tekst(ny)).toContain(
    'Byggherren gjør gjeldende at totalentreprenørens svar på forespørselen i brev 2 av 3. oktober 2026 kom for sent.'
  );
  expect(frister()).toMatchObject([{ godkjent_dager: 0 }]);
  const foer = structuredClone(s.journal);
  const endret = s.send('BH', brev(s, [a], iTide));
  expect(tekst(endret)).toContain('ingen innsigelse etter punkt 33.6.2');
  expect(frister()).toMatchObject([{ godkjent_dager: 20 }]);
  expect(tekst(s.send('BH', brev(s, [a], iTide)))).toContain('ingen innsigelse etter punkt 33.6.2');
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
});

it.each(['krav', 'begrunnelse'])(
  'TEs nye svar (%s) skal vise til det rettede dokumentet også etter en innsigelse',
  (art) => {
    const s = paaberopt();
    const d1 = epost(s, '2026-10-01');
    const id = krev(s);
    s.send('BH', brev(s, [d1], { ...sent, mener_om_svaret: 'mangler' }));
    const d2 = epost(s, '2026-10-02', d1);
    const svar = (d: F) =>
      art === 'krav'
        ? {
            type: 'krav',
            spor: 'frist',
            innhold: { frister: [{ id, navn: 'Sluttfristen', dager: 24 }], svarer_paa: [d] },
            utdypning: 'Fire dager til.',
          }
        : {
            type: 'foresporselssvar',
            svarer_paa: [d],
            utdypning: 'Vi har ennå ikke mottatt tegningene.',
          };
    const foer = structuredClone(s.journal);
    expect(s.avvist('TE', svar(d1))).toBe('INGEN_FORESPORSEL');
    expect(s.journal).toEqual(foer);
    s.send('TE', svar(d2));
    expect(s.u().begrensninger).toEqual([]);
  }
);

it.each([false, true])(
  'skiller et valgt svar fra et krav uten uttrykkelig kobling, omvendt rekkefølge %s',
  (omvendt) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.');
    const b = spoer(s, 'Pelingen.');
    krev(s, [a]);
    const valg = omvendt ? [b, a] : [a, b];
    const rad = s.send('BH', brev(s, valg, iTide));
    expect(tekst(rad)).not.toContain('forespørsel');
    expect(s.u().spor.frist.foresporsler.map((f) => f.svar)).toEqual([s.krav('frist'), null]);

    s.send('BH', brev(s, [a], sent));
    const uten = s.send('BH', brev(s, valg, iTide));
    expect(tekst(uten)).toContain('ingen innsigelse etter punkt 33.6.2');
    expect(tekst(uten)).toContain('brev 2 av 3. oktober 2026');
    expect(tekst(uten)).toContain('brev 3 av 4. oktober 2026');
  }
);

it('BH kan fortsatt vurdere den besvarte forespørselen i et utgått dokument. TE kan ikke bruke den på nytt', () => {
  const s = paaberopt();
  const f = epost(s, '2026-10-01');
  const b = begrunn(s, f);
  s.send('BH', { type: 'ikke_i_saken', retter: f.hendelse });
  expect(foresporselsvalg(s.u())).toEqual([]);
  expect(foresporselsvalg(s.u(), 'BH')).toMatchObject([{ valg: f, kilde: 'dokument', svar: b }]);
  krev(s);
  const rad = s.send('BH', brev(s, [f], sent));
  expect(punkt(rad)).toMatchObject({ gjelder: b, foresporsler: [f] });
});

it('rettet dato gir ikke TE et nytt svar på samme forespørsel (KA-U1)', () => {
  const s = paaberopt();
  const d1 = epost(s, '2026-10-01');
  const svar = begrunn(s, d1);
  const d2 = epost(s, '2026-10-05', d1);
  const foer = structuredClone(s.journal);
  const krav = (f: F) => ({
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }], svarer_paa: [f] },
    utdypning: 'Pelingen ble forsinket.',
  });
  expect(s.avvist('TE', krav(d2))).toBe('FORESPORSEL_BESVART');
  expect(s.journal).toEqual(foer);
  expect(s.u().spor.frist.foresporsler).toMatchObject([{ hendelse: d1.hendelse, svar }]);
  expect(s.u().spor.frist.foresporsler[0]).not.toHaveProperty('byggherrenViserTil');
  s.send('TE', krav(spoer(s, 'Hvor lenge er arbeidet på fasaden forsinket?')));
  expect(s.u().begrensninger).toEqual([]);
});

it('et valgt svar etter 33.6.2 identifiserer forespørselen og omtaler den ikke som et varsel', () => {
  const s = paaberopt();
  const a = spoer(s, 'Tegningene.');
  krev(s, [a]);
  const foer = s.send('BH', brev(s, [a], sent));
  const revisjon = brev(s, [a], sent);
  const valg = { hjemmel: '33.6.2', hendelse: foer.event_id, element: punkt(foer)!.id };
  const sendt = s.send('BH', { ...revisjon, svar: { ...revisjon.svar, henvisninger: [valg] } });
  const valgt = tekst(sendt).split('Byggherren viser til brev 4')[1];
  expect(valgt).toContain('forespørsel i brev 2 av 3. oktober 2026');
  expect(valgt).not.toMatch(/varsel (av|i)/);
  expect(valgt).toContain('svaret på forespørselen kom for sent');
});

it.each(['første', 'andre', 'begge'])(
  'valgt svar etter 33.6.2 gjelder %s av to begrunnelser',
  (hvilke) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.');
    const b = spoer(s, 'Pelingen.');
    begrunn(s, a);
    begrunn(s, b);
    krev(s);
    const foer = s.send(
      'BH',
      brev(s, hvilke === 'første' ? [a] : hvilke === 'andre' ? [b] : [a, b], ikkeSvar)
    );
    const revisjon = brev(s, [a, b], ikkeSvar);
    const valg = { hjemmel: '33.6.2', hendelse: foer.event_id, element: punkt(foer)!.id };
    const rad = s.send('BH', { ...revisjon, svar: { ...revisjon.svar, henvisninger: [valg] } });
    const valgt = tekst(rad).split('Byggherren viser til brev 7')[1]!.split('\n')[0]!;
    expect(valgt).toContain(
      hvilke === 'begge' ? 'begrunnelsene ikke var svar' : 'begrunnelsen ikke var et svar'
    );
    expect(valgt.includes('brev 4 av 5. oktober 2026')).toBe(hvilke !== 'andre');
    expect(valgt.includes('brev 5 av 6. oktober 2026')).toBe(hvilke !== 'første');
    expect(s.u().begrensninger).toEqual([]);
    expect(s.u().spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject([
      { godkjent_dager: 20 },
    ]);
  }
);

it.each(['første', 'andre', 'begge'])(
  'valgt svar på forespørsler samme dag viser brevnummer ved felles begrunnelse, %s',
  (hvilke) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.', true);
    const b = spoer(s, 'Pelingen.');
    expect(a.dato).toBe(b.dato);
    begrunn(s, a, b);
    krev(s);
    const valgte = hvilke === 'første' ? [a] : hvilke === 'andre' ? [b] : [a, b];
    const foer = s.send('BH', brev(s, valgte, ikkeSvar));
    const revisjon = brev(s, [a, b], ikkeSvar);
    const valg = { hjemmel: '33.6.2', hendelse: foer.event_id, element: punkt(foer)!.id };
    const rad = s.send('BH', { ...revisjon, svar: { ...revisjon.svar, henvisninger: [valg] } });
    const valgt = tekst(rad).split('Byggherren viser til brev 6')[1]!.split('\n')[0]!;
    expect(tekst(foer)).toContain('begrunnelse i brev 4 av 4. oktober 2026');
    expect(valgt).toContain('begrunnelse i brev 4 av 4. oktober 2026');
    expect(valgt.includes('brev 2 av 3. oktober 2026')).toBe(hvilke !== 'andre');
    expect(valgt.includes('brev 3 av 3. oktober 2026')).toBe(hvilke !== 'første');
    expect(s.u().begrensninger).toEqual([]);
  }
);

it.each(['første', 'andre', 'begge'])(
  'valgt svar om fristen for å besvare forespørsler samme dag viser riktig brev, %s',
  (hvilke) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.', true);
    const b = spoer(s, 'Pelingen.');
    expect(a.dato).toBe(b.dato);
    krev(s, [a, b]);
    const valgte = hvilke === 'første' ? [a] : hvilke === 'andre' ? [b] : [a, b];
    const foer = s.send('BH', brev(s, valgte, sent));
    const revisjon = brev(s, [a, b], sent);
    const valg = { hjemmel: '33.6.2', hendelse: foer.event_id, element: punkt(foer)!.id };
    const rad = s.send('BH', { ...revisjon, svar: { ...revisjon.svar, henvisninger: [valg] } });
    const valgt = tekst(rad).split('Byggherren viser til brev 5')[1]!.split('\n')[0]!;
    for (const t of [tekst(foer), valgt]) {
      expect(t.includes('brev 2 av 3. oktober 2026')).toBe(hvilke !== 'andre');
      expect(t.includes('brev 3 av 3. oktober 2026')).toBe(hvilke !== 'første');
      expect(t).toContain('kom for sent');
    }
    expect(s.u().begrensninger).toEqual([]);
  }
);
