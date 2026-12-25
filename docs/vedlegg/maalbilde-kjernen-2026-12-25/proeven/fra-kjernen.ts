/**
 * Oversetter en journal i formatet til dagens kjerne til utsagnene i prøven, så de to kan sammenlignes
 * på sakene kjernetestene bruker. Dagens format har ikke alt teksten trenger, så oversettelsen gjør
 * valgene i `VALG`.
 */

import { dagenSendt, erRegistrert } from '../../../../kjerne/format/leser.ts';
import { innholdIForholdet } from '../../../../kjerne/spor/forhold/format.ts';
import { innholdIFristen, utregningIFristen } from '../../../../kjerne/spor/frist/format.ts';
import { innholdIVederlaget, varselhjemmel } from '../../../../kjerne/spor/vederlag/format.ts';
import type {
  Dokument as KDokument,
  Domenehendelse,
  Krav,
  Svar,
} from '../../../../kjerne/typer.ts';
import {
  dagene,
  type Dokument,
  type Hjemmel,
  type Innsigelse,
  type Linje,
  type Post,
  type Utsagn,
  type Varsel,
  varselet,
} from './typer.ts';

/** Det dagens format ikke sier, og hva oversettelsen legger til grunn. */
export const VALG = [
  'Saken har ett varsel for hver bestemmelse. Etter 34.3.3 og 34.4 er det ett for hver kravpost.',
  'En godtakelse gjelder hele svaret i sporet, med innsigelsene i det og det første beløpet.',
  'At varselet kom i tide og at innsigelsen frafalles, er det samme utsagnet (#3432).',
];

const PRODUKTIVITET = 'produktivitet';
const V = (hjemmel: Hjemmel, post?: string): Varsel => ({
  id: post ? `${hjemmel}:${post}` : hjemmel,
  hjemmel,
  gjelder: 'ukjent',
});

