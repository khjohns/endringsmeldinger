/**
 * Utkastene lagret i nettleseren. Forventningene er de fem resultatene i #3465 og invarianten om
 * utkast i CLAUDE.md: fail-closed når brukeren, prosjektet eller siden er ukjent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  foelgInnlogget,
  merkInnlogget,
  merkUtlogget,
  UTKASTFORMAT,
  utkastlager,
} from '../lagredeutkast';

interface Utkast {
  id: string;
  valg: { tekst: string };
}
const x = (id: string, tekst: string): Utkast => ({ id, valg: { tekst } });
const HER = ['bruker-a', 'p1', 'sak-1', 'TE'] as const;
type Sted = Parameters<typeof utkastlager>;
/** Lageret på en side der brukeren er logget inn. */
function lager(...sted: Sted) {
  merkInnlogget(sted[0]!);
  return utkastlager<Utkast>(...sted)!;
}
/** Hendelsen de andre fanene får når nøkkelen `n` er endret. */
const melde = (n: string) =>
  dispatchEvent(new StorageEvent('storage', { key: n, newValue: localStorage.getItem(n) }));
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

const noekkelen = () => Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;

it('har en annen bruker logget inn i en ny fane, lagres ikke det som skrives i den gamle', () => {
  const gammel = lager(...HER);
  gammel.lagre([x('1', 'Riving')]);
  merkInnlogget('bruker-b');
  gammel.lagre([x('1', 'Skrevet av bruker B'), x('2', 'Skrevet av bruker B')]);
  expect(gammel.les()).toEqual([]);
  expect(lest(...HER)).toEqual([x('1', 'Riving')]);
});

describe('to faner', () => {
  it('får det som er skrevet eller fjernet i den andre, så ingen tekst skrives over', () => {
    const [en, to] = [lager(...HER), lager(...HER)];
    en.lagre([x('1', 'Riving')]);
    to.les();
    const naar = vi.fn();
    const slutt = to.foelg(naar);
    en.lagre([x('1', 'Riving av vegg')]);
    const n = noekkelen();
    melde(n);
    expect(naar).toHaveBeenLastCalledWith('1', x('1', 'Riving av vegg'), null);
    en.lagre([]);
    melde(n);
    expect(naar).toHaveBeenLastCalledWith('1', null, null);
    slutt();
    melde(n);
    expect(naar).toHaveBeenCalledTimes(2);
  });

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

it('en endring fra en annen fane som ikke er tatt inn, står når et annet utkast lagres', () => {
  lager(...HER).lagre([x('1', 'Riving'), x('2', 'Stillas')]);
  const [en, to] = [lager(...HER), lager(...HER)];
  en.les();
  to.les();
  const slutt = en.foelg(() => false);
  to.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
  const noekkel = Object.keys(localStorage).find((n) => n.endsWith(':1'))!;
  melde(noekkel);
  expect(en.nyere('1')).toEqual(x('1', 'Riving av vegg'));
  expect(en.nyere('2')).toBeNull();
  en.lagre([x('1', 'Riving'), x('2', 'Stillas i fire uker')]);
  expect(lest(...HER)).toEqual(
    expect.arrayContaining([x('1', 'Riving av vegg'), x('2', 'Stillas i fire uker')])
  );
  slutt();
});

it('etter utloggingen leses og lagres ingenting, og utkastene står til neste innlogging', () => {
  const l = lager(...HER);
  l.lagre([x('1', 'Riving')]);
  merkUtlogget();
  l.lagre([x('1', 'Riving av vegg')]);
  expect(l.les()).toEqual([]);
  expect(lest(...HER)).toEqual([x('1', 'Riving')]);
});

it('uten tilgang til lagringen virker skjemaet som før', () => {
  const l = lager(...HER);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  expect(() => l.lagre([x('1', 'Riving')])).not.toThrow();
  expect(l.les()).toEqual([]);
});

it('fanen til brukeren får beskjed når brukeren logger ut eller en annen logger inn, og bare da', () => {
  const annen = vi.fn();
  const slutt = foelgInnlogget('bruker-a', annen);
  const loggInn = (bruker: string) => {
    merkInnlogget(bruker);
    melde('sak:innlogget');
  };
  loggInn('bruker-a');
  melde('sak:utkast:x');
  expect(annen).not.toHaveBeenCalled();
  loggInn('bruker-b');
  expect(annen).toHaveBeenCalledOnce();
  merkUtlogget();
  melde('sak:innlogget');
  expect(annen).toHaveBeenCalledTimes(2);
  slutt();
  loggInn('bruker-c');
  expect(annen).toHaveBeenCalledTimes(2);
});
