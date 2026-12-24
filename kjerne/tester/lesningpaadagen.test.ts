/**
 * Vakta for lesningen av byggherrens svar på en dag før noe falt bort (OV-U98, OV-U144): etter
 * tilfeldige forløp i alle sporene, med trekk og aksept av avslaget på forholdet, skal lesningen på
 * hver dag være den samme som i saken med bare brevene sendt til og med dagen. Innsigelsene i
 * forholdet og fristen nå prøves mot fasiten i `innsigelsesfasit.ts` (VS-U137 og VS-U140). For
 * vederlaget prøves den i `trekkogsend.test.ts`.
 *
 * Alle brevene er sendt fra løsningen, så journalen står i rekkefølgen de ble sendt. Brev lagt til
 * og rettede datoer prøves ikke her. Lokalt kjøres flere med `KOE_FORLOEP=300 KOE_FORLOEP_FRA=1000`.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { SPOR, type Spor } from '../typer.ts';
import {
  innsigelseneFoer,
  svarenePaaKravFoer,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import { sakenNaa, type SakenPaaDagen, sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, medFristen, PAABEROPELSE, sak, svar, utenFelt } from './brevsak.ts';
import { type Hendelse, innsigelseneEtterVedtakene, type Uttalelse } from './innsigelsesfasit.ts';
import {
  gjeldende,
  HJEMLER,
  idene,
  innlegget,
  kravet,
  type Post,
  svaretBarePaaVarselet,
  svaretPaaKravet,
  svaretPaaVarselet,
} from './innsigelsessak.ts';

const antall = Number(process.env.KOE_FORLOEP ?? 40);
const fra = Number(process.env.KOE_FORLOEP_FRA ?? 1);
const FALLER_BORT = ['trekk av vederlagskravet', 'trekk av fristkravet', 'trekk av påberopelsen'];

/** `fantes` er det som var sendt på dagen: lesningen tar med kravposter i et krav sendt senere. */
const lesningen = (p: SakenPaaDagen, fantes: (id: string) => boolean) => ({
  innsigelsene: Object.fromEntries(
    SPOR.map((spor) => [
      spor,
      innsigelseneFoer(p, spor)
        .filter((i) => fantes(i.gjelder))
        .map((i) => `${i.hjemmel} ${i.gjelder} ${i.dokument}`)
        .sort(),
    ])
  ) as Record<Spor, string[]>,
  uavklart: SPOR.flatMap((spor) => uavklarteInnsigelser(p, spor))
    .filter((i) => fantes(i.gjelder))
    .map((i) => `${i.hjemmel} ${i.gjelder} ${i.dokument}`)
    .sort(),
  svarene: SPOR.flatMap((spor) => svarenePaaKravFoer(p, spor).map((x) => x.s.id)),
});

type UtenDag<H> = H extends unknown ? Omit<H, 'dag'> : never;
type Avvik = Map<string, string[]>;
const meld = (avvik: Avvik, hva: string, om: string) =>
  avvik.set(hva, [...(avvik.get(hva) ?? []), om]);
const korteste = (avvik: Avvik) =>
  [...avvik].map(
    ([hva, forloep]) =>
      `${hva} i ${forloep.length} av ${antall}, kortest ${[...forloep].sort((a, b) => a.length - b.length)[0]}`
  );

