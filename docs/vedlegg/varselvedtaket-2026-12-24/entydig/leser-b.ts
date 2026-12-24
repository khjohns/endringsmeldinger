import { U, UAVKLART } from './format.ts'
import type {
  Brev, Forloep, Kravpost, Leser, PostSvar, Punkt, Svar,
  Uavklart, Ukjent, Utsagn, Varsel
} from './format.ts'

type Krav = Extract<Utsagn, { hva: 'krever' }>
type Versjon = { dag: number, brev: string, krav: Krav }
type Sak = {
  brev: Brev[]
  versjoner: Versjon[]
  ny: number
  ordre: boolean
}

const aldri = -Infinity

// Punkt 2 og rad 33.6.1. Henvisningen må dekke den påkrevde bestemmelsen.
// Formatet bruker brevets id i varselet og versjonens id i beløpssvar.
function grunnlag(k: Versjon, p: Kravpost): Varsel[] {
  const liste: Varsel[] = []
  let dekket = false

  for (const v of p.varsler ?? []) {
    if (!liste.includes(v)) liste.push(v)
    if (v.startsWith(p.punkt + ':')) dekket = true
  }

  // Punkt 2. Kravversjonen er selv varselet ved manglende henvisning.
  if (!dekket) liste.push((p.punkt + ':' + k.brev) as Varsel)

  // Rad 33.6.1. Hver versjon av et krav på dager er et nytt varsel.
  if (p.punkt === '33.4') {
    const dager = ('33.6.1:' + k.brev) as Varsel
    if (!liste.includes(dager)) liste.push(dager)
  }

  // Rad 33.6.2. Ingen automatisk forespørsel og ingen sperre mot 33.6.1.
  return liste
}

type Beløp = number | null | Uavklart
type Standpunkt = { dag: number, siden: number, verdi: Beløp }

function tomt(): Standpunkt {
  return { dag: aldri, siden: aldri, verdi: null }
}

// Punkt 4. Brevene gjennomgås etter dato. En gjentakelse bryter ikke
// enigheten. To forskjellige beløp samme dag gir et uavklart svar.
function si(s: Standpunkt, dag: number, verdi: number | undefined) {
  if (typeof verdi !== 'number') return

  if (s.verdi !== verdi) {
    s.verdi = s.dag === dag ? UAVKLART : verdi
    s.siden = dag
  }

  s.dag = dag
}

// Punkt 4–5. Godtakelsen må dekke dette spørsmålet etter siste endring.
// Et svar lik kravet trenger ingen særskilt godtakelse.
function enige(bh: Standpunkt, te: Standpunkt, krevd: number): Beløp {
  if (bh.verdi === UAVKLART || te.verdi === UAVKLART) return UAVKLART
  if (bh.verdi === krevd) return krevd
  return te.dag >= bh.siden && te.verdi === bh.verdi ? bh.verdi : null
}

// Punkt 3–5. De to beløpsspørsmålene følges hver for seg for hver part.
// Bare utsagn om den aktuelle versjonen inngår.
function beløp(sak: Sak, k: Versjon, p: Kravpost) {
  const tid = tomt()
  const sent = tomt()
  const jaTid = tomt()
  const jaSent = tomt()

  for (const b of sak.brev) {
    for (const u of b.utsagn) {
      if (u.hva === 'svarer på beløpet' && u.versjon === k.krav.versjon) {
        si(tid, b.dag, u.beloep[p.id])
        si(sent, b.dag, u.hvisForSent?.[p.id])
      }

      if (u.hva !== 'godtar beløpet') continue
      if (u.poster && !u.poster.includes(p.id)) continue

      // Punkt 4. Godtakelsen gjelder beløpene i brevet den viser til.
      // Samme dag kommer godtakelsen sist, uansett innlesingsrekkefølge.
      for (const a of sak.brev) {
        if (a.id !== u.svar || a.dag > b.dag) continue

        for (const r of a.utsagn) {
          if (r.hva !== 'svarer på beløpet') continue
          if (r.versjon !== k.krav.versjon) continue

          si(jaTid, b.dag, r.beloep[p.id])
          si(jaSent, b.dag, r.hvisForSent?.[p.id])
        }
      }
    }
  }

  return {
    tid: enige(tid, jaTid, p.beloep),
    sent: enige(sent, jaSent, p.beloep)
  }
}

