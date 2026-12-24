import { U, UAVKLART } from './format.ts'
import type {
  Brev, Dag, Forloep, Kravpost, Leser, PostSvar, Svar,
  Uavklart, Ukjent, Utsagn, Varsel,
} from './format.ts'

// Beregningslogikken er prøvd i minnet. Node 22 var ikke tilgjengelig
// for å kjøre den ferdige TypeScript-fila direkte.

type Krav = Extract<Utsagn, { hva: 'krever' }>
type Varselsvar = Extract<Utsagn, { hva: 'om varselet' }>
type Rad = { b: Brev; u: Utsagn }
type Kravrad = { b: Brev; u: Krav }
type Uklar = Ukjent | Uavklart
type Innsigelser = Exclude<PostSvar['innsigelser'], string>
type Innsigelse = Innsigelser[string]
type Post = Omit<PostSvar, 'innsigelser'> & { innsigelser: Innsigelser }
type Resultat = Omit<Svar, 'poster'> & { poster: Record<string, Post> }
type Valg = (nøkkel: string) => boolean

function hullrad(
  setning: string,
  forloep: string,
  ...lesninger: string[]
): Leser['hull'][number] {
  return { setning, forloep, lesninger }
}

export const hull: Leser['hull'] = [
  // 3, 4 og 8. Valg «trekk».
  hullrad(
    '3. En ny versjon må besvares på nytt. 4. Det siste en part selv har sagt om et spørsmål, gjelder.',
    'Dag 1 krever TE 100 i K1. Dag 2 godtar BH 100. Dag 3 krever TE 120 i K2. Dag 4 trekker TE K2.',
    'K2 erstattet hele K1. Etter trekket er det ikke noe krav, og summen er 0.',
    'Trekket gjelder bare K2. K1 er da siste versjon som ikke er trukket, og summen er 100.',
  ),

  // 4 og 5. Valg «kravbeløp».
  hullrad(
    '5. Partene er enige om beløpet når byggherren har godtatt det som er krevd, eller totalentreprenøren har godtatt byggherrens beløp.',
    'Dag 1 krever TE 100. Dag 2 svarer BH 80. Dag 3 godtar TE 80. Dag 4 svarer BH 100 i samme versjon.',
    'TEs siste utsagn om beløpet er 80. BHs siste utsagn er 100. De er ikke enige.',
    'Det som er krevd i versjonen, er fortsatt 100. BH har nå godtatt kravet, og partene er enige om 100.',
  ),

  // 3, 4 og 5. Valg «igjen».
  hullrad(
    '5. Innsigelsen er åpen til byggherren sier at varselet kom i tide, eller totalentreprenøren sier at de godtar innsigelsen.',
    'Dag 1 krever TE 100 på A etter 34.1.2. Dag 2 sier BH for sent. Dag 3 godtar TE innsigelsen. Dag 4 sier BH i tide. Dag 5 sier BH for sent igjen.',
    'BH ga opp innsigelsen dag 4. Innsigelsen dag 5 er ny og åpen.',
    'TEs siste utsagn om samme varsel gjelder fortsatt. Innsigelsen er godtatt, og posten er avklart til 0.',
  ),

  // 3, 4 og 5. Valg «grunn».
  hullrad(
    '4. Å godta noe er å godta det den andre hadde sagt da.',
    'Dag 1 krever TE 100 på A etter 34.1.2. Dag 2 sier BH for sent. Dag 3 godtar TE innsigelsen. Dag 4 sier BH ikke varslet.',
    'TE godtok at A kom for sent. TE har ikke godtatt at A mangler. Innsigelsen er åpen.',
    'Spørsmålet er om A kom i tide. TE har godtatt innsigelsen mot A, som fortsatt gjelder. Posten er avklart til 0.',
  ),

  // 7. Valg «tilbake».
  hullrad(
    '7. Løsningen spør byggherren når svaret om et varsel mangler for en kravpost, og når totalentreprenøren har endret noe svaret bygget på.',
    'A er datert dag 1. Dag 2 krever TE 100 på A. Dag 3 svarer BH i tide. Dag 4 retter TE datoen til dag 0. Dag 5 retter TE datoen tilbake til dag 1.',
    'En retting etter svaret utløser et nytt spørsmål som står til BH svarer.',
    'Dagens grunnlag er igjen det BH svarte på. Det er ikke lenger noe å spørre om.',
    'Det samme skillet oppstår hvis posten går fra A til A og B og tilbake til A.',
  ),

  // 4 og 7. Valg «nytt grunnlag».
  hullrad(
    '7. Løsningen spør byggherren når svaret om et varsel mangler for en kravpost, og når totalentreprenøren har endret noe svaret bygget på: varslene kravposten bygger på, datoen for varselet, eller påberopelsen, når den er trukket og sendt på nytt.',
    'Dag 1 krever TE 100 på A. Dag 2 svarer BH generelt om B. Dag 3 krever TE 120 på A og B i samme post.',
    'Postens varsler er endret etter svaret om B. BH spørres også om B.',
    'Svaret om B gjaldt også nye poster. Det bygget ikke på at denne posten viste til A. BH spørres ikke om B.',
  ),

  // 3, 4 og 5. Valg «utelatt».
  hullrad(
    '4. Den andre parten kan ikke endre det, og et brev som ikke nevner spørsmålet, endrer det ikke.',
    'Dag 1 krever TE 100 etter 34.3.3. Dag 2 sier BH for sent og svarer 80, eller 30 hvis for sent. Dag 3 svarer BH 90 uten å nevne følgen. Dag 4 godtar TE innsigelsen.',
    'Beløpet ved forsinkelse er et eget vilkår som BH ikke har endret. Posten er avklart til 30.',
    'Det er ett beløpsspørsmål per versjon og post. Det siste svaret erstatter hele det tidligere beløpssvaret. Posten er ikke avklart.',
  ),

  // 4 og 5. Valg «tidspunkt».
  hullrad(
    '5. Er kravet bare begrenset, er de enige om beløpet byggherren har oppgitt for det tilfellet.',
    'Dag 1 krever TE 100 etter 34.1.3. Dag 2 sier BH for sent. Dag 3 godtar TE innsigelsen. Dag 4 oppgir BH 40 for det tilfellet.',
    'Godtatt innsigelse og et oppgitt beløp er nok. Posten er avklart til 40.',
    'TE godtok det BH hadde sagt dag 3. Beløpet 40 var ikke oppgitt da. Posten er ikke avklart til 40 uten en ny aksept.',
    'Det samme skillet oppstår hvis BH endrer beløpet fra 30 til 40 etter aksepten, eller først oppgir beløpet i en ny versjon.',
  ),

  // 5 og 32.2. Valg «ordre».
  hullrad(
    '32.2. Retten til å påberope pålegget som en endring er tapt. En endringsordre står uansett (31.3).',
    'Dag 1 gir BH endringsordre. Dag 2 krever TE 100 på A etter 32.2. Dag 3 godtar BH 100 hvis i tide og sier at A kom for sent. Dag 4 godtar TE innsigelsen.',
    'Tapet etter 32.2 gir 0 for kravposten selv om endringsordren står.',
    'Pålegget er allerede en endring i kraft av ordren. Tap av retten til å påberope det som en endring rammer ikke denne posten. Beløpet er 100.',
    'Endringsordren står i begge lesninger.',
  ),

  // 5 og 34.4. Valg med varselet som nøkkel.
  hullrad(
    '34.4. Det er en innsigelse først når byggherren skriver hvilken følge det har.',
    'Dag 1 krever TE 100 etter 34.4. Dag 2 sier BH for sent med skriverFoelgen og oppgir 40 hvis for sent. Dag 3 godtar TE innsigelsen.',
    'BH har skrevet at kravet er tapt. Posten er avklart til 0.',
    'BH har skrevet at kravet er begrenset. Posten er avklart til 40.',
    'Formatet sier at følgen ble skrevet, men gir ikke selve følgen. Uten oppgitt beløp ved begrensning er alternativene 0 og en post som ikke er avklart.',
  ),

  // 2, 3 og 33.6.1. Lest sammen.
  hullrad(
    '33.6.1. Dagene. Hver ny versjon er et nytt varsel.',
    'Dag 1 varsler TE hindringen i A. Dag 2 krever TE 10 dager i K1 på A. Dag 3 svarer BH om begge varsler. Dag 4 krever TE 12 dager i K2 på A.',
    'Brukt i koden. K2 er selv et nytt varsel etter 33.6.1. A etter 33.4 består. Sett av varsler er derfor endret etter punkt 7.',
    'En kunne lese bare henvisningene i kravposten og få A i begge versjoner. Det ville utelate det nye varselet som raden uttrykkelig krever.',
  ),

  // 2 og 3. Lest sammen.
  hullrad(
    '2. Viser de ikke til noe varsel, er kravet selv varselet.',
    'Dag 1 krever TE 100 uten henvisning i K1. Dag 2 sier BH at K1 kom for sent. Dag 3 krever TE 120 uten henvisning i K2.',
    'Brukt i koden. K1 og K2 er ulike varselbrev. Innsigelsen mot K1 gjelder ikke K2.',
    'En kunne oppfatte kravet som samme varsel gjennom alle versjoner. Formatet identifiserer imidlertid varselet med brev og bestemmelse.',
  ),

  // 3, 4 og 5. Lest sammen.
  hullrad(
    '4. Å godta noe er å godta det den andre hadde sagt da.',
    'Dag 1 krever TE 100. Dag 2 svarer BH 80. Dag 3 godtar TE svaret fra dag 2. Dag 4 svarer BH 90.',
    'Brukt i koden. TE har sagt 80 og BH sier nå 90. Partene er ikke lenger enige.',
    'En kunne la den tidligere enigheten om 80 stå, eller flytte aksepten til 90. Begge deler ville se bort fra et av partenes siste utsagn.',
  ),

  // 4, 5 og 8. Lest sammen.
  hullrad(
    '8. Alle datoene en innsigelse er sagt, vises.',
    'Dag 1 krever TE 100 på A. Dag 2 sier BH for sent. Dag 3 sier BH i tide. Dag 4 sier BH for sent igjen i to brev.',
    'Brukt i koden. For gjeldende innsigelse mot A vises datoene 2 og 4, hver dato én gang.',
    'En kunne begynne på nytt etter dag 3 eller vise dag 4 to ganger. Punkt 8 ber om alle datoene, og formatet ber om datoer for varselet og posten.',
  ),

  // 4, 5 og 34.4. Lest sammen.
  hullrad(
    '34.4. At varselet kom for sent, er da bare en merknad.',
    'Dag 1 krever TE 100 etter 34.4. Dag 2 sier BH for sent og skriver følgen. Dag 3 gjentar BH for sent uten å skrive følgen.',
    'Brukt i koden. Dag 3 besvarer spørsmålet om tidspunkt, men oppgir ingen ny følge og gir ikke opp innsigelsen fra dag 2.',
    'En kunne la merknaden dag 3 erstatte hele innsigelsen. Punkt 5 sier at BH avslutter den ved å si i tide.',
  ),

  // 5 og 6. Lest sammen.
  hullrad(
    '5. Er kravet bare begrenset, er de enige om beløpet byggherren har oppgitt for det tilfellet.',
    'Dag 1 krever TE 100 etter 34.3.3. Dag 2 godtar BH 100 hvis i tide og sier for sent uten å oppgi noe annet beløp. Dag 3 godtar TE innsigelsen.',
    'Brukt i koden. Det finnes ikke noe oppgitt beløp for begrensningen. Posten er ikke avklart. Enigheten hvis i tide er fortsatt 100.',
    'En kunne bruke 100 eller 0 også ved begrensning. Punkt 5 knytter imidlertid 0 til tap og begrensning til et særskilt oppgitt beløp.',
  ),

  // 4 og formatets regel om henvisninger.
  hullrad(
    '4. Har utsagn samme dato, og betyr rekkefølgen noe, vises begge, og det er ikke avklart hva som gjelder.',
    'Dag 1 krever TE 100 på A. Dag 2 sier BH for første gang at A kom for sent. Dag 2 godtar TE innsigelsen.',
    'Brukt i koden. Aksepten viser til en innsigelse som må være sagt først. Den eneste mulige innsigelsen er fra dag 2.',
    'En kunne behandle begge rekkefølger som mulige fordi aksepten bare har varsel-id. Formatet sier at en henvisning kommer etter det den viser til.',
  ),

  // 2, 8 og 34.1.2. Lest sammen med formatets Kravpost.punkt.
  hullrad(
    '34.1.2. Totalentreprenøren. Ikke når saken gjelder en endring (34.1.1).',
    'Dag 1 krever TE 100 og oppgir A etter 34.1.2. Dag 2 sier BH for sent. Dag 3 gir BH endringsordre.',
    'Brukt i koden. Postens oppgitte bestemmelse og varsel leses som de står. Endringsordren står også.',
    'En kunne omklassifisere posten og fjerne varselet ved endringsordren. Formatet oppgir hvilken bestemmelse posten krever varsel etter, og gir ingen kobling fra ordren til en bestemt post.',
  ),

  // 4, 5 og 8. Lest sammen.
  hullrad(
    '8. Totalentreprenøren kan si at byggherrens svar eller innsigelse selv kom for sent. Det vises.',
    'Dag 1 krever TE 100 på A. Dag 2 sier BH for sent og godtar 100 hvis i tide. Dag 3 sier TE at innsigelsen kom for sent.',
    'Brukt i koden. Innsigelsen er fortsatt åpen, og posten er ikke avklart.',
    'En kunne regne innsigelsen som bortfalt. Punkt 8 overlater avgjørelsen av om noe kom for sent til partene. Svar har ikke noe eget felt for TEs utsagn.',
  ),
]

