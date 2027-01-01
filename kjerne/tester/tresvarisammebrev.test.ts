/**
 * #3541. Tre svar i samme brev har hver sin virkning og godtakelse (VS-U146 punkt 12).
 * Dagene og beløpet gjelder betinget til forholdet avklares (GR-U34, VS-U169).
 */
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { FRISTKRAV, svar, vederlagskrav, vederlagssvar } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  FULLT,
  forhold,
  godta,
  paaberopt,
  svarVederlag,
  tekst,
} from './omleggingsforloep.ts';

it.each(['vederlag', 'frist'] as const)(
  'TE godtar bare svaret på %s. Etter frafall og to nye svar er det bare dette kravet som må godtas på nytt',
  (godtatt) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', FRISTKRAV);
    const dager = (antall: 10 | 20) =>
      svar(
        'frist',
        s.krav('frist'),
        { frist_varsel_ok: true, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: antall },
        { resultat: antall === 20 ? 'godkjent' : 'delvis_godkjent', godkjent_dager: antall }
      );
    const foerste = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'paalegg_frafalt',
          grunnlag_varslet_i_tide: false,
        }),
        vederlagssvar(s, { P1: DELVIS }),
        dager(10),
      ],
    });
    expect(tekst(foerste)).toMatch(/32\.2.*kom for sent/);
    expect(tekst(foerste)).toMatch(/frafaller pålegget/i);
    expect(tekst(foerste)).toContain('100 000 kr');
    expect(tekst(foerste)).toContain('10 dager');
    const gammeltSvar = s.u().spor[godtatt].gjeldendeSvar!.id;
    godta(s, godtatt);
    const foer = structuredClone(s.journal);
    const ett = (virkning: 'virksom' | 'betinget') => ({
      vederlag: { enighet: godtatt === 'vederlag' ? { beloep: 100000, virkning } : null },
      frist: { enighet: godtatt === 'frist' ? { frister: [{ dager: 10 }], virkning } : null },
    });
    expect(sakslinjen(s.u())).toMatchObject(ett('betinget'));
    const frafall = forhold(s, { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: true });
    expect(tekst(frafall)).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(sakslinjen(s.u())).toMatchObject(ett('virksom'));

    svarVederlag(s, { P1: FULLT });
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: dager(20),
    });
    const begge = {
      vederlag: { enighet: { beloep: 125000, virkning: 'virksom' } },
      frist: { enighet: { frister: [{ dager: 20 }], virkning: 'virksom' } },
    };
    expect(sakslinjen(s.u())).toMatchObject({ ...begge, [godtatt]: { enighet: null } });
    expect(
      s.avvist('TE', {
        type: 'aksept',
        spor: godtatt,
        svar: gammeltSvar,
        regelversjon: KJERNE.regler.versjon,
      })
    ).toBe('IKKE_GJELDENDE_SVAR');
    godta(s, godtatt);
    expect(sakslinjen(s.u())).toMatchObject(begge);

    // Sendte brev beholder virkningen også etter en endring i varslingsplikten (MM-U60 punkt 1–4).
    const regler = {
      ...KJERNE.regler,
      versjon: KJERNE.regler.versjon + 1,
      gjelderVarslingsplikten: () => false,
    };
    const tidligere = s.journal.slice(0, foer.length);
    expect(tidligere).toEqual(foer);
    const gammelt = utledJournal(structuredClone(tidligere), { ...KJERNE, regler });
    expect(gammelt.begrensninger).toEqual([]);
    expect(sakslinjen(gammelt)).toMatchObject(ett('betinget'));
    const alle = utledJournal(structuredClone(s.journal), { ...KJERNE, regler });
    expect(alle.begrensninger).toEqual([]);
    expect(sakslinjen(alle)).toMatchObject(begge);
  }
);
