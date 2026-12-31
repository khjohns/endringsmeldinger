/**
 * Kortet «Kravet og svaret» når kravpostene har hvert sitt antall ledd og sine egne innsigelser
 * (VS-U146 punkt 9 og 12–16, VS-U158, VS-U160, VS-U164, VS-U165, OV-U152).
 */
import {
  godta,
  paaberopt,
  postene,
  FAST,
  DELVIS,
  svarMedForhold,
  toEnhetsprisvarsler,
  svarVederlag,
  tilbudsforloep,
  TILBUDSTILFELLER,
} from '#kjerne/tester/omleggingsforloep.ts';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import KravetOgSvaret from '#lib/components/varden/KravetOgSvaret.svelte';
import { brevene, standpunktene, tilknyttetKrav } from '#lib/components/varden/lesing.ts';
import type { Kravpost } from '#kjerne/typer.ts';
import { leselinjene, VEDERLAGET } from '#lib/components/varden/tekster/index.ts';

import { kravetOgSvaret, varsleneIKravene } from '#lib/components/varden/vederlagsoversikt.ts';
import {
  fastSum,
  justert,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  vederlagssvar,
  type Data,
} from '#kjerne/tester/brevsak.ts';

afterEach(cleanup);

const REGNING = { beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' };
const RIGG = {
  beskrivelse: 'Forlenget byggetid',
  saerskilt: 'rigg_og_drift',
  beloep: 200000,
  pns: '1.2',
};
const produktivitet = (post: Data): Data => ({ ...post, saerskilt: 'produktivitet' });
const FULLT = { vurdering: 'godkjent', aksepterer: true };
const FOR_SENT_3412 = { hovedkrav_varslet_i_tide: false };

function saken(krav: Data[], svar?: Record<string, Data>, hele: Data = {}, varsler: Data[] = []) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  for (const varsel of varsler) s.send('TE', { type: 'send_varsel', varsler: [varsel] });
  const ider = s
    .u()
    .journal.flatMap((x) => (x.art === 'dokument' ? x.dokument.utsagn : []))
    .map((x) => x.id);
  s.send(
    'TE',
    vederlagskrav(
      krav.map((p) => ({
        ...p,
        ...(p.varsler
          ? {
              varsler: (p.varsler as Data[]).map(({ nummer, ...v }) =>
                nummer === undefined ? v : { ...v, varsel: ider[nummer as number] }
              ),
            }
          : {}),
      }))
    )
  );
  if (svar) {
    const varslene = s.u().spor.vederlag.gjeldendeKrav!.innhold as {
      kravposter: { varsler?: { id: string }[] }[];
    };
    const p1 = svar.P1;
    if (p1?.mot_varslene)
      p1.mot_varslene = (p1.mot_varslene as number[]).map(
        (i) => varslene.kravposter[0]!.varsler![i]!.id
      );
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, svar, hele)] });
  }
  const u = s.u();
  const alle = brevene(u);
  return { u, alle, k: kravetOgSvaret(u, alle)! };
}
const vis = (x: ReturnType<typeof saken>) => render(KravetOgSvaret, x);
const raden = (tema: RegExp | string) =>
  screen.getByText(tema, { selector: 'dt' }).parentElement!.textContent!.replace(/\s+/g, ' ');

