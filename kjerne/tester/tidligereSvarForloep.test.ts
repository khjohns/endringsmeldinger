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
import { kravendringen } from '../utledning/kravendring.ts';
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

type Sted = { hjemmel: string; hendelse: string; element: string };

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

function sted(s: Sak, spor: 'frist' | 'vederlag', hjemmel: string): Sted {
  const sendt = s.u().spor[spor].gjeldendeSvar!;
  const punkt = sendt.standpunkter.find((p) => 'hjemmel' in p && p.hjemmel === hjemmel)!;
  return { hjemmel, hendelse: sendt.dokument, element: punkt.id };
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

function fristsvar(s: Sak, valg: keyof typeof FRISTSVAR, henvisninger: Sted[] = []) {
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
    ...(henvisninger.length && { henvisninger }),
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
  const ikkeMeddelt = sted(s, 'frist', '33.6.1');
  expect.soft(tidligereSvar(s.u()).map((x) => x.dato)).toEqual(['2026-10-04']);
  s.send('TE', fristkrav(14));
  expect(s.avvist('BH', fristsvar(s, '33.6.1', [ikkeMeddelt]))).toBe(
    'UGYLDIG_INNSIGELSESHENVISNING'
  );
  const aattende = s.send('BH', fristsvar(s, '33.6.1'));
  expect(tekst(aattende)).not.toContain('6. oktober');
  expect(dagtall(s)).toEqual([[4, 10]]);
});

it.each([0, 1, 2])(
  'F1 · 8. oktober viser brevet til %i valgte svar om når dagene ble krevd',
  (antall) => {
    const s = paaberopt();
    s.send('TE', fristkrav(10));
    const motTi = s.send('BH', fristsvar(s, '33.6.1'));
    const fjerde = sted(s, 'frist', '33.6.1');
    const foer = tekst(motTi);
    expect(foer).toContain('Byggherren gjør gjeldende at kravet om antall dager kom for sent.');
    s.send('TE', fristkrav(12));
    const sjette = tekst(s.send('BH', fristsvar(s, '10 av 12')));
    expect.soft(sjette).toMatch(/Byggherren har ingen innsigelse[^.]*(dagene|antall dager)[^.]*\./);
    expect.soft(sjette).not.toMatch(/4\. oktober 2026|kom i tide|gir opp/);
    expect(dagtall(s)).toEqual([[10]]);
    const motTolv = sted(s, 'frist', '33.6.1');
    s.send('TE', fristkrav(14));
    const valg = [fjerde, motTolv].slice(0, antall);
    const aattende = tekst(s.send('BH', fristsvar(s, '33.6.1', valg)));
    expect(aattende).toContain('Byggherren gjør gjeldende at kravet om antall dager kom for sent.');
    expect(aattende.includes('brev 3 av 4. oktober 2026')).toBe(antall > 0);
    expect(aattende.includes('brev 5 av 6. oktober 2026')).toBe(antall === 2);
    if (antall > 0) expect(aattende).toMatch(/4\. oktober 2026[^\n]*for sent/);
    if (antall === 2) expect(aattende).toMatch(/6\. oktober 2026[^\n]*ingen innsigelse/);
    expect(aattende).not.toMatch(TILBAKEBLIKK);
    expect(dagtall(s)).toEqual([[4, 10]]);
    expect(tekst(motTi)).toBe(foer);
  }
);

