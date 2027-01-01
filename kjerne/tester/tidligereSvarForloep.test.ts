/** #3659 (8254164799, med presiseringen av F7 i 8254296431), VS-U178, VS-U179 og MM-U60 punkt 7. */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { expect, it } from 'vitest';
import {
  forhaandsvis,
  forhaandsvistBrev,
  Skrivefeil,
  utledJournal,
  vurder,
} from '../kommandoer/skriving.ts';
import { utregningIFristen } from '../spor/frist/format.ts';
import type { Part } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  INNLEGGET,
  justert,
  medFristen,
  medFristrad,
  PAABEROPELSE,
  sak,
  svar,
  tekst as avsnittene,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
import { mellomlager } from './klient.ts';
import {
  type Sak,
  DELVIS,
  FAST,
  REGNING,
  forhold,
  paaberopt,
  postene,
  svarVederlag,
  svikt,
  tekst,
  varsle,
} from './omleggingsforloep.ts';

const VARSEL = { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] };
const HOVEDVARSEL = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
const INNSIGELSE = { hovedkrav_varslet_i_tide: false };
const TAPT = { ...DELVIS, hvis_for_sent: 0 };
const TILBAKEBLIKK =
  /først gjort gjeldende|gjorde først|gir opp|gitt opp|frafall|frafalt|kom i tide/i;

/** Der tidspunktet avviker fra dagsrytmen i sak(). */
function sendVed(s: Sak, tid: string, part: Part, kommando: Data) {
  const k = { ...s.kontekst(part), tidspunkt: () => new Date(tid) };
  const vedlegg = mellomlager(kommando);
  try {
    const vist = forhaandsvis(structuredClone(kommando), k, s.journal, KJERNE, vedlegg);
    if (!vist.godtatt) expect.fail(JSON.stringify(vist.avvisning));
    const brev = forhaandsvistBrev(vist.hendelser.at(-1)!);
    const sendt = vurder({ ...brev, ...kommando }, k, s.journal, KJERNE, vedlegg);
    if (!sendt.godtatt) expect.fail(JSON.stringify(sendt.avvisning));
    s.journal.push(...sendt.hendelser);
    return sendt.hendelser.at(-1)!;
  } catch (feil) {
    // MM-U2. Som i sak().send skal kjernen forstå brevet den selv skriver.
    if (feil instanceof Skrivefeil) expect.fail(feil.message);
    throw feil;
  }
}

function les(s: Sak) {
  const u = utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(u.forstaatt).toBe(true);
  return u.spor;
}

const fristkrav = (dager: number) => ({
  ...FRISTKRAV,
  innhold: { frister: [{ navn: 'Sluttfristen', dager }] },
});

const FRISTSVAR = {
  '33.4': { resultat: 'avslaatt', godkjent_dager: 0 },
  '33.6.1': { resultat: 'delvis_godkjent', godkjent_dager: 4 },
  '10 av 12': { resultat: 'delvis_godkjent', godkjent_dager: 10 },
  '10 av 10': { resultat: 'godkjent', godkjent_dager: 10 },
};

function fristsvar(s: Sak, valg: keyof typeof FRISTSVAR, utdypning?: string) {
  const { gjeldendeKrav, gjeldendeSvar } = s.u().spor.frist;
  const v = medFristen({
    frist_varsel_ok: valg !== '33.4',
    spesifisert_krav_ok: valg !== '33.6.1',
    vilkar_oppfylt: true,
    dager: 10,
    ...(valg === '33.6.1' && { dager_maatte_forstaa: 4 }),
  });
  const r = medFristrad(FRISTSVAR[valg], gjeldendeKrav);
  const nytt = {
    ...svar('frist', gjeldendeKrav!.id, v, r),
    ...(utdypning && { utdypninger: { '33.4': utdypning } }),
  };
  return gjeldendeSvar
    ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: nytt }
    : { type: 'brev', svar: [nytt] };
}

