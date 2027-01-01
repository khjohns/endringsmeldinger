/** FR-34, K-21 og FM-43. VS-U146 punkt 8, 12, 13 og 16, VS-U95, VS-U154, VS-U163 og VS-U167. */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { handlinger, tilbudte } from '../kommandoer/handlinger.ts';
import { spoersmaalIVarselsvaret } from '../kommandoer/svarskjema.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import type { Foresporselshenvisning as F, Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, svar, type Data } from './brevsak.ts';
import { godta, paaberopt, tekst, type Sak } from './omleggingsforloep.ts';

function spoer(s: Sak, gjelder: string): F {
  const rad = s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder });
  return {
    hendelse: rad.event_id,
    element: (rad.data.utsagn as { id: string }[])[0]!.id,
    dato: rad.tidsstempel.slice(0, 10),
  };
}

function begrunn(s: Sak, ...valg: F[]) {
  const rad = s.send('TE', {
    type: 'foresporselssvar',
    svarer_paa: valg,
    utdypning: 'Vi venter på tegningene.',
  });
  return (rad.data.utsagn as { id: string }[])[0]!.id;
}

const eget = (id: string, v: Data) => svar('frist', id, v, {}, null);
const brev = (id: string, v: Data) => ({ type: 'brev', svar: [eget(id, v)] });
const revider = (id: string, erstatter: string, v: Data) => ({
  type: 'revisjon',
  erstatter,
  svar: eget(id, v),
});
const mot = (...foresporsler: F[]) => ({ foresporsler, foresporsel_svar_ok: false });
const punkt = (rad: Journalrad) =>
  (
    rad.data.svar as { id: string; gjelder: string; standpunkter: Data[]; erstatter?: string }[]
  )[0]!;
const les = (s: Sak) => utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);

function trukket() {
  const s = paaberopt();
  const f = spoer(s, 'Tegningene.');
  s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, svarer_paa: [f] } });
  const id = s.krav('frist');
  s.send('TE', { type: 'trekk', spor: 'frist' });
  return { s, f, id };
}

it('tre varsler i samme trukne krav har egne handlinger, svar og revisjoner', () => {
  const { s, f, id } = trukket();
  const tilbud = () =>
    tilbudte(s.u(), 'BH')
      .filter((h) => h.gjelder === id)
      .map((h) => [h.type, h.hjemmel]);
  expect(tilbud()).toEqual([
    ['svare', '33.4'],
    ['svare', '33.6.1'],
    ['svare', '33.6.2'],
  ]);
  const rad = s.send('BH', {
    type: 'brev',
    svar: [
      eget(id, { varslet_i_tide: false }),
      eget(id, { spesifisert_krav_ok: false }),
      eget(id, mot(f)),
    ],
  });
  const foer = structuredClone(s.journal);
  const lest = les(s);
  expect(lest.begrensninger).toEqual([]);
  const [v, k, b] = lest.spor.frist.svarPaaVarsler;
  expect(k.utregning).toEqual({});
  expect(k.beslutningsgrunnlag.sammenfall).toBe(false);
  expect(tekst(rad)).not.toContain('avslått');
  expect(tekst(rad)).toContain('33.6.1');
  expect(tilbud()).toEqual([
    ['revidere', '33.4'],
    ['revidere', '33.6.1'],
    ['revidere', '33.6.2'],
  ]);
  expect(s.avvist('BH', revider(id, v.id, { spesifisert_krav_ok: true }))).toBe(
    'FEIL_SVARREFERANSE'
  );
  expect(s.avvist('BH', brev(id, mot(f)))).toBe('ALLEREDE_SVART');
  expect(s.journal).toEqual(foer);
  for (const [forrige, vurdering] of [
    [k, { spesifisert_krav_ok: true }],
    [b, { foresporsler: [f], foresporsel_svar_ok: true }],
    [v, { varslet_i_tide: true }],
  ] as const) {
    const nytt = s.send('BH', revider(id, forrige.id, vurdering));
    expect(tekst(nytt)).toContain('Byggherren har ingen innsigelse');
    expect(punkt(nytt).erstatter).toBe(forrige.id);
  }
  expect(tidligereSvar(s.u()).map((x) => x.standpunkt)).toMatchObject([
    { iTide: false },
    { iTide: false },
    { iTide: false },
    { iTide: true },
    { iTide: true },
    { iTide: true },
  ]);
  expect(les(s).spor.frist.gjeldendeSvar).toBeNull();
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
  punkt(s.journal.at(-1)!).erstatter = k.id;
  expect(les(s).forstaatt).toBe(false);
});

