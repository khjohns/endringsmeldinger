/** #3629. VS-U146 punkt 12, 13 og 16 og V4, VS-U163 punkt 4–5 og VS-U167. */
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import type { Foresporselshenvisning as F, Journalrad } from '../typer.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, svar, type Data } from './brevsak.ts';
import { paaberopt, tekst, type Sak } from './omleggingsforloep.ts';

const id = (rad: Journalrad, felt = 'utsagn') => (rad.data[felt] as { id: string }[])[0]!.id;
function spoer(s: Sak, gjelder: string): F {
  const rad = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder });
  return { hendelse: rad.event_id, element: id(rad), dato: rad.tidsstempel.slice(0, 10) };
}
const krav = (f: F) => ({ ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, svarer_paa: [f] } });
const mot = (...foresporsler: F[]) => ({ foresporsler, foresporsel_svar_ok: false });
const eget = (gjelder: string, v: Data) => svar('frist', gjelder, v, {}, null);
const brev = (...svar: Data[]) => ({ type: 'brev', svar });
const kravsvar = (s: Sak, ...valg: F[]) =>
  svar(
    'frist',
    s.krav('frist'),
    { ...FRIST_FULLT[0], ...mot(...valg) },
    { resultat: 'avslaatt', godkjent_dager: 0 }
  );
const les = (s: Sak) => utledJournal(structuredClone(s.journal), KJERNE);
function begrunn(s: Sak, ...svarerPaa: F[]) {
  return id(
    s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: svarerPaa,
      utdypning: 'Pelingen avhenger av tegningene som ennå ikke er levert.',
    })
  );
}

it('To kravsvar i samme brev avvises også når bare ett viser til forespørselen', () => {
  const s = paaberopt();
  const f = spoer(s, 'Tegningene.');
  s.send('TE', FRISTKRAV);
  const k = s.krav('frist');
  const a = svar('frist', k, ...FRIST_FULLT);
  const b = kravsvar(s, f);
  const foer = structuredClone(s.journal);
  expect(s.avvisning('BH', brev(a))).toBeNull();
  expect(s.avvisning('BH', brev(b))).toBeNull();
  expect(s.avvisning('BH', brev(a, b))).toMatchObject({
    regel: 'FEIL_KRAVREFERANSE',
    melding: expect.stringContaining('må gjelde hvert sitt varsel'),
  });
  expect(s.journal).toEqual(foer);
  expect(tekst(s.send('BH', brev(b)))).toContain('33.6.2');
});

it.each(['begrunnelse', 'trukket krav'])(
  'Første svar (%s) står etter nytt krav og gjenlesing',
  (art) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.');
    const b = spoer(s, 'Pelingen.');
    let foerste: string;
    if (art === 'begrunnelse') foerste = begrunn(s, a);
    else {
      s.send('TE', krav(a));
      foerste = s.krav('frist');
      s.send('TE', { type: 'trekk', spor: 'frist' });
    }
    s.send('BH', brev(eget(foerste, mot(a))));
    const foer = structuredClone(s.journal);
    expect(s.avvist('TE', krav(a))).toBe('FORESPORSEL_BESVART');
    expect(s.journal).toEqual(foer);
    s.send('TE', krav(b));
    const u = les(s);
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.frist.foresporsler).toMatchObject([
      { foresporsel: a.element, svar: foerste },
      { foresporsel: b.element, svar: s.krav('frist') },
    ]);
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  }
);

