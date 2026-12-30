/**
 * Byggherren har gjort innsigelse mot varselet for P1, og en ny kravpost bygger på det samme varselet (#3324).
 * Skjemaet spør om hvert varsel i hvert svar, og et tidligere svar velges ikke av seg selv (VS-U146 punkt 12 og 14).
 * Svaret, visningen av svaret og linja i «Varsler og datoer» sier det byggherren har svart.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje, MERKING, SAK } from '#lib/kjernesak/__tests__/provejournal.ts';
import { dokumenterI } from '#kjerne/format/leser.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { Part } from '#kjerne/typer.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import {
  gjeldende,
  HJEMLER,
  type Hjemmel,
  idene,
  kravet,
  medVarsler,
  type Sak,
  type Standpunkt,
  svaretPaaKravet,
  svaretPaaVarselet,
  TREKKET,
} from '#kjerne/tester/innsigelsessak.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import { brevene } from '../lesing';
import Vardensak from '../Vardensak.svelte';
import Varselsvar from '../Varselsvar.svelte';
import VarslerOgDatoer from '../VarslerOgDatoer.svelte';
import Vederlagssvar from '../Vederlagssvar.svelte';

afterEach(cleanup);

/** Kravpostene i det gjeldende kravet, med varselet hver av dem bygger på (VS-U146 punkt 9). */
const uendret = (s: Sak) =>
  kravposterI(gjeldende(s)).map((p) => ({ id: p.id, varsel: p.varsler![0]!.id }));

