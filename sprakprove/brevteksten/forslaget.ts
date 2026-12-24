/**
 * Prøve av forslaget i #3486: del 1 i byggherrens svar på et krav lister alt byggherren har svart om
 * forholdet, etter datoen. Leser bare journalen, ikke utledningen. Prøvekode, ikke en mal.
 */
type Standpunkt = { art: string; hjemmel?: string; i_tide?: boolean; resultat?: string };
type Svar = { spor: string; gjelder: string; standpunkter: Standpunkt[] };
type Data = {
  svar?: Svar[];
  krav?: { id: string; spor: string }[];
  opplysninger?: { hva: string; dato: string }[];
  brevnummer?: number;
};
export type Rad = { tidsstempel: string; aktor_rolle: string; data: unknown };

const MAANEDER =
  'januar februar mars april mai juni juli august september oktober november desember'.split(' ');
const datoen = (d: string): string =>
  `${Number(d.slice(8))}. ${MAANEDER[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const sendt = (r: Rad): string =>
  (r.data as Data).opplysninger?.find((o) => o.hva === 'sendt')?.dato ?? r.tidsstempel.slice(0, 10);

type Post = {
  dag: string;
  brev: string;
  forSent: boolean | null;
  resultat: string;
  gjelder: string;
  brevet: string;
  skjemaet: string[];
};

export type Vilkaaret = 'ingen' | 'svaret' | 'forholdet';

/** Alt byggherren har svart om forholdet, etter datoen. Samme dag: rekkefølgen er teksten, ikke når det ble lagt til. */
export function svarene(journal: readonly Rad[]): Post[] {
  const paaberopelsen = (id: string): string => {
    const r = journal.find((x) => (x.data as Data).krav?.some((k) => k.id === id))!;
    return `brev ${(r.data as Data).brevnummer}`;
  };
  const poster = journal.flatMap((r) => {
    const d = r.data as Data;
    if (r.aktor_rolle !== 'BH' || !Array.isArray(d.svar)) return [];
    return d.svar
      .filter((s) => s.spor === 'forhold')
      .map((s) => {
        const varsel = s.standpunkter.find((x) => x.art === 'rettidighet' && x.hjemmel === '32.2');
        const resultat = s.standpunkter.find((x) => x.art === 'forhold')!.resultat!;
        const forSent = varsel ? !varsel.i_tide : null;
        const lagtTil = d.opplysninger?.some((o) => o.hva === 'sendt');
        const brev = lagtTil ? 'byggherrens e-post' : `brev ${d.brevnummer}`;
        return { dag: sendt(r), brev, forSent, resultat, gjelder: s.gjelder };
      });
  });
  const noenForSent = poster.some((p) => p.forSent);
  return poster
    .map((p) => {
      const avslag = p.resultat === 'avslaatt';
      const eo = !avslag && !p.forSent;
      const iTide = noenForSent && p.forSent === false;
      const leddene = [
        ...(p.forSent
          ? [
              `gjorde byggherren gjeldende at varselet etter punkt 32.2 i ${paaberopelsen(p.gjelder)} kom for sent`,
            ]
          : iTide
            ? [
                `svarte byggherren at varselet etter punkt 32.2 i ${paaberopelsen(p.gjelder)} kom i tide`,
              ]
            : []),
        avslag
          ? 'avslo byggherren kravet på endringsordre'
          : eo
            ? 'ga byggherren endringsordre for forholdet'
            : 'svarte byggherren at pålegget innebærer en endring',
      ];
      const [foerste, andre] = leddene;
      return {
        ...p,
        brevet: `I ${p.brev} av ${datoen(p.dag)} ${foerste}${
          andre ? `, og ${andre.replace(' byggherren', '')}` : ''
        }.`,
        skjemaet: [
          ...(p.forSent
            ? ['Du har gjort gjeldende at varselet kom for sent.']
            : iTide
              ? ['Du har svart at varselet kom i tide.']
              : []),
          avslag
            ? 'Du har avslått forholdet.'
            : eo
              ? 'Du har gitt endringsordre.'
              : 'Du har svart at pålegget innebærer en endring.',
        ],
      };
    })
    .sort((a, b) => a.dag.localeCompare(b.dag) || a.brevet.localeCompare(b.brevet));
}

/** Det ene løsningen fyller ut: om svaret gjelder på vilkår. Byggherren ser det og sender det. */
export function vilkaaret(journal: readonly Rad[]): Vilkaaret {
  const paaberopt = journal
    .flatMap((r) =>
      ((r.data as Data).krav ?? [])
        .filter((k) => k.spor === 'forhold')
        .map((k) => ({ id: k.id, dag: sendt(r) }))
    )
    .sort((a, b) => a.dag.localeCompare(b.dag))
    .at(-1);
  const alle = svarene(journal);
  const siste = alle.at(-1);
  if (!siste || alle.every((p) => p.gjelder !== paaberopt?.id)) return 'forholdet';
  const sisteDag = alle.filter((p) => p.dag === siste.dag);
  const omVarselet = alle.filter((p) => p.forSent !== null);
  const sisteOmVarselet = omVarselet.filter((p) => p.dag === omVarselet.at(-1)!.dag);
  return sisteDag.some((p) => p.resultat !== 'godkjent') || sisteOmVarselet.some((p) => p.forSent)
    ? 'svaret'
    : 'ingen';
}

const hvis = {
  ingen: '',
  svaret: ' hvis byggherrens svar på forholdet ikke fører frem',
  forholdet: '',
};

export function brevet(journal: readonly Rad[], dager: number): string[] {
  const v = vilkaaret(journal);
  return [
    '1 Forholdet',
    ...svarene(journal).map((p) => p.brevet),
    ...(v === 'svaret' ? ['Byggherren avslår derfor kravet om fristforlengelse.'] : []),
    ...(v === 'forholdet'
      ? ['Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.']
      : []),
    '2 Fristforlengelse',
    ...(v === 'svaret'
      ? ['Del 2 gjelder bare dersom byggherrens svar på forholdet (del 1) ikke fører frem.']
      : []),
    `Godkjent fristforlengelse${hvis[v]}: ${dager} dager`,
  ];
}

export function skjemaet(journal: readonly Rad[]) {
  const v = vilkaaret(journal);
  return {
    rader: svarene(journal).map((p) => ({
      dato: datoen(p.dag),
      brev: p.brev,
      tekst: p.skjemaet.join(' '),
    })),
    vilkaaret:
      v === 'svaret'
        ? 'Du avslår derfor kravet om fristforlengelse. Svarene under gjelder bare hvis svaret på forholdet ikke fører frem.'
        : null,
  };
}

/** Faste setninger for brevene uten svar på et krav (funn 1, 2 og 4). */
export const FORESPORSELEN =
  'Forespørselen endrer ikke det byggherren har svart om forholdet og varslene.';
export const AKSEPTEN =
  'Aksepten gjelder antallet dager. Den sier ikke noe om forholdet eller varslene.';
