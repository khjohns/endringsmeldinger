/**
 * Byggherren har gjort innsigelse mot varselet for P1, og en ny kravpost viser til det samme varselet
 * (VS-U137 punkt 5, 7 og 22, #3324). Skjemaet spør om innsigelsen også gjelder den, og svaret, visningen av svaret og
 * linja i «Varsler og datoer» sier det byggherren har svart. Radene er IV-34 til IV-83 i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { dokumenterI } from '#kjerne/format/leser.ts';
import type { Part } from '#kjerne/typer.ts';
import { tidligereInnsigelser, uavklarteForPostene } from '#lib/kjernesak/innsigelser.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import {
  HJEMLER,
  type Hjemmel,
  gjeldende,
  idene,
  kravet,
  lagtTil,
  medVarsler,
  type Sak,
  type Standpunkt,
  svaretPaaKravet,
  svaretPaaVarselet,
  TREKKET,
  utenUtdypning,
} from '#kjerne/tester/innsigelsessak.ts';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import type { Korrespondansevalg } from '../korrespondansen';
import { brevene } from '../lesing';
import Vardensak from '../Vardensak.svelte';
import Varselsvar from '../Varselsvar.svelte';
import VarslerOgDatoer from '../VarslerOgDatoer.svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';

afterEach(cleanup);

/** Innsigelsen mot P1 står i brev 4, og P2 er ny i brev 5 med det samme varselet (IV-34). */
function medNyKravpost(hjemmel: Hjemmel) {
  const { s, varsler } = medVarsler(hjemmel);
  const krav = (nye: number) => {
    const ider = s.u().spor.vederlag.gjeldendeKrav ? idene(s) : [];
    s.send(
      'TE',
      kravet(hjemmel, [
        ...ider.map((id) => ({ id })),
        ...Array.from({ length: nye }, () => ({ varsel: varsler[0] })),
      ])
    );
  };
  const svarer = (...standpunkter: Standpunkt[]) => {
    const { gjeldendeSvar } = s.u().spor.vederlag;
    const kommando = svaretPaaKravet(s, standpunkter);
    s.send(
      'BH',
      gjeldendeSvar
        ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: (kommando.svar as unknown[])[0] }
        : kommando
    );
  };
  krav(1);
  svarer('for sent');
  krav(1);
  return { s, varsler, krav, svarer };
}

async function kjernesaken(s: Sak, part: Part) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: s.journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: s.journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  return kjernesak;
}

const EPOSTEN: Korrespondansevalg = {
  type: 'e_post',
  sendemaate: null,
  dato: '',
  vedlegg: [],
  beskrivelse: 'Svar på kravet',
};

/** Svarskjemaet der P1 er besvart og P2 er åpen, i et svar fra løsningen eller et som legges til. */
async function svarskjemaet(s: Sak, hjemmel: Hjemmel, lagtTil = false) {
  const kjernesak = await kjernesaken(s, 'BH');
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
    ...(lagtTil
      ? {
          lagtTil: { ...EPOSTEN, dato: s.journal.at(-1)!.tidsstempel.slice(0, 10) },
          onendre: () => {},
          onlagttil: () => {},
        }
      : {}),
  });
  const godta = async () => {
    await fireEvent.click(
      screen.getAllByRole('radio', { name: /^(Regningsarbeid|Enhetspriser), krevd/ })[0]!
    );
    if (hjemmel === '34.3.3') await radio('Godtar justeringen');
  };
  await godta();
  await fireEvent.click(screen.getByRole('button', { name: /^Svar på P2/ }));
  await godta();
  return { sendt };
}

const radio = (navn: string | RegExp) =>
  fireEvent.click(screen.getAllByRole('radio', { name: navn }).at(-1)!);
const valget = () => screen.getByRole('group', { name: 'Gjelder innsigelsen også P2?' });
const seBrevet = () =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
const punktene = () => tekst(screen.getByRole('region', { name: 'Punktene i brevet' }));
const tekst = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
/** Innsigelsen i «Varsler og datoer» og i «Punktene i brevet», og svaret «ja» i skjemaet. */
const ORDENE = {
  '34.3.3': {
    datolinja: 'varselet etter punkt 34.3.3 kom for sent',
    forP2: 'varselet etter punkt 34.3.3 for P2 kom for sent',
    ja: 'Ja, varselet kom for sent for P2',
  },
  '34.4': {
    datolinja: 'totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt 34.4)',
    forP2: 'totalentreprenøren ikke varslet før arbeidet med P2 ble igangsatt',
    ja: 'Ja, totalentreprenøren varslet ikke før arbeidet med P2 ble igangsatt',
  },
} as const;
const NEI = 'Nei, innsigelsen gjelder ikke P2';

