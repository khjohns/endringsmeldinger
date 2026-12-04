/**
 * TEs påbegynte påberopelse lagres i nettleseren per bruker og prosjekt (svaret 2A i #1450,
 * punkt 1, 3 og 5 i #1508). Utkastet er ingen sak (KT-U11).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fjernUtkast, lagreUtkast, lesUtkast } from '#lib/components/varden/utkastet.ts';
import type { Utfylling } from '#lib/components/varden/nysak.ts';

afterEach(() => localStorage.clear());

const utkast: Utfylling = {
  forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
  tittel: 'Teglforblending på fasaden',
  beskrivelse: 'Byggherren påla teglforblending.',
  dato: '2026-09-15',
  endringsordre: '',
  vedlegg: [],
};

describe('utkastet til påberopelsen i nettleseren (#1508)', () => {
  it('lagres på maskinen, så det hentes tilbake når skjemaet åpnes igjen', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    expect(lesUtkast('bruker-a', 'p1')).toEqual(utkast);
  });

  it('vises ikke for en annen bruker på samme maskin eller i et annet prosjekt (punkt 2 og 5)', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    expect(lesUtkast('bruker-b', 'p1')).toBeNull();
    expect(lesUtkast('bruker-a', 'p2')).toBeNull();
  });

  it('uten innlogget bruker lagres og leses ingenting', () => {
    lagreUtkast(undefined, 'p1', utkast);
    expect(localStorage.length).toBe(0);
    expect(lesUtkast(undefined, 'p1')).toBeNull();
  });

  it('fjernes når påberopelsen er sendt eller utkastet forkastes (punkt 3)', () => {
    lagreUtkast('bruker-a', 'p1', utkast);
    lagreUtkast('bruker-b', 'p1', utkast);
    fjernUtkast('bruker-a', 'p1');
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    expect(lesUtkast('bruker-b', 'p1')).toEqual(utkast);
  });

  it('et utkast med et forhold skjemaet ikke kjenner, eller som ikke kan leses, åpnes ikke', () => {
    lagreUtkast('bruker-a', 'p1', { ...utkast, forhold: { gruppe: 'X', kode: 'FINNES_IKKE' } });
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
    localStorage.setItem('nysak:utkast:bruker-a:p1', '{');
    expect(lesUtkast('bruker-a', 'p1')).toBeNull();
  });
});