// Punkt 2, 4 og 7. Følg overgangen fra en post uten varselet til en med.
// Flere versjoner samme dag har ingen oppgitt innbyrdes rekkefølge.
function lagtTil(sak: Sak, id: string, v: Varsel, svar: number): boolean | Ukjent {
  const ks = sak.versjoner
  let fantes = false
  let med = false
  let uten = false
  let borte = false
  let mulig = false

  for (let i = 0; i < ks.length;) {
    const dag = ks[i].dag
    let nåMed = false
    let nåUten = false
    let nåBorte = false
    let kanFølge = false

    do {
      const k = ks[i++]
      const p = k.krav.poster.find(x => x.id === id)

      if (!p) {
        nåBorte = true
      } else if (!grunnlag(k, p).includes(v)) {
        nåUten = true
      } else {
        nåMed = true

        // Punkt 4. Svaret kommer etter varselet og etter kravet det besvarer.
        if (dag === svar && k.brev !== v.slice(v.indexOf(':') + 1)) {
          const ogsåBeløp = sak.brev.some(b =>
            b.dag === dag &&
            b.utsagn.some(u =>
              u.hva === 'om varselet' &&
              u.varsel === v &&
              (!u.poster?.length || u.poster.includes(id))
            ) &&
            b.utsagn.some(u =>
              u.hva === 'svarer på beløpet' &&
              u.versjon === k.krav.versjon
            )
          )

          if (!ogsåBeløp) kanFølge = true
        }
      }
    } while (i < ks.length && ks[i].dag === dag)

    // Punkt 7. Et sikkert tilfelle av tillegg er nok til å spørre.
    if ((dag > svar && nåMed) || kanFølge) {
      if (dag > svar && uten && !med && !borte) return true
      if (uten || (borte && fantes) || nåUten) mulig = true
    }

    fantes ||= nåMed || nåUten
    med = nåMed
    uten = nåUten
    borte = nåBorte
  }

  return mulig ? U : false
}

// Punkt 3, 4 og 8. Samme svar kan være sagt på mange datoer.
// Godtakelsen gjelder en innsigelse som allerede var fremsatt.
function lesVarsel(sak: Sak, id: string, v: Varsel) {
  const skille = v.indexOf(':')
  const punkt = v.slice(0, skille) as Punkt
  const brev = v.slice(skille + 1)
  const datoer: number[] = []

  let tid = aldri
  let sent = aldri
  let ja = aldri
  let rettet = aldri

  for (const b of sak.brev) {
    for (const u of b.utsagn) {
      if (u.hva === 'om varselet' && u.varsel === v) {
        // Punkt 4. Et generelt svar når også nye poster.
        if (u.poster?.length && !u.poster.includes(id)) continue

        // Punkt 3. «Ikke varslet» og «for sent» er samme svar.
        if (u.sier === 'i tide') {
          tid = b.dag
        } else if (sent !== b.dag) {
          // Punkt 8. Alle forskjellige datoer i stigende rekkefølge.
          sent = b.dag
          datoer.push(sent)
        }
      } else if (u.hva === 'godtar innsigelsen' && u.varsel === v) {
        // Punkt 4–5. Godtakelsen er knyttet til varselet.
        ja = b.dag
      } else if (u.hva === 'retter datoen' && u.brev === brev) {
        // Punkt 7. Det er dagen for rettelsen som avgjør om den er ny.
        rettet = b.dag
      }

      // Punkt 8. «Innsigelsen kom for sent» endrer ingen svar.
    }
  }

  const svar = Math.max(tid, sent)

  // Punkt 4. Motstrid på siste svardato kan ikke løses ved sortering.
  const konflikt = tid === sent && tid !== aldri

  // Punkt 7. Nye spørsmål sletter ikke tidligere svar eller godtakelser.
  const ny = Math.max(rettet, sak.ny)
  let spør: boolean | Ukjent = svar === aldri || konflikt || ny > svar

  if (!spør) {
    if (sak.versjoner.length > 1) spør = lagtTil(sak, id, v, svar)
    if (spør === false && ny === svar) spør = U
  }

  // Punkt 4–5 og rad 34.4. En merknad kan aldri bli en innsigelse.
  const innsigelse = punkt !== '34.4' && sent > tid

  // Punkt 4–5. Etter et svar om at varselet kom i tide må en ny
  // innsigelse godtas på nytt. En gjentakelse alene krever ikke dette.
  const godtatt = innsigelse && datoer.some(d => d > tid && d <= ja)

  return { punkt, spør, konflikt, innsigelse, godtatt, datoer }
}