function dagtall(s: Sak) {
  const rader = utregningIFristen(les(s).frist.gjeldendeSvar!.utregning).frister;
  return rader.map((r) => r.alternativer.map((a) => a.dager));
}

it('F1 · brevet 6. oktober fra før VS-U178 sa ingenting om når dagene ble krevd', () => {
  // Uendret journal fra 4631475. Samme forløp som nedenfor, med ulikt brev 6. oktober.
  const s = sak(undefined, undefined, undefined, undefined, [], 7);
  const fil = new URL('./historikk/F1-uten-meddelelse.jsonl', import.meta.url);
  s.journal.splice(
    0,
    1,
    ...readFileSync(fil, 'utf8')
      .trim()
      .split('\n')
      .map((r) => JSON.parse(r))
  );
  const sjette = s.journal.at(-1)!;
  expect(tekst(sjette)).not.toMatch(/33\.6\.1|ingen innsigelse/);
  expect(dagtall(s)).toEqual([[10]]);
  expect.soft(tidligereSvar(s.u()).map((x) => x.dato)).toEqual(['2026-10-04']);
  s.send('TE', fristkrav(14));
  const aattende = s.send('BH', fristsvar(s, '33.6.1'));
  expect(tekst(aattende)).not.toContain('6. oktober');
  expect(dagtall(s)).toEqual([[4, 10]]);
});

it('F1 · 8. oktober gjentar brevet ingen tidligere svar om når dagene ble krevd', () => {
  const s = paaberopt();
  s.send('TE', fristkrav(10));
  const motTi = s.send('BH', fristsvar(s, '33.6.1'));
  const foer = tekst(motTi);
  expect(foer).toContain('Byggherren gjør gjeldende at kravet om antall dager kom for sent.');
  s.send('TE', fristkrav(12));
  const sjette = tekst(s.send('BH', fristsvar(s, '10 av 12')));
  expect.soft(sjette).toMatch(/Byggherren har ingen innsigelse[^.]*(dagene|antall dager)[^.]*\./);
  expect.soft(sjette).not.toMatch(/4\. oktober 2026|kom i tide|gir opp/);
  expect(dagtall(s)).toEqual([[10]]);
  s.send('TE', fristkrav(14));
  const aattende = tekst(s.send('BH', fristsvar(s, '33.6.1')));
  expect(aattende).toContain('Byggherren gjør gjeldende at kravet om antall dager kom for sent.');
  expect(aattende).not.toMatch(/brev 3 av 4\. oktober 2026|brev 5 av 6\. oktober 2026/);
  expect(aattende).not.toMatch(TILBAKEBLIKK);
  expect(dagtall(s)).toEqual([[4, 10]]);
  expect(tekst(motTi)).toBe(foer);
});

it('F2 · to revisjoner samme dag skiller standpunktene kl. 9 og kl. 14', () => {
  const s = paaberopt();
  s.send('TE', VARSEL);
  s.send('TE', fristkrav(10));
  s.send('BH', fristsvar(s, '33.4'));
  const morgen = sendVed(s, '2026-10-06T09:00:00+02:00', 'BH', fristsvar(s, '10 av 10'));
  expect.soft(tekst(morgen)).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect.soft(tekst(morgen)).not.toMatch(TILBAKEBLIKK);
  const ettermiddag = sendVed(s, '2026-10-06T14:00:00+02:00', 'BH', fristsvar(s, '33.4'));
  // HF-U36 punkt 5. Bare brevet som rettes skal identifiseres.
  expect(tekst(ettermiddag)).toContain(
    'Byggherrens forrige svar står i brev 5 av 6. oktober 2026.'
  );
  expect(tekst(ettermiddag)).not.toContain('viser til brev 5');
  expect(tekst(ettermiddag)).not.toContain('brev 4 av 5. oktober 2026');
  expect(tekst(ettermiddag)).not.toContain('ingen innsigelse');
  expect(dagtall(s)).toEqual([[0, 10]]);
  const sammeDag = tidligereSvar(s.u()).filter((x) => x.dato === '2026-10-06');
  expect(sammeDag.map((x) => x.dokument)).toEqual([morgen.event_id, ettermiddag.event_id]);
});

