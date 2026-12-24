/**
 * Utkastene lagret i nettleseren. Forventningene er de fem resultatene i #3465 og invarianten om
 * utkast i CLAUDE.md: fail-closed når brukeren, prosjektet eller siden er ukjent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UTKASTFORMAT, utkastlager } from '../lagredeutkast';

interface Utkast {
  id: string;
  valg: { tekst: string };
}
const x = (id: string, tekst: string): Utkast => ({ id, valg: { tekst } });
const HER = ['bruker-a', 'p1', 'sak-1', 'TE'] as const;
type Sted = Parameters<typeof utkastlager>;
const lager = (...sted: Sted) => utkastlager<Utkast>(...sted)!;
const lest = (...sted: Sted) =>
  lager(...sted)
    .les()
    .map((l) => (l.forstaatt ? l.utkast : l));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('utkastene står etter en ny lasting, det sist endrede først', () => {
  const klokka = vi.spyOn(Date, 'now');
  const l = lager(...HER);
  klokka.mockReturnValue(1);
  l.lagre([x('1', 'Riving'), x('2', 'Stillas')]);
  klokka.mockReturnValue(2);
  l.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
  expect(lest(...HER)).toEqual([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
});

it('et utkast som er sendt eller forkastet, er borte, og de andre står', () => {
  lager(...HER).lagre([x('1', 'Riving'), x('2', 'Stillas')]);
  const etterLasting = lager(...HER);
  etterLasting.les();
  etterLasting.lagre([x('2', 'Stillas')]);
  expect(lest(...HER)).toEqual([x('2', 'Stillas')]);
});

describe('et utkast er skjermet', () => {
  it.each<[string, Sted]>([
    ['en annen bruker', ['bruker-b', 'p1', 'sak-1', 'TE']],
    ['et annet prosjekt', ['bruker-a', 'p2', 'sak-1', 'TE']],
    ['en annen sak', ['bruker-a', 'p1', 'sak-2', 'TE']],
    ['den andre kontraktssiden', ['bruker-a', 'p1', 'sak-1', 'BH']],
    ['en bruker med en ID som begynner likt', ['bruker-a:p1', 'sak-1', 'TE', 'TE']],
  ])('%s ser det ikke og sletter det ikke', (_hvem, sted) => {
    lager(...HER).lagre([x('1', 'Riving')]);
    expect(lest(...sted)).toEqual([]);
    lager(...sted).lagre([]);
    expect(lest(...HER)).toEqual([x('1', 'Riving')]);
  });

  it.each<[string, Sted]>([
    ['brukeren', [undefined, 'p1', 'sak-1', 'TE']],
    ['prosjektet', ['bruker-a', '', 'sak-1', 'TE']],
    ['saken', ['bruker-a', 'p1', '', 'TE']],
    ['kontraktssiden', ['bruker-a', 'p1', 'sak-1', null]],
  ])('uten %s finnes det ikke noe lager', (_hva, sted) => {
    expect(utkastlager(...sted)).toBeNull();
  });
});

describe('et utkast løsningen ikke forstår', () => {
  const noekkelen = () => localStorage.key(0)!;
  function fraFormat(format: number) {
    lager(...HER).lagre([x('1', 'Riving')]);
    const lagret = JSON.parse(localStorage.getItem(noekkelen())!);
    localStorage.setItem(noekkelen(), JSON.stringify({ ...lagret, format }));
  }

  it('fra en annen form brukes ikke, men teksten finnes til parten fjerner det', () => {
    fraFormat(UTKASTFORMAT + 1);
    const l = lager(...HER);
    expect(l.les()).toEqual([{ forstaatt: false, id: '1', utkast: x('1', 'Riving') }]);
    l.lagre([x('2', 'Stillas')]);
    expect(l.les()).toHaveLength(2);
    l.fjern('1');
    expect(lest(...HER)).toEqual([x('2', 'Stillas')]);
  });

  it('som ikke lar seg lese, hindrer ikke de andre', () => {
    lager(...HER).lagre([x('1', 'Riving'), x('2', 'Stillas')]);
    localStorage.setItem(noekkelen(), '{"format":1,');
    expect(lest(...HER)).toHaveLength(1);
  });
});

describe('to faner', () => {
  it('skriver ikke over utkastene til hverandre', () => {
    const [en, to] = [lager(...HER), lager(...HER)];
    en.lagre([x('1', 'Riving')]);
    to.lagre([x('2', 'Stillas')]);
    en.lagre([x('1', 'Riving av vegg')]);
    expect(lest(...HER)).toHaveLength(2);
  });

  it('et utkast som er sendt i den ene, kommer ikke tilbake når det endres i den andre', () => {
    lager(...HER).lagre([x('1', 'Riving')]);
    const [en, to] = [lager(...HER), lager(...HER)];
    en.les();
    to.les();
    en.lagre([]);
    to.lagre([x('1', 'Riving av vegg')]);
    expect(lest(...HER)).toEqual([]);
  });
});

it('uten tilgang til lagringen virker skjemaet som før', () => {
  const l = lager(...HER);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  expect(() => l.lagre([x('1', 'Riving')])).not.toThrow();
  expect(l.les()).toEqual([]);
});
