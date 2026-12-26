/**
 * Brevet klienten lager for en ny sak der varselet sto i et dokument, er det serveren lager når saken lagres
 * (LV-U2, MM-U58). Kilden for varselet er VS-U146 punkt 10.
 */
import { describe, expect, it } from 'vitest';
import { vurder, type Kontekst } from '#kjerne/kommandoer/skriving.ts';
import type { Journalrad, Vedlegg } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { dokumentetINySak, medVarseletI } from '#lib/kontroll/nysak.ts';
import { brevfeltene, harTekst, kravMotNySak, opprettelsesrad, stemplet } from '../brevtekst';

const SAK = crypto.randomUUID();
const EPOSTEN: Vedlegg = {
  vedlegg_id: crypto.randomUUID(),
  filnavn: 'epost.pdf',
  innhold_sha256: 'a'.repeat(64),
};
const VEDLEGG = new Map([[EPOSTEN.vedlegg_id, EPOSTEN]]);
const OPPRETTELSE = { type: 'opprett_sak', sakstittel: 'Endret fundamentering' };
const VARSEL = {
  sendt: '2026-10-01',
  korrespondansetype: 'e_post',
  beskrivelse: 'E-posten til byggelederen.',
  dokumentasjon: [EPOSTEN.vedlegg_id],
};
const KRAV = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    paalegg_mottatt: '2026-10-01',
  },
  utdypning: 'Byggherren har pålagt en annen fundamentering.',
  dokumentasjon: [EPOSTEN.vedlegg_id],
};
const MERKING = {
  sakskode: { kode: 'koe' as const, loepenummer: 5 },
  kontraktsforkortelse: 'K201',
};

/** Påberopelsen slik serveren vurderer den: etter dokumentet, med ID-ene serveren har laget. */
function paaServeren(brevet: Record<string, unknown>, varsel: Record<string, unknown> = VARSEL) {
  const kontekst: Kontekst = stemplet(SAK, 'TE', MERKING);
  const opprettet = opprettelsesrad(OPPRETTELSE, 'TE', MERKING, SAK) as Journalrad;
  const lagtTil = vurder(dokumentetINySak(varsel), kontekst, [opprettet], KJERNE, VEDLEGG);
  if (!lagtTil.godtatt) throw new Error(lagtTil.avvisning.melding);
  const [dokumentet] = lagtTil.hendelser;
  const krav = medVarseletI({ ...KRAV, ...brevet }, dokumentet);
  return vurder(krav, kontekst, [opprettet, dokumentet], KJERNE, VEDLEGG);
}

const brevet = (varsel?: Record<string, unknown>) => {
  const brev = kravMotNySak(OPPRETTELSE, KRAV, 'TE', MERKING, KJERNE, VEDLEGG, SAK, varsel);
  if (!harTekst(brev)) throw new Error(JSON.stringify(brev));
  return brev;
};

describe('brevet for en ny sak med varselet i et dokument', () => {
  it('sier hvilket dokument påberopelsen bygger på, og serveren godtar det', () => {
    const brev = brevet(VARSEL);
    expect(JSON.stringify(brev.avsnitt)).toContain('totalentreprenørens e-post av 1. oktober 2026');
    const utfall = paaServeren({ ...brevfeltene(brev) });
    expect(utfall.godtatt, JSON.stringify(utfall)).toBe(true);
  });

  it('serveren avviser brevet når dokumentet ikke er med i det, eller har en annen dato', () => {
    for (const brev of [brevet(), brevet({ ...VARSEL, sendt: '2026-09-30' })])
      expect(paaServeren({ ...brevfeltene(brev) })).toMatchObject({
        godtatt: false,
        avvisning: { regel: 'ANNEN_BREVTEKST' },
      });
  });
});
