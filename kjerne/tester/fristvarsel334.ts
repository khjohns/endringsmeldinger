/**
 * NS 8407 punkt 33.4, OV-U150 nr. 1 og 3, VS-U146 nr. 8–10 og VS-U163 nr. 1–2.
 * Samme sak i minnet, gjennom testbasen og over HTTP (#3629).
 */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { Kommando } from '../kommandoer/kommando.ts';
import { byggerPaaVarselet, varseletForNyttSvar } from '../utledning/varslene.ts';
import { visning } from '../utledning/visning.ts';
import type { Bane } from './bane.ts';
import { vedlagt } from './brevsak.ts';
import { Kjoering } from './kjoerer.ts';
import { kommandoFor, type Handling } from './klient.ts';
import { tekst } from './omleggingsforloep.ts';
import { testklokke, veggklokke } from './testmiljoe.ts';

interface Tilfelle {
  navn: string;
  valg: 'ingen' | 'e-post' | 'begge' | 'ukjent';
  nytt: boolean;
  toBrev?: boolean;
  senere?: 20 | 21;
  etterAvvisning?: boolean;
  feil?: 'dokument' | 'duplikat' | 'dato';
}

export const FRISTVARSLER: Tilfelle[] = [
  { navn: 'henvisning til e-posten', valg: 'e-post', nytt: false },
  { navn: 'uten henvisning varsler kravet selv', valg: 'ingen', nytt: true },
  { navn: 'henvisning og nytt varsel i kravet', valg: 'begge', nytt: true },
  { navn: 'begge tidligere varselsbrev', valg: 'ingen', nytt: false, toBrev: true },
  { navn: 'begge varselsbrev sammen med e-posten', valg: 'e-post', nytt: false, toBrev: true },
  { navn: 'senere fritt varsel', valg: 'ingen', nytt: true, senere: 21 },
  { navn: 'fritt varsel senere samme dag som kravet', valg: 'e-post', nytt: false, senere: 20 },
  { navn: 'kjent varsel i ukjent dokument', valg: 'ukjent', nytt: false, feil: 'dokument' },
  { navn: 'samme dokumentpunkt to ganger', valg: 'ukjent', nytt: false, feil: 'duplikat' },
  { navn: 'oppgitt varseldato etter kravet', valg: 'ukjent', nytt: false, feil: 'dato' },
  { navn: 'ukjent varsel i riktig dokument', valg: 'ukjent', nytt: false },
  {
    navn: 'riktig varsel i samme dokument etter avvisning',
    valg: 'e-post',
    nytt: false,
    etterAvvisning: true,
  },
];

const DATO = '2026-09-02';
const VARSEL = { handling: 'varsel', spor: 'frist' };
const KRAV = { handling: 'krav', spor: 'frist', dager: 20, navn: 'K' };