// 2 og 7. Rekkefølgen på henvisningene endrer ikke grunnlaget.
function sammeListe<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

// 4. To ulike svar gir bare usikkerhet i feltet som er ulikt.
// U beholdes dersom teksten allerede mangler et svar i en av lesningene.
function felles<T>(a: T, b: T, feil: Uklar): T | Uklar {
  if (a === b) return a
  if (Array.isArray(a) && Array.isArray(b) && sammeListe(a, b)) return a
  return a === U || b === U ? U : feil
}

// 4 og 6. Hver rekkefølge og hver lesning har sin egen ferdig beregnede
// sum. To uavklarte poster kan for eksempel ha en entydig samlet sum.
function flett(
  a: Resultat | undefined,
  b: Resultat,
  feil: Uklar,
): Resultat {
  if (!a) return b

  a.krav = felles(a.krav, b.krav, feil)
  a.sum = felles(a.sum, b.sum, feil)
  a.endringsordre = felles(a.endringsordre, b.endringsordre, feil)

  if (a.krav === U || a.krav === UAVKLART) {
    a.poster = Object.create(null)
    return a
  }

  for (const id in a.poster) {
    const p = a.poster[id]
    const q = b.poster[id]

    p.spoersmaal = felles(p.spoersmaal, q.spoersmaal, feil)
    p.enigeHvisITide = felles(p.enigeHvisITide, q.enigeHvisITide, feil)
    p.avklart = felles(p.avklart, q.avklart, feil)

    const x = p.innsigelser
    const y = q.innsigelser

    // 4 og 8. Uenighet om selve eksistensen av en innsigelse
    // gjelder både status og datoer, slik PostSvar angir.
    for (const v in x) {
      const i = x[v]
      const j = y[v]

      if (!j) {
        x[v] = { status: feil, datoer: feil }
        continue
      }

      if (i.datoer === UAVKLART || j.datoer === UAVKLART) {
        i.status = UAVKLART
      } else {
        i.status = felles(i.status, j.status, feil)
      }
      i.datoer = felles(i.datoer, j.datoer, feil)
    }

    for (const v in y) {
      if (!x[v]) x[v] = { status: feil, datoer: feil }
    }
  }

  return a
}