it('to forespørsler i samme begrunnelse, én i e-post, kan besvares samlet og skilles fra en annen begrunnelse', () => {
  const s = paaberopt();
  const d = s.send('BH', {
    type: 'registrert_brev',
    korrespondansetype: 'e_post',
    sendt: '2026-10-01',
    beskrivelse: 'Kan dere beregne dagene?',
    innhold: [{ avsender: 'BH', art: 'foresporsel', spor: 'frist' }],
    dokumentasjon: [randomUUID()],
  });
  const e = {
    hendelse: d.event_id,
    element: (d.data.innhold as { id: string }[])[0]!.id,
    dato: '2026-10-01',
  };
  expect(handlinger(s.u(), 'BH')).not.toContain('svare:' + e.element);
  const a = spoer(s, 'Tegninger.');
  const b = spoer(s, 'Leveranser.');
  const felles = begrunn(s, e, a);
  const annet = begrunn(s, b);
  expect(handlinger(s.u(), 'BH').filter((h) => h === 'svare:' + felles)).toHaveLength(1);
  const rad = s.send('BH', brev(felles, mot(a, e)));
  expect(punkt(rad)).toMatchObject({
    gjelder: felles,
    standpunkter: [
      { art: 'rettidighet', gjelder: felles, hjemmel: '33.6.2', foresporsler: [a, e] },
    ],
  });
  expect(tekst(rad)).toContain('1. oktober 2026');
  expect(rad.data.dokumentasjon).toEqual(d.data.dokumentasjon);
  const merknad = s.send('BH', brev(annet, { foresporsler: [b], begrunnelse_ikke_svar: true }));
  expect(tekst(merknad)).not.toContain('er tapt');
  expect(les(s).spor.frist.svarPaaVarsler[1]).toMatchObject({
    standpunkter: [{ art: 'ikke_svar' }],
    utregning: {},
    beslutningsgrunnlag: { sammenfall: false },
  });
  expect(handlinger(s.u(), 'TE')).not.toContain('godta:frist');
  const foer = structuredClone(s.journal);
  s.send('TE', FRISTKRAV);
  expect(s.avvist('BH', revider(felles, punkt(rad).id, mot(e)))).toBe('KRAVET_BYGGER_PAA_VARSELET');
  const krav = s.krav('frist');
  const samlet = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        krav,
        { ...FRIST_FULLT[0], foresporsler: [a, e, b], foresporsel_svar_ok: true, dager: 10 },
        { resultat: 'delvis_godkjent', godkjent_dager: 10 }
      ),
    ],
  });
  expect(tekst(samlet)).toContain('Byggherren har ingen innsigelse');
  godta(s, 'frist');
  expect(les(s).spor.frist.enighet).not.toBeNull();
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
});

it('utkastet og sendingen avviser en annen forespørsel, to standpunkter og dager', () => {
  const s = paaberopt();
  const a = spoer(s, 'Tegninger.');
  const b = spoer(s, 'Leveranser.');
  const id = begrunn(s, a);
  begrunn(s, b);
  const foer = structuredClone(s.journal);
  for (const v of [
    mot(b),
    mot(a, b),
    mot(a, a),
    mot({ ...a, dato: '2026-10-01' }),
    { ...mot(a), begrunnelse_ikke_svar: true },
    { ...mot(a), frister: [{ dager: 2 }] },
    { ...mot(a), mener_om_svaret: 'ukjent' },
  ]) {
    expect(
      spoersmaalIVarselsvaret(eget(id, v) as Svarutkast, { id, hjemmel: '33.6.2' }, s.u()).ugyldig
        .length
    ).toBeGreaterThan(0);
    expect(s.avvist('BH', brev(id, v))).toBe('UGYLDIG_VURDERING');
  }
  expect(
    s.avvist('BH', { type: 'brev', svar: [{ ...eget(id, mot(a)), akseptfrist: '2026-12-01' }] })
  ).toBe('AKSEPTFRIST_IKKE_TILLATT');
  expect(
    s.avvist('BH', {
      type: 'brev',
      svar: [{ ...eget(id, mot(a)), resultat: { godkjent_dager: 2 } }],
    })
  ).toBe('ANNET_RESULTAT');
  expect(s.avvist('BH', brev(id, { ...mot(a), foresporsel_svar_ok: true }))).toBe(
    'INGEN_INNSIGELSE'
  );
  expect(s.journal).toEqual(foer);
  const rad = s.send('BH', brev(id, { ...mot(a), mener_om_svaret: 'mangler' }));
  expect(les(s).forstaatt).toBe(true);
  punkt(rad).standpunkter[0]!.foresporsler = [b];
  expect(les(s).forstaatt).toBe(false);
});

it('en revisjon til «ikke et svar» erstatter innsigelsen bare mot samme begrunnelse', () => {
  const s = paaberopt();
  const a = spoer(s, 'Tegninger.');
  const b = spoer(s, 'Leveranser.');
  const x = begrunn(s, a);
  const y = begrunn(s, b);
  const foerste = s.send('BH', brev(x, mot(a)));
  const andre = s.send('BH', brev(y, mot(b)));
  s.send('BH', revider(x, punkt(foerste).id, { foresporsler: [a], begrunnelse_ikke_svar: true }));
  expect(tidligereSvar(les(s))).toMatchObject([
    { dokument: foerste.event_id, svar: { gjelder: x } },
    { dokument: andre.event_id, svar: { gjelder: y }, standpunkt: { foresporsler: [b] } },
    { svar: { gjelder: x }, standpunkt: { art: 'ikke_svar', foresporsler: [a] } },
  ]);
});

