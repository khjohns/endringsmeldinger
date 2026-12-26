/** Brevene svaret til godkjenning gjelder (U-6 og U-23 i BF-56). */
import { describe, expect, it } from 'vitest';
import {
  medGrunnlag,
  medVederlag,
  medVederlagsvarsel,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { varsleneISporet } from '#kjerne/utledning/visning.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { brevvalget } from '../brevene.ts';

const utled = (journal: Journalrad[]) => utledJournal(journal, KJERNE);
const kravet = (journal: Journalrad[]) => utled(journal).spor.vederlag.gjeldendeKrav!.id;
/** Totalentreprenøren endrer beløpet i kravet, eller sender det første gang. */
function nyVersjon(journal: Journalrad[], beloep: number) {
  const { gjeldendeKrav } = utled(journal).spor.vederlag;
  const post = gjeldendeKrav && { id: kravposterI(gjeldendeKrav)[0]!.id };
  return skrevet(journal, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ ...post, beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep }],
    },
    utdypning: 'Tilbudet er endret.',
  });
}
/** Brevene svaret gjelder i journalen, med versjonen brevet ble skrevet i. */
const svarerPaa = (journal: Journalrad[], svar: object) =>
  brevvalget(utled(journal), { svar: [svar] }).svarerPaa.map(({ brev, hva }) => [
    hva,
    journal.find((r) => r.event_id === brev.id)!.versjon,
  ]);

describe('brevet svaret gjelder', () => {
  it('er kravet svaret ble skrevet til, også når det er kommet en ny versjon', () => {
    const svar = { spor: 'vederlag', gjelder: kravet(medVederlag) };
    expect(svarerPaa(medVederlag, svar)).toEqual([['kravet', 3]]);
    expect(svarerPaa(nyVersjon(medVederlag, 300000), svar)).toEqual([['kravet', 3]]);
  });

  it('er den nye versjonen når svaret ble skrevet til den', () => {
    const journal = nyVersjon(medVederlag, 300000);
    expect(svarerPaa(journal, { spor: 'vederlag', gjelder: kravet(journal) })).toEqual([
      ['kravet', 4],
    ]);
  });

  it('er påberopelsen for et svar på forholdet', () => {
    const gjelder = utled(medGrunnlag).spor.forhold.gjeldendeKrav!.id;
    expect(svarerPaa(medVederlag, { spor: 'forhold', gjelder })).toEqual([['paaberopelsen', 2]]);
  });

  it('er varselet for et svar på et varsel uten krav, også når kravet kommer etterpå', () => {
    const [varselet] = varsleneISporet(utled(medVederlagsvarsel), 'vederlag');
    const svar = { spor: 'vederlag', gjelder: varselet!.id };
    expect(svarerPaa(medVederlagsvarsel, svar)).toEqual([['varselet', 3]]);
    expect(svarerPaa(nyVersjon(medVederlagsvarsel, 300000), svar)).toEqual([['varselet', 3]]);
  });

  it('er versjonen av kravet med varselet når svaret bare gjelder varselet i den', () => {
    const svar = { spor: 'vederlag', gjelder: kravet(medVederlag), bare_varselet: true };
    expect(svarerPaa(nyVersjon(medVederlag, 300000), svar)).toEqual([['varselet', 3]]);
  });
});