// 2. Varselet identifiseres med bestemmelsen og brevets id.
function brevId(v: Varsel): string {
  return v.slice(v.indexOf(':') + 1)
}

function varsler(p: Kravpost, b: Brev): Varsel[] {
  // 2. Uten henvisning er kravbrevet selv varselet.
  const v: Varsel[] = p.varsler?.length
    ? [...new Set(p.varsler)]
    : [`${p.punkt}:${b.id}`]

  // 33.4 og 33.6.1. Hver versjon av et krav på dager er også
  // et eget varsel om antall dager.
  if (p.punkt === '33.4') {
    const dager: Varsel = `33.6.1:${b.id}`
    if (!v.includes(dager)) v.push(dager)
  }

  // 33.6.2. Formatet har ingen forespørsel eller opplysning om
  // begrunnelse for å vente. Det uttrykkelig oppgitte varselet brukes.
  // Raden sier at løsningen ikke sperrer en innsigelse etter 33.6.1.
  return v.sort()
}

// 4. Uten avgrensning gjelder utsagnet også nye poster.
function gjelder(poster: string[] | undefined, id: string): boolean {
  return poster === undefined || poster.includes(id)
}

// 3 og 34.4. En merknad om regningsarbeid er ikke en innsigelse
// uten at BH også skriver hvilken følge den har.
function erInnsigelse(u: Varselsvar): boolean {
  return u.sier !== 'i tide' &&
    (!u.varsel.startsWith('34.4:') || u.skriverFoelgen === true)
}

