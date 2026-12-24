/**
 * TEs påbegynte påberopelse lagres i nettleseren per bruker og prosjekt (svaret 2A i #1450,
 * punkt 1, 3 og 5 i #1508). Utkastet er ingen sak (KT-U11).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { merkInnlogget, merkUtlogget } from '#lib/components/varden/lagredeutkast.ts';
import { nySakUtkast, type LagretUtkast } from '#lib/components/varden/utkastet.ts';
import type { Utfylling } from '#lib/components/varden/nysak.ts';

type Bruker = string | undefined;
const lesUtkast = (bruker: Bruker, prosjekt: string) => {
  const lest = nySakUtkast(bruker, prosjekt).les();
  return lest?.forstaatt ? lest.utkast : null;
};
/** Skjemaet leser utkastet før det lagrer. */
function lagreUtkast(bruker: Bruker, prosjekt: string, x: LagretUtkast) {
  const utkastet = nySakUtkast(bruker, prosjekt);
  utkastet.les();
  utkastet.lagre(x);
}
function fjernUtkast(bruker: Bruker, prosjekt: string) {
  const utkastet = nySakUtkast(bruker, prosjekt);
  utkastet.les();
  utkastet.fjern();
}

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
    const naar = vi.fn();
    const slutt = annenFane.foelg(naar);
    const key = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
    dispatchEvent(new StorageEvent('storage', { key }));
    expect(naar).not.toHaveBeenCalled();
    fjernUtkast('bruker-a', 'p1');
    dispatchEvent(new StorageEvent('storage', { key }));
    expect(naar).toHaveBeenCalledOnce();
    annenFane.lagre({ ...utkast, utfylling: { ...utfylling, tittel: 'Teglforblending' } });
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    slutt?.();
  });

  it('skrives ikke over av et annet skjema som er åpent i en annen fane', () => {
    const [en, to] = [nySakUtkast('bruker-a', 'p1'), nySakUtkast('bruker-a', 'p1')];
    en.les();
    to.les();
    en.lagre(utkast);
    to.lagre({ ...utkast, sakId: 'sak-2' });
    to.fjern();
    expect(lesUtkast('bruker-a', 'p1')).toEqual(utkast);
  });

  it('fjernes når påberopelsen er sendt eller utkastet forkastes (punkt 3)', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    merkInnlogget('bruker-b');
    lagreUtkast('bruker-b', 'p1', utkast);
    merkInnlogget('bruker-a');
    fjernUtkast('bruker-a', 'p1');
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    merkInnlogget('bruker-b');
    expect(lesUtkast('bruker-b', 'p1')).toEqual(utkast);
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
    const utenForhold = { ...lagret.utkast, utkast: { ...utkast, utfylling: {} } };
    localStorage.setItem(noekkel, JSON.stringify({ ...lagret, utkast: utenForhold }));
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    localStorage.setItem(noekkel, '{');
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
  });

  // Kilde: #1678 og svaret 24.12 i #3465: utkastet følger personen, og står når brukeren logger ut.
  it('brevet som er sendt uten kjent utfall, vises bare for den som sendte det, og ikke etter utlogging', () => {
    const sendt = { ...utkast, forsok: { sakId: 'sak-1', utkast: utfylling } as never };
    lagreUtkast('bruker-a', 'p1', sendt);
    expect(lesUtkast('bruker-a', 'p2')).toBeNull();
    expect(lesUtkast(undefined, 'p1')).toBeNull();
    merkUtlogget();
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    merkInnlogget('bruker-b');
    expect(lesUtkast('bruker-b', 'p1')).toBeNull();
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    merkInnlogget('bruker-a');
    expect(lesUtkast('bruker-a', 'p1')).toEqual(sendt);
  });
});
