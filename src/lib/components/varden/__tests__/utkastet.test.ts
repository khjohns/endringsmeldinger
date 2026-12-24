/**
 * TEs påbegynte påberopelse lagres i nettleseren per bruker og prosjekt (svaret 2A i #1450,
 * punkt 1, 3 og 5 i #1508). Utkastet er ingen sak (KT-U11).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { merkInnlogget } from '#lib/components/varden/lagredeutkast.ts';
import {
  handlingensIder,
  nySakUtkast,
  type LagretUtkast,
} from '#lib/components/varden/utkastet.ts';
import type { Utfylling } from '#lib/components/varden/nysak.ts';

type Bruker = string | undefined;
const lesUtkast = (bruker: Bruker, prosjekt: string) => nySakUtkast(bruker, prosjekt).les();
const lagreUtkast = (bruker: Bruker, prosjekt: string, x: LagretUtkast) =>
  nySakUtkast(bruker, prosjekt).lagre(x);
const fjernUtkast = (bruker: Bruker, prosjekt: string) =>
  nySakUtkast(bruker, prosjekt).fjern('sak-1');

beforeEach(() => merkInnlogget('bruker-a'));
afterEach(() => localStorage.clear());

const utfylling: Utfylling = {
  forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
  tittel: 'Teglforblending på fasaden',
  beskrivelse: 'Byggherren påla teglforblending.',
  dato: '2026-09-15',
  endringsordre: '',
  vedlegg: [],
};
// ID-ene står med utkastet, så et nytt forsøk fra en ny fane sender de samme (#418, #1526).
const utkast = { sakId: 'sak-1', kommandoId: 'kommando-1', utfylling };

describe('utkastet til påberopelsen i nettleseren (#1508)', () => {
  it('lagres på maskinen, så det hentes tilbake når skjemaet åpnes igjen', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    expect(lesUtkast('bruker-a', 'p1')).toEqual(utkast);
  });

  it('vises ikke for en annen bruker på samme maskin eller i et annet prosjekt (punkt 2 og 5)', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    merkInnlogget('bruker-b');
    expect(lesUtkast('bruker-b', 'p1')).toBeNull();
    merkInnlogget('bruker-a');
    expect(lesUtkast('bruker-a', 'p2')).toBeNull();
  });

  it('uten innlogget bruker lagres og leses ingenting', () => {
    lagreUtkast(undefined, 'p1', utkast);
    expect(localStorage.length).toBe(1);
    expect(lesUtkast(undefined, 'p1')).toBeNull();
  });

  it('kommer ikke tilbake fra et skjema som er åpent i en annen fane når påberopelsen er sendt', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    const annenFane = nySakUtkast('bruker-a', 'p1');
    annenFane.les();
    const erBorte = vi.fn();
    const slutt = annenFane.naarDetErBorte('sak-1', erBorte);
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    dispatchEvent(new StorageEvent('storage', { key, newValue: localStorage.getItem(key) }));
    expect(erBorte).not.toHaveBeenCalled();
    fjernUtkast('bruker-a', 'p1');
    annenFane.lagre({ ...utkast, utfylling: { ...utfylling, tittel: 'Teglforblending' } });
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    dispatchEvent(new StorageEvent('storage', { key, newValue: null }));
    expect(erBorte).toHaveBeenCalledOnce();
    slutt?.();
  });

  it('står når en annen fane sender eller forkaster påberopelsen i en annen sak', async () => {
    const [en, to] = [nySakUtkast('bruker-a', 'p1'), nySakUtkast('bruker-a', 'p1')];
    const denAndre = { ...utkast, sakId: 'sak-2' };
    en.lagre(utkast);
    to.lagre(denAndre);
    en.fjern('sak-1');
    expect(lesUtkast('bruker-a', 'p1')).toEqual(denAndre);

    en.lagre({ ...utkast, kommandoId: 'kommando-2' });
    const erBorte = vi.fn();
    const slutt = to.naarDetErBorte('sak-2', erBorte);
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    const oldValue = localStorage.getItem(key);
    en.fjern('sak-1');
    dispatchEvent(new StorageEvent('storage', { key, oldValue, newValue: null }));
    await Promise.resolve();
    expect(erBorte).not.toHaveBeenCalled();
    expect(lesUtkast('bruker-a', 'p1')).toEqual(denAndre);
    slutt?.();
  });

  it('fjernes når påberopelsen er sendt eller utkastet forkastes (punkt 3)', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    merkInnlogget('bruker-b');
    lagreUtkast('bruker-b', 'p1', utkast);
    fjernUtkast('bruker-a', 'p1');
    expect(lesUtkast('bruker-b', 'p1')).toEqual(utkast);
    merkInnlogget('bruker-a');
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
  });

  it('et utkast med et forhold skjemaet ikke kjenner, i en eldre form eller som ikke kan leses, åpnes ikke', () => {
    lagreUtkast('bruker-a', 'p1', {
      ...utkast,
      utfylling: { ...utfylling, forhold: { gruppe: 'X', kode: 'FINNES_IKKE' } },
    });
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    lagreUtkast('bruker-a', 'p1', utkast);
    expect(lesUtkast('bruker-a', 'p1')).toEqual(utkast);
    const noekkel = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    const lagret = JSON.parse(localStorage.getItem(noekkel)!);
    localStorage.setItem(noekkel, JSON.stringify({ ...lagret, format: 0 }));
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    localStorage.setItem(noekkel, '{');
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
  });

  it('et nytt forsøk fra en ny fane etter et usikkert utfall sender utkastets ID-er, så det ikke blir to saker (#418, #1526)', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    const nye = () => ({ sakId: 'ny-sak', kommandoId: 'ny-kommando' });
    // Fanen med den ventende opprettelsen er lukket, så bare utkastet står.
    expect(handlingensIder(null, lesUtkast('bruker-a', 'p1'), nye)).toEqual({
      sakId: 'sak-1',
      kommandoId: 'kommando-1',
    });
    const ventende = { sakId: 'sak-2', kommandoId: 'kommando-2', utkast: null };
    expect(handlingensIder(ventende, lesUtkast('bruker-a', 'p1'), nye)).toEqual({
      sakId: 'sak-2',
      kommandoId: 'kommando-2',
    });
    expect(handlingensIder(null, null, nye)).toEqual(nye());
  });
});