// 3, 4 og 5. Beløpshistorikken gjelder bare denne versjonen og posten.
function lesBeløp(
  rader: Rad[],
  k: Krav,
  p: Kravpost,
  valg: Valg,
) {
  let bh: number | null = null
  let te = p.beloep
  let sen: number | null = null
  let utelatt = false

  for (let i = 0; i < rader.length; i++) {
    const u = rader[i].u

    // 3 og 4. Det siste svaret som nevner posten, gjelder.
    if (u.hva === 'svarer på beløpet' && u.versjon === k.versjon) {
      const nevnt = Object.hasOwn(u.beloep, p.id)
      if (nevnt) bh = u.beloep[p.id]

      // 4 og 5. Hold beløpet ved forsinkelse atskilt fra
      // beløpet hvis varselet kom i tide.
      if (u.hvisForSent && Object.hasOwn(u.hvisForSent, p.id)) {
        sen = u.hvisForSent[p.id]
        utelatt = false
      } else if (nevnt && sen !== null) {
        utelatt = true
      }
    }

    // 4. Aksepten peker på det konkrete svaret. Et senere svar
    // fra BH flytter ikke TEs aksept til et annet beløp.
    if (u.hva === 'godtar beløpet' && gjelder(u.poster, p.id)) {
      for (let j = i - 1; j >= 0; j--) {
        const { b, u: s } = rader[j]
        if (
          b.id === u.svar &&
          s.hva === 'svarer på beløpet' &&
          s.versjon === k.versjon &&
          Object.hasOwn(s.beloep, p.id)
        ) {
          te = s.beloep[p.id]
          break
        }
      }
    }
  }

  // 4 og 5. Se hullet om opprinnelig kravbeløp etter TEs aksept.
  const enige = bh === te || (bh === p.beloep && valg('kravbeløp'))
    ? bh
    : null

  return { enige, sen, utelatt }
}