/** Innsigelsen mot P1 står i brev 4, og P2 er ny i brev 5 med det samme varselet (IV-34). */
function medNyKravpost(hjemmel: Hjemmel) {
  const { s, varsler } = medVarsler(hjemmel);
  const krav = (nye: number) => {
    const foer = s.u().spor.vederlag.gjeldendeKrav ? uendret(s) : [];
    s.send(
      'TE',
      kravet(hjemmel, [...foer, ...Array.from({ length: nye }, () => ({ varsel: varsler[0] }))])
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

// #3631: Knappen har kort tekst og fullt navn for skjermlesere.
const FOR_SENT = 'Kom for sent';
const INGEN = 'Ingen innsigelse';
/** Spørsmålet om varselet i den åpne kravposten. */
const SPOERSMAALET = {
  '34.3.3':
    /^Har du en innsigelse mot varselet om justering av enhetsprisene \(punkt\s34\.3\.3\)\?/,
  '34.4': /^Har du en innsigelse mot varselet om regningsarbeid \(punkt\s34\.4\)\?/,
} as const;
const spoersmaalet = (hjemmel: Hjemmel) =>
  screen.getByRole('group', { name: SPOERSMAALET[hjemmel] });
const svarPaaVarselet = (hjemmel: Hjemmel, svaret: string) => {
  const navn = svaret === FOR_SENT ? 'Varselet kom for sent' : svaret;
  return fireEvent.click(within(spoersmaalet(hjemmel)).getByRole('radio', { name: navn }));
};
const valgte = (hjemmel: Hjemmel) =>
  within(spoersmaalet(hjemmel))
    .getAllByRole<HTMLInputElement>('radio')
    .filter((x) => x.checked)
    .map((x) => tekst(x.closest('label')!));
const godkjennFormen = () =>
  fireEvent.click(
    screen.getByRole('radio', { name: /^(Regningsarbeid|Justerte enhetspriser), krevd/ })
  );
const aapne = async (post: string) =>
  fireEvent.click(
    await screen.findByRole('button', {
      name: new RegExp(`^(Svar på|Endre svaret på|Endre) ${post}`),
    })
  );

/** Svarskjemaet der innsigelsen er gjentatt for P1, og P2 er åpen uten et svar om varselet. */
async function svarskjemaet(s: Sak, hjemmel: Hjemmel) {
  const kjernesak = await kjernesaken(s, 'BH');
  const sendt: TilBrevkontrollen[] = [];
  render(Vederlagssvar, {
    kjernesak,
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
  });
  await godkjennFormen();
  await svarPaaVarselet(hjemmel, FOR_SENT);
  await aapne('P2');
  await godkjennFormen();
  return { sendt };
}

const seBrevet = () =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Se brevet før sending' })[0]!);
const punktene = () => tekst(screen.getByRole('region', { name: 'Punktene i brevet' }));
const tekst = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
/** Innsigelsen i «Varsler og datoer» og i «Punktene i brevet». */
const ORDENE = {
  '34.3.3': {
    datolinja: 'varselet etter punkt 34.3.3 kom for sent',
    forP2: 'varselet etter punkt 34.3.3 for P2 kom for sent',
  },
  '34.4': {
    datolinja: 'totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt 34.4)',
    forP2: 'totalentreprenøren ikke varslet før arbeidet med P2 ble igangsatt',
  },
} as const;

const brevteksten = (s: Sak) =>
  [...dokumenterI(s.u().journal)]
    .at(-1)!
    .brevtekst!.map((a) => a.laast)
    .join('\n')
    .replace(/\u00a0/g, ' ');

describe.each(HJEMLER)('svaret på kravet med en ny kravpost, etter punkt %s', (hjemmel) => {
  it('uten et svar om varselet for P2 sendes ikke svaret, og feilmeldingen sier hva som mangler (VS-U146 punkt 12)', async () => {
    const { sendt } = await svarskjemaet(medNyKravpost(hjemmel).s, hjemmel);
    expect(valgte(hjemmel)).toEqual([]);
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(spoersmaalet(hjemmel)).toHaveAccessibleDescription(
      expect.stringMatching(
        new RegExp(
          `P2: Svar på om du har en innsigelse mot varselet etter punkt\\s${hjemmel.replaceAll('.', '\\.')}\\.`
        )
      )
    );
  });

  it('svaret «Kom for sent» gjør innsigelsen gjeldende for P2 i brevet (VS-U146 punkt 14)', async () => {
    const { s } = medNyKravpost(hjemmel);
    const { sendt } = await svarskjemaet(s, hjemmel);
    await svarPaaVarselet(hjemmel, FOR_SENT);
    expect(punktene()).toContain(`Du gjør gjeldende at ${ORDENE[hjemmel].forP2}`);
    await seBrevet();
    expect(sendt[0]!.kommando).toMatchObject({
      svar: [
        { vurderinger: { kravposter: [{ varslet_i_tide: false }, { varslet_i_tide: false }] } },
      ],
    });
  });

  it('svaret «Ingen innsigelse» sier i brevet at innsigelsen ikke gjelder P2, og ikke at den er gitt opp (VS-U146 punkt 12 og 15)', async () => {
    const { s } = medNyKravpost(hjemmel);
    const { sendt } = await svarskjemaet(s, hjemmel);
    await svarPaaVarselet(hjemmel, INGEN);
    expect(punktene()).toContain('Innsigelsen i brev 4 gjelder ikke P2');
    expect(punktene()).not.toMatch(/gir opp|kom i tide/);
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.kommando).toMatchObject({
      svar: [
        { vurderinger: { kravposter: [{ varslet_i_tide: false }, { varslet_i_tide: true }] } },
      ],
    });
    s.send('BH', sendt[0]!.kommando as Parameters<Sak['send']>[1]);
    expect(s.u().forstaatt).toBe(true);
    expect(brevteksten(s)).toMatch(/Byggherrens innsigelse i .* gjelder ikke P2/);
  });

  it.each(['TE', 'BH'] as const)(
    'etter «Ingen innsigelse» for P2 sier siden for vederlaget at innsigelsen ikke gjelder P2, og ikke at den er gitt opp, for %s',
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

  it('i neste svar spør skjemaet på nytt om varselet for P2, og sier at innsigelsen ikke gjaldt P2 (VS-U146 punkt 12, MM-U50)', async () => {
    const { s, svarer, krav } = medNyKravpost(hjemmel);
    svarer('for sent', 'i tide');
    krav(0);
    await svarskjemaet(s, hjemmel);
    expect(valgte(hjemmel)).toEqual([]);
    expect(document.body).not.toHaveTextContent('Du hadde ingen innsigelse mot varselet i brev 6.');
    if (hjemmel === '34.3.3')
      expect(
        screen.getByText('Du har svart i brev 6 at innsigelsen ikke gjelder P2.')
      ).toBeInTheDocument();
  });

  it('et nytt svar på det samme kravet må si på nytt om byggherren har en innsigelse mot varselet for P1 og P2 (VS-U146 punkt 12)', async () => {
    const { s, svarer } = medNyKravpost(hjemmel);
    svarer('for sent', 'i tide');
    const kjernesak = await kjernesaken(s, 'BH');
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    await fireEvent.click(await screen.findByRole('button', { name: /^Send nytt svar/ }));
    expect(valgte(hjemmel)).toEqual([]);
    await svarPaaVarselet(hjemmel, FOR_SENT);
    await aapne('P2');
    expect(valgte(hjemmel)).toEqual([]);
    if (hjemmel === '34.3.3')
      expect(spoersmaalet(hjemmel)).toHaveAccessibleDescription(
        expect.stringContaining('Du har svart i brev 6 at innsigelsen ikke gjelder P2.')
      );
    await seBrevet();
    expect(screen.queryByRole('region', { name: 'Sending' })).toBeNull();
    await svarPaaVarselet(hjemmel, INGEN);
    expect(punktene()).not.toContain('kom i tide');
    await seBrevet();
    await vi.waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Sending' })).not.toBeNull()
    );
  });

  it('et nytt svar som igjen er uten innsigelse mot varselet for P2, sier ikke noe om det i brevet (VS-U146 punkt 16)', () => {
    const { s, svarer, krav } = medNyKravpost(hjemmel);
    svarer('for sent', 'i tide');
    svarer('for sent', 'i tide');
    const brevet = brevteksten(s);
    expect(brevet.slice(brevet.lastIndexOf('P2'))).not.toMatch(/varselet|innsigelse/);
    krav(0);
    const u = s.u();
    render(VarslerOgDatoer, { u, alle: brevene(u), spor: 'vederlag' });
    expect(document.body).not.toHaveTextContent('ikke tatt stilling');
  });

  it('etter «Ingen innsigelse» for P2 sier svarene fra forrige brev det samme når byggherren svarer på et nytt varsel (MM-U50)', async () => {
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
  'utkastet når kravet er endret, etter punkt %s (VS-U146 punkt 12)',
  (hjemmel) => {
    /** Innsigelsen mot det første varselet gjelder P1, og P2 er ny med varselet `nr`. */
    function medToVarsler(nr: 0 | 1) {
      const { s, varsler } = medVarsler(hjemmel, 2);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      s.send('TE', kravet(hjemmel, [...uendret(s), { varsel: varsler[nr] }]));
      return { s, varsler };
    }
    /** Siden for vederlaget med svarutkastet der `svaret` er valgt for P2. */
    async function utkastet(s: Sak, svaret: string) {
      const kjernesak = await kjernesaken(s, 'BH');
      render(Vardensak, { kjernesak, spor: 'vederlag' });
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
      await aapne('P2');
      await svarPaaVarselet(hjemmel, svaret);
      expect(valgte(hjemmel), 'forutsetning: svaret er valgt').toEqual([svaret]);
      return kjernesak;
    }
    it('er valget tomt når P2 viser til et annet varsel i en ny kravversjon', async () => {
      const { s, varsler } = medToVarsler(1);
      const kjernesak = await utkastet(s, FOR_SENT);
      const [p1, p2] = idene(s);
      s.send(
        'TE',
        kravet(hjemmel, [
          { id: p1!, varsel: varsler[0]! },
          { id: p2!, varsel: varsler[0]! },
        ])
      );
      await kjernesak.last();
      await vi.waitFor(() => expect(valgte(hjemmel)).toEqual([]));
    });

    // Kravpostene får nye betegnelser etter et trekk.
    it('er valget tomt når kravet er trukket og sendt på nytt', async () => {
      const { s, varsler } = medToVarsler(1);
      const kjernesak = await utkastet(s, FOR_SENT);
      s.send('TE', TREKKET);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[1]! }, { varsel: varsler[0]! }]));
      await kjernesak.last();
      for (const post of ['P3', 'P4']) {
        await aapne(post);
        expect(valgte(hjemmel)).toEqual([]);
      }
    });

    it.each(['bare varselet', 'en annen kravpost'] as const)(
      'er svaret for det nye varselet til P1 ikke valgt, og innsigelsen mot det gamle står over spørsmålet, når den først ble gjort for %s (VS-U146 punkt 12)',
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
        const gruppe = await screen.findByRole('group', { name: SPOERSMAALET[hjemmel] });
        expect(valgte(hjemmel)).toEqual([]);
        const beskrivelsene = gruppe.getAttribute('aria-describedby')!.split(' ');
        const innsigelsen = beskrivelsene.find((id) => id.endsWith('-foer'))!;
        expect(tekst(document.getElementById(innsigelsen)!)).toMatch(
          foerst === 'bare varselet'
            ? /[a-z]\. Innsigelsen/
            : /P\d [^.]+\. Innsigelsen|med P\d .+\. Innsigelsen/
        );
        expect(tekst(document.getElementById(innsigelsen)!)).toMatch(
          /Innsigelsen gjaldt et annet varsel\.$/
        );
      }
    );

    it('bygger P1 på et annet varsel, må byggherren svare for det, og «Ingen innsigelse» gir ikke opp innsigelsen mot det gamle (VS-U146 punkt 12)', async () => {
      const { s, varsler } = medVarsler(hjemmel, 2);
      s.send('TE', kravet(hjemmel, [{ varsel: varsler[0] }]));
      s.send('BH', svaretPaaKravet(s, ['for sent']));
      s.send('TE', kravet(hjemmel, [{ id: idene(s)[0]!, varsel: varsler[1]! }]));
      const kjernesak = await kjernesaken(s, 'BH');
      render(Vardensak, { kjernesak, spor: 'vederlag' });
      await fireEvent.click(await screen.findByRole('button', { name: /^Svar på kravet/ }));
      await screen.findByRole('group', { name: SPOERSMAALET[hjemmel] });
      expect(valgte(hjemmel)).toEqual([]);
      await godkjennFormen();
      await seBrevet();
      expect(spoersmaalet(hjemmel)).toHaveAccessibleDescription(
        expect.stringContaining('Svar på om du har en innsigelse mot varselet')
      );
      await svarPaaVarselet(hjemmel, INGEN);
      expect(punktene()).not.toMatch(/gir opp/i);
      expect(punktene()).toContain('Innsigelsen i brev 5 gjelder ikke varselet P1 viser til nå');
    });

    it.each([FOR_SENT, INGEN])(
      'beholdes «%s» i en ny kravversjon med det samme varselet',
      async (svaret) => {
        const { s } = medToVarsler(0);
        const kjernesak = await utkastet(s, svaret);
        s.send('TE', kravet(hjemmel, uendret(s)));
        await kjernesak.last();
        await tick();
        expect(valgte(hjemmel)).toEqual([svaret]);
      }
    );
  }
);