const brevteksten = (s: Sak) =>
  [...dokumenterI(s.u().journal)]
    .at(-1)!
    .brevtekst!.map((a) => a.laast)
    .join('\n')
    .replace(/\u00a0/g, ' ');

describe.each(HJEMLER)('svaret på kravet med en ny kravpost, etter punkt %s', (hjemmel) => {
  it('uten et valg sendes ikke svaret, og feilmeldingen sier hva som mangler', async () => {
    const { sendt } = await svarskjemaet(medNyKravpost(hjemmel).s, hjemmel);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(valget()).toHaveAccessibleDescription(
      expect.stringContaining('P2: Velg om innsigelsen gjelder kravposten.')
    );
  });

  it('svaret «ja» gjør innsigelsen gjeldende for P2 i brevet', async () => {
    const { s } = medNyKravpost(hjemmel);
    const { sendt } = await svarskjemaet(s, hjemmel);
    await radio(ORDENE[hjemmel].ja);
    expect(punktene()).toContain(`Du gjør gjeldende at ${ORDENE[hjemmel].forP2}`);
    await seBrevet();
    expect(sendt[0]!.kommando).toMatchObject({
      svar: [
        { vurderinger: { kravposter: [{ varslet_i_tide: false }, { varslet_i_tide: false }] } },
      ],
    });
  });

  it('svaret «nei» sier i brevet at innsigelsen ikke gjelder P2, og ikke at den er gitt opp (VS-U137 punkt 12)', async () => {
    const { s } = medNyKravpost(hjemmel);
    const { sendt } = await svarskjemaet(s, hjemmel);
    await radio(NEI);
    expect(punktene()).toContain('Innsigelsen i brev 4 gjelder ikke P2');
    expect(punktene()).not.toMatch(/gir opp|kom i tide/);
    await seBrevet();
    s.send('BH', sendt[0]!.kommando as Parameters<Sak['send']>[1]);
    expect(brevteksten(s)).toMatch(/Byggherrens innsigelse i .* gjelder ikke P2/);
  });

  it('i et svar som legges til, kan byggherren si at svaret ikke sier noe om varselet (VS-U137 punkt 8)', async () => {
    const { s } = medNyKravpost(hjemmel);
    await svarskjemaet(s, hjemmel, true);
    const [ja, nei, taus] = within(valget()).getAllByRole('radio');
    expect(
      [ja!, nei!, taus!].map((x) => [tekst(x.closest('label')!), (x as HTMLInputElement).checked])
    ).toEqual([
      [ORDENE[hjemmel].ja, false],
      [NEI, false],
      ['Svaret sier ikke noe om varselet', false],
    ]);
    await fireEvent.click(taus!);
    expect(punktene()).toContain('Svaret sier ikke noe om varselet');
    expect(punktene()).not.toContain('gjelder ikke P2');
  });

  it.each(['TE', 'BH'] as const)(
    'etter «nei» sier siden for vederlaget at innsigelsen ikke gjelder P2, og ikke at den er gitt opp, for %s',
    async (part) => {
      const { s, svarer } = medNyKravpost(hjemmel);
      svarer('for sent', 'i tide');
      render(Vardensak, { kjernesak: await kjernesaken(s, part), spor: 'vederlag' });
      await vi.waitFor(() =>
        expect(document.body).toHaveTextContent(/Byggherrens innsigelse i .* gjelder ikke P2\./)
      );
      expect(document.body).not.toHaveTextContent(/gir opp innsigelsen/i);
    }
  );

  it('i neste svar sier skjemaet at innsigelsen ikke gjelder P2, og ikke at varselet er godkjent (MM-U50)', async () => {
    const { s, svarer, krav } = medNyKravpost(hjemmel);
    svarer('for sent', 'i tide');
    krav(0);
    await svarskjemaet(s, hjemmel);
    expect(screen.queryByRole('group', { name: 'Gjelder innsigelsen også P2?' })).toBeNull();
    expect(document.body).not.toHaveTextContent('Du har godkjent i brev 6 at varselet kom i tide.');
    if (hjemmel === '34.3.3')
      expect(
        screen.getByText('Du har svart i brev 6 at innsigelsen ikke gjelder P2.')
      ).toBeInTheDocument();
  });

  it('i et nytt svar på det samme kravet er det svart én gang at innsigelsen ikke gjelder P2 (VS-U137 punkt 10 og 12)', async () => {
    const { s, svarer } = medNyKravpost(hjemmel);
    svarer('for sent', 'i tide');
    const kjernesak = await kjernesaken(s, 'BH');
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(await screen.findByRole('button', { name: /^Send nytt svar/ }));
    await fireEvent.click(
      await screen.findByRole('button', { name: /^Svar på P2|^Endre svaret på P2|^P2/ })
    );
    expect(screen.queryByRole('group', { name: 'Gjelder innsigelsen også P2?' })).toBeNull();
    if (hjemmel === '34.3.3') {
      const varselet = screen.getByRole('group', { name: /^Ble det varslet/ });
      expect(varselet).toHaveAccessibleDescription(
        'Du har svart i brev 6 at innsigelsen ikke gjelder P2.'
      );
      for (const valg of within(varselet).getAllByRole('radio')) expect(valg).not.toBeChecked();
    }
    expect(punktene()).not.toContain('kom i tide');
    await seBrevet();
    expect(await screen.findByRole('region', { name: 'Sending' })).toBeInTheDocument();
  });

  // Etter punkt 34.4 er «i tide» bare at innsigelsen gis opp, og da er det ingen å gi opp.
  it.each(hjemmel === '34.4' ? (['ikke nevnt'] as const) : (['ikke nevnt', 'i tide'] as const))(
    'et nytt svar med varselet for P2 «%s» sier ikke noe om det i brevet, og byggherren blir ikke spurt igjen',
    (sagt) => {
      const { s, svarer, krav } = medNyKravpost(hjemmel);
      svarer('for sent', 'i tide');
      svarer('for sent', sagt);
      const brevet = brevteksten(s);
      expect(brevet.slice(brevet.lastIndexOf('P2'))).not.toMatch(/varselet|innsigelse/);
      krav(0);
      expect(uavklarteForPostene(tidligereInnsigelser(s.u(), 'vederlag')).size).toBe(0);
    }
  );

  it('etter «nei» sier svarene fra forrige brev det samme når byggherren svarer på et nytt varsel (MM-U50)', async () => {
    const { s, svarer } = medNyKravpost(hjemmel);
    svarer('for sent', 'i tide');
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Pumping' }] });
    const kjernesak = await kjernesaken(s, 'BH');
    render(Varselsvar, {
      kjernesak,
      u: kjernesak.utledning!,
      varselet: varseletSvaretPaa(
        kjernesak.utledning!,
        s.u().spor.vederlag.kravpostvarsler.at(-1)!.id
      )!,
      onbrevkontroll: () => {},
      onforkast: () => {},
    });
    const svarene = tekst(screen.getByRole('region', { name: /^Svarene på kravet i brev/ }));
    expect(svarene).toContain('Innsigelsen i brev 4 gjelder ikke P2');
    expect(svarene).not.toMatch(/Gir opp|i tide/);
  });

  describe('linja i «Varsler og datoer»', () => {
    const linja = (s: Sak) => {
      const u = s.u();
      const { container } = render(VarslerOgDatoer, { u, alle: brevene(u), spor: 'vederlag' });
      return [...container.querySelectorAll('li')]
        .map(tekst)
        .filter((x) => x.includes('gjorde gjeldende'));
    };

    it('sier at byggherren ikke har tatt stilling for P2, til byggherren svarer', () => {
      const { s, svarer } = medNyKravpost(hjemmel);
      expect(linja(s)).toEqual([
        expect.stringContaining(
          `Byggherren gjorde gjeldende i brev 4 at ${ORDENE[hjemmel].datolinja} For kravpost: P1 Arbeid 1 Byggherren har ikke tatt stilling til om innsigelsen også gjelder P2`
        ),
      ]);
      cleanup();
      svarer('for sent', 'i tide');
      expect(linja(s)).toEqual([]);
    });

    it('sier det for varselet P1 viser til nå, når det er et annet enn før (IM-42)', () => {
      const { s, varsler } = medVarsler(hjemmel, 2);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0]!, varsel: varsler[1]! }]));
      expect(linja(s)).toEqual([
        expect.stringMatching(
          /Byggherren har ikke tatt stilling til om innsigelsen også gjelder varselet P1 viser til nå$/
        ),
      ]);
    });

    it('sier det for P3 når innsigelsen er gitt opp for P1 og gjelder P2 (IV-74)', () => {
      const { s, krav, svarer } = medNyKravpost(hjemmel);
      svarer('for sent', 'for sent');
      svarer('i tide', 'for sent');
      krav(1);
      const [linjen, ...andre] = linja(s);
      expect(andre).toEqual([]);
      expect(linjen).toMatch(
        /Byggherren har ikke tatt stilling til om innsigelsen også gjelder P3$/
      );
      expect(linjen).not.toContain('ingen andre kravposter viser til varselet');
    });
  });
});