// 3, 4, 5, 7 og 8. Les hele historikken om ett varsel for én post.
// Svaret om tidspunktet følger varselet også gjennom trekk av krav.
function lesVarsel(
  f: Forloep,
  rader: Rad[],
  k: Krav,
  p: Kravpost,
  v: Varsel,
  valg: Valg,
) {
  const id = brevId(v)

  // 1 og 7. Den oppgitte datoen er utgangspunktet for rettinger.
  let dag: Dag | undefined = Object.hasOwn(f.varselbrev, id)
    ? f.varselbrev[id].dag
    : undefined

  let grunnlag: Varsel[] | undefined
  let vedSvar: Varsel[] | undefined
  let datoVedSvar: Dag | undefined

  let svart = false
  let nyPåberopelse = false
  let bytte = false
  let rettet = false
  let trukket = false

  let siste: Varselsvar['sier'] | null = null
  let aksept: Varselsvar['sier'] | null = null
  let brudd = false
  const datoer: Dag[] = []

  let betinget: number | null = null
  let vedAksept: number | null = null

  for (const { b, u } of rader) {
    switch (u.hva) {
      case 'krever': {
        // 2, 3 og 7. Sammenlign hele settet av varsler for samme post.
        const post = u.poster.find(x => x.id === p.id)
        if (post) {
          const g = varsler(post, b)
          if (grunnlag && !sammeListe(grunnlag, g)) bytte = true
          grunnlag = g
        }
        break
      }

      // 7. Det er trekket sammen med ny påberopelse som
      // utløser spørsmålet om påberopelsen.
      case 'trekker påberopelsen':
        trukket = true
        break

      case 'påberoper på nytt':
        if (trukket) nyPåberopelse = true
        trukket = false
        break

      // 1, 4 og 7. Rettingen gjelder alle bestemmelsene brevet
      // brukes etter. Den endrer ikke datoen BH sa sin innsigelse.
      case 'retter datoen':
        if (u.brev === id && u.til !== dag) {
          rettet = true
          dag = u.til
        }
        break

      // 3, 4 og 5. Husk hva BH hadde oppgitt for denne versjonen
      // da TE eventuelt godtok innsigelsen.
      case 'svarer på beløpet':
        if (
          u.versjon === k.versjon &&
          u.hvisForSent &&
          Object.hasOwn(u.hvisForSent, p.id)
        ) {
          betinget = u.hvisForSent[p.id]
        }
        break

      case 'om varselet': {
        // 3 og 4. Et annet varsel eller en annen post endrer ingenting.
        if (u.varsel !== v || !gjelder(u.poster, p.id)) break

        // 7. Et nytt svar besvarer også et tidligere utløst spørsmål.
        // En merknad etter 34.4 er et svar om tidspunktet.
        svart = true
        nyPåberopelse = false
        bytte = false
        rettet = false
        vedSvar = grunnlag
        datoVedSvar = dag

        // 5. BH kan gi opp innsigelsen.
        if (u.sier === 'i tide') {
          if (aksept !== null) brudd = true
          siste = null
        } else if (erInnsigelse(u)) {
          // 3, 8 og 34.4. Alle datoene for denne posten og dette
          // varselet beholdes, også når innsigelsen gjentas.
          siste = u.sier
          if (datoer.at(-1) !== b.dag) datoer.push(b.dag)
        }
        break
      }

      case 'godtar innsigelsen':
        // 4 og 5. Aksepten gjelder det BH hadde sagt om varselet.
        if (u.varsel === v && siste !== null) {
          aksept = siste
          brudd = false
          vedAksept = betinget
        }
        break

      // 5. Aksept av beløpet er ikke aksept av innsigelsen.
      // 8. TEs protest mot tidspunktet for BHs innsigelse avgjør
      // ikke selv om innsigelsen gjelder.
      // 3. Trekk av en kravversjon sletter ikke varselsvaret.
      default:
        break
    }
  }

  // 7. En manglende bekreftelse og et endret grunnlag er selvstendige
  // grunner til å spørre. Ingen av dem endrer avklaringen.
  let spør = !svart || nyPåberopelse

  if (!spør && rettet) {
    spør = dag !== datoVedSvar || valg('tilbake')
  }

  if (!spør && bytte && grunnlag) {
    if (vedSvar && vedSvar.includes(v)) {
      spør = !sammeListe(vedSvar, grunnlag) || valg('tilbake')
    } else {
      spør = valg('nytt grunnlag')
    }
  }

  // 3, 4 og 5. En gjentakelse av det samme utsagnet endrer ikke
  // en aksept. Se hullene om ny innsigelse og endret begrunnelse.
  let godtatt = aksept !== null

  if (godtatt && siste !== null && brudd) {
    godtatt = valg('igjen')
  }
  if (godtatt && siste !== null && siste !== aksept) {
    godtatt = valg('grunn')
  }

  const inn: Innsigelse | null = siste === null
    ? null
    : { status: godtatt ? 'godtatt' : 'åpen', datoer }

  return { spør, inn, vedAksept }
}

