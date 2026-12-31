/**
 * Innsigelsen etter § 34.4 i brevet er at totalentreprenøren ikke varslet før arbeidet ble igangsatt,
 * enten varselet er registrert eller ikke (LV-U109), og visningen og aksepten sier det samme
 * (MM-U50, #2863). Saken bygges med prefikset `krav_irreg`. P1 legges til som
 * regningsarbeid i et brev sendt 21.09, og kravet fra løsningen har P1 med regningsarbeid. Med et
 * krav sendt 20.09 der P1 viser til varselet V etter § 34.3.3, har løsningen ikke registrert noe
 * varsel for P1 etter § 34.4 (OV-U120 vilkår 3). Uten det kravet er brevet 21.09 varselet for P1.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { dagklokke } from '#kjerne/tester/testmiljoe.ts';
import { utledJournal } from '#kjerne/sakstyper/register.ts';
import { dokumenterI } from '#kjerne/format/leser.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { paaberopteVarsler } from '#lib/components/varden/lesing.ts';
import { STILLING } from '#lib/components/varden/tekster/handlingene.ts';
import { SKJEMA } from '../tekster';
import { svarISkjemaet } from '../innsigelser';

const medP1 = (oppgjoersform: string, ekstra: Record<string, unknown> = {}): Handling => ({
  handling: 'krav',
  spor: 'vederlag',
  kravposter: [{ post: 'P1', oppgjoersform, ...ekstra }],
});

/** Byggherrens første svar på kravet, som gjør gjeldende innsigelsen mot varselet for P1. */
const innsigelsen: Handling = {
  handling: 'brev',
  svar: [
    { spor: 'vederlag', kravposter: [{ post: 'P1', aksepterer: true, varslet_i_tide: false }] },
  ],
};

/** Et nytt svar uten innsigelse (VS-U178). */
const utenInnsigelse: Handling = {
  handling: 'revisjon',
  spor: 'vederlag',
  kravposter: [{ post: 'P1', aksepterer: true, varslet_i_tide: true }],
};

const IKKE_VARSLET = 'totalentreprenøren ikke varslet før arbeidet ble igangsatt';

/** Saken etter stegene, med hver sak etter et steg som sendes. */
async function saken(utenVarsel: boolean, etter: Handling[]): Promise<Utledning[]> {
  const bane = minnebane();
  const varselet: Handling = {
    handling: 'varsel',
    spor: 'vederlag',
    hjemmel: '34.3.3',
    sendt: '2026-09-19',
    navn: 'V',
  };
  const k = await kjoer(
    { id: 'innsigelsesordene', rader: [], start: 'krav_irreg', steg: [varselet], kontroller: [] },
    bane,
    { valg: { klokke: dagklokke() } }
  );
  const steg = [
    ...(utenVarsel
      ? [{ ...medP1('enhetspriser', { justert: true, varsel: 'V' }), sendt: '2026-09-20' }]
      : []),
    { ...medP1('regningsarbeid'), sendt: '2026-09-21' },
    medP1('regningsarbeid'),
    ...etter,
  ];
  const sakene: Utledning[] = [];
  for (const h of steg) {
    const utfall = await k.send(h);
    expect(utfall?.godtatt ? null : utfall?.avvisning, 'steget er godtatt').toBeNull();
    sakene.push(utledJournal(await bane.journal(), KJERNE));
  }
  return sakene;
}

const brevteksten = (u: Utledning, dokument: string) =>
  ([...dokumenterI(u.journal)].find((d) => d.id === dokument)?.brevtekst ?? [])
    .map((a) => a.laast)
    .join(' ')
    .replaceAll(' ', ' ');

describe.each([
  { tilfellet: 'uten registrert varsel for P1', utenVarsel: true },
  { tilfellet: 'med brevet 21.09 som varselet for P1', utenVarsel: false },
])('innsigelsen etter § 34.4 $tilfellet (LV-U109)', ({ utenVarsel }) => {
  it('aksepten gjengir innsigelsen i brevet', async () => {
    const sakene = await saken(utenVarsel, [innsigelsen]);
    const etter = sakene.at(-1)!;
    const svaret = etter.spor.vederlag.gjeldendeSvar!;
    expect(brevteksten(etter, svaret.dokument)).toContain(
      `Byggherren gjør gjeldende at ${IKKE_VARSLET}.`
    );
    // Aksepten (`Sporlesing.svelte`).
    const paaberopt = paaberopteVarsler(svaret);
    expect(paaberopt).toEqual([{ hjemmel: '34.4', mener: 'for_sent' }]);
    expect(
      STILLING.omfatter('34.4', 'vederlag', paaberopt[0]!.mener).replaceAll(' ', ' ')
    ).toContain(`at ${IKKE_VARSLET} (punkt 34.4).`);
  });

  it('svaret uten innsigelse endrer ikke brevet med innsigelsen eller visningen av det (VS-U178, MM-U50)', async () => {
    const sakene = await saken(utenVarsel, [innsigelsen, utenInnsigelse]);
    const [medInnsigelsen, etter] = sakene.slice(-2) as [Utledning, Utledning];
    const iBrevet = medInnsigelsen.spor.vederlag.gjeldendeSvar!.dokument;
    const nytt = etter.spor.vederlag.gjeldendeSvar!.dokument;
    expect(brevteksten(etter, nytt)).toMatch(/Byggherren har ingen innsigelse mot varselet/);
    expect(brevteksten(etter, nytt)).not.toMatch(/gir opp|kom i tide|frafall/);
    expect(brevteksten(etter, iBrevet)).toBe(brevteksten(medInnsigelsen, iBrevet));
    const tidligere = svarISkjemaet(etter).filter((x) => x.standpunkt.hjemmel === '34.4');
    expect(tidligere.map((x) => x.dokument)).toEqual([iBrevet, nytt]);
    expect(SKJEMA.tidligereSvar(tidligere[0]!)).toMatch(
      /totalentreprenøren ikke varslet før arbeidet med P1 .*ble igangsatt/
    );
    expect(SKJEMA.tidligereSvar(tidligere[1]!)).toContain('ingen innsigelse');
  });
});