export async function proevFristvarselet(
  bane: Bane,
  { valg, nytt, toBrev = false, senere, etterAvvisning, feil }: Tilfelle,
  sendAvvist?: (kommando: Kommando, versjon: number, regel: string) => Promise<void>
) {
  // Over HTTP stempler serveren brevene selv. Dokumentdatoen oppgir TE i alle tre baner.
  const klokke = bane.kommando ? veggklokke : testklokke('2026-09-17T08:00:00Z');
  const k = new Kjoering(bane, undefined, { klokke });
  const send = async (h: Handling) => {
    const ut = await k.send(h);
    if (!ut?.godtatt) throw new Error(JSON.stringify(ut));
    return ut.hendelser.at(-1)!;
  };
  await send({ handling: 'krav', spor: 'forhold', underkategori: 'endringsordre' });
  const epost = await send({ ...VARSEL, navn: 'E', sendt: DATO, korrespondansetype: 'e_post' });
  expect(epost.event_type).toBe('dokument_lagt_til');
  expect(epost.data.dokumentasjon).toHaveLength(1);
  const [fil] = epost.data.dokumentasjon as { filnavn: string }[];
  const punkt = k.navn.id('E#varsel');
  expect(epost.data.innhold).toMatchObject([{ varsel_id: punkt, hjemmel: '33.4' }]);
  const dokument = { varsel: 'E#varsel', dokument: 'E', dato: DATO };
  if (toBrev) {
    klokke.flytt?.(new Date('2026-09-18T08:00:00Z'));
    await send({ ...VARSEL, navn: 'A' });
    klokke.flytt?.(new Date('2026-09-19T08:00:00Z'));
    await send({ ...VARSEL, navn: 'B' });
  }
  klokke.flytt?.(new Date('2026-09-20T08:00:00Z'));
  if (valg === 'ukjent' || etterAvvisning) {
    const foer = await bane.journal();
    k.navn.sett('ukjent', randomUUID());
    const ugyldig = {
      dokument: { valg: [{ ...dokument, dokument: 'ukjent' }], regel: 'UKJENT_VARSEL' },
      punkt: { valg: [{ ...dokument, varsel: 'ukjent' }], regel: 'UKJENT_VARSEL' },
      duplikat: { valg: [dokument, dokument], regel: 'SAMME_VARSEL' },
      dato: {
        valg: [{ ...dokument, dato: bane.kommando ? '2099-09-21' : '2026-09-21' }],
        regel: 'DATO_ETTER_BREVET',
      },
    }[feil ?? 'punkt'];
    const handling = { ...KRAV, viser_til: ugyldig.valg };
    // Kjøreren sender ikke avviste kommandoer til serveren.
    const kommando = kommandoFor(handling, await k.utledning(), k.kjerne.regler, k.navn);
    const ut = await k.send(handling);
    expect(ut?.godtatt).toBe(false);
    if (sendAvvist) await sendAvvist(kommando, foer.at(-1)!.versjon, ugyldig.regel);
    expect(await bane.journal()).toEqual(foer);
    expect.soft(ut).toMatchObject({ avvisning: { regel: ugyldig.regel } });
    if (valg === 'ukjent') return;
  }

  const viserTil = valg !== 'ingen';
  const sendt = await send(
    valg === 'begge'
      ? { ...KRAV, viser_til: [dokument, { kravet: true }] }
      : viserTil
        ? { ...KRAV, viser_til: [dokument] }
        : KRAV
  );
  if (!bane.kommando) expect(sendt.tidsstempel).toMatch(/^2026-09-20T/);
  if (senere) {
    klokke.flytt?.(new Date(`2026-09-${senere}T10:00:00Z`));
    const fritt = await send({ ...VARSEL, navn: 'C' });
    if (!bane.kommando) expect(fritt.tidsstempel.startsWith(`2026-09-${senere}T10:`)).toBe(true);
  }
  // MM-U60 nr. 1. Gjenles hele brevet, også etter et nytt varsel.
  const lest = (await bane.journal()).find((r) => r.event_id === sendt.event_id)!;
  expect(lest.data).toEqual(sendt.data);
  const u = await k.utledning();
  expect(u.forstaatt).toBe(true);
  const krav = u.spor.frist.gjeldendeKrav!;
  expect(krav).toMatchObject({ id: k.navn.id('K'), dokument: lest.event_id });
  const kilder = visning(u, k.kjerne.regler).vurderingsgrunnlag;
  expect(kilder.dokument).toEqual([epost.event_id]);
  expect(kilder.sendt_herfra).toContain(lest.event_id);
  const brev = tekst(lest);
  expect(brev).toContain('20 dager');
  expect(brev).toContain('33.4');
  expect(brev.includes('varsler krav om fristforlengelse')).toBe(nytt);
  expect(/\b2\. september 2026/.test(brev)).toBe(viserTil);
  expect(brev.includes('e-post')).toBe(viserTil);
  expect(lest.data.dokumentasjon ?? []).toEqual(viserTil ? epost.data.dokumentasjon : []);
  expect(vedlagt(lest) ?? []).toEqual(viserTil ? [`1 ${fil.filnavn}`] : []);
  const journal = await bane.journal();
  const brevsted = (hendelse: string, dag: number) => {
    const rad = journal.find((r) => r.event_id === hendelse)!;
    const dato = bane.kommando
      ? new Date(rad.tidsstempel).toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
      : `2026-09-${dag}`;
    return { hendelse, dato };
  };
  const forventet = [
    ...(toBrev
      ? [
          { id: k.navn.id('A#varsel'), henvisning: brevsted(k.navn.id('A'), 18) },
          { id: k.navn.id('B#varsel'), henvisning: brevsted(k.navn.id('B'), 19) },
        ]
      : []),
    ...(viserTil ? [{ id: punkt, henvisning: { dokument: epost.event_id, dato: DATO } }] : []),
    ...(nytt ? [{ id: krav.id, henvisning: brevsted(lest.event_id, 20) }] : []),
  ].map((v) => ({ ...v, hjemmel: '33.4' }));
  expect(krav.innhold.viser_til).toHaveLength(forventet.length);
  expect(krav.innhold.viser_til).toEqual(expect.arrayContaining(forventet));
  if (!toBrev && valg !== 'begge')
    expect(varseletForNyttSvar(u, '33.4')).toBe(viserTil ? punkt : krav.id);
  for (const navn of toBrev ? ['A', 'B'] : senere ? ['C'] : []) {
    const id = k.navn.id(navn + '#varsel');
    const dokument = k.navn.id(navn);
    expect(kilder.sendt_herfra).toContain(dokument);
    expect(byggerPaaVarselet(u, krav, { id, dokument, hjemmel: '33.4' })).toBe(toBrev);
  }
  if (toBrev) {
    for (const [navn, nummer, dag] of [
      ['A', 2, 18],
      ['B', 3, 19],
    ] as const) {
      const rad = journal.find((r) => r.event_id === k.navn.id(navn))!;
      const dato = bane.kommando
        ? new Date(rad.tidsstempel).toLocaleDateString('nb-NO', {
            timeZone: 'Europe/Oslo',
            dateStyle: 'long',
          })
        : `${dag}. september 2026`;
      expect(brev).toContain(`brev ${nummer} av ${dato}`);
    }
  }
  expect(byggerPaaVarselet(u, krav, { id: punkt, dokument: epost.event_id, hjemmel: '33.4' })).toBe(
    viserTil
  );
  expect(
    byggerPaaVarselet(u, krav, { id: krav.id, dokument: lest.event_id, hjemmel: '33.4' })
  ).toBe(nytt);
  expect(
    byggerPaaVarselet(u, krav, { id: randomUUID(), dokument: lest.event_id, hjemmel: '33.4' })
  ).toBe(false);
  return lest;
}