function lesPost(
  f: Forloep,
  rader: Rad[],
  b: Brev,
  k: Krav,
  p: Kravpost,
  ordre: boolean,
  valg: Valg,
): Post {
  const innsigelser: Innsigelser = Object.create(null)
  const spoersmaal: Varsel[] = []
  const { enige, sen, utelatt } = lesBeløp(rader, k, p, valg)

  let åpen = false
  let tapt = false
  let begrenset = false
  let endretBeløp = false

  // 2 og 3. Bare varslene i den gjeldende versjonen teller.
  for (const v of varsler(p, b)) {
    const { spør, inn, vedAksept } = lesVarsel(f, rader, k, p, v, valg)

    // 7. Varslene gjennomgås i sortert rekkefølge.
    if (spør) spoersmaal.push(v)
    if (!inn) continue

    innsigelser[v] = inn

    // 5. Én åpen innsigelse er nok til at posten ikke er avklart.
    if (inn.status === 'åpen') {
      åpen = true
      continue
    }

    // 5. Følgen av en godtatt innsigelse følger varselets bestemmelse.
    const punkt = v.slice(0, v.indexOf(':'))

    switch (punkt) {
      case '32.2':
        // 32.2. Retten til å påberope pålegget som endring er tapt.
        // En endringsordre står uansett. Se hullet om beløpet.
        if (!ordre || valg('ordre')) tapt = true
        break

      case '33.4':
        // 33.4. Kravet på fristforlengelse er tapt.
        tapt = true
        break

      case '33.6.2':
        // 33.6.2. Kravet på fristforlengelse er tapt.
        tapt = true
        break

      case '34.1.2':
        // 34.1.2. Kravet på vederlagsjustering er tapt.
        tapt = true
        break

      case '34.4':
        // 34.4. skriverFoelgen opplyser ikke om BH skrev tap
        // eller begrensning. Prøv begge for dette varselet.
        if (valg(v)) {
          tapt = true
        } else {
          begrenset = true
          if (vedAksept !== sen) endretBeløp = true
        }
        break

      case '33.6.1':
        // 33.6.1. Begrenset til dagene den andre måtte forstå.
        begrenset = true
        if (vedAksept !== sen) endretBeløp = true
        break

      case '34.1.3':
        // 34.1.3. Tap av påløpte utgifter er en begrensning.
        begrenset = true
        if (vedAksept !== sen) endretBeløp = true
        break

      case '34.3.3':
        // 34.3.3. Begrenset til det den andre måtte forstå.
        begrenset = true
        if (vedAksept !== sen) endretBeløp = true
        break
    }
  }

  // 5 og 6. Avklaringen beregnes uavhengig av spørsmålene.
  // Enighet hvis i tide vises også når posten ikke er avklart.
  let avklart = enige

  if (åpen) {
    avklart = null
  } else if (tapt) {
    // 5. Bare når kravet ikke er tapt, kan det være bare begrenset.
    avklart = 0
  } else if (begrenset) {
    // 4 og 5. Uten et oppgitt beløp for dette tilfellet finnes
    // det ikke noe beløp å regne som avtalt ved begrensning.
    if (
      (utelatt && valg('utelatt')) ||
      (endretBeløp && valg('tidspunkt'))
    ) {
      avklart = null
    } else {
      avklart = sen
    }
  }

  return {
    innsigelser,
    spoersmaal,
    enigeHvisITide: enige,
    avklart,
  }
}