describe('leddene i «Kravet og svaret»', () => {
  it('en kravpost innsigelsen etter punkt 34.1.2 ikke gjelder, står med stjerne og er med i summen (#3631)', () => {
    const x = saken(
      [fastSum('Peling', 125000), fastSum('Spunt', 50000)],
      {
        P1: {
          vurdering: 'delvis',
          godkjent_beloep: 100000,
          aksepterer: true,
          hvis_for_sent: 20000,
        },
        P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' },
      },
      FOR_SENT_3412
    );
    expect(x.k.poster.map((p) => p.godkjent)).toEqual([100000, 50000]);
    expect(x.k.poster.map((p) => p.besvart?.svar.godtatt)).toEqual([
      { beloep: 20000 },
      { beloep: 50000 },
    ]);
    expect(x.k.tabell!.at(-1)!.at(-1)).toBe('150\u00a0000\u00a0kr');
    expect(x.k.tabell!.slice(1, -1).map((r) => r.at(-1)?.replace(/\s/g, ' '))).toEqual([
      '100 000 kr*',
      '50 000 kr*',
    ]);
    vis(x);
    expect(raden(/^Varselet etter/)).toContain('Innsigelsen gjelder ikke P2');
  });

  it('det som står igjen for en kravpost uten beløp, står i det første leddet (VS-U164)', () => {
    const x = saken(
      [fastSum('Peling', 125000), REGNING],
      {
        P1: FULLT,
        P2: { aksepterer: true, varslet_i_tide: true, staar_igjen: 'Rivingen i akse C' },
      },
      FOR_SENT_3412
    );
    expect(x.k.poster.map((p) => p.staarIgjen)).toEqual([undefined, 'Rivingen i akse C']);
    vis(x);
    expect(
      screen.getByText('Dette står igjen for P2 hvis innsigelsen fører frem: Rivingen i akse C')
    ).toBeTruthy();
  });

  it('avslår byggherren justeringen, står avslaget før innsigelsene etter punkt 34.1.3 og 34.3.3, og et ledd uten noe nytt vises ikke (VS-U158, VS-U160)', () => {
    const x = saken([produktivitet(justert('Armering')), fastSum('Spunt', 50000)], {
      P1: {
        aksepterer: true,
        godtar_justering: false,
        varslet_i_tide: false,
        saerskilt_varslet_i_tide: false,
      },
      P2: FULLT,
    });
    expect(x.k.poster[0]!.besvart?.svar.ledd[0]!.foererFram).toEqual([
      'avslag',
      '34.1.3',
      '34.3.3',
    ]);
    vis(x);
    const radene = screen.getAllByText(/^(Justering|Varselet etter)/, { selector: 'dt' });
    expect(radene.map((dt) => /34\.\d\.\d/.exec(dt.textContent!)?.[0])).toEqual([
      '34.3.2',
      '34.1.3',
      '34.3.3',
    ]);
    expect(raden(/^Varselet etter pkt\.\s34\.3\.3/)).toContain(
      'Hvis avslaget på justeringen av enhetsprisene ikke fører frem'
    );
  });

  it('rigg og drift har ett beløp i tabellen og ingen oppgjørsform (#3631, OV-U89 punkt 17)', () => {
    const x = saken(
      [RIGG],
      {
        P1: {
          vurdering: 'godkjent',
          saerskilt_varslet_i_tide: false,
          begrenset_beloep: 120000,
          hvis_for_sent: 40000,
        },
      },
      FOR_SENT_3412
    );
    expect(x.k.godkjent).toBe(120000);
    expect(x.k.poster[0]!.besvart?.svar.ledd.map((l) => l.beloep)).toEqual([40000, 120000, 200000]);
    vis(x);
    const rad = screen.getByRole('rowheader', { name: /^P1 Forlenget byggetid/ });
    expect(rad).toHaveTextContent('Rigg og drift i forlenget byggetid');
    expect(rad).not.toHaveTextContent(/fast sum|pkt\./);
    expect(raden(/^Varselet etter pkt\.\s34\.1\.3/)).toContain(
      'Begrenset til 120\u00a0000\u00a0kr'.replace(/\s/g, ' ')
    );
  });
});