describe('tilfeldige forløp i alle sporene', () => {
  const paaDagen: Avvik = new Map();
  const motFasiten: Avvik = new Map();
  const proevd = new Set<string>();

  function tilfeldig(seed: number) {
    let x = seed;
    return (n: number) => {
      x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
      return (x >> 12) % n;
    };
  }

  function proevForloepet(seed: number) {
    const n = tilfeldig(seed * 7919);
    const velg = <T>(liste: readonly T[]): T => liste[n(liste.length)];
    const s = sak();
    const logg: string[] = [];
    const meldt = new Set<string>();
    const dagen = (rad: { tidsstempel: string }) => rad.tidsstempel.slice(0, 10);

    /** Forløpet i fasiten, med varslene i forholdet og fristen. */
    const hendelser: Hendelse[] = [];
    const leggTil = (h: UtenDag<Hendelse>) =>
      hendelser.push({ ...h, dag: dagen(s.journal.at(-1)!) } as Hendelse);
    /** Den første påberopelsen, og varselet etter § 33.4: et eget brev eller det første fristkravet. */
    let paaberopelsen: string | null = null;
    let varselet: string | null = null;
    const besvartForesporsel = () =>
      s.u().spor.frist.foresporsler.find((f) => f.svar !== null) ?? null;
    /** Det første svaret på forespørselen, som er varselet etter § 33.6.2 (VS-U137 punkt 2). */
    const om3362 = (foresporsel: string) => ({
      hjemmel: '33.6.2' as const,
      varsel: `svaret på ${foresporsel}`,
      gjelder: foresporsel,
    });
    const svarer = (brev: string, krav: string | null, uttalelser: readonly Uttalelse[]) =>
      leggTil({ art: 'svar', lagtTil: false, brev, krav, uttalelser });

    const kontroller = () => {
      const u = s.u();
      expect(u.forstaatt, logg.join('\n')).toBe(true);
      const p = sakenNaa(u);
      const iFasiten = innsigelseneEtterVedtakene(hendelser, null);
      for (const spor of ['forhold', 'frist'] as const) {
        const krav = u.spor[spor].gjeldendeKrav?.id;
        if (!krav) continue;
        // Fristen for dagene er den etter § 33.6.2 når kravet selv svarte på forespørselen (VS-U88 punkt 9).
        const gjelder3361 = !besvartForesporsel()?.medKrav;
        const lest = [
          ...innsigelseneFoer(p, spor, krav).map((i) => ({ ...i, art: 'står' })),
          ...uavklarteInnsigelser(p, spor, krav).map((i) => ({ ...i, art: 'må ta stilling' })),
        ]
          .filter((i) => i.hjemmel !== '33.6.1' || gjelder3361)
          .map((i) => `${i.hjemmel} ${i.art}, ${i.dokument}`)
          .sort();
        const fasit = iFasiten
          .filter((i) => (i.hjemmel === '32.2') === (spor === 'forhold'))
          .map((i) => `${i.hjemmel} ${i.maaTaStilling ? 'må ta stilling' : 'står'}, ${i.brev}`)
          .sort();
        if (String(lest) === String(fasit)) continue;
        const utenBrev = (x: string[]) => x.map((y) => y.split(',')[0]).join(' og ') || 'ingen';
        const hva = `leste ${utenBrev(lest)}, ventet ${utenBrev(fasit)}`;
        if (!meldt.has(hva)) meld(motFasiten, hva, `seed ${seed}\n    ${logg.join('\n    ')}`);
        meldt.add(hva);
      }
      if (!Object.keys(u.bortfall).length) return;
      const siste = dagen(s.journal.at(-1)!);
      for (const dag of new Set(s.journal.map(dagen))) {
        if (dag >= siste) continue;
        const da = utledJournal(
          s.journal.filter((r) => dagen(r) <= dag),
          KJERNE
        );
        const tekst = JSON.stringify(da.journal);
        const fantes = (id: string) => tekst.includes(id);
        const naa = lesningen(sakenPaaDagen(u, dag), fantes);
        const skal = lesningen(sakenPaaDagen(da, dag), fantes);
        const avvikene = [
          ...SPOR.flatMap((spor) => {
            const [x, y] = [naa.innsigelsene[spor], skal.innsigelsene[spor]];
            const ulike = [...x.filter((i) => !y.includes(i)), ...y.filter((i) => !x.includes(i))];
            return ulike.map((i) => `innsigelsen etter § ${i.split(' ')[0]}`);
          }),
          ...(String(naa.uavklart) === String(skal.uavklart) ? [] : ['de uavklarte innsigelsene']),
          ...(String(naa.svarene) === String(skal.svarene) ? [] : ['svarene på kravene']),
        ];
        for (const hva of avvikene) {
          if (!meldt.has(hva))
            meld(paaDagen, hva, `seed ${seed}, ${dag}\n    ${logg.join('\n    ')}`);
          meldt.add(hva);
        }
      }
    };

    const send = (part: 'TE' | 'BH', hva: string, kommando: Data): string | null => {
      if (s.avvisning(part, kommando)) return null;
      const rad = s.send(part, kommando, n(5) === 0);
      proevd.add(hva);
      logg.push(`${dagen(rad)} ${hva}`);
      return rad.event_id;
    };

    const forholdet = () => s.u().spor.forhold;
    const kravposter = (): Post[] => {
      const { kravpostvarsler } = s.u().spor.vederlag;
      const foer = gjeldendeEllerNull() ? idene(s) : [];
      const ny = (): Post => {
        const v = n(3) ? kravpostvarsler.filter((x) => x.hjemmel === hjemmel) : [];
        return v.length ? { varsel: velg(v).id } : { kravetErVarselet: true };
      };
      return [...foer.map((id) => ({ id })), ...(n(2) || !foer.length ? [ny()] : [])];
    };
    const gjeldendeEllerNull = () => s.u().spor.vederlag.gjeldendeKrav;
    const hjemmel = velg(HJEMLER);

    const handlingene: (() => string | null)[] = [
      () => {
        const brev = send('TE', 'påberopelse', PAABEROPELSE);
        if (!brev) return null;
        const { id } = forholdet().gjeldendeKrav!;
        paaberopelsen ??= id;
        const felles = [{ hjemmel: '32.2' as const, varsel: paaberopelsen }];
        leggTil({ art: 'krav', spor: 'forhold', id, poster: [], felles });
        return brev;
      },
      () => {
        const krav = forholdet().gjeldendeKrav;
        if (!krav) return null;
        const avslag = n(2) === 0;
        const iTide = n(2) === 0;
        const v = {
          resultat: avslag ? 'avslaatt' : 'godkjent',
          grunnlag_varslet_i_tide: iTide,
        };
        const resultat = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
        const { gjeldendeSvar } = forholdet();
        const innhold = svar('forhold', krav.id, v, resultat);
        const brev = send(
          'BH',
          avslag ? 'avslag av forholdet' : 'godkjent forhold',
          gjeldendeSvar
            ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: innhold }
            : { type: 'brev', svar: [innhold] }
        );
        if (brev) svarer(brev, krav.id, [{ hjemmel: '32.2', varsel: paaberopelsen, iTide }]);
        return brev;
      },
      () => {
        const { sisteSvar } = forholdet();
        if (sisteSvar?.standpunkter.every((x) => x.art !== 'forhold' || x.resultat !== 'avslaatt'))
          return null;
        const brev = sisteSvar
          ? send('TE', 'aksept av avslaget', {
              type: 'aksept',
              spor: 'forhold',
              svar: sisteSvar.id,
              regelversjon: KJERNE.regler.versjon,
            })
          : null;
        if (!brev) return null;
        // Et nytt krav kan ennå ikke vise til varselet før aksepten (#3347), og er selv et nytt varsel.
        for (const spor of ['frist', 'vederlag'] as const) leggTil({ art: 'trekk', spor });
        paaberopelsen = varselet = null;
        return brev;
      },
      () => {
        if (n(2)) return null;
        const brev = send('TE', 'trekk av påberopelsen', { type: 'trekk', spor: 'forhold' });
        if (!brev) return null;
        leggTil({ art: 'trekk av påberopelsen' });
        paaberopelsen = varselet = null;
        return brev;
      },
      () => {
        if (s.u().spor.frist.krav.length || varselet) return null;
        const brev = send('TE', 'varsel om fristforlengelse', {
          type: 'send_varsel',
          varsler: [{ hjemmel: '33.4' }],
        });
        if (!brev) return null;
        varselet = s.u().spor.frist.varsler['33.4']!.id;
        leggTil({ art: 'varsel', id: varselet });
        return brev;
      },
      () => {
        const brev = send('TE', 'krav om fristforlengelse', {
          ...utenFelt(FRISTKRAV, 'varsel'),
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 + n(20) }] },
        });
        if (!brev) return null;
        const { id } = s.u().spor.frist.gjeldendeKrav!;
        varselet ??= id;
        const besvart = besvartForesporsel();
        leggTil({
          art: 'krav',
          spor: 'frist',
          id,
          poster: [],
          felles: [
            { hjemmel: '33.4', varsel: varselet },
            ...(besvart ? [om3362(besvart.foresporsel)] : []),
            ...(besvart?.medKrav ? [] : [{ hjemmel: '33.6.1' as const, varsel: id }]),
          ],
        });
        return brev;
      },
      () => {
        const kravene = s.u().spor.frist.krav.map((k) => k.id);
        const brev = send('TE', 'trekk av fristkravet', { type: 'trekk', spor: 'frist' });
        if (!brev) return null;
        leggTil({ art: 'trekk', spor: 'frist' });
        if (varselet && kravene.includes(varselet)) varselet = null;
        return brev;
      },
      () =>
        send('BH', 'forespørsel om fristkravet', {
          type: 'foresporsel',
          spor: 'frist',
          hjemmel: '33.6.2',
        }),
      () => {
        const f = s.u().spor.frist.foresporsler.find((x) => x.svar === null);
        return f && n(2)
          ? send('TE', 'begrunnelse for å vente med kravet', {
              type: 'foresporselssvar',
              gjelder: f.foresporsel,
              utdypning: 'Dagene kan ikke beregnes ennå.',
            })
          : null;
      },
      () => {
        const krav = s.u().spor.frist.gjeldendeKrav;
        const alene = varselet !== null && (!krav || n(2) === 0);
        if (!alene) return null;
        const iTide = n(2) === 0;
        const iKravet = krav?.id === varselet;
        const brev = send(
          'BH',
          iKravet ? 'svar bare på varselet i fristkravet' : 'svar på varselet',
          {
            type: 'brev',
            svar: [
              {
                ...svar('frist', varselet!, { varslet_i_tide: iTide }, {}, null),
                ...(iKravet ? { bare_varselet: true } : {}),
              },
            ],
          }
        );
        if (brev) svarer(brev, null, [{ hjemmel: '33.4', varsel: varselet, iTide }]);
        return brev;
      },
      () => {
        const { gjeldendeKrav: krav, foresporsler } = s.u().spor.frist;
        if (!krav) return null;
        const [i334, i3362, i3361] = [n(2) === 0, n(2) === 0, n(2) === 0];
        const besvart = foresporsler.find((f) => f.svar !== null);
        const v = medFristen({
          frist_varsel_ok: i334,
          ...(besvart ? { foresporsel_svar_ok: i3362 } : {}),
          ...(besvart?.medKrav
            ? {}
            : { spesifisert_krav_ok: i3361, ...(i3361 ? {} : { dager_maatte_forstaa: 5 }) }),
          vilkar_oppfylt: true,
          dager: 8,
        });
        let resultat: Data;
        try {
          resultat = regnUtSvar(
            'frist',
            v,
            {
              krav,
              paaberopelse: s.u().spor.forhold.gjeldendeKrav,
              staar: innsigelseneFoer(sakenNaa(s.u()), 'frist'),
              foresporsel: foresporselForFristsvar(s.u()),
            },
            KJERNE.regler
          ) as Data;
        } catch (feil) {
          if (feil instanceof UgyldigVurdering) return null;
          throw feil;
        }
        const hva = `svar på fristkravet${besvart ? ' etter en forespørsel' : ''}`;
        const brev = send('BH', hva, {
          type: 'brev',
          svar: [svar('frist', krav.id, v, resultat)],
        });
        if (!brev) return null;
        svarer(brev, krav.id, [
          { hjemmel: '33.4', varsel: varselet, iTide: i334 },
          ...(besvart ? [{ ...om3362(besvart.foresporsel), iTide: i3362 }] : []),
          ...(besvart?.medKrav
            ? []
            : [{ hjemmel: '33.6.1' as const, varsel: krav.id, iTide: i3361 }]),
        ]);
        return brev;
      },
      () =>
        send('TE', 'varsel for en kravpost', {
          type: 'send_varsel',
          varsler: [{ hjemmel, arbeid: 'Graving' }],
        }),
      () => {
        const { kravpostvarsler } = s.u().spor.vederlag;
        return kravpostvarsler.length
          ? send(
              'BH',
              'svar på varselet for kravposten',
              svaretPaaVarselet(hjemmel, velg(kravpostvarsler).id, velg(['for sent', 'i tide']))
            )
          : null;
      },
      () =>
        forholdet().krav.length ? send('TE', 'vederlagskrav', kravet(hjemmel, kravposter())) : null,
      () => send('TE', 'trekk av vederlagskravet', { type: 'trekk', spor: 'vederlag' }),
      () => {
        if (!gjeldendeEllerNull()) return null;
        const post = velg(idene(s));
        return send(
          'BH',
          'svar bare på varselet i vederlagskravet',
          svaretBarePaaVarselet(s, hjemmel, [[post, velg(['for sent', 'i tide'] as const)]])
        );
      },
      () => {
        if (!gjeldendeEllerNull()) return null;
        const x = idene(s).map(() => velg(['for sent', 'i tide', 'ikke nevnt'] as const));
        let kommando: Data;
        try {
          kommando = svaretPaaKravet(s, x, gjeldende(s));
        } catch (feil) {
          if (feil instanceof UgyldigVurdering) return null;
          throw feil;
        }
        return send('BH', 'svar på vederlagskravet', kommando);
      },
    ];

    // De fleste handlingene i et forløp er i ett av kravsporene, så de følger på hverandre.
    const sporet = n(2) ? handlingene.slice(4, 11) : handlingene.slice(11);
    handlingene[0]!();
    for (let steg = 0; steg < 40 && s.journal.length < 18; steg++)
      if (velg(n(4) ? sporet : handlingene)()) kontroller();
    s.send('TE', innlegget(s));
    kontroller();
  }

  beforeAll(() => {
    for (let seed = fra; seed < fra + antall; seed++) proevForloepet(seed);
  }, 600_000);

  it('lesningen på en dag er den samme som i saken med bare brevene til og med dagen (OV-U98, OV-U144 punkt 4)', () => {
    expect(korteste(paaDagen)).toEqual([]);
  });

  it('innsigelsene i forholdet og fristen følger vedtakene, også etter et trekk og en aksept (VS-U137 punkt 2, 5 og 6, VS-U140)', () => {
    expect(korteste(motFasiten)).toEqual([]);
  });

  it('har prøvd hver type hendelse', () => {
    const hver = [
      ...FALLER_BORT,
      'aksept av avslaget',
      'svar bare på varselet i fristkravet',
      'svar på varselet',
      'svar på fristkravet',
      'svar på fristkravet etter en forespørsel',
      'forespørsel om fristkravet',
      'begrunnelse for å vente med kravet',
      'svar bare på varselet i vederlagskravet',
      'svar på vederlagskravet',
      'svar på varselet for kravposten',
      'avslag av forholdet',
    ];
    expect(hver.filter((x) => !proevd.has(x))).toEqual([]);
  });
});