it.each([true, false])(
  'F3 · innsigelse mot e-post A = %s, 6. oktober svarer byggherren om B',
  (motA) => {
    const s = sak(undefined, undefined, undefined, undefined, [], 1);
    const registrer = (sendt: string) => {
      const rad = s.send('TE', {
        type: 'registrert_brev',
        korrespondansetype: 'e_post',
        sendt,
        beskrivelse: 'Pålegg om endret fundamentering.',
        innhold: [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' }],
        dokumentasjon: [randomUUID()],
      });
      return {
        varsel: (rad.data.innhold as Data[])[0].varsel_id,
        dokument: rad.event_id,
        dato: sendt,
      };
    };
    const a = registrer('2026-10-01');
    const b = registrer('2026-10-02');
    s.send('TE', { ...PAABEROPELSE, varsler: [a] });
    const tidligere = forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: !motA });
    const foer = tekst(tidligere);
    expect(foer.includes('1. oktober 2026')).toBe(motA);
    const bytte = s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [b] });
    expect(tekst(bytte)).toContain('2. oktober 2026');
    const nytt = tekst(forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }));
    expect.soft(nytt.includes('Byggherren har ingen innsigelse mot varselet.')).toBe(motA);
    expect.soft(nytt).not.toMatch(TILBAKEBLIKK);
    expect(nytt).not.toContain('1. oktober 2026');
    const svarId = les(s).forhold.gjeldendeSvar!.id;
    expect(s.u().varsleneVedSvaret[svarId]).toMatchObject([
      { varsel: b.varsel, sendt: '2026-10-02' },
    ]);
    expect(tekst(tidligere)).toBe(foer);
  }
);

it.each(['svikt', 'endring'])(
  'F4 · kravet gjelder %s, ny post P2 krever et uttrykkelig standpunkt etter 34.1.2',
  (type) => {
    const s = type === 'svikt' ? svikt() : paaberopt();
    s.send('TE', HOVEDVARSEL);
    s.send('TE', vederlagskrav([FAST]));
    const femte = svarVederlag(s, { P1: TAPT }, INNSIGELSE);
    expect(tekst(femte)).toContain('3. oktober 2026');
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    s.send('TE', vederlagskrav([{ ...FAST, beskrivelse: 'Tak' }]));
    const poster = { P2: DELVIS };
    expect
      .soft(s.avvist('BH', { type: 'brev', svar: [vederlagssvar(s, poster)] }))
      .toBe('UGYLDIG_VURDERING');
    const nytt = tekst(svarVederlag(s, poster, { hovedkrav_varslet_i_tide: true }));
    expect.soft(nytt).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect.soft(nytt).not.toContain('5. oktober 2026');
    expect.soft(nytt).not.toMatch(TILBAKEBLIKK);
    expect(les(s).vederlag.gjeldendeSvar!.utregning).toMatchObject({ godkjent_beloep: 100000 });
  }
);

