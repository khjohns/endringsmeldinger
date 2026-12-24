// De ulike reglene for hvilke krav som står når forholdet er gitt opp, til sammenligning (#3462). B er modellen.
import { type Regel, avkallet, forholdet, gittOpp, gyldige, oppgitt, sak } from './saken.ts';
import type { Sak, Utsagn } from './utsagn.ts';

const paaberopelser = (s: Utsagn[]) => s.filter((u) => u.hva === 'påberoper');
const sistePaaberopelse = (s: Utsagn[]) => { const v = paaberopelser(s), dag = Math.max(...v.map((x) => x.dag)); return v.filter((x) => x.dag === dag).map((x) => x.versjon); };
const sisteAvkall = (s: Utsagn[], k: { dag: number }, under: Parameters<Regel>[2], trekk = false) => Math.max(-Infinity, ...oppgitt(s).filter((o) => (o.trekk || !trekk) && k.dag <= o.dag && under.every((v) => gittOpp(v, o))).map((o) => (o.trekk ? Infinity : o.dag)));
const ALT = { krevd: true, godtatt: Infinity };
export const REGLENE: Record<string, { regel: Regel; les?: (s: Utsagn[]) => Utsagn[] }> = {
  /** B med ett ledd til: Har byggherren svart på kravposten etter godtakelsen, er den krevd igjen. Godtakelsene fra før er fortsatt strøket. */
  A: { regel: (s, k, under, p) => { const x = avkallet(s, k, under); return { ...x, krevd: x.krevd && !s.some((u) => u.hva === 'svarer' && 'versjon' in u.om && u.om.versjon === p?.versjon && u.om.post === p.id && u.dag > x.godtatt) }; } },
  /** Det totalentreprenøren hadde krevd og godtatt, er strøket. */
  B: { regel: avkallet },
  /** B slik den først var: Bare et nytt krav teller. */
  'B uten godtakelsen': { regel: (s, k, under) => (sisteAvkall(s, k, under) >= k.dag ? ALT : { krevd: false, godtatt: -Infinity }) },
  /** Kravene teller ikke så lenge partene er enige om avslaget. */
  C: { regel: (s, k, under) => (sisteAvkall(s, k, under, true) >= k.dag || forholdet(s) === 'enige om avslaget' ? ALT : { krevd: false, godtatt: -Infinity }) },
  /** C slik den står i bestillingen: Kravet viser til påberopelsen det er sendt under, og teller bare når den er den siste. Bare svarene på den leses. */
  hypotesen: {
    les: (s) => { const sist = sistePaaberopelse(s); return s.filter((u) => !('om' in u && 'forholdet' in u.om) || sist.includes(u.om.forholdet)); },
    regel: (s, _, under) => (!under.some((v) => sistePaaberopelse(s).includes(v.versjon)) || ['enige om avslaget', 'trukket'].includes(forholdet(s)) ? ALT : { krevd: false, godtatt: -Infinity }),
  },
  /** Den enkleste: Å godta avslaget er det samme som å trekke påberopelsen. */
  D: {
    regel: avkallet,
    les: (s) => s.map((u) => {
      if (u.hva !== 'godtar' || !('forholdet' in u.om)) return u;
      const foer = paaberopelser(s).filter((x) => x.dag < u.dag);
      return { hva: 'trekker', versjon: u.oppgir ?? sistePaaberopelse(foer.length ? foer : paaberopelser(s))[0], fra: u.fra, dag: u.dag, brev: u.brev } as Utsagn;
    }),
  },
};
export const lesMed = (n: string, s: Utsagn[]): Sak => sak((REGLENE[n].les ?? ((x) => x))(gyldige(s)), REGLENE[n].regel);
export const kort = (x: Sak) => {
  const k = (y: Sak['frist']) => (y === null || typeof y === 'string' ? y : [y.versjon, y.svar, y.avklart]);
  return [x.forholdet, k(x.vederlag), x.aapen, ...(x.frist ? [k(x.frist)] : [])];
};
