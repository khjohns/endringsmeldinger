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
import { tomPost, tomtSvar } from '../kommandoer';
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
  // OV-U152: kravet etter punkt 34.1.3 annet ledd er en egen kravpost.
  const saerskilt = (beloep: number, id?: string) => ({
    ...tilbud('Forstyrrelser', beloep, id),
    saerskilt: 'produktivitet',
    varsler: [{ hjemmel: '34.1.3', kravet: true }],
  });
  const foer = krav(medGrunnlag, 'vederlag', {
    kravposter: [tilbud('Riving', 100000), tilbud('Stillas', 10000), saerskilt(5000)],
  });
  const [p1, p2, p3] = kravposterI(gjeldende(foer, 'vederlag')).map((p) => p.id);
  const naa = krav(foer, 'vederlag', {
    kravposter: [
      tilbud('Riving', 987000, p1),
      tilbud('Stillas', 10000, p2),
      saerskilt(6000, p3),
      tilbud('Rigg', 1),
    ],
  });
  const fast = (tall: number) => ({ tall, form: 'tilbud' });
  function svaret() {
    const v = tomtSvar();
    foelgVederlagskravet(v, u(foer));
    v.poster = {
      P1: { ...tomPost(), form: 'godtar', beloep: 'hele' },
      P2: { ...tomPost(), form: 'godtar', beloep: 'hele' },
      P3: { ...tomPost(), form: 'godtar', beloep: 'hele' },
    };
    v.begrunnelser = { P1: 'Begrunnelsen.' };
    return v;
  }

  it('«Hele» må velges på nytt for en post med nytt beløp, og resten av svaret står', () => {
    const v = svaret();
    foelgVederlagskravet(v, u(naa));
    expect([v.poster.P1!.beloep, v.poster.P2!.beloep, v.poster.P3!.beloep]).toEqual([
      null,
      'hele',
      null,
    ]);
    expect([v.poster.P1!.form, v.begrunnelser.P1]).toEqual(['godtar', 'Begrunnelsen.']);
    expect(endretSidenSvaret(u(naa), 'vederlag', v, gjeldende(naa, 'vederlag'))).toEqual([
      { post: 'P1', foer: fast(100000), naa: fast(987000) },
      { post: 'P3', foer: fast(5000), naa: fast(6000) },
      { post: 'P4', foer: null, naa: fast(1) },
    ]);
  });

  it('«Godkjent» for oppgjørsformen må velges på nytt når totalentreprenøren krever en annen form', () => {
    const v = svaret();
    const annenForm = krav(foer, 'vederlag', {
      kravposter: [
        { id: p1, beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' },
        tilbud('Stillas', 10000, p2),
        saerskilt(5000, p3),
      ],
    });
    foelgVederlagskravet(v, u(annenForm));
    expect([v.poster.P1!.form, v.poster.P2!.form]).toEqual([null, 'godtar']);
  });

  it('et rent avslag på regningsarbeid følger ikke med når posten blir fast sum (#3465, OV-U115 punkt 24)', () => {
    const regning = krav(foer, 'vederlag', {
      kravposter: [
        { id: p1, beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' },
        tilbud('Stillas', 10000, p2),
        saerskilt(5000, p3),
      ],
    });
    const v = svaret();
    foelgVederlagskravet(v, u(regning));
    v.poster.P1!.form = 'avslaar';
    foelgVederlagskravet(v, u(regning));
    expect(v.poster.P1!.form).toBe('avslaar');
    const fastSum = krav(regning, 'vederlag', {
      kravposter: [tilbud('Riving', 100000, p1), tilbud('Stillas', 10000, p2), saerskilt(5000, p3)],
    });
    foelgVederlagskravet(v, u(fastSum));
    expect(v.poster.P1!.form).toBeNull();
  });

  it('et valg byggherren har tatt etter endringen, står når saken lastes på nytt', () => {
    const v = svaret();
    foelgVederlagskravet(v, u(naa));
    v.poster.P1!.beloep = 'hele';
    foelgVederlagskravet(v, u(naa));
    expect(v.poster.P1!.beloep).toBe('hele');
  });

  it('deler av beløpet og «Ingenting» står, for beløpet er byggherrens eget', () => {
    const v = svaret();
    Object.assign(v.poster.P1!, { beloep: 'deler', delbeloep: '40 000' });
    v.poster.P3!.beloep = 'ingenting';
    foelgVederlagskravet(v, u(naa));
    expect([v.poster.P1!.beloep, v.poster.P1!.delbeloep, v.poster.P3!.beloep]).toEqual([
      'deler',
      '40 000',
      'ingenting',
    ]);
  });

  it('er kravet det samme, er ingenting endret', () => {
    const v = svaret();
    foelgVederlagskravet(v, u(foer));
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
  foelgFristkravet(v, u(foer));
  v.frister = { [f1!]: { ...tomFrist(), dager: 'alle' }, [f2!]: { ...tomFrist(), dager: 'alle' } };
  foelgFristkravet(v, u(naa));
  expect([v.frister[f1!]!.dager, v.frister[f2!]!.dager]).toEqual([null, 'alle']);
  expect(endretSidenSvaret(u(naa), 'frist', v, gjeldende(naa, 'frist'))).toEqual([
    { post: f1, foer: { tall: 10, form: null }, naa: { tall: 45, form: null } },
  ]);
});