export function oversett(journal: readonly Domenehendelse[]): Dokument[] {
  const dokumenter = journal.flatMap((h) => (h.art === 'dokument' ? [h.dokument] : []));
  const kravene = new Map<string, Krav>(dokumenter.flatMap((d) => d.krav.map((k) => [k.id, k])));
  const svarene = new Map<string, Svar>(dokumenter.flatMap((d) => d.svar.map((s) => [s.id, s])));
  const F = (id: string): Post => ({ id: `frist ${id}`, slag: 'frist' });
  const P = (id: string): Post => ({ id, slag: 'vederlag' });

  const postene = (k: Krav): Post[] =>
    k.spor === 'frist'
      ? innholdIFristen(k).frister.map((f) => F(f.id))
      : [
          ...innholdIVederlaget(k).kravposter.map((p) => P(p.id)),
          ...(innholdIVederlaget(k).saerskilt.produktivitet ? [P(PRODUKTIVITET)] : []),
        ];

  const kravet = (k: Krav): Utsagn[] => {
    if (k.spor === 'forhold')
      return [
        {
          art: 'paaberoper',
          varsler: [V('32.2')],
          ...(innholdIForholdet(k).underkategori === 'endringsordre' ? { endringsordre: true } : {}),
          ...(innholdIForholdet(k).hovedkategori === 'endring' ? {} : { ikkeEnEndring: true }),
        },
      ];
    if (k.spor === 'frist') {
      const { frister, trekker } = innholdIFristen(k);
      return [
        ...frister.map((f): Utsagn => ({
          art: 'krever',
          post: F(f.id),
          beloep: f.dager,
          varsler: [V('33.4'), V('33.6.2')],
        })),
        ...trekker.map((id): Utsagn => ({ art: 'trekker', post: F(id) })),
      ];
    }
    const { kravposter, saerskilt, trekker, trekker_saerskilt } = innholdIVederlaget(k);
    return [
      ...kravposter.map((p): Utsagn => {
        const h = varselhjemmel(p);
        const form = p.oppgjoersform === 'tilbud' ? undefined : p.oppgjoersform;
        return {
          art: 'krever',
          post: P(p.id),
          beloep: p.oppgjoersform === 'tilbud' ? (p.beloep ?? null) : null,
          ...(form ? { form } : {}),
          varsler: [V('34.1.2'), ...(h ? [V(h, p.id)] : [])],
        };
      }),
      ...(saerskilt.produktivitet
        ? [
            {
              art: 'krever',
              post: P(PRODUKTIVITET),
              beloep: saerskilt.produktivitet.beloep ?? null,
              ...(saerskilt.produktivitet.oppgjoersform === 'tilbud'
                ? {}
                : { form: saerskilt.produktivitet.oppgjoersform }),
              varsler: [V('34.1.2'), V('34.1.3')],
            } as Utsagn,
          ]
        : []),
      ...trekker.map((id): Utsagn => ({ art: 'trekker', post: P(id) })),
      ...trekker_saerskilt.map((): Utsagn => ({ art: 'trekker', post: P(PRODUKTIVITET) })),
    ];
  };

  /** Standpunktene til varslene i svaret, hvert med kravposten når det bare gjelder den. */
  const omVarslene = (s: Svar): Utsagn[] =>
    s.standpunkter.flatMap((x): Utsagn[] => {
      if (x.art === 'spesifisering')
        return [{ art: 'om_innsigelsen', innsigelse: varselet(dagene(kravene.get(s.gjelder)?.dokument ?? '')), for: 'alle', staar: !x.iTide }];
      if (x.art !== 'rettidighet') return [];
      const post = x.hjemmel === '34.3.3' || x.hjemmel === '34.4' ? x.gjelder : undefined;
      return [{ art: 'om_innsigelsen', innsigelse: varselet(V(x.hjemmel, post)), for: 'alle', staar: !x.iTide }];
    });

  const svaret = (s: Svar): Utsagn[] => {
    const k = kravene.get(s.gjelder);
    if (s.bareVarselet || !k) return omVarslene(s);
    if (s.spor === 'forhold') {
      const f = s.standpunkter.find((x) => x.art === 'forhold');
      return [
        ...(f
          ? [
              {
                art: 'svarer_forholdet',
                paa: k.dokument,
                svar: f.resultat === 'paalegg_frafalt' ? 'frafalt' : f.resultat,
              } as Utsagn,
            ]
          : []),
        ...omVarslene(s),
      ];
    }
    const sent = (h: Hjemmel) =>
      s.standpunkter.find((x) => x.art === 'rettidighet' && x.hjemmel === h && !x.iTide);
    if (s.spor === 'frist') {
      const rader = utregningIFristen(s.utregning).frister ?? [];
      const hindret = !s.standpunkter.some((x) => x.art === 'hindring' && !x.oppfylt);
      const dagene61 = s.standpunkter.find((x) => x.art === 'spesifisering' && !x.iTide);
      return [
        ...omVarslene(s),
        ...postene(k).map((post): Utsagn => {
          const rad = rader.find((r) => F(r.gjelder).id === post.id);
          const vurdert = s.standpunkter.find((x) => x.art === 'dager' && F(x.gjelder).id === post.id);
          const linjer: Linje[] = [
            { hvis: [], beloep: vurdert?.art === 'dager' ? vurdert.vurdert : (rad?.godkjent_dager ?? null) },
          ];
          if (!hindret) linjer.push({ hvis: ['ikke hindret'], beloep: 0 });
          if (dagene61?.art === 'spesifisering') {
            const m = dagene61.maatteForstaa?.find((x) => F(x.frist).id === post.id);
            linjer.push({ hvis: [varselet(dagene(k.dokument))], beloep: m?.dager ?? null });
          }
          return { art: 'svarer', post, krav: k.dokument, linjer };
        }),
      ];
    }
    return [
      ...omVarslene(s),
      ...postene(k).map((post): Utsagn => {
        const er = (x: { gjelder?: string; saerskilt?: string }) => (x.saerskilt ?? x.gjelder) === post.id;
        const beloep = s.standpunkter.find((x) => x.art === 'beloep' && er(x));
        const form = s.standpunkter.find((x) => x.art === 'oppgjoersform' && er(x));
        const justering = s.standpunkter.find((x) => x.art === 'justering' && er(x));
        const kravposten = innholdIVederlaget(k).kravposter.find((p) => p.id === post.id);
        const krevdForm = kravposten?.oppgjoersform ?? innholdIVederlaget(k).saerskilt.produktivitet?.oppgjoersform;
        const linjer: Linje[] = [
          { hvis: [], beloep: beloep?.art === 'beloep' ? (beloep.godkjent ?? null) : null },
        ];
        const sent3413 = sent('34.1.3');
        if (post.id === PRODUKTIVITET && sent3413?.art === 'rettidighet')
          linjer.push({ hvis: [varselet(V('34.1.3'))], beloep: sent3413.begrenset ?? 0 });
        const godtattForm = form?.art !== 'oppgjoersform' || form.aksepterer;
        const godtattJustering = justering?.art !== 'justering' || justering.godtar;
        return {
          art: 'svarer',
          post,
          krav: k.dokument,
          linjer,
          ...(godtattForm && godtattJustering && krevdForm && krevdForm !== 'tilbud' ? { form: krevdForm } : {}),
        };
      }),
    ];
  };

  /** Totalentreprenøren godtar hele svaret: innsigelsene i det, og det første beløpet. */
  const aksepten = (svarId: string): Utsagn[] => {
    const s = svarene.get(svarId);
    if (!s) return [];
    const dok = s.dokument;
    if (s.spor === 'forhold') {
      const sent = omVarslene(s).filter((u) => u.art === 'om_innsigelsen' && u.staar);
      const avslag = s.standpunkter.some((x) => x.art === 'forhold' && x.resultat === 'avslaatt');
      return [
        ...(avslag ? [{ art: 'godtar_avslaget', svar: dok } as Utsagn] : []),
        ...sent.map((u): Utsagn => ({ art: 'godtar_innsigelsen', innsigelse: (u as { innsigelse: Innsigelse }).innsigelse, for: 'alle' })),
      ];
    }
    const utsagn = svaret(s);
    const innsigelser = new Set<Innsigelse>();
    for (const u of utsagn) {
      if (u.art === 'om_innsigelsen' && u.staar) innsigelser.add(u.innsigelse);
      if (u.art === 'svarer') for (const l of u.linjer) for (const i of l.hvis) innsigelser.add(i);
    }
    for (const l of s.beslutningsgrunnlag.innsigelser_lest_med)
      innsigelser.add(varselet(l.hjemmel === '33.6.1' ? dagene(kravene.get(s.gjelder)!.dokument) : V(l.hjemmel, ['34.3.3', '34.4'].includes(l.hjemmel) ? l.gjelder : undefined)));
    return [
      // Innsigelsen om fremdriften gjelder fristene i kravet (punkt 20), og ikke kravpostene.
      ...[...innsigelser].map((i): Utsagn => ({
        art: 'godtar_innsigelsen',
        innsigelse: i,
        for: i === 'ikke hindret' ? utsagn.flatMap((u) => (u.art === 'svarer' ? [u.post.id] : [])) : 'alle',
      })),
      ...utsagn.flatMap((u): Utsagn[] =>
        u.art === 'svarer'
          ? [{ art: 'godtar', post: u.post, svar: dok, hvis: [[], ...u.linjer.map((l) => l.hvis), ...[...innsigelser].map((i) => [i])] }]
          : []
      ),
    ];
  };

  const utsagnene = (d: KDokument): Utsagn[] => [
    ...d.krav.flatMap(kravet),
    ...d.svar.flatMap(svaret),
    ...d.utsagn.flatMap((u): Utsagn[] => {
      if (u.art === 'trekk') {
        const k = kravene.get(u.gjelder);
        return !k ? [] : k.spor === 'forhold' ? [{ art: 'trekker_paaberopelsen' }] : [{ art: 'trekker_alt', slag: k.spor }];
      }
      return u.art === 'aksept' ? aksepten(u.gjelder) : [];
    }),
  ];

  const ut: Dokument[] = [];
  let brev = 0;
  for (const h of journal) {
    if (h.art === 'henvisning') {
      const dag = ut.at(-1)?.dag ?? '2026-01-01';
      ut.push({ id: h.id, kanal: 'brev', part: 'BH', dag, utsagn: [{ art: 'endringsordre', dager: [] }] });
      brev += 1;
    }
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    const felles = { id: d.id, part: d.avsender, dag: dagenSendt({ id: d.id, dokument: d.id }, d) ?? '', utsagn: utsagnene(d) };
    if (erRegistrert(d.opplysninger)) ut.push({ ...felles, kanal: 'registrert', lagtTilAv: d.lagtTilAv, brevFoer: brev });
    else {
      ut.push({ ...felles, kanal: 'brev' });
      brev += 1;
    }
  }
  return ut;
}