it.each([false, true])(
  'F5 · 34.3.3 skiller for sent for P2 fra mangler i eget svar, ny innsigelse = %s',
  (protest) => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const [a] = varsle(s, '34.3.3', 'Betong');
    const post = (navn: string) => ({ ...justert(navn), varsler: [{ hjemmel: '34.3.3', ...a }] });
    const uten = { aksepterer: true, godtar_justering: true, varslet_i_tide: true };
    const med = { ...uten, varslet_i_tide: false };
    s.send('TE', vederlagskrav([post('Tak'), post('Betong')]));
    const [p1, p2] = postene(s);
    const sjette = svarVederlag(s, { P1: uten, P2: med });
    const omP2 = tekst(sjette).split('P2\tBetong').at(-1)!;
    expect(omP2).toContain('varselet om «Betong» i brev 3 av 4. oktober 2026 kom for sent');
    const forSent = s
      .u()
      .spor.vederlag.gjeldendeSvar!.standpunkter.find(
        (p) => p.art === 'rettidighet' && p.hjemmel === '34.3.3' && p.gjelder === p2.id
      )!;
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const aattende = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          a.varsel,
          { varslet_i_tide: false, godtar_justering: true, mener_om_varselet: 'mangler' },
          {},
          null
        ),
      ],
    });
    expect(tekst(aattende)).toContain('mangler');
    const mangler = s
      .u()
      .spor.vederlag.svarPaaVarsler[0].standpunkter.find((p) => p.art === 'rettidighet')!;
    s.send('TE', vederlagskrav([{ ...post('Tak'), id: p1.id }]));
    const historikk = tidligereSvar(s.u()).map((x) => x.standpunkt.id);
    expect(historikk).toContain(forSent.id);
    expect(historikk).toContain(mangler.id);
    const nytt = vederlagssvar(s, { P1: protest ? med : uten });
    const tiende = tekst(s.send('BH', { type: 'brev', svar: [nytt] }));
    expect(tiende).not.toMatch(TILBAKEBLIKK);
    expect(tiende).not.toMatch(/6\. oktober 2026|8\. oktober 2026/);
    if (!protest) expect(tiende).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(les(s).vederlag.gjeldendeSvar).not.toBeNull();
  }
);

it('F6 · når P1 kommer tilbake, gjentar ikke brevet tidligere svar og beløpet er uendret', () => {
  const s = svikt();
  s.send('TE', HOVEDVARSEL);
  const tak = { ...FAST, beskrivelse: 'Tak' };
  s.send('TE', vederlagskrav([FAST, tak]));
  const [p1, p2] = postene(s);
  const begge = { P1: TAPT, P2: TAPT };
  svarVederlag(s, begge, INNSIGELSE);
  const delvis = svarVederlag(
    s,
    { P1: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' }, P2: TAPT },
    INNSIGELSE
  );
  expect.soft(tekst(delvis)).toMatch(/ingen innsigelse[^\n]*P1|P1[^\n]*ingen innsigelse/);
  s.send('TE', { type: 'trekk', spor: 'vederlag' }, true);
  s.send('TE', vederlagskrav([{ ...tak, id: p2.id }]));
  svarVederlag(s, { P2: TAPT }, INNSIGELSE);
  s.send(
    'TE',
    vederlagskrav([
      { ...FAST, id: p1.id },
      { ...tak, id: p2.id },
    ])
  );
  expect(tidligereSvar(s.u()).filter((x) => x.standpunkt.hjemmel === '34.1.2')).toHaveLength(3);
  const nytt = vederlagssvar(s, begge, INNSIGELSE);
  const tiende = tekst(s.send('BH', { type: 'brev', svar: [nytt] }));
  expect.soft(tiende).not.toMatch(TILBAKEBLIKK);
  expect(tiende).not.toMatch(/(5|6|8)\. oktober 2026/);
  expect(les(s).vederlag.gjeldendeSvar!.utregning).toMatchObject({
    godkjent_beloep: 0,
    subsidiaert_godkjent_beloep: 200000,
  });
});

it('F7 · begge fristvarsler følger neste krav (VS-U163 punkt 2)', () => {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-09-01',
    },
  });
  s.send('TE', VARSEL);
  s.send('TE', fristkrav(10));
  s.send('BH', fristsvar(s, '33.4'));
  s.send('TE', { type: 'trekk', spor: 'frist' }, true);
  s.send('TE', VARSEL, true);
  const krav = s.send('TE', fristkrav(10));
  expect(tekst(krav)).toContain('brev 2 av 3. oktober 2026');
  expect(tekst(krav)).toContain('brev 6 av 6. oktober 2026');
  const niende = tekst(sendVed(s, '2026-10-09T10:00:00Z', 'BH', fristsvar(s, '33.4')));
  expect(niende).toContain(
    'varslene i brev 2 av 3. oktober 2026 og brev 6 av 6. oktober 2026 kom for sent.'
  );
  expect(niende).not.toContain('brev 4 av 5. oktober 2026');
  expect(niende).not.toMatch(TILBAKEBLIKK);
  expect(dagtall(s)).toEqual([[0, 10]]);
});

