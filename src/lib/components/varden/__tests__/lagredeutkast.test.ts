/**
 * Utkastene lagret i nettleseren. Forventningene er de fem resultatene i #3465 og invarianten om
 * utkast i CLAUDE.md: fail-closed når brukeren, prosjektet eller siden er ukjent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  annenErInnlogget,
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

it.each([
  { dokument: null, dato: '', forstaatt: true },
  { dokument: 'epost', dato: '', forstaatt: false },
  { dokument: null, dato: '2026-09-28', forstaatt: false },
])(
  'et eldre svar med dokument $dokument og dato «$dato» kan fortsettes = $forstaatt (GR-U47)',
  ({ dokument, dato, forstaatt }) => {
    const sted = ['bruker-a', 'p1', 'sak-1', 'BH'] as const;
    const utkast = {
      id: '1',
      valg: {
        tekst: 'Forbehold',
        svaretUtenfor: {
          paaberopelse: 'K1',
          aapen: true,
          dokument,
          dokumenttype: null,
          dato,
          identifikasjon: '',
        },
      },
    };
    lager(...sted).lagre([utkast]);
    const etterLasting = lager(...sted);
    expect(etterLasting.les()[0]).toMatchObject({ forstaatt, utkast });
    if (!forstaatt) {
      etterLasting.lagre([]);
      expect(lager(...sted).les()[0]).toMatchObject({ forstaatt: false, utkast });
    }
  }
);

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

  it('utkast fra før varselradene fikk punkt 33.4 kan fortsatt åpnes (#3638)', () => {
    fraFormat(7);
    expect(lest(...HER)).toEqual([x('1', 'Riving')]);
  });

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
    const les = lager(...HER).les();
    expect(les.filter((l) => l.forstaatt)).toHaveLength(1);
    expect(les.filter((l) => !l.forstaatt)).toHaveLength(1);
  });
});

it('en annen bruker er innlogget når noen andre har logget inn i en annen fane, og bare da', () => {
  merkInnlogget('bruker-a');
  expect(annenErInnlogget()).toBe(false);
  localStorage.setItem('sak:innlogget', 'bruker-b');
  expect(annenErInnlogget()).toBe(true);
  merkInnlogget('bruker-b');
  expect(annenErInnlogget()).toBe(false);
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

describe('er et utkast i saken endret i en annen fane', () => {
  /** To faner med de samme utkastene, der `to` ikke har det siste. */
  function toFaner() {
    lager(...HER).lagre([x('1', 'Riving'), x('2', 'Stillas')]);
    const [en, to] = [lager(...HER), lager(...HER)];
    en.les();
    to.les();
    return { en, to };
  }

  it('skriver ikke denne fanen noe i saken, heller ikke de andre utkastene', () => {
    const { en, to } = toFaner();
    en.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
    to.lagre([x('1', 'Riving'), x('2', 'Stillas i fire uker'), x('3', 'Tetting')]);
    to.lagre([]);
    to.fjern('1');
    expect(lest(...HER)).toHaveLength(2);
    expect(lest(...HER)).toEqual(
      expect.arrayContaining([x('1', 'Riving av vegg'), x('2', 'Stillas')])
    );
  });

  it('fjerner denne fanen utkastet den sendte, når det ikke er endret', () => {
    const { en, to } = toFaner();
    en.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
    to.lagre([x('1', 'Riving'), x('2', 'Stillas')]);
    to.fjern('2');
    expect(lest(...HER)).toEqual([x('1', 'Riving av vegg')]);
  });

  it('kommer ikke et utkast som er sendt eller forkastet der, tilbake herfra', () => {
    const { en, to } = toFaner();
    en.fjern('1');
    to.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
    expect(lest(...HER)).toEqual([x('2', 'Stillas')]);
  });

  it('gjelder det også et nytt utkast der', () => {
    const { en, to } = toFaner();
    en.lagre([x('1', 'Riving'), x('2', 'Stillas'), x('3', 'Tetting')]);
    to.lagre([]);
    expect(lest(...HER)).toHaveLength(3);
  });

  it('lagrer denne fanen igjen når utkastene er lest på nytt', () => {
    const { en, to } = toFaner();
    en.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
    to.lagre([]);
    to.les();
    to.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas i fire uker')]);
    expect(lest(...HER)).toContainEqual(x('2', 'Stillas i fire uker'));
  });

  it('får fanen beskjed én gang, men ikke om en annen sak', () => {
    const { en, to } = toFaner();
    const naar = vi.fn();
    const slutt = to.foelg(naar);
    const annenSak = lager('bruker-a', 'p1', 'sak-2', 'TE');
    annenSak.lagre([x('9', 'En annen sak')]);
    Object.keys(localStorage).forEach(melde);
    expect(naar).not.toHaveBeenCalled();
    en.lagre([x('1', 'Riving av vegg'), x('2', 'Stillas')]);
    Object.keys(localStorage).forEach(melde);
    en.fjern('1');
    Object.keys(localStorage).forEach(melde);
    expect(naar).toHaveBeenCalledOnce();
    slutt();
  });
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