describe('innsigelsen i svaret på fristkravet, når bare fristkravet trekkes', () => {
  const fristkravet = utenFelt(FRISTKRAV, 'varsel');
  const trekket = { type: 'trekk', spor: 'frist' };
  const medFristkravet = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    return s;
  };
  type Sak = ReturnType<typeof medFristkravet>;
  const svaret = (s: Sak, vurderinger: Data) => {
    const { gjeldendeKrav: krav } = s.u().spor.frist;
    const v = medFristen(vurderinger);
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
    const foresporsel = foresporselForFristsvar(s.u());
    const kontekst = { krav: krav!, paaberopelse, foresporsel };
    const resultat = regnUtSvar('frist', v, kontekst, KJERNE.regler) as Data;
    return s.send('BH', { type: 'brev', svar: [svar('frist', krav!.id, v, resultat)] });
  };
  const hjemlene = (p: SakenPaaDagen) => innsigelseneFoer(p, 'frist').map((i) => i.hjemmel);
  /** Lesningen på dagen brevet ble sendt, før og etter at fristkravet trekkes. */
  const foerOgEtter = (s: Sak, brevet: { tidsstempel: string }) => {
    const paaDagen = () => hjemlene(sakenPaaDagen(s.u(), brevet.tidsstempel.slice(0, 10)));
    const foer = paaDagen();
    s.send('TE', trekket);
    return [foer, paaDagen()];
  };

  it('står innsigelsen i svaret bare på varselet i kravet på en dag før trekket (VS-U96 punkt 38, OV-U144 punkt 4)', () => {
    const s = medFristkravet();
    s.send('TE', fristkravet);
    const krav = s.u().spor.frist.gjeldendeKrav!.id;
    const brevet = s.send('BH', {
      type: 'brev',
      svar: [{ ...svar('frist', krav, { varslet_i_tide: false }, {}, null), bare_varselet: true }],
    });
    expect(foerOgEtter(s, brevet)).toEqual([['33.4'], ['33.4']]);
    expect(hjemlene(sakenNaa(s.u())), 'kravet er varselet').toEqual([]);
  });

  it('står innsigelsen etter § 33.6.1 mot kravet på en dag før trekket (VS-U96 punkt 6, OV-U144 punkt 4)', () => {
    const s = medFristkravet();
    s.send('TE', fristkravet);
    const brevet = svaret(s, {
      frist_varsel_ok: false,
      spesifisert_krav_ok: false,
      dager_maatte_forstaa: 5,
      vilkar_oppfylt: true,
      dager: 20,
    });
    const begge = ['33.4', '33.6.1'];
    expect(foerOgEtter(s, brevet)).toEqual([begge, begge]);
  });

  it.each(['begrunnelsen', 'kravet'] as const)(
    'står innsigelsen om at %s som svarte på forespørselen, kom for sent, også mot et nytt krav (VS-U140, IM-52)',
    (svarteMed) => {
      const s = medFristkravet();
      s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
      if (svarteMed === 'begrunnelsen')
        s.send('TE', {
          type: 'foresporselssvar',
          gjelder: s.u().spor.frist.foresporsler[0].foresporsel,
          utdypning: 'Dagene kan ikke beregnes ennå.',
        });
      s.send('TE', fristkravet);
      const svaretMed = (iTide: boolean) =>
        svaret(s, {
          frist_varsel_ok: true,
          ...(svarteMed === 'begrunnelsen' ? { spesifisert_krav_ok: true } : {}),
          foresporsel_svar_ok: iTide,
          vilkar_oppfylt: true,
          dager: 20,
        });
      svaretMed(false);
      expect(hjemlene(sakenNaa(s.u())), 'forutsetning').toEqual(['33.6.2']);
      s.send('TE', trekket);
      s.send('TE', fristkravet);
      expect(hjemlene(sakenNaa(s.u()))).toEqual(['33.6.2']);
      svaretMed(true);
      expect(hjemlene(sakenNaa(s.u())), 'gitt opp i svaret på det nye kravet').toEqual([]);
    }
  );
});