describe('innsigelsene i «Kravet og svaret»', () => {
  it.each([
    ['for_sent', 'For sent'],
    ['mangler', 'Mangler'],
    ['for_sent_og_mangler', 'Mangler og uansett kom for sent'],
  ])('byggherren mener %s: raden sier «%s» (VS-U146 punkt 14)', (mener, tekst) => {
    vis(
      saken(
        [fastSum('Peling', 125000)],
        { P1: FULLT },
        { ...FOR_SENT_3412, mener_om_varselet: mener }
      )
    );
    const dt = screen.getByText(/^Varselet etter pkt\.\s34\.1\.2/, { selector: 'dt' });
    expect(within(dt.parentElement!).getByText(tekst, { selector: 'strong' })).toBeTruthy();
    // Et varsel som mangler, står ikke i noe brev.
    expect(/brev \d/.test(dt.textContent!.replace(/\s/g, ' '))).toBe(mener !== 'mangler');
  });

  it('innsigelsen etter punkt 34.4 har ikke noe ledd og står for seg med kravposten (KA-U64)', () => {
    const x = saken([REGNING, fastSum('Spunt', 50000)], {
      P1: { aksepterer: true, varslet_i_tide: false },
      P2: FULLT,
    });
    expect(x.k.godkjent).toBe(50000);
    const { container } = vis(x);
    expect(container.querySelector('.uten-lag')!.textContent!.replace(/\s/g, ' ')).toBe(
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet med P1 ble igangsatt (punkt 34.4).'
    );
  });

  it('uten en innsigelse etter punkt 34.4 sier kortet ikke noe om den (kontrollsak, VS-U146 punkt 16)', () => {
    const { container } = vis(saken([REGNING], { P1: { aksepterer: true, varslet_i_tide: true } }));
    expect(container.querySelector('.uten-lag')).toBeNull();
  });

  const TO_VARSLER = [
    { hjemmel: '34.3.3', arbeid: 'Tele i grunnen' },
    { hjemmel: '34.3.3', arbeid: 'Endret rekkefølge' },
  ];
  const MED_BEGGE = {
    ...justert('Graving'),
    varsler: [
      { hjemmel: '34.3.3', nummer: 0 },
      { hjemmel: '34.3.3', nummer: 1 },
    ],
  };
  const innsigelsen = (mot: number[]) => ({
    P1: { aksepterer: true, godtar_justering: true, varslet_i_tide: false, mot_varslene: mot },
  });

  it('gjelder innsigelsen bare ett av varslene, sier raden hvilket (VS-U146 punkt 15)', () => {
    vis(saken([MED_BEGGE], innsigelsen([1]), {}, TO_VARSLER));
    expect(raden(/^Varselet etter pkt\.\s34\.3\.3/)).toContain(
      'Innsigelsen gjelder bare varselet om «Endret rekkefølge»'
    );
  });

  it('gjelder innsigelsen begge varslene, sier raden ikke hvilket (kontrollsak)', () => {
    vis(saken([MED_BEGGE], innsigelsen([0, 1]), {}, TO_VARSLER));
    expect(raden(/^Varselet etter pkt\.\s34\.3\.3/)).not.toContain('gjelder bare');
  });
});

describe('vilkåret når innsigelsen gjelder én kravpost', () => {
  it('«Tilknyttede krav» viser samme sum som brevet, unntaket står ved P1 (#3631)', () => {
    const { u } = saken([produktivitet(fastSum('Armering', 40000)), fastSum('Spunt', 50000)], {
      P1: { ...FULLT, saerskilt_varslet_i_tide: false, begrenset_beloep: 10000 },
      P2: FULLT,
    });
    const svar = tilknyttetKrav(u, 'vederlag').svaret!;
    expect(svar).not.toHaveProperty('lagene');
    expect(svar).toMatchObject({ godkjent: 60000, vilkaar: [] });
    expect(kravetOgSvaret(u, brevene(u))!.poster[0]!.unntak[0]!.replace(/\s/g, ' ')).toContain(
      '40 000 kr hvis varselet etter punkt 34.1.3 kom i tide'
    );
  });

  it.each([true, false])(
    'avslaget i oppgjørsformen er vilkår for innsigelsen etter punkt 34.3.3, varsel i tide %s (VS-U158, RS-60)',
    (iTide) => {
      const { k, u } = saken([justert('Graving')], {
        P1: {
          aksepterer: false,
          krever_tilbud: true,
          oensket_oppgjoersform: 'enhetspriser',
          varslet_i_tide: iTide,
        },
      });
      const post = k.poster[0]!;
      expect(post.besvart?.svar.venter).toBe(true);
      expect(post.besvart?.svar.ledd[0]!.foererFram).toEqual(iTide ? [] : ['avslag', '34.3.3']);
      const vilkaar = iTide ? undefined : [{ art: 'justering', gjelder: post.kravpost.id }];
      const linjer = standpunktene(u.spor.vederlag.gjeldendeSvar!, u);
      expect(
        linjer.flatMap((l) =>
          'standpunkt' in l && l.standpunkt.art === 'rettidighet'
            ? [[l.standpunkt.iTide, l.vilkaar]]
            : []
        )
      ).toEqual([[iTide, vilkaar]]);
      expect(
        k.liste.standpunkter
          .filter((l) => l.standpunkt.art === 'rettidighet')
          .map((l) => l.vilkaar?.vilkaar)
      ).toEqual(iTide ? [] : [vilkaar]);
    }
  );

  it('avslaget på justeringen er vilkåret for neste ledd (VS-U158)', () => {
    const { k } = saken([justert('Graving')], {
      P1: { aksepterer: true, godtar_justering: false, varslet_i_tide: false },
    });
    expect(k.poster[0]!.besvart?.svar.ledd[1]!.foererIkkeFram).toEqual(['avslag']);
  });
});

