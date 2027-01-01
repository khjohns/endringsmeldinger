/**
 * Grunnene og forbeholdet om forholdet i et nytt svar på vederlaget, som skjemaet og brevet leser.
 */

import { describe, expect, it } from 'vitest';
import { harForbeholdOmForholdet } from '#kjerne/kommandoer/nyttelast.ts';
import { grunneneForNyttSvar } from '#kjerne/utledning/gjeldende.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { forhold, godta, paaberopt } from '#kjerne/tester/omleggingsforloep.ts';
import { FRISTKRAV } from '#kjerne/tester/brevsak.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { medGrunnlag, skrevet } from './provejournal';

const grunnlagssvar = (journal: Journalrad[], vurderinger: Record<string, unknown>) =>
  skrevet(journal, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'forhold',
        gjelder: utledJournal(journal, KJERNE).spor.forhold.gjeldendeKrav!.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger,
        resultat: {},
        utdypning: 'Svaret på grunnlaget.',
      },
    ],
  });

const grunnlagetForSvaret = (u: Utledning) => ({
  grunner: grunneneForNyttSvar(u),
  forbehold: harForbeholdOmForholdet(u, [{ spor: 'vederlag' }]),
});
const grunnlaget = (journal: Journalrad[]) => grunnlagetForSvaret(utledJournal(journal, KJERNE));

describe('grunnlaget foran svaret på vederlaget', () => {
  it('VS-U168. Et nytt krav etter godtatt 32.2 venter på ny avklaring', () => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    expect(grunnlagetForSvaret(s.u())).toEqual({ grunner: ['prekludert'], forbehold: false });
    godta(s, 'forhold');
    s.send('TE', FRISTKRAV);
    expect(grunnlagetForSvaret(s.u())).toEqual({ grunner: [], forbehold: true });
  });

  it('GR-U26: grunnlaget ubesvart gir forbeholdet og ingen grunn', () => {
    expect(grunnlaget(medGrunnlag)).toEqual({ grunner: [], forbehold: true });
  });

  it('OV-U33: grunnlaget avslått gir avslaget som grunn og ikke forbeholdet', () => {
    const journal = grunnlagssvar(medGrunnlag, {
      resultat: 'avslaatt',
      grunnlag_varslet_i_tide: true,
    });
    expect(grunnlaget(journal)).toEqual({ grunner: ['avslaatt'], forbehold: false });
  });

  it('GR-U7, GR-U23: frafall etter § 32.3 c gir ingen grunn og ikke forbeholdet', () => {
    const journal = grunnlagssvar(medGrunnlag, {
      resultat: 'paalegg_frafalt',
      grunnlag_varslet_i_tide: true,
    });
    expect(grunnlaget(journal)).toEqual({ grunner: [], forbehold: false });
  });

  it('GR-U23: etter et frafall venter en ny versjon av grunnlaget på svar, og det gir ikke forbeholdet', () => {
    const frafall = grunnlagssvar(medGrunnlag, {
      resultat: 'paalegg_frafalt',
      grunnlag_varslet_i_tide: true,
    });
    const journal = skrevet(frafall, 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
        paalegg_mottatt: '2026-10-01',
      },
      utdypning: 'Påberopelsen i versjon 2.',
      varsler: [{ varsel: utledJournal(frafall, KJERNE).spor.forhold.gjeldendeKrav!.id }],
    });
    const u = utledJournal(journal, KJERNE);
    expect(u.spor.forhold.gjeldendeSvar, 'forutsetning: versjon 2 er ikke besvart').toBeNull();
    expect(grunnlagetForSvaret(u)).toEqual({ grunner: [], forbehold: false });
  });

  it('OV-U32: preklusjon etter § 32.2 gir preklusjonen som grunn', () => {
    const journal = grunnlagssvar(medGrunnlag, {
      resultat: 'godkjent',
      grunnlag_varslet_i_tide: false,
    });
    expect(grunnlaget(journal)).toEqual({ grunner: ['prekludert'], forbehold: false });
  });

  it('OV-U32: preklusjon etter § 32.2 og avslag gir to grunner, preklusjonen først', () => {
    const journal = grunnlagssvar(medGrunnlag, {
      resultat: 'avslaatt',
      grunnlag_varslet_i_tide: false,
    });
    expect(grunnlaget(journal).grunner).toEqual(['prekludert', 'avslaatt']);
  });
});