// Punkt 3–6. Skillet mellom 0 og null er synlig i posten, men ikke i summen.
function lesPost(sak: Sak, k: Versjon, p: Kravpost) {
  const { tid, sent } = beløp(sak, k, p)
  const innsigelser: Exclude<PostSvar['innsigelser'], string> = {}
  const spørsmål: Varsel[] = []
  const grupper = new Map<Punkt, { antall: number, ja: number }>()

  let usikkert = false
  let sperret = tid === UAVKLART || sent === UAVKLART

  for (const v of grunnlag(k, p)) {
    const s = lesVarsel(sak, p.id, v)

    // Punkt 7. Uklarhet om ett medlem gjør selve spørsmålslista ukjent.
    if (s.spør === U) usikkert = true
    else if (s.spør) spørsmål.push(v)

    // Punkt 4. Motstrid om et spørsmål rammer hele posten.
    if (s.konflikt) {
      sperret = true

      // Rad 34.4. Det kan heller ikke ved motstrid bli en innsigelse.
      if (s.punkt !== '34.4') {
        innsigelser[v] = { status: UAVKLART, datoer: UAVKLART }
      }
    } else if (s.innsigelse) {
      // Punkt 5 og 8. En godtatt innsigelse vises fortsatt.
      innsigelser[v] = {
        status: s.godtatt ? 'godtatt' : 'åpen',
        datoer: s.datoer
      }

      if (!s.godtatt) sperret = true
    }

    // Punkt 5. Tell også varsler det ikke er gjort innsigelse mot.
    let g = grupper.get(s.punkt)
    if (!g) {
      g = { antall: 0, ja: 0 }
      grupper.set(s.punkt, g)
    }

    g.antall++
    if (s.godtatt) g.ja++
  }

  let begrenset = false
  let tapt = false
  let muligTap = false
  let pålegg = false
  let annen = false

  for (const [punkt, g] of grupper) {
    if (!g.ja) continue

    // Punkt 5. Minst én godtatt innsigelse utløser spørsmålet
    // om hvilket beløp som gjelder ved for sen varsling.
    begrenset = true
    if (punkt !== '32.2') annen = true

    // Punkt 5 siste strekpunkt. Ikke alle etter bestemmelsen er godtatt.
    if (g.ja < g.antall) continue

    switch (punkt) {
      // Rad 33.4, 33.6.2 og 34.1.2. Kravet er tapt.
      case '33.4':
      case '33.6.2':
      case '34.1.2':
        tapt = true
        break

      // Rad 33.6.1, 34.1.3 og 34.3.3 sier begrensning.
      // Ved flere varsler kan punkt 5 siste strekpunkt gi et annet svar.
      case '33.6.1':
      case '34.1.3':
      case '34.3.3':
        if (g.antall > 1) muligTap = true
        break

      // Rad 32.2 og punkt 8 skiller pålegget fra beløpet.
      case '32.2':
        pålegg = true
        break

      // Rad 34.4. Ingen innsigelse kan godtas etter denne raden.
      case '34.4':
        break
    }
  }

  // Punkt 3–6. En åpen innsigelse hindrer også avklaring til null kroner.
  let avklart: PostSvar['avklart'] = null
  let bidrag: Svar['sum'] = 0

  if (!sperret && tid !== UAVKLART && sent !== UAVKLART) {
    // Punkt 3 og 5. Tap etter tabellen gir automatisk enighet om null.
    avklart = tapt ? 0 : begrenset ? sent : tid
    bidrag = avklart ?? 0

    if (!tapt && (muligTap || pålegg)) {
      // Punkt 3 og 5. Sammenlign begrensning med automatisk tap.
      // Ved valget mellom null kroner og ingen avklaring er bidraget 0.
      if (avklart !== 0) avklart = U
      if (bidrag !== 0) bidrag = U

      // Rad 32.2. En gitt ordre kan også innebære at innsigelsen
      // om pålegget ikke har noen virkning for beløpet.
      if (pålegg && sak.ordre && !annen) {
        if (tid !== 0) avklart = U
        if (tid !== null && tid !== 0) bidrag = U
      }
    }
  }

  // Punkt 6. Enighet om beløpet i tide vises uavhengig av innsigelser.
  const post: PostSvar = {
    innsigelser,
    spoersmaal: usikkert ? U : spørsmål.sort(),
    enigeHvisITide: tid,
    avklart
  }

  return { post, bidrag }
}

