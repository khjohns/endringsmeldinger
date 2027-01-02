/**
 * TEs påbegynte krav når et annet krav er blitt gjeldende (#3334). Forventningene er svaret på
 * spørsmål 53 i #1065: «Poster og frister totalentreprenøren ikke har rørt, får verdiene fra kravet i
 * e-posten, og nye poster kommer med. Det totalentreprenøren selv har skrevet eller endret, står.»
 */
import { describe, expect, it } from 'vitest';
import type { Journalrad } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { medGrunnlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { visKroner } from '#lib/utils/belop.ts';
import { fristkravet, nyFristpost, startvalg as fristvalg, type Fristkravvalg } from '../fristkrav';
import * as oppdatert from '../oppdatertkrav';
import { varselvalgetForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import {
  DETTE_KRAVET,
  nyKravpost,
  postene as medIKravet,
  postenForVarslene,
  startvalg as vederlagsvalg,
  vederlagskravet,
  type Kravvalg,
} from '../vederlagskrav';

const u = (j: Journalrad[]) => utledJournal(j, KJERNE);
const oppdatertVederlagskrav = (v: Kravvalg, x: Utledning, kanVaereLagret: Kravvalg[] = []) =>
  oppdatert.oppdatertVederlagskrav(v, x, kanVaereLagret);
const oppdatertFristkrav = (v: Fristkravvalg, x: Utledning, kanVaereLagret: Fristkravvalg[] = []) =>
  oppdatert.oppdatertFristkrav(v, x, kanVaereLagret);
type Post = Record<string, unknown>;
const vederlag = (j: Journalrad[], kravposter: Post[], resten: Post = {}) =>
  skrevet(j, 'TE', { type: 'krav', spor: 'vederlag', innhold: { kravposter, ...resten } });
const frist = (j: Journalrad[], frister: Post[], resten: Post = {}) =>
  skrevet(j, 'TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister, ...resten },
    utdypning: 'Begrunnelsen.',
  });
const trekk = (j: Journalrad[], spor: 'vederlag' | 'frist') =>
  skrevet(j, 'TE', { type: 'trekk', spor });
const tilbud = (beskrivelse: string, beloep: number, id?: string): Post => ({
  ...(id ? { id } : {}),
  beskrivelse,
  oppgjoersform: 'tilbud',
  beloep,
});

describe('det påbegynte vederlagskravet', () => {
  const foer = vederlag(medGrunnlag, [tilbud('Riving', 60000), tilbud('Stillas', 10000)]);
  const [p1, p2] = kravposterI(u(foer).spor.vederlag.gjeldendeKrav!).map((p) => p.id);
  const postene = (v: Kravvalg) =>
    v.poster.map((p) => [p.id, p.beskrivelse, p.beloep.replace(/\s/g, ' ')]);
  /** Kjernen tar imot kravet i utkastet som den neste kravversjonen. */
  const sendes = (j: Journalrad[], v: Kravvalg) =>
    skrevet(
      j,
      'TE',
      vederlagskravet(
        v,
        medIKravet(v).map((p) => varselvalgetForKravposten(u(j), postenForVarslene(p)))
      )
    );
  /** Den særskilte vederlagsjusteringen, med varselet fra kravet i `j` når saken har et (VS-U146 punkt 9). */
  function saerskilt(beloep: number, { id, j }: { id?: string; j?: Journalrad[] } = {}): Post {
    const [valget] = j ? varselvalgetForKravposten(u(j), { saerskilt: 'produktivitet' }) : [];
    const varsler = valget?.varslene.map((x) => ({ hjemmel: '34.1.3', ...x.valg }));
    return {
      ...tilbud('Nedsatt produktivitet', beloep, id),
      saerskilt: 'produktivitet',
      ...(varsler?.length ? { varsler } : {}),
    };
  }
  const idene = (j: Journalrad[]) =>
    kravposterI(u(j).spor.vederlag.gjeldendeKrav!).map((p) => p.id);

  it('en post TE ikke har rørt, får beløpet fra det nye kravet, og en ny post kommer med', () => {
    const naa = vederlag(foer, [
      tilbud('Riving', 80000, p1),
      tilbud('Stillas', 10000, p2),
      tilbud('Montering', 30000),
    ]);
    const v = oppdatertVederlagskrav(vederlagsvalg(u(foer)), u(naa));
    expect(postene(v)).toEqual([
      [p1, 'Riving', '80 000'],
      [p2, 'Stillas', '10 000'],
      [kravposterI(u(naa).spor.vederlag.gjeldendeKrav!)[2]!.id, 'Montering', '30 000'],
    ]);
    expect(v.oppdatertMed).toBe(u(naa).spor.vederlag.gjeldendeKrav!.id);
  });

  it('det TE har endret, står, også når det nye kravet har endret eller fjernet posten, og kravet kan sendes', () => {
    const v = vederlagsvalg(u(foer));
    v.poster[0]!.beloep = '75 000';
    v.poster[1]!.beskrivelse = 'Stillas i to etasjer';
    v.forbehold = 'Forbeholdet.';
    const egen = nyKravpost(v);
    Object.assign(egen, { beskrivelse: 'Pumping', form: 'tilbud', beloep: '5 000' });
    v.poster.push(egen);
    const naa = vederlag(foer, [tilbud('Riving av vegg', 80000, p1)], { trekker: [p2] });
    const ny = oppdatertVederlagskrav(v, u(naa));
    expect(postene(ny)).toEqual([
      // Beskrivelsen er ikke rørt av TE, så den følger det nye kravet. Beløpet står.
      [p1, 'Riving av vegg', '75 000'],
      [p2, 'Stillas i to etasjer', '10 000'],
      [null, 'Pumping', '5 000'],
    ]);
    expect(ny.forbehold).toBe('Forbeholdet.');
    // Posten det nye kravet ikke har, og som står fordi TE har endret den (svaret 23.12 i #3342).
    expect(ny.staar).toEqual([p2]);
    const sendt = kravposterI(u(sendes(naa, ny)).spor.vederlag.gjeldendeKrav!);
    expect(sendt.map((p) => p.beloep)).toEqual([75000, 10000, 5000]);
    expect(sendt[1]!.id).toBe(p2);
  });

  it('en post TE ikke har rørt, og en post TE trekker, følger ikke med når det nye kravet har trukket den', () => {
    const naa = vederlag(foer, [tilbud('Riving', 60000, p1)], { trekker: [p2] });
    const uroert = vederlagsvalg(u(foer));
    expect(postene(oppdatertVederlagskrav(uroert, u(naa)))).toEqual([[p1, 'Riving', '60 000']]);
    expect(oppdatertVederlagskrav(uroert, u(naa)).staar).toEqual([]);
    const trukket = vederlagsvalg(u(foer));
    trukket.poster[1]!.trukket = true;
    expect(postene(oppdatertVederlagskrav(trukket, u(naa)))).toEqual([[p1, 'Riving', '60 000']]);
  });

  it('trekket TE har valgt, står når posten fortsatt er i kravet', () => {
    const v = vederlagsvalg(u(foer));
    v.poster[1]!.trukket = true;
    const naa = vederlag(foer, [tilbud('Riving', 60000, p1), tilbud('Stillas', 12000, p2)]);
    const ny = oppdatertVederlagskrav(v, u(naa));
    expect(ny.poster.map((p) => p.trukket)).toEqual([false, true]);
  });

  it('er det første kravet påbegynt, forsvinner den tomme posten, og en post TE har fylt ut, står', () => {
    const naa = vederlag(medGrunnlag, [tilbud('Riving', 60000)]);
    const tomt = vederlagsvalg(u(medGrunnlag));
    expect(postene(oppdatertVederlagskrav(tomt, u(naa))).map((p) => p[1])).toEqual(['Riving']);
    const utfylt = vederlagsvalg(u(medGrunnlag));
    utfylt.poster[0]!.beskrivelse = 'Egen post';
    expect(postene(oppdatertVederlagskrav(utfylt, u(naa))).map((p) => p[1])).toEqual([
      'Riving',
      'Egen post',
    ]);
  });

  describe('er kravet utkastet ble sendt fra, lagret uten at TE fikk vite det, står hver kravpost én gang med ID-en fra saken (#3466)', () => {
    const egen = (v: Kravvalg, felt: Partial<Kravvalg['poster'][number]>) => {
      const p = { ...nyKravpost(v), form: 'tilbud' as const, ...felt };
      v.poster.push(p);
      return p;
    };
    /** Utkastet med postene, og saken der det er lagret som kravet. */
    function lagret(...felt: Parameters<typeof egen>[1][]) {
      const v: Kravvalg = { ...vederlagsvalg(u(medGrunnlag)), poster: [] };
      for (const f of felt) egen(v, f);
      const j = sendes(medGrunnlag, v);
      return { v, j, idene: kravposterI(u(j).spor.vederlag.gjeldendeKrav!).map((p) => p.id) };
    }

    it('når utkastet er uendret, også med to like kravposter og mellomrom TE har skrevet', () => {
      const riving = { beskrivelse: 'Riving ', beloep: '60000' };
      const { v, j, idene } = lagret(riving, riving, { beskrivelse: 'Stillas', beloep: '1,5' });
      const ny = oppdatertVederlagskrav(v, u(j));
      expect(ny.poster.map((p) => [p.id, p.beloep])).toEqual([
        [idene[0], '60000'],
        [idene[1], '60000'],
        [idene[2], '1,5'],
      ]);
      const igjen = kravposterI(u(sendes(j, ny)).spor.vederlag.gjeldendeKrav!);
      expect(igjen.map((p) => p.id)).toEqual(idene);
    });

    it('når kravposten ble lagt til i et krav som finnes', () => {
      const v = vederlagsvalg(u(foer));
      egen(v, { beskrivelse: 'Pumping', beloep: '5 000' });
      const j = sendes(foer, v);
      const p3 = kravposterI(u(j).spor.vederlag.gjeldendeKrav!)[2]!.id;
      expect(postene(oppdatertVederlagskrav(v, u(j)))).toEqual([
        [p1, 'Riving', '60 000'],
        [p2, 'Stillas', '10 000'],
        [p3, 'Pumping', '5 000'],
      ]);
    });

    it('med beløpet TE har endret etterpå (svaret på spørsmål 53)', () => {
      const { v, j, idene } = lagret(
        { beskrivelse: 'Riving', beloep: visKroner(60000) },
        { beskrivelse: 'Riving', beloep: visKroner(40000) }
      );
      // Den første er fjernet fra utkastet, så den andre skal ikke ta ID-en dens.
      const uendret = { ...v, poster: [v.poster[1]!] };
      expect(postene(oppdatertVederlagskrav(uendret, u(j)))).toEqual([
        [idene[0], 'Riving', '60 000'],
        [idene[1], 'Riving', '40 000'],
      ]);
      v.poster[0]!.beloep = '70 000';
      expect(postene(oppdatertVederlagskrav(v, u(j)))).toEqual([
        [idene[0], 'Riving', '70 000'],
        [idene[1], 'Riving', '40 000'],
      ]);
    });

    it('også når TE har endret beskrivelsen og PNS etterpå, og fjernet en lik post', () => {
      const { v, j, idene } = lagret(
        { beskrivelse: 'Riving', beloep: visKroner(60000) },
        { beskrivelse: 'Riving', beloep: visKroner(40000) }
      );
      const sendt = structuredClone(v);
      Object.assign(v.poster[1]!, { beskrivelse: 'Riving av vegg', pns: '02', beloep: '45 000' });
      v.poster.splice(0, 1);
      expect(postene(oppdatertVederlagskrav(v, u(j), [sendt]))).toEqual([
        [idene[0], 'Riving', '60 000'],
        [idene[1], 'Riving av vegg', '45 000'],
      ]);
    });

    it('også når et nytt brev med en annen beskrivelse også kan være lagret', () => {
      const { v, j, idene } = lagret({ beskrivelse: 'Riving', beloep: visKroner(60000) });
      const foerste = structuredClone(v);
      v.poster[0]!.beskrivelse = 'Riving av vegg';
      const andre = structuredClone(v);
      expect(postene(oppdatertVederlagskrav(v, u(j), [andre, foerste]))).toEqual([
        [idene[0], 'Riving av vegg', visKroner(60000).replace(/\s/g, ' ')],
      ]);
    });

    it('og en ny post tar ikke ID-en til en post TE har tatt med igjen', () => {
      const uten1 = vederlag(foer, [tilbud('Stillas', 10000, p2)], { trekker: [p1] });
      const v = vederlagsvalg(u(uten1));
      egen(v, { beskrivelse: 'Riving', beloep: '5 000' });
      v.poster.push({ ...vederlagsvalg(u(foer)).poster[0]! });
      const naa = vederlag(uten1, [tilbud('Stillas', 10000, p2), tilbud('Riving', 60000, p1)]);
      const ny = oppdatertVederlagskrav(v, u(naa));
      expect(postene(ny)).toEqual([
        [p2, 'Stillas', '10 000'],
        [p1, 'Riving', '60 000'],
        [null, 'Riving', '5 000'],
      ]);
    });

    it('og beløpet i kravet kommer med når TE bare har skrevet beskrivelsen', () => {
      const v = vederlagsvalg(u(foer));
      egen(v, { beskrivelse: 'Pumping', form: null });
      const naa = vederlag(foer, [
        tilbud('Riving', 60000, p1),
        tilbud('Stillas', 10000, p2),
        tilbud('Pumping', 5000),
      ]);
      const ny = oppdatertVederlagskrav(v, u(naa)).poster;
      expect(ny.map((p) => [p.beskrivelse, p.form])).toEqual([
        ['Riving', 'tilbud'],
        ['Stillas', 'tilbud'],
        ['Pumping', 'tilbud'],
      ]);
      expect(ny[2]!.beloep).toBe(visKroner(5000));
    });

    it('og posten TE har skrevet, står når det neste kravet ikke har den (svaret på spørsmål 53)', () => {
      const { v, j, idene } = lagret(
        { beskrivelse: 'Riving', beloep: visKroner(60000) },
        { beskrivelse: 'Stillas', beloep: visKroner(10000) }
      );
      const etter = oppdatertVederlagskrav(v, u(j));
      const naa = vederlag(j, [tilbud('Stillas', 10000, idene[1])], { trekker: [idene[0]] });
      expect(postene(oppdatertVederlagskrav(etter, u(naa)))).toEqual([
        [idene[1], 'Stillas', '10 000'],
        [idene[0], 'Riving', '60 000'],
      ]);
      // Er hele kravet falt bort, følger den uendrede posten det nye kravet (OV-U144 punkt 3).
      const nytt = vederlag(trekk(j, 'vederlag'), [tilbud('Riving', 60000)]);
      expect(postene(oppdatertVederlagskrav(etter, u(nytt))).map((p) => p[1])).toEqual(['Riving']);
    });

    it('og en egen post med en annen beskrivelse eller PNS står ved siden av dem', () => {
      const { v, j, idene } = lagret({ beskrivelse: 'Riving', beloep: '60 000', pns: '02' });
      egen(v, { beskrivelse: 'Pumping', beloep: '60 000', pns: '02' });
      egen(v, { beskrivelse: 'Riving', beloep: '60 000', pns: '03' });
      expect(
        oppdatertVederlagskrav(v, u(j)).poster.map((p) => [p.id, p.beskrivelse, p.pns])
      ).toEqual([
        [idene[0], 'Riving', '02'],
        [null, 'Pumping', '02'],
        [null, 'Riving', '03'],
      ]);
    });

    it('og en post TE har lagt til ved siden av en lik i kravet, står når et annet krav blir gjeldende', () => {
      const v = vederlagsvalg(u(foer));
      egen(v, { beskrivelse: 'Riving', beloep: '60 000' });
      const naa = vederlag(foer, [tilbud('Riving', 60000, p1), tilbud('Stillas', 12000, p2)]);
      expect(postene(oppdatertVederlagskrav(v, u(naa)))).toEqual([
        [p1, 'Riving', '60 000'],
        [p2, 'Stillas', '12 000'],
        [null, 'Riving', '60 000'],
      ]);
    });
  });

  it('den særskilte vederlagsjusteringen følger det nye kravet når TE ikke har rørt den, og står ellers', () => {
    const med = vederlag(medGrunnlag, [tilbud('Riving', 60000), saerskilt(5000)]);
    const [riving, id] = idene(med);
    const naa = vederlag(med, [tilbud('Riving', 60000, riving), saerskilt(9000, { id, j: med })]);
    const v = vederlagsvalg(u(med));
    expect(postene(oppdatertVederlagskrav(v, u(naa)))[1]).toEqual([
      id,
      'Nedsatt produktivitet',
      '9 000',
    ]);
    v.poster[1]!.beloep = '7 000';
    expect(postene(oppdatertVederlagskrav(v, u(naa)))[1]![2]).toBe('7 000');
  });

  describe('varselvalget og datoen TE har fylt ut i posten, når kravet har fått en ny versjon (#3740)', () => {
    const med = vederlag(medGrunnlag, [tilbud('Riving', 60000), saerskilt(5000)]);
    const [riving, id] = idene(med);
    const naa = vederlag(med, [tilbud('Riving', 60000, riving), saerskilt(9000, { id, j: med })]);
    const valgt = { varsler: { '34.1.3': [DETTE_KRAVET] }, klarOver: '2026-09-28' };
    const paabegynt = () => {
      const v = vederlagsvalg(u(med));
      Object.assign(v.poster[1]!, valgt);
      return v;
    };

    it('står når brevet ikke er lagret (svaret på spørsmål 53)', () => {
      const v = paabegynt();
      expect(oppdatertVederlagskrav(v, u(naa)).poster[1]).toMatchObject({
        beloep: visKroner(9000),
        ...valgt,
      });
    });

    it('er tømt når brevet kan være lagret, for da bygger kravet på det (#3466)', () => {
      const v = paabegynt();
      const ny = oppdatertVederlagskrav(v, u(naa), [structuredClone(v)]);
      expect(ny.poster[1]).toMatchObject({ varsler: {}, klarOver: '' });
    });

    it('står når TE har rettet datoen etter brevet som kan være lagret (svaret på spørsmål 53)', () => {
      const v = paabegynt();
      const sendt = structuredClone(v);
      v.poster[1]!.klarOver = '2026-09-29';
      const ny = oppdatertVederlagskrav(v, u(naa), [sendt]);
      expect(ny.poster[1]).toMatchObject({ ...valgt, klarOver: '2026-09-29' });
    });

    it('står når TE har valgt det etter brevet som kan være lagret', () => {
      const ny = oppdatertVederlagskrav(paabegynt(), u(naa), [vederlagsvalg(u(med))]);
      expect(ny.poster[1]).toMatchObject(valgt);
    });
  });

  it('en post TE har tatt med igjen selv, er ikke en post TE har endret, og en post som står, står også etter neste krav (svaret 23.12 i #3342)', () => {
    const uten2 = vederlag(foer, [tilbud('Riving', 60000, p1)], { trekker: [p2] });
    const igjen = vederlagsvalg(u(uten2));
    igjen.poster.push({ ...vederlagsvalg(u(foer)).poster[1]! });
    const nestUten2 = vederlag(uten2, [tilbud('Riving', 70000, p1)]);
    expect(oppdatertVederlagskrav(igjen, u(nestUten2)).staar).toEqual([]);

    const v = vederlagsvalg(u(foer));
    v.poster[1]!.beloep = '12 000';
    const etterDetFoerste = oppdatertVederlagskrav(v, u(uten2));
    expect(oppdatertVederlagskrav(etterDetFoerste, u(nestUten2)).staar).toEqual([p2]);
  });

  it('den særskilte vederlagsjusteringen TE har endret, står når det nye kravet ikke har den (svaret 23.12 i #3342)', () => {
    const med = vederlag(medGrunnlag, [tilbud('Riving', 60000), saerskilt(5000)]);
    const [riving, id] = idene(med);
    const naa = vederlag(med, [tilbud('Riving', 60000, riving)], { trekker: [id] });
    const v = vederlagsvalg(u(med));
    v.poster[1]!.beloep = '7 000';
    expect(oppdatertVederlagskrav(v, u(naa)).staar).toEqual([id]);
  });

  it('sendes det samme kravet på nytt etter et trekk, står posten én gang i utkastet (OV-U144 punkt 3)', () => {
    const trukket = trekk(foer, 'vederlag');
    const naa = vederlag(trukket, [tilbud('Riving', 60000), tilbud('Stillas', 10000)]);
    for (const v of [
      vederlagsvalg(u(foer)),
      oppdatertVederlagskrav(vederlagsvalg(u(foer)), u(trukket)),
    ])
      expect(postene(oppdatertVederlagskrav(v, u(naa))).map((p) => p.slice(1))).toEqual([
        ['Riving', '60 000'],
        ['Stillas', '10 000'],
      ]);
  });

  it('er hele kravet trukket, kan utkastet sendes uten posten TE ville trekke (OV-U144 punkt 3)', () => {
    const v = vederlagsvalg(u(foer));
    v.poster[1]!.trukket = true;
    const naa = trekk(foer, 'vederlag');
    const ny = oppdatertVederlagskrav(v, u(naa));
    expect(postene(ny)).toEqual([[p1, 'Riving', '60 000']]);
    expect(() => sendes(naa, ny)).not.toThrow();
  });

  it('ville TE trekke den særskilte vederlagsjusteringen da hele kravet ble trukket, kan utkastet sendes', () => {
    const med = vederlag(medGrunnlag, [tilbud('Riving', 60000), saerskilt(5000)]);
    const v = vederlagsvalg(u(med));
    v.poster[1]!.trukket = true;
    const naa = trekk(med, 'vederlag');
    expect(() => sendes(naa, oppdatertVederlagskrav(v, u(naa)))).not.toThrow();
  });

  describe('ville TE trekke den særskilte vederlagsjusteringen fra et krav som er falt bort, følger utkastet det nye kravet', () => {
    const med = vederlag(medGrunnlag, [tilbud('Riving', 60000), saerskilt(5000)]);
    const trukket = trekk(med, 'vederlag');
    const naa = vederlag(trukket, [tilbud('Riving', 60000), saerskilt(7000, { j: trukket })]);
    const utkastet = () => {
      const v = vederlagsvalg(u(med));
      v.poster[1]!.trukket = true;
      return v;
    };
    it.each([
      ['når det åpnes først etter det nye kravet', () => utkastet()],
      ['når det er åpnet mellom', () => oppdatertVederlagskrav(utkastet(), u(trukket))],
    ])('%s', (_navn, v) => {
      const ny = oppdatertVederlagskrav(v(), u(naa));
      expect(ny.poster.map((p) => [p.saerskilt, p.trukket, p.beloep.replace(/\s/g, ' ')])).toEqual([
        [null, false, '60 000'],
        ['produktivitet', false, '7 000'],
      ]);
      expect(() => sendes(naa, ny)).not.toThrow();
    });
  });

  it('har utkastet bare den særskilte vederlagsjusteringen når kravet trekkes, får det ingen tom kravpost', () => {
    const med = vederlag(medGrunnlag, [saerskilt(5000)]);
    const naa = trekk(med, 'vederlag');
    const ny = oppdatertVederlagskrav(vederlagsvalg(u(med)), u(naa));
    expect(postene(ny)).toEqual([[idene(med)[0], 'Nedsatt produktivitet', '5 000']]);
    // Det trukne kravet er et varsel saken har, så totalentreprenøren velger (VS-U146 punkt 9).
    ny.poster[0]!.varsler = { '34.1.3': [DETTE_KRAVET] };
    expect(() => sendes(naa, ny)).not.toThrow();
  });

  it('ville TE trekke alle postene i utkastet da hele kravet ble trukket, står én tom post til det nye kravet kommer', () => {
    const v = vederlagsvalg(u(foer));
    for (const p of v.poster) p.trukket = true;
    const trukket = trekk(foer, 'vederlag');
    const mellom = oppdatertVederlagskrav(v, u(trukket));
    expect(postene(mellom)).toEqual([[null, '', '']]);
    const naa = vederlag(trukket, [tilbud('Rigg', 30000)]);
    for (const utkastet of [v, mellom])
      expect(postene(oppdatertVederlagskrav(utkastet, u(naa))).map((p) => p.slice(1))).toEqual([
        ['Rigg', '30 000'],
      ]);
  });

  it('det TE har endret før hele kravet ble trukket, står ved siden av postene i det nye kravet (svaret på spørsmål 53)', () => {
    const v = vederlagsvalg(u(foer));
    v.poster[0]!.beloep = '70 000';
    v.poster[1]!.trukket = true;
    const naa = vederlag(trekk(foer, 'vederlag'), [tilbud('Rigg', 30000)]);
    const ny = oppdatertVederlagskrav(v, u(naa));
    expect(postene(ny).map((p) => p.slice(1))).toEqual([
      ['Rigg', '30 000'],
      ['Riving', '70 000'],
    ]);
    expect(() => sendes(naa, ny)).not.toThrow();
  });

  it('er gjeldende krav det samme, er utkastet uendret', () => {
    const v = vederlagsvalg(u(foer));
    expect(oppdatertVederlagskrav(v, u(foer))).toBe(v);
  });
});

describe('det påbegynte fristkravet', () => {
  const foer = frist(medGrunnlag, [
    { navn: 'Tett bygg', dager: 10 },
    { navn: 'Ferdigstillelse', dager: 20 },
  ]);
  const [f1, f2] = innholdIFristen(u(foer).spor.frist.gjeldendeKrav!).frister.map((f) => f.id);
  const fristene = (v: ReturnType<typeof fristvalg>) =>
    v.frister.map((p) => [p.id, p.navn, p.dager]);

  it('en frist TE ikke har rørt, får dagene fra det nye kravet, og en ny frist kommer med', () => {
    const naa = frist(foer, [
      { id: f1, navn: 'Tett bygg', dager: 15 },
      { id: f2, navn: 'Ferdigstillelse', dager: 20 },
      { navn: 'Prøvedrift', dager: 5 },
    ]);
    const v = fristvalg(u(foer));
    v.begrunnelse = 'Min begrunnelse.';
    const ny = oppdatertFristkrav(v, u(naa));
    expect(fristene(ny).map((f) => f.slice(1))).toEqual([
      ['Tett bygg', '15'],
      ['Ferdigstillelse', '20'],
      ['Prøvedrift', '5'],
    ]);
    expect(ny.begrunnelse).toBe('Min begrunnelse.');
  });

  it('dagene TE har endret, står når det nye kravet har endret eller trukket fristen, og kravet kan sendes', () => {
    const v = fristvalg(u(foer));
    v.frister[0]!.dager = '12';
    v.frister[1]!.dager = '25';
    v.frister.push({ ...nyFristpost(), frist: 'annen', navn: 'Egen frist', dager: '3' });
    v.begrunnelse = 'Min begrunnelse.';
    const naa = frist(foer, [{ id: f1, navn: 'Tett bygg', dager: 15 }], { trekker: [f2] });
    const ny = oppdatertFristkrav(v, u(naa));
    expect(fristene(ny)).toEqual([
      [f1, 'Tett bygg', '12'],
      [f2, 'Ferdigstillelse', '25'],
      [null, 'Egen frist', '3'],
    ]);
    expect(ny.staar).toEqual([f2]);
    const sendt = u(skrevet(naa, 'TE', fristkravet(ny) as Parameters<typeof skrevet>[2]));
    expect(innholdIFristen(sendt.spor.frist.gjeldendeKrav!).frister.map((f) => f.dager)).toEqual([
      12, 25, 3,
    ]);
  });

  it('er hele kravet trukket, kan utkastet sendes uten fristen TE ville trekke, og et nytt krav gir hver frist én gang (OV-U144 punkt 3)', () => {
    const v = fristvalg(u(foer));
    v.frister[1]!.trukket = true;
    v.begrunnelse = 'Min begrunnelse.';
    const trukket = trekk(foer, 'frist');
    const ny = oppdatertFristkrav(v, u(trukket));
    expect(fristene(ny)).toEqual([[f1, 'Tett bygg', '10']]);
    expect(() =>
      skrevet(trukket, 'TE', fristkravet(ny) as Parameters<typeof skrevet>[2])
    ).not.toThrow();
    const naa = frist(trukket, [{ navn: 'Tett bygg', dager: 10 }]);
    expect(fristene(oppdatertFristkrav(ny, u(naa))).map((f) => f.slice(1))).toEqual([
      ['Tett bygg', '10'],
    ]);
  });

  it('er det første kravet påbegynt, forsvinner den tomme fristen skjemaet åpner med', () => {
    const naa = frist(medGrunnlag, [{ navn: 'Tett bygg', dager: 10 }]);
    const tomt = fristvalg(u(medGrunnlag));
    // Uten fristtabell velger skjemaet «annen» selv.
    tomt.frister[0]!.frist = 'annen';
    expect(fristene(oppdatertFristkrav(tomt, u(naa))).map((f) => f[1])).toEqual(['Tett bygg']);
  });

  it('en frist TE har lagt til selv, og som også er i det nye kravet, står én gang med dagene TE har skrevet', () => {
    const naa = frist(foer, [
      { id: f1, navn: 'Tett bygg', dager: 10 },
      { id: f2, navn: 'Ferdigstillelse', dager: 20 },
      { navn: 'Prøvedrift', dager: 5 },
    ]);
    const v = fristvalg(u(foer));
    v.frister.push({ ...nyFristpost(), frist: 'annen', navn: 'Prøvedrift', dager: '8' });
    v.begrunnelse = 'Min begrunnelse.';
    const ny = oppdatertFristkrav(v, u(naa));
    const f3 = innholdIFristen(u(naa).spor.frist.gjeldendeKrav!).frister[2]!.id;
    expect(fristene(ny)[2]).toEqual([f3, 'Prøvedrift', '8']);
    expect(ny.frister).toHaveLength(3);
  });

  it('er kravet lagret uten at TE fikk vite det, står fristen én gang med navnet TE har endret etterpå (#3466)', () => {
    const v = fristvalg(u(medGrunnlag));
    Object.assign(v.frister[0]!, { frist: 'annen', navn: 'Prøvedrift', dager: '8' });
    v.begrunnelse = 'Min begrunnelse.';
    const j = skrevet(medGrunnlag, 'TE', fristkravet(v) as Parameters<typeof skrevet>[2]);
    const sendt = structuredClone(v);
    v.frister[0]!.navn = 'Prøvedrift av anlegget';
    const id = innholdIFristen(u(j).spor.frist.gjeldendeKrav!).frister[0]!.id;
    expect(fristene(oppdatertFristkrav(v, u(j), [sendt]))).toEqual([
      [id, 'Prøvedrift av anlegget', '8'],
    ]);
  });
});