it('et trukket krav er ingen begrunnelse etter bokstav b og kan ikke besvares med dager', () => {
  const { s, id, f } = trukket();
  expect(s.avvist('BH', brev(id, { foresporsler: [f], begrunnelse_ikke_svar: true }))).toBe(
    'UGYLDIG_VURDERING'
  );
  expect(s.avvist('BH', brev(id, { spesifisert_krav_ok: true }))).toBe('INGEN_INNSIGELSE');
  const rad = s.send('BH', brev(id, { spesifisert_krav_ok: false }));
  expect(punkt(rad).standpunkter[0]).not.toHaveProperty('maatte_forstaa');
  expect(handlinger(s.u(), 'TE')).not.toContain('godta:frist');
  punkt(rad).standpunkter[0]!.maatte_forstaa = [{ frist: randomUUID(), dager: 5 }];
  expect(les(s).forstaatt).toBe(false);
});

it('innsigelse etter 33.6.2 medfører nytt standpunkt også om annen forespørsel', () => {
  const s = paaberopt();
  const a = spoer(s, 'Tegninger.');
  const b = spoer(s, 'Leveranser.');
  const id = begrunn(s, a, b);
  const uten = (f: F) => ({ foresporsler: [f], foresporsel_svar_ok: true });
  expect(s.avvist('BH', brev(id, uten(b)))).toBe('INGEN_INNSIGELSE');
  const merknad = s.send('BH', brev(id, { foresporsler: [a], begrunnelse_ikke_svar: true }));
  const revidert = (f: F) => revider(id, punkt(merknad).id, uten(f));
  expect(s.avvist('BH', revidert(b))).toBeNull();
  const nytt = s.send('BH', revidert(a));
  expect(tekst(nytt)).toContain('har ingen innsigelse etter punkt 33.6.2');
  expect(les(s).begrensninger).toEqual([]);
});

it('et nytt krav besvares samlet også etter egen innsigelse mot spesifiseringen', () => {
  const { s, id, f } = trukket();
  const rad = structuredClone(s.send('BH', brev(id, { spesifisert_krav_ok: false })));
  s.send('TE', FRISTKRAV);
  expect(handlinger(s.u(), 'BH')).not.toContain('revidere:' + id);
  const samlet = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], foresporsler: [f], foresporsel_svar_ok: true },
        FRIST_FULLT[1]
      ),
    ],
  });
  expect(tekst(samlet)).toContain(
    'ingen innsigelse mot når kravet om antall dager ble spesifisert'
  );
  expect(tekst(samlet)).not.toContain('gir opp innsigelsen');
  expect(les(s).spor.frist.gjeldendeSvar?.id).toBe(punkt(samlet).id);
  expect(s.journal.find((r) => r.event_id === rad.event_id)).toEqual(rad);
});

it('trekk av påberopelsen stenger også egne svar på trukket krav', () => {
  const { s, id, f } = trukket();
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  expect(handlinger(s.u(), 'BH')).not.toContain('svare:' + id);
  expect(s.avvist('BH', brev(id, mot(f)))).toBe('SAK_AVSLUTTET');
});

it('etter at kravet kommer og trekkes bevares alle svarene uten automatisk henvisning', () => {
  const s = paaberopt();
  const f = spoer(s, 'Tegninger.');
  const id = begrunn(s, f);
  const foerste = s.send('BH', brev(id, mot(f)));
  const neste = s.send('BH', revider(id, punkt(foerste).id, mot(f)));
  const opprinnelig = 'brev 4 av 5. oktober 2026';
  expect(tekst(neste)).toContain('forrige svar står i ' + opprinnelig);
  expect(tekst(neste)).not.toContain('jf. innsigelsen');
  s.send('TE', FRISTKRAV);
  const samlet = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], ...mot(f) },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      ),
    ],
  });
  expect(tekst(samlet)).not.toContain(opprinnelig);
  s.send('TE', { type: 'trekk', spor: 'frist' });
  expect(s.avvist('BH', revider(id, punkt(samlet).id, mot(f)))).toBe('FEIL_SVARREFERANSE');
  const uten = s.send(
    'BH',
    revider(id, punkt(neste).id, { foresporsler: [f], foresporsel_svar_ok: true })
  );
  expect(tekst(uten)).toContain('ingen innsigelse etter punkt 33.6.2');
  expect(tidligereSvar(les(s)).map((x) => x.dokument)).toEqual([
    foerste.event_id,
    neste.event_id,
    samlet.event_id,
    uten.event_id,
  ]);
  expect(les(s).begrensninger).toEqual([]);
});