// Punkt 6. Regn også summen i hver mulig siste versjon ved datolikhet.
function beregn(sak: Sak, k: Versjon): Svar {
  const poster: Svar['poster'] = {}
  let sum: Svar['sum'] = 0

  for (const p of k.krav.poster) {
    const { post, bidrag } = lesPost(sak, k, p)

    if (p.id === '__proto__') {
      Object.defineProperty(poster, p.id, {
        value: post,
        enumerable: true,
        writable: true,
        configurable: true
      })
    } else {
      poster[p.id] = post
    }

    // Punkt 6. Bare avklarte poster inngår.
    if (bidrag === U) sum = U
    else if (sum !== U) sum += bidrag
  }

  return { krav: k.krav.versjon, poster, sum, endringsordre: sak.ordre }
}

export function les(forloep: Forloep): Svar {
  // Punkt 1 og 6. Bruk brevdatoen. Kopier før sortering.
  // Verken lagtTil eller rekkefølgen ved innlesing bestemmer utfallet.
  const brev = forloep.brev.slice().sort((a, b) => a.dag - b.dag)
  const versjoner: Versjon[] = []
  const trukket = new Set<string>()

  let trekk = aldri
  let avslag = aldri
  let ny = aldri
  let ordre = false

  for (const b of brev) {
    for (const u of b.utsagn) {
      switch (u.hva) {
        // Punkt 2–3. Hver versjon inneholder hele kravet.
        case 'krever':
          versjoner.push({ dag: b.dag, brev: b.id, krav: u })
          break

        // Punkt 3. Et trekk gjelder den angitte versjonen.
        case 'trekker kravet':
          trukket.add(u.versjon)
          break

        // Punkt 3, 7–8 og formatets uttrykkelige regler om trekk.
        case 'trekker påberopelsen':
          trekk = b.dag
          break

        case 'godtar avslaget på forholdet':
          avslag = b.dag
          break

        // Punkt 7. Ny påberopelse utløser nye spørsmål.
        case 'påberoper på nytt':
          ny = b.dag
          break

        // Rad 32.2. En gitt ordre står uansett senere utsagn.
        case 'gir endringsordre':
          ordre = true
          break

        // Punkt 8. Avslag alene avgjør ikke kravpostene.
        case 'avslår forholdet':
          break
      }
    }
  }

  const tom: Svar = {
    krav: null,
    poster: {},
    sum: 0,
    endringsordre: ordre
  }

  const siste = versjoner[versjoner.length - 1]

  // Punkt 3–4. Et trekk gjenoppliver ingen eldre versjon.
  // Godtakelsen av avslaget kommer sist samme dag.
  if (!siste || siste.dag < trekk || siste.dag <= avslag) return tom

  const sak: Sak = { brev, versjoner, ny, ordre }
  let svar: Svar | undefined
  let flere = false

  // Punkt 3–4. Samme dato gir ingen oppgitt rekkefølge
  // mellom to selvstendige versjoner av kravet.
  for (let i = versjoner.length - 1; i >= 0; i--) {
    const k = versjoner[i]
    if (k.dag !== siste.dag) break

    const kandidat = trukket.has(k.krav.versjon) ? tom : beregn(sak, k)

    if (!svar) {
      svar = kandidat
    } else if (svar.krav !== kandidat.krav) {
      flere = true

      // Punkt 6. En felles sum kan være kjent selv om versjonen er ukjent.
      if (svar.sum !== kandidat.sum) svar = { ...svar, sum: U }
    }
  }

  if (!svar) return tom

  // Punkt 3–4 og formatet. Ved trekk og ny påberopelse samme dag
  // tilhører dagens krav den nye påberopelsen.
  if (
    siste.dag === trekk &&
    svar.krav !== null &&
    !brev.some(b =>
      b.dag === trekk &&
      b.utsagn.some(u => u.hva === 'påberoper på nytt')
    )
  ) {
    // Punkt 3–4. Ellers mangler rekkefølgen mellom trekk og nytt krav.
    return { ...tom, krav: U, sum: svar.sum === 0 ? 0 : U }
  }

  return flere ? { ...tom, krav: U, sum: svar.sum } : svar
}