it.each(['innlegg', 'e-post', 'annen sak', 'ingen'] as const)(
  'F8 · 15. november omtaler bare begrunnelsen tidligere kommunikasjon (%s, VS-U180)',
  (valg) => {
    const s = sak(undefined, undefined, undefined, undefined, [], 1);
    s.send('TE', PAABEROPELSE, true);
    s.send('TE', VARSEL);
    const krav = sendVed(s, '2026-10-20T10:00:00Z', 'TE', fristkrav(10));
    sendVed(s, '2026-10-22T10:00:00Z', 'BH', {
      ...INNLEGGET,
      gjelder: krav.event_id,
      utdypning: 'Varselet kom for sent.',
    });
    const femte = sendVed(s, '2026-11-05T10:00:00Z', 'BH', fristsvar(s, '10 av 10'));
    const foer = tekst(femte);
    expect(foer).not.toMatch(/innsigelse|varselet|22\. oktober 2026/);
    expect(dagtall(s)).toEqual([[10]]);
    expect(tidligereSvar(s.u())).toEqual([]);
    sendVed(s, '2026-11-10T10:00:00Z', 'BH', {
      type: 'registrert_brev',
      korrespondansetype: 'e_post',
      sendt: '2026-10-21',
      beskrivelse: 'Varselet kom for sent.',
      innhold: [{ avsender: 'BH', art: 'svar', spor: 'frist' }],
      dokumentasjon: [randomUUID()],
    });
    const egenTekst = {
      innlegg: 'Vi viser til innlegget 22. oktober 2026.',
      'e-post': 'Vi viser til e-posten 21. oktober 2026.',
      'annen sak': 'Vi viser til brev 2 i sak 17 om pelingen.',
      ingen: undefined,
    }[valg];
    const rad = sendVed(s, '2026-11-15T10:00:00Z', 'BH', fristsvar(s, '33.4', egenTekst));
    const siste = tekst(rad);
    expect(siste).not.toMatch(/22\. oktober 2026|21\. oktober 2026|10\. november 2026|sak 17/);
    const egneOrd = avsnittene(rad)
      .flatMap((a) => (a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter : []))
      .flatMap((r) => (r.art === 'utdypning' ? r.tekster : []))
      .filter((t) => t.noekkel === '33.4');
    expect(egneOrd).toEqual(egenTekst ? [{ noekkel: '33.4', tekst: egenTekst }] : []);
    expect((rad.data.svar as Data[])[0]).not.toHaveProperty('henvisninger');
    expect(siste).not.toMatch(/ingen innsigelse/);
    expect(siste).not.toMatch(TILBAKEBLIKK);
    expect(tekst(femte)).toBe(foer);
    expect(dagtall(s)).toEqual([[0, 10]]);
  }
);

it('VS-U179 · etter innsigelse 5. oktober om regningsarbeid sier brevet 7. oktober uttrykkelig at byggherren ikke har noen innsigelse', () => {
  const s = sak(undefined, undefined, undefined, undefined, [], 1);
  s.send('TE', PAABEROPELSE, true);
  const [a] = varsle(s, '34.4', 'Graving');
  sendVed(
    s,
    '2026-10-03T10:00:00Z',
    'TE',
    vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }])
  );
  const nytt = (uten: boolean) =>
    vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: uten } });
  const femte = sendVed(s, '2026-10-05T10:00:00Z', 'BH', { type: 'brev', svar: [nytt(false)] });
  expect(tekst(femte)).toContain('1. oktober 2026');
  const sjuende = tekst(
    sendVed(s, '2026-10-07T10:00:00Z', 'BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: nytt(true),
    })
  );
  expect(sjuende).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect(sjuende).not.toMatch(TILBAKEBLIKK);
  expect(les(s).vederlag.gjeldendeSvar).not.toBeNull();
});