it('F2 · to revisjoner samme dag skiller standpunktene kl. 9 og kl. 14', () => {
  const s = paaberopt();
  s.send('TE', VARSEL);
  s.send('TE', fristkrav(10));
  s.send('BH', fristsvar(s, '33.4'));
  const femte = sted(s, 'frist', '33.4');
  const morgen = sendVed(s, '2026-10-06T09:00:00+02:00', 'BH', fristsvar(s, '10 av 10'));
  const ni = sted(s, 'frist', '33.4');
  expect.soft(tekst(morgen)).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect.soft(tekst(morgen)).not.toMatch(TILBAKEBLIKK);
  const ettermiddag = sendVed(s, '2026-10-06T14:00:00+02:00', 'BH', fristsvar(s, '33.4', [femte]));
  const fjorten = sted(s, 'frist', '33.4');
  // HF-U36 punkt 5. Brev 5 rettes. Bare det valgte standpunktet i brev 4 gjentas.
  expect(tekst(ettermiddag)).toContain(
    'Byggherrens forrige svar står i brev 5 av 6. oktober 2026.'
  );
  expect(tekst(ettermiddag)).not.toContain('viser til brev 5');
  expect(tekst(ettermiddag)).toMatch(/brev 4 av 5\. oktober 2026[^\n]*for sent/);
  expect(tekst(ettermiddag)).not.toContain('ingen innsigelse');
  expect(dagtall(s)).toEqual([[0, 10]]);
  const begge = tekst(
    sendVed(s, '2026-10-07T08:00:00Z', 'BH', fristsvar(s, '33.4', [ni, fjorten]))
  );
  expect(begge).toMatch(/brev 5 av 6\. oktober 2026[^\n]*ingen innsigelse/);
  expect(begge).toMatch(/brev 6 av 6\. oktober 2026[^\n]*for sent/);
  expect(begge).not.toContain('5. oktober 2026');
  expect(dagtall(s)).toEqual([[0, 10]]);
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
  'F5 · 34.3.3 skiller for sent for P2 fra mangler i eget svar, henvisninger = %s',
  (valgt) => {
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
    const henvisninger = [
      { hjemmel: '34.3.3', hendelse: sjette.event_id, element: forSent.id },
      { hjemmel: '34.3.3', hendelse: aattende.event_id, element: mangler.id },
    ];
    const nytt = vederlagssvar(s, { P1: valgt ? med : uten });
    const tiende = tekst(
      s.send('BH', { type: 'brev', svar: [valgt ? { ...nytt, henvisninger } : nytt] })
    );
    expect(tiende).not.toMatch(TILBAKEBLIKK);
    if (valgt) {
      expect(tiende).toMatch(/brev 5 av 6\. oktober 2026[^\n]*for sent/);
      expect(tiende).toMatch(/brev 5 av 6\. oktober 2026[^\n]*P2/);
      expect(tiende).toMatch(/brev 7 av 8\. oktober 2026[^\n]*mangler/);
      expect(tiende).not.toMatch(/brev 7 av 8\. oktober 2026[^\n]*for sent/);
    } else {
      expect(tiende).not.toMatch(/6\. oktober 2026|8\. oktober 2026/);
      expect(tiende).toContain('Byggherren har ingen innsigelse mot varselet.');
    }
    expect(les(s).vederlag.gjeldendeSvar).not.toBeNull();
  }
);

it.each([0, 1, 3])(
  'F6 · når P1 kommer tilbake, har brevet %i valgte henvisninger og samme beløp',
  (antall) => {
    const s = svikt();
    s.send('TE', HOVEDVARSEL);
    const tak = { ...FAST, beskrivelse: 'Tak' };
    s.send('TE', vederlagskrav([FAST, tak]));
    const [p1, p2] = postene(s);
    const begge = { P1: TAPT, P2: TAPT };
    svarVederlag(s, begge, INNSIGELSE);
    const femte = sted(s, 'vederlag', '34.1.2');
    const delvis = svarVederlag(
      s,
      { P1: { ...DELVIS, hvis_for_sent: 'gjelder_ikke' }, P2: TAPT },
      INNSIGELSE
    );
    expect.soft(tekst(delvis)).toMatch(/ingen innsigelse[^\n]*P1|P1[^\n]*ingen innsigelse/);
    const sjette = sted(s, 'vederlag', '34.1.2');
    s.send('TE', { type: 'trekk', spor: 'vederlag' }, true);
    s.send('TE', vederlagskrav([{ ...tak, id: p2.id }]));
    svarVederlag(s, { P2: TAPT }, INNSIGELSE);
    const aattende = sted(s, 'vederlag', '34.1.2');
    s.send(
      'TE',
      vederlagskrav([
        { ...FAST, id: p1.id },
        { ...tak, id: p2.id },
      ])
    );
    const henvisninger = [femte, sjette, aattende].slice(3 - antall);
    const nytt = { ...vederlagssvar(s, begge, INNSIGELSE), ...(antall && { henvisninger }) };
    const tiende = tekst(s.send('BH', { type: 'brev', svar: [nytt] }));
    expect.soft(tiende).not.toMatch(TILBAKEBLIKK);
    expect.soft(tiende.includes('5. oktober 2026')).toBe(antall === 3);
    expect(tiende.includes('6. oktober 2026')).toBe(antall === 3);
    expect(tiende.includes('8. oktober 2026')).toBe(antall > 0);
    if (antall > 0) {
      const omP2 = tiende.split('\n').find((linje) => linje.includes('8. oktober 2026'));
      expect(omP2).toContain('P2');
      expect(omP2).not.toContain('P1');
    }
    expect(les(s).vederlag.gjeldendeSvar!.utregning).toMatchObject({
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 200000,
    });
  }
);

it.each([false, true])(
  'F7 · begge fristvarsler følger neste krav, henvisning til 5. oktober = %s (VS-U163 punkt 2)',
  (valgt) => {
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
    const femte = sted(s, 'frist', '33.4');
    s.send('TE', { type: 'trekk', spor: 'frist' }, true);
    s.send('TE', VARSEL, true);
    const krav = s.send('TE', fristkrav(10));
    expect(tekst(krav)).toContain('brev 2 av 3. oktober 2026');
    expect(tekst(krav)).toContain('brev 6 av 6. oktober 2026');
    const niende = tekst(
      sendVed(s, '2026-10-09T10:00:00Z', 'BH', fristsvar(s, '33.4', valgt ? [femte] : []))
    );
    expect(niende).toContain(
      'varslene i brev 2 av 3. oktober 2026 og brev 6 av 6. oktober 2026 kom for sent.'
    );
    expect(niende.includes('brev 4 av 5. oktober 2026')).toBe(valgt);
    expect(niende).not.toMatch(TILBAKEBLIKK);
    expect(dagtall(s)).toEqual([[0, 10]]);
  }
);

it.each(['innlegg', 'e-post', 'begge', 'ingen'])(
  'F8 · 15. november viser byggherren til %s (MM-U50, MM-U60 punkt 7)',
  (valg) => {
    const s = sak(undefined, undefined, undefined, undefined, [], 1);
    s.send('TE', PAABEROPELSE, true);
    s.send('TE', VARSEL);
    const krav = sendVed(s, '2026-10-20T10:00:00Z', 'TE', fristkrav(10));
    const innlegg = sendVed(s, '2026-10-22T10:00:00Z', 'BH', {
      ...INNLEGGET,
      gjelder: krav.event_id,
      utdypning: 'Varselet kom for sent.',
    });
    const femte = sendVed(s, '2026-11-05T10:00:00Z', 'BH', fristsvar(s, '10 av 10'));
    const foer = tekst(femte);
    expect(foer).not.toMatch(/innsigelse|varselet|22\. oktober 2026/);
    expect(dagtall(s)).toEqual([[10]]);
    const skjult = sted(s, 'frist', '33.4');
    const epost = sendVed(s, '2026-11-10T10:00:00Z', 'BH', {
      type: 'registrert_brev',
      korrespondansetype: 'e_post',
      sendt: '2026-10-21',
      beskrivelse: 'Varselet kom for sent.',
      innhold: [{ avsender: 'BH', art: 'svar', spor: 'frist' }],
      dokumentasjon: [randomUUID()],
    });
    const inn = {
      hjemmel: '33.4',
      hendelse: innlegg.event_id,
      element: (innlegg.data.utsagn as { id: string }[])[0].id,
    };
    const e = {
      hjemmel: '33.4',
      hendelse: epost.event_id,
      element: (epost.data.innhold as { id: string }[])[0].id,
    };
    const steder = [
      ...(valg === 'innlegg' || valg === 'begge' ? [inn] : []),
      ...(valg === 'e-post' || valg === 'begge' ? [e] : []),
    ];
    const k = { ...s.kontekst('BH'), tidspunkt: () => new Date('2026-11-15T10:00:00Z') };
    expect(forhaandsvis(fristsvar(s, '33.4', [skjult]), k, s.journal, KJERNE).godtatt).toBe(false);
    expect(forhaandsvis(fristsvar(s, '33.4', [e]), k, s.journal.slice(0, -1), KJERNE).godtatt).toBe(
      false
    );
    const siste = tekst(sendVed(s, '2026-11-15T10:00:00Z', 'BH', fristsvar(s, '33.4', steder)));
    expect(siste.includes('22. oktober 2026')).toBe(steder.includes(inn));
    expect(siste.includes('21. oktober 2026')).toBe(steder.includes(e));
    expect(siste.includes('10. november 2026')).toBe(steder.includes(e));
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

it('en kopi av et svar i en annen sak kan velges som dokumentpunkt, med versjonen da brevet ble sendt', () => {
  const s = sak(undefined, undefined, undefined, undefined, [], 1);
  s.send('TE', PAABEROPELSE, true);
  s.send('TE', VARSEL);
  s.send('TE', fristkrav(10));
  const kopi = {
    type: 'registrert_brev',
    korrespondansetype: 'e_post',
    sendt: '2026-10-02',
    beskrivelse: 'Kopi av svaret i KOE-17 om fristvarselet for gravingen.',
    innhold: [{ avsender: 'BH', art: 'svar', spor: 'frist' }],
    dokumentasjon: [randomUUID()],
  };
  const lagtTil = s.send('BH', kopi);
  const element = (lagtTil.data.innhold as { id: string }[])[0]!.id;
  const valg = { hjemmel: '33.4', hendelse: lagtTil.event_id, element };
  const sendt = s.send('BH', fristsvar(s, '33.4', [valg]));
  const da = tekst(sendt);
  expect(da).toContain('2. oktober 2026');
  const versjon = s.u().versjon;
  const framlagt = (henvisninger: Sted[]) =>
    kravendringen(s.u(), versjon, [
      {
        spor: 'frist',
        gjelder: s.krav('frist'),
        vurderinger: { frist_varsel_ok: false },
        henvisninger,
      },
    ]);
  expect(framlagt([valg])).toBeNull();
  const rettet = s.send('BH', {
    ...kopi,
    sendt: '2026-10-01',
    innhold: [{ ...kopi.innhold[0], id: element }],
    retter: lagtTil.event_id,
    dokumentasjon: [randomUUID()],
  });
  expect(framlagt([])).toBeNull();
  expect(framlagt([valg])).toEqual({ spor: 'frist', varsel: false, hva: 'endret' });
  les(s);
  expect(s.avvisning('BH', fristsvar(s, '33.4', [valg]))).toMatchObject({
    regel: 'UGYLDIG_INNSIGELSESHENVISNING',
  });
  const neste = s.send('BH', fristsvar(s, '33.4', [{ ...valg, hendelse: rettet.event_id }]));
  expect(tekst(neste)).toContain('1. oktober 2026');
  expect(tekst(neste)).not.toContain('2. oktober 2026, lagt til');
  expect(tekst(s.journal.find((r) => r.event_id === sendt.event_id)!)).toBe(da);
  expect(dagtall(s)).toEqual([[0, 10]]);
});