export const hull: Leser['hull'] = [
  {
    setning:
      'Punkt 3: «De to siste gjelder den siste versjonen av kravet.»',
    forloep:
      'Dag 1 krever TE 100 kr i K1 og 120 kr i K2. Dag 2 svarer BH 100 kr på K1 og 120 kr på K2.',
    lesninger: [
      'K1 kan være den siste versjonen og gi 100 kr.',
      'K2 kan være den siste versjonen og gi 120 kr.',
      'Punkt 4 ordner svar og godtakelser samme dag, men ordner ikke to kravversjoner. Koden gir U for krav og for sum når summene er forskjellige. Den beholder en felles sum.'
    ]
  },
  {
    setning:
      'Punkt 3: «Er den siste versjonen trukket, er det ikke noe krav.»',
    forloep:
      'Dag 1 trekker TE påberopelsen og sender K1 på 100 kr uten å si at forholdet påberopes på nytt. Dag 2 svarer BH 100 kr.',
    lesninger: [
      'Trekket kom etter K1. Det finnes ikke lenger noe krav.',
      'K1 kom etter trekket og er et nytt krav på 100 kr.',
      'Formatet angir rekkefølgen når det også finnes en ny påberopelse samme dag. Uten den gir koden U for krav og U for sum dersom kravet kan bidra med et beløp forskjellig fra null.'
    ]
  },
  {
    setning:
      'Punkt 3: «Er den siste versjonen trukket, er det ikke noe krav.»',
    forloep:
      'Dag 1 krever TE 100 kr i K1 og trekker uttrykkelig K1 samme dag. Dag 2 svarer BH 100 kr på K1.',
    lesninger: [
      'Trekket viser til K1 og forutsetter at K1 finnes. Koden leser derfor K1 som trukket.',
      'Kravet og trekket kan oppfattes som to ulike utsagn samme dag om hvorvidt kravet står. Den uttrykkelige regelen om trekk av den siste versjonen taler for den første lesningen.'
    ]
  },
  {
    setning:
      'Punkt 4: «Har en part sagt to ulike ting om det samme spørsmålet, vises begge, og verken svaret eller kravposten er avklart.»',
    forloep:
      'Dag 1 krever TE 100 kr. Dag 2 svarer BH 100 kr hvis varselet kom i tide, men gir to forskjellige beløp på 40 og 60 kr hvis det kom for sent. Ingen gjør innsigelse.',
    lesninger: [
      'Motstriden om det andre beløpsspørsmålet gjør hele kravposten uavklart. Koden følger den uttrykkelige formuleringen om kravposten og viser fortsatt enighet om 100 kr i tide.',
      'Bare motstrid om beløpet som faktisk kommer til anvendelse kunne ha hindret avklaring. Da ville posten vært avklart til 100 kr.'
    ]
  },
  {
    setning:
      'Punkt 4: «Å godta noe er å godta det den andre hadde sagt da. Endrer den andre svaret, må det godtas på nytt.»',
    forloep:
      'Dag 1 krever TE 100 kr. Dag 2 svarer BH 80 kr. Dag 3 godtar TE svaret. Dag 4 gjentar BH 80 kr.',
    lesninger: [
      'En gjentakelse endrer ikke svaret. Koden beholder enigheten om 80 kr.',
      'Hvert nytt svarbrev kunne krevd en egen godtakelse etter formuleringen om siste svar i punkt 5. Punkt 4 knytter imidlertid ny godtakelse til endring.'
    ]
  },
  {
    setning:
      'Punkt 4: «Endrer den andre svaret, må det godtas på nytt.»',
    forloep:
      'Dag 1 krever TE 100 kr. Dag 2 svarer BH 80 kr og TE godtar. Dag 3 svarer BH 70 kr. Dag 4 svarer BH igjen 80 kr.',
    lesninger: [
      'Endringen dag 3 bryter godtakelsen. Koden krever en ny godtakelse og viser ingen enighet.',
      'Godtakelsen kunne følge beløpet 80 kr når det kommer tilbake. Kravet om ny godtakelse ved endring taler mot dette.'
    ]
  },
  {
    setning:
      'Punkt 4: «Et brev som ikke nevner spørsmålet, endrer det ikke.»',
    forloep:
      'Dag 1 krever TE 100 kr. Dag 2 svarer BH 80 kr i tide og 40 kr for sent. Dag 3 godtar TE begge beløp. Dag 4 svarer BH bare 70 kr i tide.',
    lesninger: [
      'Punkt 3 skiller de to beløpsspørsmålene. Koden beholder enigheten om 40 kr for sent og krever ny godtakelse av 70 kr i tide.',
      'Et nytt beløpssvar kunne vært lest som en samlet erstatning for det gamle svaret. Regelen om spørsmål brevet ikke nevner taler mot dette.'
    ]
  },
  {
    setning:
      'Punkt 4: «Nevner byggherren ingen kravposter, gjelder svaret alle som bygger på varselet, også nye.»',
    forloep:
      'Dag 1 gjelder varsel A. Dag 2 sier BH generelt at A kom for sent. Dag 3 godtar TE innsigelsen. Dag 4 kommer en ny post på 100 kr som bygger på A etter 34.1.2.',
    lesninger: [
      'Svaret og godtakelsen gjelder varselet. Koden lar begge følge med til den nye posten og avklarer den til 0 kr.',
      'Bare byggherrens svar kunne vært lest som gjeldende for nye poster. Punkt 3 og formatets godtakelse med varsel som eneste nøkkel taler for at også godtakelsen følger varselet.'
    ]
  },
  {
    setning:
      'Punkt 5: «Bygger kravposten på flere varsler etter samme bestemmelse, er den tapt først når innsigelsen mot alle er godtatt. Til da er den bare begrenset.»',
    forloep:
      'Dag 1 og 2 varsler TE etter 34.1.3 i A og B. Dag 3 krever TE 100 kr på begge. Dag 4 gjør BH innsigelse mot begge og svarer 40 kr for sent. Dag 5 godtar TE begge innsigelser og beløpet.',
    lesninger: [
      'Når alle innsigelsene er godtatt, sier punkt 5 at hele posten er tapt. Beløpet er 0 kr.',
      'Rad 34.1.3 begrenser bare kravet. Punkt 5 kan gjelde vilkåret for tap der tabellen åpner for tap av hele posten. Da er beløpet 40 kr.',
      'Koden gir U når lesningene gir ulike resultater. Det samme gjelder 33.6.1 og 34.3.3. Ved valget mellom 0 kr og ingen avklaring er bidraget til summen fortsatt 0.'
    ]
  },
  {
    setning:
      'Punkt 5: «Bygger kravposten på flere varsler etter samme bestemmelse, er den tapt først når innsigelsen mot alle er godtatt. Til da er den bare begrenset.»',
    forloep:
      'Dag 1 og 2 varsler TE etter 34.1.2 i A og B. Dag 3 krever TE 100 kr. Dag 4 gjør BH innsigelse bare mot A og svarer 60 kr for sent. Dag 5 godtar TE innsigelsen og 60 kr.',
    lesninger: [
      'Koden leser «til da» sammen med regelen om godtatt innsigelse. Posten er begrenset til 60 kr.',
      'Det kunne vært nok med ett varsel uten innsigelse til å beholde beløpet i tide. Den uttrykkelige regelen om begrensning taler mot denne lesningen.'
    ]
  },
  {
    setning:
      'Punkt 5: «Uten en innsigelse gjelder det beløpet hvis varselet kom i tide.»',
    forloep:
      'Dag 1 og 2 varsler TE etter 34.1.2 i A og B. Dag 3 krever TE 100 kr. Dag 4 svarer BH 100 kr i tide og 60 kr for sent uten noen innsigelse.',
    lesninger: [
      'Koden bruker 100 kr fordi det ikke finnes noen innsigelse.',
      '«Til da er den bare begrenset» kunne isolert sett omfatte også tiden før noen innsigelse er fremsatt. Regelen om fravær av innsigelse gir her et uttrykkelig svar.'
    ]
  },
  {
    setning:
      'Rad 32.2: «Retten til å påberope pålegget som en endring er tapt. En endringsordre som er gitt, står uansett hva partene ellers sier (31.3)»',
    forloep:
      'Dag 1 varsler TE etter 32.2. Dag 2 krever TE 100 kr. Dag 3 gjør BH innsigelse og svarer 100 kr i tide og 40 kr for sent. Dag 4 godtar TE innsigelsen og beløpene. En ordre kan også være gitt dag 2.',
    lesninger: [
      'Tap av retten til å påberope endringen innebærer tap av hele kravposten og gir 0 kr.',
      'Raden avgjør retten til å påberope pålegget. Punkt 8 skiller forholdet fra kravposten. Beløpet ved godtatt innsigelse kan derfor være 40 kr.',
      'Med en stående ordre kan innsigelsen om pålegget også være uten virkning for beløpet, slik at 100 kr gjelder når ingen annen godtatt innsigelse begrenser posten.',
      'Koden gir U der disse lesningene gir ulike resultater. En gitt endringsordre står i alle lesningene.'
    ]
  },
  {
    setning:
      'Punkt 5: «En kravpost er avklart når ingen innsigelse mot varslene den bygger på, er åpen, og partene er enige om beløpet.»',
    forloep:
      'Dag 1 varsler TE etter 33.4. Dag 2 krever TE 10 dager. Dag 3 gjør BH innsigelse etter både 33.4 og 33.6.1. Dag 4 godtar TE bare innsigelsen etter 33.4.',
    lesninger: [
      'Den åpne innsigelsen etter 33.6.1 hindrer avklaring. Koden viser ingen avklaring selv om 33.4 gir tap.',
      'En innsigelse som ikke kan endre beløpet på 0 dager kunne vært sett bort fra. Vilkåret om at ingen innsigelse er åpen taler mot dette.'
    ]
  },
  {
    setning:
      'Punkt 7: «Løsningen spør byggherren om et varsel når svaret mangler eller ikke er avklart for en kravpost.»',
    forloep:
      'Dag 1 varsler TE i A. Dag 2 krever TE 100 kr. Dag 3 sier BH utvetydig at A kom for sent. TE har ikke godtatt innsigelsen.',
    lesninger: [
      'Byggherren har gitt et entydig svar. Koden spør ikke på nytt alene fordi innsigelsen er åpen.',
      'Et åpent spørsmål mellom partene kunne utløst et nytt spørsmål til BH. Punkt 4 omtaler et uavklart svar ved motstrid, mens punkt 5 særskilt omtaler en åpen innsigelse.'
    ]
  },
  {
    setning:
      'Punkt 7: «Den spør også når totalentreprenøren etter svaret har lagt varselet til en kravpost fra før, rettet datoen for varselet eller påberopt forholdet på nytt.»',
    forloep:
      'Dag 1 varsler TE i A. Dag 2 krever TE 100 kr med A. Dag 3 svarer BH at A kom i tide, og TE retter datoen for A samme dag.',
    lesninger: [
      'Rettelsen kom etter svaret. BH skal spørres igjen.',
      'Svaret kom etter rettelsen. BH skal ikke spørres igjen.',
      'Punkt 4 ordner et svar i forhold til det det besvarer. Det fremgår ikke om svaret gjelder rettelsen eller bare det opprinnelige varselet. Koden gir U for spørsmålslista når forskjellen har betydning. Det samme gjelder ny påberopelse samme dag.'
    ]
  },
  {
    setning:
      'Punkt 7: «Den spør også når totalentreprenøren etter svaret har lagt varselet til en kravpost fra før, rettet datoen for varselet eller påberopt forholdet på nytt.»',
    forloep:
      'Dag 1 varsler TE i A og B. Dag 2 krever TE 100 kr på A. Dag 3 svarer BH generelt om B. Samme dag legger TE B til posten i en ny versjon på 110 kr.',
    lesninger: [
      'B ble lagt til etter svaret. BH skal spørres om B igjen.',
      'BH svarte om B etter at posten var endret. Det er ikke nødvendig å spørre igjen.',
      'Koden gir U for spørsmålslista med mindre svaret nødvendigvis kommer etter den nye versjonen, eksempelvis fordi samme brev besvarer beløpet i versjonen.'
    ]
  },
  {
    setning:
      'Punkt 7: «Den spør også når totalentreprenøren etter svaret har lagt varselet til en kravpost fra før, rettet datoen for varselet eller påberopt forholdet på nytt.»',
    forloep:
      'Dag 1 varsler TE i A og B. Dag 2 krever TE 100 kr på post P med A. Dag 3 svarer BH om B. Dag 4 inneholder kravet bare post Q på 50 kr. Dag 5 kommer P tilbake med 110 kr på B.',
    lesninger: [
      'P er en kravpost fra før fordi den tidligere har hatt samme id. BH skal spørres igjen om B.',
      'P er en ny post fordi den ikke var med i forrige versjon. Det generelle svaret gjelder også nye poster.',
      'Koden gir U for spørsmålslista når dette skillet avgjør om det skal spørres. Tilsvarende usikkerhet kan følge av flere ulike versjoner samme dag.'
    ]
  },
  {
    setning:
      'Punkt 7: «Den spør også når totalentreprenøren etter svaret har lagt varselet til en kravpost fra før, rettet datoen for varselet eller påberopt forholdet på nytt.»',
    forloep:
      'Dag 1 varsler TE i A etter 34.1.2. Dag 2 krever TE 100 kr. Dag 3 gjør BH innsigelse mot A. Dag 4 godtar TE innsigelsen. Dag 5 retter TE datoen for A.',
    lesninger: [
      'Koden spør BH igjen og beholder den godtatte innsigelsen og avklaringen til 0 kr.',
      'Rettelsen kunne opphevet svaret og godtakelsen. Punkt 7 sier at det skal spørres igjen, mens punkt 3 og 4 lar svar bestå til de endres.'
    ]
  },
  {
    setning:
      'Punkt 8: «Alle datoene en innsigelse er sagt, vises.»',
    forloep:
      'Dag 1 varsler TE i A. Dag 2 krever TE 100 kr. Dag 3 sier BH at A kom for sent. Dag 4 sier BH at A kom i tide. Dag 5 sier BH igjen at A kom for sent.',
    lesninger: [
      'Koden viser dag 3 og 5 for den innsigelsen som nå gjelder varsel A. En eventuell godtakelse før dag 4 gjelder ikke den nye innsigelsen.',
      'Dag 3 kunne vært utelatt fordi den tidligere innsigelsen ble gitt opp. Punkt 8 sier alle datoene, og punkt 3 knytter spørsmålet til ett varsel.'
    ]
  },
  {
    setning:
      'Rad 34.4: «At varselet mangler eller kom for sent, er da en merknad og ikke en innsigelse.»',
    forloep:
      'Dag 1 varsler TE om regningsarbeid. Dag 2 krever TE 100 kr. Dag 3 sier BH at varselet kom for sent og svarer 100 kr på beløpet.',
    lesninger: [
      'Koden viser ingen innsigelse, regner varselet som besvart og avklarer posten til 100 kr.',
      'Varsler etter 34.4 kunne vært utelatt fra spørsmålene fordi de ikke gir innsigelser. Punkt 7 gjelder imidlertid varsler, og tabellen tar med 34.4.'
    ]
  },
  {
    setning:
      'Rad 33.6.1: «Hver versjon er et nytt varsel, uten at noen viser til det»',
    forloep:
      'Dag 1 varsler TE etter 33.4 i A. Dag 2 krever TE 10 dager i K1. Dag 3 svarer BH om A og dagene i K1. Dag 4 krever TE igjen 10 dager i K2 med samme henvisning til A.',
    lesninger: [
      'Koden oppretter et nytt varsel etter 33.6.1 for K2 også når antallet dager er uendret. Svaret om A følger med.',
      'Det samme antallet dager kunne vært oppfattet som samme varsel. Formuleringen om hver versjon taler for et nytt varsel.'
    ]
  },
  {
    setning:
      'Rad 33.6.2: «Byggherren kan da ikke gjøre gjeldende at dagene kom for sent etter 33.6.1. Løsningen viser regelen, men sperrer ikke»',
    forloep:
      'Dag 1 svarer TE på en forespørsel med et krav på 10 dager. Dag 2 gjør BH innsigelse etter 33.6.1 og oppgir 4 dager for sent. Dag 3 godtar TE innsigelsen og beløpet.',
    lesninger: [
      'Koden behandler den registrerte innsigelsen og godtakelsen etter punkt 4 og 5. Den uttrykkelige regelen om at løsningen ikke sperrer, og punkt 8, taler for dette.',
      'Innsigelsen kunne vært utelatt eller satt uten virkning fordi byggherren ikke kan gjøre den gjeldende. Formatet har heller ikke et eget felt for å vise regelen eller fastslå at forespørselen oppfylte vilkårene.'
    ]
  }
]