it.each([
  { tidligere: 'begge', mellom: false },
  { tidligere: 'begge', mellom: true },
  { tidligere: 'bare A', mellom: true },
  { tidligere: 'ingen', mellom: true },
])(
  'Svarene om forespørslene beholdes hver for seg. Eget svar før = $tidligere, mellomliggende kravsvar = $mellom',
  ({ tidligere, mellom }) => {
    const s = paaberopt();
    const a = spoer(s, 'Tegningene.');
    const b = spoer(s, 'Pelingen.');
    const gjelder = begrunn(s, a, b);
    const erstatter =
      tidligere === 'ingen'
        ? null
        : id(s.send('BH', brev(eget(gjelder, tidligere === 'begge' ? mot(a, b) : mot(a)))), 'svar');
    if (mellom) {
      s.send('TE', FRISTKRAV);
      s.send('BH', brev(kravsvar(s, a, b)));
      s.send('TE', { type: 'trekk', spor: 'frist' });
    }
    const samlet = () => tidligereSvar(les(s)).map((x) => x.standpunkt);
    const foer = [
      ...(tidligere === 'ingen' ? [] : [{ foresporsler: tidligere === 'begge' ? [a, b] : [a] }]),
      ...(mellom ? [{ foresporsler: [a, b] }] : []),
    ];
    expect(samlet()).toMatchObject(foer);
    s.send(
      'BH',
      erstatter
        ? { type: 'revisjon', erstatter, svar: eget(gjelder, mot(a)) }
        : brev(eget(gjelder, mot(a)))
    );
    expect(les(s).begrensninger).toEqual([]);
    expect(samlet()).toMatchObject([...foer, { foresporsler: [a] }]);
    s.send('TE', FRISTKRAV);
    const igjen = tekst(s.send('BH', brev(kravsvar(s, b))));
    expect(igjen).toContain('brev 3 av 4. oktober 2026');
    expect(igjen).not.toMatch(/innsigelsen i brev (5|6|7) av/);
  }
);

it('etter innsigelse mot A kan BH uttrykkelig velge uten innsigelse for A, B og begge', () => {
  const s = paaberopt();
  const a = spoer(s, 'Tegningene.');
  const b = spoer(s, 'Pelingen.');
  const gjelder = begrunn(s, a, b);
  const erstatter = id(s.send('BH', brev(eget(gjelder, mot(a)))), 'svar');
  const nytt = (...foresporsler: F[]) => ({
    type: 'revisjon',
    erstatter,
    svar: eget(gjelder, { foresporsler, foresporsel_svar_ok: true }),
  });
  const foer = structuredClone(s.journal);
  expect(s.avvist('BH', nytt(b))).toBeNull();
  expect(s.avvist('BH', nytt(a, b))).toBeNull();
  expect(s.vis('BH', nytt(a, b))!.join(' ')).toContain(
    'ingen innsigelse etter punkt\u00a033.6.2 knyttet til forespørslene i brev 2 av 3. oktober 2026 og brev 3 av 4. oktober 2026.'
  );
  expect(s.journal).toEqual(foer);
  const rad = s.send('BH', nytt(a));
  expect(tekst(rad)).toContain('ingen innsigelse etter punkt 33.6.2');
  expect(tekst(rad)).not.toContain('brev 3 av 4. oktober 2026');
});

it.each(['33.6.1', '33.6.2'])(
  'Tom vurdering etter %s gjelder et selvstendig varsel uten krav',
  (hjemmel) => {
    const s = paaberopt();
    let gjelder: string;
    let v: Data;
    let foresporsel: F | undefined;
    if (hjemmel === '33.6.1') {
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      s.send('TE', FRISTKRAV);
      gjelder = s.krav('frist');
      s.send('TE', { type: 'trekk', spor: 'frist' });
      v = { spesifisert_krav_ok: false };
    } else {
      foresporsel = spoer(s, 'Tegningene.');
      gjelder = begrunn(s, foresporsel);
      v = mot(foresporsel);
    }
    const foer = structuredClone(s.journal);
    expect
      .soft(s.avvisning('BH', brev(eget(gjelder, {}))))
      .toMatchObject({ regel: 'UGYLDIG_VURDERING', melding: expect.stringContaining(hjemmel) });
    expect(s.journal).toEqual(foer);
    expect
      .soft(s.avvist('BH', brev(eget(gjelder, { frister: [{ dager: 2 }] }))))
      .toBe('UGYLDIG_VURDERING');
    expect(s.avvisning('BH', brev(eget(gjelder, v)))).toBeNull();
    s.send('TE', FRISTKRAV);
    const medKrav = structuredClone(s.journal);
    expect(s.avvist('BH', brev(eget(gjelder, v)))).toBe('KRAVET_BYGGER_PAA_VARSELET');
    expect.soft(s.avvist('BH', brev(eget(gjelder, {})))).toBe('KRAVET_BYGGER_PAA_VARSELET');
    expect(s.journal).toEqual(medKrav);
    const samlet = foresporsel
      ? kravsvar(s, foresporsel)
      : svar('frist', s.krav('frist'), ...FRIST_FULLT);
    s.send('BH', brev(samlet));
    expect(les(s).begrensninger).toEqual([]);
  }
);