describe.each(HJEMLER)(
  'utkastet når kravet er endret, etter punkt %s (VS-U137 punkt 10 og 12)',
  (hjemmel) => {
    /** Innsigelsen mot det første varselet gjelder P1, og P2 er ny med varselet `nr`. */
    function medToVarsler(nr: 0 | 1) {
      const { s, varsler } = medVarsler(hjemmel, 2);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0]! }, { varsel: varsler[nr] }]));
      return { s, varsler };
    }
    /** Siden for vederlaget med svarutkastet der `navn` er valgt for P2. */
    async function utkastet(s: Sak, navn: string | RegExp) {
      const kjernesak = await kjernesaken(s, 'BH');
      render(Vardensak, { kjernesak, spor: 'vederlag' });
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på P2/ }));
      await velg(navn);
      return kjernesak;
    }
    const velg = (navn: string | RegExp) =>
      fireEvent.click(
        [
          ...screen.queryAllByRole('radio', { name: navn }),
          ...screen.queryAllByRole('button', { name: navn }),
        ].at(-1)!
      );
    const uendret = (s: Sak) => idene(s).map((id) => ({ id }));
    const valgte = () =>
      within(valget())
        .getAllByRole<HTMLInputElement>('radio')
        .filter((x) => x.checked)
        .map((x) => tekst(x.closest('label')!));

    // Etter punkt 34.4 er innsigelsen det eneste byggherren kan velge mot et varsel uten innsigelse.
    const motDetAndre = hjemmel === '34.4' ? /varslet ikke|ikke varslet/i : 'Ja';

    it('er valget tomt når P2 viser til et annet varsel i en ny kravversjon', async () => {
      const { s, varsler } = medToVarsler(1);
      const kjernesak = await utkastet(s, motDetAndre);
      const [p1, p2] = idene(s);
      s.send('TE', kravet(hjemmel, [{ id: p1! }, { id: p2!, varsel: varsler[0]! }]));
      await kjernesak.last();
      await vi.waitFor(() => expect(valgte()).toEqual([]));
    });

    it('er valget tomt når et svar lagt til gjør innsigelse for P1 mot det samme varselet', async () => {
      const { s, varsler } = medVarsler(hjemmel);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[0]! }]));
      const foerste = gjeldende(s);
      const dag = s.journal.at(-1)!.tidsstempel.slice(0, 10);
      s.send('TE', kravet(hjemmel, [...uendret(s), { varsel: varsler[0]! }]));
      const kjernesak = await utkastet(s, motDetAndre);
      const svaret = utenUtdypning(svaretPaaKravet(s, ['for sent'], foerste, dag));
      s.send('BH', lagtTil(svaret, dag));
      await kjernesak.last();
      await vi.waitFor(() => expect(valgte()).toEqual([]));
    });

    // Kravpostene får nye betegnelser etter et trekk.
    it('er valget tomt når kravet er trukket og sendt på nytt', async () => {
      const { s, varsler } = medToVarsler(1);
      const kjernesak = await utkastet(s, motDetAndre);
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[1]! }, { varsel: varsler[0]! }]));
      await kjernesak.last();
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på P4/ }));
      const ny = screen.getByRole('group', { name: 'Gjelder innsigelsen også P4?' });
      for (const x of within(ny).getAllByRole('radio')) expect(x).not.toBeChecked();
    });

    it.each(['bare varselet', 'en annen kravpost'] as const)(
      'gjelder spørsmålet det nye varselet til P1 også når innsigelsen først ble gjort for %s (IM-42)',
      async (foerst) => {
        const { s, varsler } = medVarsler(hjemmel, 2);
        const [v1, v2] = varsler;
        if (foerst === 'bare varselet') {
          s.send('BH', svaretPaaVarselet(hjemmel, v1!, 'for sent'));
          s.send('TE', kravet(hjemmel, [{ varsel: v1! }]));
          s.send('BH', svaretPaaKravet(s, ['for sent']));
        } else {
          s.send('TE', kravet(hjemmel, [{ varsel: v1! }]));
          s.send('BH', svaretPaaKravet(s, ['for sent']));
          s.send('TE', kravet(hjemmel, [{ varsel: v1! }, ...uendret(s)]));
          s.send('BH', svaretPaaKravet(s, ['for sent', 'for sent']));
        }
        const [p, ...andre] = uendret(s);
        s.send('TE', kravet(hjemmel, [{ ...p!, varsel: v2! }, ...andre]));
        const kjernesak = await kjernesaken(s, 'BH');
        render(Vardensak, { kjernesak, spor: 'vederlag' });
        await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
        const gruppe = await screen.findByRole('group', {
          name: /^Gjelder innsigelsen også varselet i brev 3, som P\d viser til nå\?$/,
        });
        expect(tekst(document.getElementById(gruppe.getAttribute('aria-describedby')!)!)).toMatch(
          foerst === 'bare varselet' ? /[a-z]\.$/ : /P\d [^.]+\.$|med P\d .+\.$/
        );
      }
    );

    it('viser P1 til et annet varsel, gjelder spørsmålet det varselet (IM-42, IM-59)', async () => {
      const { s, varsler } = medVarsler(hjemmel, 2);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0]!, varsel: varsler[1]! }]));
      const kjernesak = await kjernesaken(s, 'BH');
      render(Vardensak, { kjernesak, spor: 'vederlag' });
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
      const gruppe = await screen.findByRole('group', {
        name: 'Gjelder innsigelsen også varselet i brev 3, som P1 viser til nå?',
      });
      const [ja, nei] = within(gruppe).getAllByRole('radio');
      expect(ja).toHaveAccessibleName(
        {
          '34.3.3': 'Ja, dette varselet kom også for sent',
          '34.4': 'Ja, totalentreprenøren varslet ikke før arbeidet med P1 ble igangsatt',
        }[hjemmel]
      );
      expect(nei).toHaveAccessibleName('Nei, innsigelsen gjelder ikke dette varselet');
      expect(nei).not.toBeChecked();
      await fireEvent.click(
        screen.getAllByRole('radio', { name: /^(Regningsarbeid|Enhetspriser), krevd/ })[0]!
      );
      if (hjemmel === '34.3.3') await radio('Godtar justeringen');
      await seBrevet();
      expect(gruppe).toHaveAccessibleDescription(
        expect.stringContaining('Velg om innsigelsen gjelder varselet.')
      );
      await fireEvent.click(nei!);
      expect(punktene()).toContain('Innsigelsen i brev 5 gjelder ikke varselet P1 viser til nå');
    });

    it.each([
      ['ja', () => ORDENE[hjemmel].ja],
      ['nei', () => NEI],
    ])('beholdes «%s» i en ny kravversjon med det samme varselet', async (_, navn) => {
      const { s } = medToVarsler(0);
      const kjernesak = await utkastet(s, navn());
      s.send('TE', kravet(hjemmel, uendret(s)));
      await kjernesak.last();
      await tick();
      expect(valgte()).toEqual([navn()]);
    });
  }
);