describe('varslene i kravet', () => {
  it('kravet er varselet etter bestemmelsene der kravposten bygger på kravet selv (VS-U146 punkt 9)', () => {
    const { u, alle } = saken([produktivitet(fastSum('Armering', 40000)), REGNING]);
    expect([...varsleneIKravene(u, alle).values()]).toEqual([['34.1.3', '34.4']]);
  });

  it('bygger kravposten på et varsel i et tidligere brev, er kravet ikke varselet, og lista har brevet (VS-U146 punkt 9)', () => {
    const x = saken([{ ...REGNING, varsler: [{ hjemmel: '34.4', nummer: 0 }] }], undefined, {}, [
      { hjemmel: '34.4', arbeid: 'Riving' },
    ]);
    expect(varsleneIKravene(x.u, x.alle).size).toBe(0);
    vis(x);
    expect(raden('Varsel før arbeidet')).toContain('Brev 2');
  });
});

describe('leselinjene for kravposten', () => {
  const linjene = (krav: Data[], P1: Data) => {
    const { u } = saken(krav, { P1 });
    const krevd = u.spor.vederlag.gjeldendeKrav!.innhold as { kravposter: Kravpost[] };
    return leselinjene(
      standpunktene(u.spor.vederlag.gjeldendeSvar!, u),
      krevd.kravposter[0]!,
      VEDERLAGET.lagetVilkaar
    ).map((x) => x.replace(/\s/g, ' '));
  };

  it('har innsigelsen etter punkt 34.1.3 med beløpet, foran vilkåret og beløpet hvis den ikke fører frem (VS-U165)', () => {
    expect(
      linjene([produktivitet(fastSum('Armering', 40000))], {
        ...FULLT,
        saerskilt_varslet_i_tide: false,
        saerskilt_mener_om_varselet: 'mangler',
        begrenset_beloep: 10000,
      })
    ).toEqual([
      'Gjør gjeldende at varselet etter punkt 34.1.3 mangler. Godkjenner 10 000 kr hvis innsigelsen fører frem',
      'Hvis innsigelsen om at varselet etter punkt 34.1.3 mangler ikke fører frem',
      'Godkjenner fast sum',
      'Hele beløpet på 40 000 kr godkjent',
    ]);
  });

  it('skiller justerte enhetspriser fra kontraktens', () => {
    const regning = (justerte: boolean) =>
      linjene([REGNING], {
        aksepterer: false,
        oensket_oppgjoersform: 'enhetspriser',
        varslet_i_tide: true,
        ...(justerte ? { oensket_justert: true } : {}),
      })[0];
    expect(regning(true)).toBe('Mener justerte enhetspriser');
    expect(regning(false)).toBe('Mener enhetspriser');
  });
});