// 1, 3, 4 og 6. Beregn ett svar for én tillatt rekkefølge
// og én kombinasjon av lesninger.
function beregn(f: Forloep, rader: Rad[], valg: Valg): Resultat {
  let aktiv: Kravrad | null = null
  let ordre = false
  let tidligere: Kravrad[] = []

  for (const { b, u } of rader) {
    switch (u.hva) {
      case 'krever':
        // 3 og 4. Den nye versjonen inneholder hele kravet.
        aktiv = { b, u }
        tidligere.push(aktiv)
        break

      case 'trekker kravet':
        // 3, 4 og 8. Trekket er uttrykkelig knyttet til en versjon.
        if (aktiv?.u.versjon === u.versjon) aktiv = null
        tidligere = tidligere.filter(r => r.u.versjon !== u.versjon)
        break

      case 'trekker påberopelsen':
      case 'godtar avslaget på forholdet':
        // 3 og 8. Formatet oppgir at kravene i saken da faller bort.
        // Ny påberopelse er i seg selv ikke et nytt krav.
        aktiv = null
        tidligere = []
        break

      case 'gir endringsordre':
        // 32.2. En gitt endringsordre står uansett.
        ordre = true
        break

      // 8. Et avslag alene avgjør ikke om kravet faller bort.
      default:
        break
    }
  }

  // 3, 4 og 8. Prøv begge lesninger av trekk av siste versjon
  // bare dersom det finnes en eldre versjon som ikke er trukket.
  if (!aktiv && tidligere.length && valg('trekk')) {
    aktiv = tidligere[tidligere.length - 1]
  }

  const poster: Record<string, Post> = Object.create(null)
  let sum = 0

  if (aktiv) {
    for (const p of aktiv.u.poster) {
      const svar = lesPost(f, rader, aktiv.b, aktiv.u, p, ordre, valg)
      poster[p.id] = svar

      // 6. Bare avklarte beløp tas med i summen.
      if (typeof svar.avklart === 'number') sum += svar.avklart
    }
  }

  return {
    krav: aktiv?.u.versjon ?? null,
    poster,
    sum,
    endringsordre: ordre,
  }
}

// 3–8 og tabellen. Et valg prøves bare dersom beregningen faktisk
// kommer til det aktuelle teksthullet. Samme lesning brukes konsekvent
// i hele forløpet. Bare felt med ulike resultater får U.
function lesninger(f: Forloep, rader: Rad[]): Resultat {
  let resultat: Resultat | undefined
  const valgte: Record<string, boolean | undefined> = Object.create(null)

  function prøv(): void {
    const nye: string[] = []

    const svar = beregn(f, rader, nøkkel => {
      if (valgte[nøkkel] === undefined) {
        valgte[nøkkel] = false
        nye.push(nøkkel)
      }
      return valgte[nøkkel] === true
    })

    resultat = flett(resultat, svar, U)

    while (nye.length) {
      const nøkkel = nye.pop()!
      valgte[nøkkel] = true
      prøv()
      delete valgte[nøkkel]
    }
  }

  prøv()
  return resultat!
}

// 1 og 4. En uttrykkelig henvisning i et brev bestemmer
// rekkefølgen også når brevene har samme dato.
function viserTil(u: Utsagn, b: Brev): boolean {
  switch (u.hva) {
    case 'godtar beløpet':
      return u.svar === b.id

    case 'retter datoen':
      return u.brev === b.id

    case 'trekker kravet':
    case 'svarer på beløpet':
      return b.utsagn.some(
        s => s.hva === 'krever' && s.versjon === u.versjon,
      )

    case 'krever':
      return u.poster.some(
        p => p.varsler?.some(v => brevId(v) === b.id),
      )

    default:
      return 'varsel' in u && brevId(u.varsel) === b.id
  }
}

// 3, 4 og 8. Utsagn som trekker en versjon eller alle krav.
function trekker(u: Utsagn): boolean {
  return u.hva === 'trekker kravet' ||
    u.hva === 'trekker påberopelsen' ||
    u.hva === 'godtar avslaget på forholdet'
}

// 3, 4, 5 og 7. Finn par der rekkefølgen kan ha betydning.
// Det er tilstrekkelig å prøve én rekkefølge for utsagn som ikke
// kan påvirke hverandres resultat.
function berører(x: Utsagn, y: Utsagn): boolean {
  switch (x.hva) {
    case 'krever':
      return y.hva === 'krever' ||
        trekker(y) ||
        y.hva === 'om varselet'

    case 'trekker påberopelsen':
      return y.hva === 'påberoper på nytt'

    case 'påberoper på nytt':
      return y.hva === 'om varselet'

    case 'retter datoen':
      if (y.hva === 'om varselet') {
        return x.brev === brevId(y.varsel)
      }
      return y.hva === 'retter datoen' &&
        x.brev === y.brev &&
        x.til !== y.til

    case 'om varselet':
      return y.hva === 'om varselet' &&
        x.varsel === y.varsel &&
        x.sier !== y.sier &&
        (!x.poster || x.poster.some(p => gjelder(y.poster, p)))

    case 'godtar innsigelsen':
      return (y.hva === 'om varselet' && x.varsel === y.varsel) ||
        (y.hva === 'svarer på beløpet' && y.hvisForSent !== undefined)

    case 'innsigelsen kom for sent':
      return y.hva === 'om varselet' && x.varsel === y.varsel

    case 'godtar beløpet':
      return y.hva === 'godtar beløpet' && x.svar !== y.svar

    case 'svarer på beløpet':
      return y.hva === 'svarer på beløpet' && x.versjon === y.versjon

    case 'godtar avslaget på forholdet':
      return y.hva === 'avslår forholdet'

    default:
      return false
  }
}