it('gjør en rettet dato et annet brev til varselet for P1, er ikke svaret fra før valgt i et nytt svar (IM-56, VS-U137 punkt 10)', async () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const kravetMed = (oppgjoeret: object) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: { kravposter: [{ betegnelse: 'P1', beskrivelse: 'Graving', ...oppgjoeret }] },
  });
  const regning = kravetMed({ oppgjoersform: 'regningsarbeid' });
  s.send('TE', lagtTil(kravetMed({ oppgjoersform: 'tilbud', beloep: 50000 }), '2026-09-30'));
  const foerste = s.send('TE', lagtTil(regning, '2026-09-26'));
  s.send('TE', lagtTil(regning, '2026-09-28'));
  s.send('TE', regning);
  s.send('BH', svaretPaaKravet(s, ['for sent']));
  const { id } = (foerste.data.krav as { id: string }[])[0]!;
  s.send('TE', { type: 'retting', gjelder: id, dato: '2026-09-29' });
  const kjernesak = await kjernesaken(s, 'BH');
  render(Vardensak, { kjernesak, spor: 'vederlag' });
  await fireEvent.click(await screen.findByRole('button', { name: /^Send nytt svar/ }));
  const gruppe = await screen.findByRole('group', {
    name: /^Gjelder innsigelsen også varselet i .+, som P1 viser til nå\?$/,
  });
  for (const valg of within(gruppe).getAllByRole('radio')) expect(valg).not.toBeChecked();
});