it.each([0, 1])(
  'rent regningsarbeid viser tap eller det som står igjen, tilfelle %i (#3628 nr. 13, OV-U154)',
  (i) => {
    const { s } = tilbudsforloep(TILBUDSTILFELLER[i]!, false);
    godta(s);
    const u = s.u();
    const alle = brevene(u);
    const k = kravetOgSvaret(u, alle)!;
    expect(k.poster.map((p) => p.oppgjoersform)).toEqual(['regningsarbeid']);
    const { container } = vis({ u, alle, k });
    const tekst = container.textContent.replace(/\s+/g, ' ');
    expect(tekst).toContain('34.1.2');
    expect(tekst.match(/Arbeidet med taket/g) ?? []).toHaveLength(i);
    expect(tekst.includes('Venter på tilbud')).toBe(i === 1);
    expect(tekst.includes('Avklart')).toBe(i === 0);
    expect(tekst).toContain('200 000 kr');
    expect(tekst.replace('200 000 kr', '')).not.toContain('0 kr');
    expect(tekst.includes('Kravet er tapt')).toBe(i === 0);
  }
);

it.each(['godkjent', 'ubesvart', 'avslaatt', 'for_sent'])(
  'vilkåret for forholdet står én gang når det gjelder, %s (#3631, GR-U34)',
  (resultat) => {
    for (const iTide of [true, false]) {
      const { s } = svarMedForhold(resultat, iTide);
      const u = s.u();
      const alle = brevene(u);
      const k = kravetOgSvaret(u, alle)!;
      const { container, unmount } = vis({ u, alle, k });
      const tekst = container.textContent.replace(/\s+/g, ' ');
      expect(tekst.match(/forholdet gir grunnlag for kravet/g) ?? []).toHaveLength(
        resultat === 'godkjent' ? 0 : 1
      );
      expect(tekst).toContain('100 000 kr');
      expect(k.vilkaar).toHaveLength(iTide ? 0 : 1);
      unmount();
    }
  }
);

it('etter bytte står den gamle kilden ved det gamle svaret og e-posten ved det nye (#3628 nr. 12)', () => {
  // Uten en innsigelse sier det første svaret ikke noe om varselet (MM-U60 punkt 7).
  const { s, a, fra } = toEnhetsprisvarsler(true, true);
  const sted = () => {
    const u = s.u();
    const k = kravetOgSvaret(u, brevene(u))!;
    return k.liste.standpunkter.find(
      (x) => x.standpunkt.art === 'rettidighet' && x.standpunkt.hjemmel === '34.3.3'
    )!.brev;
  };
  const krav = s.u().spor.vederlag.gjeldendeKrav!;
  expect(sted()?.id).toBe(krav.dokument);
  s.send('TE', { type: 'bytte_av_varsel', fra, til: [a] });
  expect(sted()?.id).toBe(krav.dokument);
  svarVederlag(s, { P1: { aksepterer: true, godtar_justering: true, varslet_i_tide: false } });
  expect(sted()?.id).toBe(a.dokument);
});

it('trukket P1 står utenfor summen og får ikke gammelt svar ved gjenbruk (KA-U75, VS-U146 punkt 12)', () => {
  const s = paaberopt();
  const spunt = { ...FAST, beskrivelse: 'Spunt', beloep: 80000 };
  s.send('TE', vederlagskrav([FAST, spunt]));
  const [a, b] = postene(s);
  svarVederlag(s, { P1: DELVIS, P2: FULLT });
  const kort = () => {
    const u = s.u();
    return kravetOgSvaret(u, brevene(u))!;
  };
  expect(kort().godkjent).toBe(180000);
  const p2 = { ...spunt, id: b!.id };
  s.send('TE', vederlagskrav([p2], { trekker: [a!.id] }));
  expect(kort().trukket.map((p) => p.betegnelse)).toEqual(['P1']);
  expect(kort().krevd).toBe(80000);
  s.send('TE', vederlagskrav([{ ...FAST, id: a!.id, beloep: 150000 }, p2]));
  expect(kort().trukket).toEqual([]);
  expect(kort().poster.map((p) => [p.tilstand, p.krevd, p.godkjent])).toEqual([
    ['ubesvart', 150000, null],
    ['ubesvart', 80000, null],
  ]);
  expect(kort().godkjent).toBeNull();
});
