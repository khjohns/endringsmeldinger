/**
 * Byggherrens påbegynte svar når kravet er endret. Kilden er U-9 i BF-55 og resultat 2 i #3465:
 * Byggherren må bekrefte «Hele» på nytt.
 */
import { describe, expect, it } from 'vitest';
import type { Journalrad, Kravspor } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { medGrunnlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { tomFrist, tomtFristsvar } from '../fristsvar';
import { tomPost, tomtSaerskilt, tomtSvar } from '../kommandoer';
import { endretSidenSvaret, foelgFristkravet, foelgVederlagskravet } from '../oppdatertsvar';

const u = (j: Journalrad[]) => utledJournal(j, KJERNE);
const krav = (j: Journalrad[], spor: Kravspor, innhold: Record<string, unknown>) =>
  skrevet(j, 'TE', { type: 'krav', spor, innhold, utdypning: 'Begrunnelsen.' });
const gjeldende = (j: Journalrad[], spor: Kravspor) => u(j).spor[spor].gjeldendeKrav!;

describe('svaret på vederlagskravet', () => {
  const tilbud = (beskrivelse: string, beloep: number, id?: string) => ({
    ...(id ? { id } : {}),
    beskrivelse,
    oppgjoersform: 'tilbud',
    beloep,
  });
  const saerskilt = (beloep: number) => ({
    saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep } },
  });
  const foer = krav(medGrunnlag, 'vederlag', {
    kravposter: [tilbud('Riving', 100000), tilbud('Stillas', 10000)],
    ...saerskilt(5000),
  });
  const [p1, p2] = kravposterI(gjeldende(foer, 'vederlag')).map((p) => p.id);
  const naa = krav(foer, 'vederlag', {
    kravposter: [tilbud('Riving', 987000, p1), tilbud('Stillas', 10000, p2), tilbud('Rigg', 1)],
    ...saerskilt(6000),
  });
  const fast = (tall: number) => ({ tall, form: 'tilbud' });
  function svaret() {
    const v = tomtSvar();
    foelgVederlagskravet(v, u(foer), gjeldende(foer, 'vederlag'));
    v.poster = {
      P1: { ...tomPost(), form: 'godtar', beloep: 'hele' },
      P2: { ...tomPost(), form: 'godtar', beloep: 'hele' },
    };
    v.saerskilt = { ...tomtSaerskilt(), beloep: 'hele' };
    v.begrunnelser = { P1: 'Begrunnelsen.' };
    return v;
  }

  it('«Hele» må velges på nytt for en post med nytt beløp, og resten av svaret står', () => {
    const v = svaret();
    foelgVederlagskravet(v, u(naa), gjeldende(naa, 'vederlag'));
    expect([v.poster.P1!.beloep, v.poster.P2!.beloep, v.saerskilt!.beloep]).toEqual([
      null,
      'hele',
      null,
    ]);
    expect([v.poster.P1!.form, v.begrunnelser.P1]).toEqual(['godtar', 'Begrunnelsen.']);
    expect(endretSidenSvaret(u(naa), 'vederlag', v, gjeldende(naa, 'vederlag'))).toEqual([
      { post: 'P1', foer: fast(100000), naa: fast(987000) },
      { post: 'P3', foer: null, naa: fast(1) },
      { post: null, foer: fast(5000), naa: fast(6000) },
    ]);
  });

  it('«Godkjent» for oppgjørsformen må velges på nytt når totalentreprenøren krever en annen form', () => {
    const v = svaret();
    const annenForm = krav(foer, 'vederlag', {
      kravposter: [
        { id: p1, beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' },
        tilbud('Stillas', 10000, p2),
      ],
      ...saerskilt(5000),
    });
    foelgVederlagskravet(v, u(annenForm), gjeldende(annenForm, 'vederlag'));
    expect([v.poster.P1!.form, v.poster.P2!.form]).toEqual([null, 'godtar']);
  });

  it('et valg byggherren har tatt etter endringen, står når saken lastes på nytt', () => {
    const v = svaret();
    foelgVederlagskravet(v, u(naa), gjeldende(naa, 'vederlag'));
    v.poster.P1!.beloep = 'hele';
    foelgVederlagskravet(v, u(naa), gjeldende(naa, 'vederlag'));
    expect(v.poster.P1!.beloep).toBe('hele');
  });

  it('deler av beløpet og «Ingenting» står, for beløpet er byggherrens eget', () => {
    const v = svaret();
    Object.assign(v.poster.P1!, { beloep: 'deler', delbeloep: '40 000' });
    v.saerskilt!.beloep = 'ingenting';
    foelgVederlagskravet(v, u(naa), gjeldende(naa, 'vederlag'));
    expect([v.poster.P1!.beloep, v.poster.P1!.delbeloep, v.saerskilt!.beloep]).toEqual([
      'deler',
      '40 000',
      'ingenting',
    ]);
  });

  it('er kravet det samme, er ingenting endret', () => {
    const v = svaret();
    foelgVederlagskravet(v, u(foer), gjeldende(foer, 'vederlag'));
    expect(v.poster.P1!.beloep).toBe('hele');
    expect(endretSidenSvaret(u(foer), 'vederlag', v, gjeldende(foer, 'vederlag'))).toEqual([]);
  });
});

it('alle dagene må velges på nytt for en frist med et nytt antall dager', () => {
  const foer = krav(medGrunnlag, 'frist', {
    frister: [
      { navn: 'Tett bygg', dager: 10 },
      { navn: 'Ferdigstillelse', dager: 20 },
    ],
  });
  const [f1, f2] = innholdIFristen(gjeldende(foer, 'frist')).frister.map((f) => f.id);
  const naa = krav(foer, 'frist', {
    frister: [
      { id: f1, navn: 'Tett bygg', dager: 45 },
      { id: f2, navn: 'Ferdigstillelse', dager: 20 },
    ],
  });
  const v = tomtFristsvar();
  foelgFristkravet(v, u(foer), gjeldende(foer, 'frist'));
  v.frister = { [f1!]: { ...tomFrist(), dager: 'alle' }, [f2!]: { ...tomFrist(), dager: 'alle' } };
  foelgFristkravet(v, u(naa), gjeldende(naa, 'frist'));
  expect([v.frister[f1!]!.dager, v.frister[f2!]!.dager]).toEqual([null, 'alle']);
  expect(endretSidenSvaret(u(naa), 'frist', v, gjeldende(naa, 'frist'))).toEqual([
    { post: f1, foer: { tall: 10, form: null }, naa: { tall: 45, form: null } },
  ]);
});