function konflikt(x: Utsagn, y: Utsagn): boolean {
  return berører(x, y) || berører(y, x)
}

function brevkonflikt(a: Brev, b: Brev): boolean {
  return a.utsagn.some(x => b.utsagn.some(y => konflikt(x, y)))
}

// 4. Et brev som godtar eller omtaler en bestemt innsigelse, må
// komme etter minst én slik innsigelse. Det samme gjelder en aksept
// av et avslag og en ny påberopelse etter et trekk.
function kanKommeNå(b: Brev, rest: Brev[], før: Brev[]): boolean {
  for (const u of b.utsagn) {
    if (rest.some(a => a !== b && viserTil(u, a))) return false

    let forutsetter: ((s: Utsagn) => boolean) | undefined

    if (
      u.hva === 'godtar innsigelsen' ||
      u.hva === 'innsigelsen kom for sent'
    ) {
      forutsetter = s =>
        s.hva === 'om varselet' &&
        s.varsel === u.varsel &&
        erInnsigelse(s)
    } else if (u.hva === 'godtar avslaget på forholdet') {
      forutsetter = s => s.hva === 'avslår forholdet'
    } else if (u.hva === 'påberoper på nytt') {
      forutsetter = s => s.hva === 'trekker påberopelsen'
    }

    if (forutsetter) {
      const gjelder = forutsetter
      if (
        !før.some(a => a.utsagn.some(gjelder)) &&
        rest.some(a => a !== b && a.utsagn.some(gjelder))
      ) {
        return false
      }
    }
  }

  return true
}

// 4. Prøv mulige rekkefølger av samtidige utsagn eller brev.
// Dersom et tillatt element kan flyttes forbi alle gjenværende
// elementer uten å påvirke svaret, kan det legges først.
function ordne<T>(
  rest: T[],
  kanPåvirke: (a: T, b: T) => boolean,
  tillatt: (x: T, rest: T[], før: T[]) => boolean,
  før: T[],
  ferdig: (rekkefølge: T[]) => void,
): void {
  if (rest.length === 0) {
    ferdig(før)
    return
  }

  for (let i = 0; i < rest.length; i++) {
    const x = rest[i]
    if (!tillatt(x, rest, før)) continue

    før.push(x)
    ordne(
      rest.filter((_, j) => i !== j),
      kanPåvirke,
      tillatt,
      før,
      ferdig,
    )
    før.pop()

    if (!rest.some(y => x !== y && kanPåvirke(x, y))) break
  }
}

export function les(forloep: Forloep): Svar {
  // 1 og 6. Bruk avsenderens dato. Tidspunktet for registrering,
  // lagtTil og tidligere visning inngår ikke i beregningen.
  const brev = forloep.brev.slice().sort((a, b) => a.dag - b.dag)
  const rader: Rad[] = []
  let resultat: Resultat | undefined

  // 1 og 4. Brevets utsagn holdes samlet. Rekkefølgen i utsagn[]
  // gir ingen prioritet mellom motstridende utsagn i samme brev.
  function fyll(bs: Brev[], i: number): void {
    if (i === bs.length) {
      // 4. Bare ulikt resultat mellom tillatte rekkefølger gir
      // UAVKLART. Et teksthull i en lesning gir U.
      resultat = flett(resultat, lesninger(forloep, rader), UAVKLART)
      return
    }

    const b = bs[i]
    const n = rader.length

    function leggInn(us: Utsagn[]): void {
      for (const u of us) rader.push({ b, u })
      fyll(bs, i + 1)
      rader.length = n
    }

    if (
      b.utsagn.length < 2 ||
      !b.utsagn.some((u, m) =>
        b.utsagn.some((v, j) => j > m && konflikt(u, v)),
      )
    ) {
      leggInn(b.utsagn)
    } else {
      ordne(b.utsagn, konflikt, () => true, [], leggInn)
    }
  }

  // 1 og 4. Ulike datoer gir fast rekkefølge. Bare dager med
  // flere brev trenger gjennomgang av mulige rekkefølger.
  function dager(i: number, sortert: Brev[]): void {
    while (i < brev.length && brev[i].dag !== brev[i + 1]?.dag) {
      sortert.push(brev[i++])
    }

    if (i === brev.length) {
      fyll(sortert, 0)
      return
    }

    let j = i + 2
    while (j < brev.length && brev[j].dag === brev[i].dag) j++

    ordne(
      brev.slice(i, j),
      brevkonflikt,
      kanKommeNå,
      sortert,
      bs => {
        dager(j, bs)
        bs.length = j
      },
    )
  }

  // 4. Den vanlige veien uten samtidige brev krever ingen
  // oppdeling i grupper eller gjennomgang av brevpermutasjoner.
  if (!brev.some((b, i) => b.dag === brev[i + 1]?.dag)) {
    fyll(brev, 0)
  } else {
    dager(0, [])
  }

  return resultat!
}
