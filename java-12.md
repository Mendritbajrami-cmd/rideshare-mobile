# Java 12 · Validimi dhe siguria e pranimit

Projekti: https://github.com/Mendritbajrami-cmd/rideshare-mobile

## Çfarë ndërtova

Pranimi ekzistues nga Java 10/11 u forcua në server, jo vetëm në ndërfaqe.
Fshehja e butonit "Prano" nuk mjafton: kushdo mund ta thërrasë rrugën API
drejtpërdrejt me `fetch`. Prandaj vendimi për autorizim, statusin dhe vendet
merret vetëm nga serveri:

- Identiteti i shoferit vjen nga sesioni. Pronari lexohet nga udhëtimi
  (`shofer_id`, pastaj `pronari`). Nëse udhëtimi nuk ka pronar, askush nuk
  lejohet — u hoq rruga e vjetër ku mungesa e pronarit e lejonte çdo sesion.
  Lista e kërkesave nuk ka më rrugë alternative që kthen të gjitha kërkesat
  kur shoferi nuk zotëron asnjë udhëtim.
- Pranimi, ndryshimi i statusit, zbritja e një vendi dhe krijimi i njoftimit
  bëhen në një transaksion atomik. Para punës merret një kyç transaksioni për
  udhëtimin (`pg_advisory_xact_lock`), kështu që dy kërkesa për të njëjtin
  udhëtim nuk mund ta lexojnë të dyja "vende > 0". CTE-ja kontrollon
  `status = 'ne_pritje'` dhe `vende > 0` në të njëjtin çast.
- Rruga API validon ID-në dhe vendimin, dhe kthen kode të qarta:
  `401` pa sesion, `403` jo pronar, `404` kërkesë e panjohur, `409` pa vende
  ose e trajtuar, `400` hyrje e pavlefshme, `500` gabim i papritur.
- Përsëritja e të njëjtit pranim është idempotente: kthen `200` me
  `tashme: true`, pa e ulur vendin përsëri dhe pa shtuar njoftim të dytë.
- Kufizimi `udhetimet_vende_check CHECK (vende >= 0)` në `schema.sql` mbetet
  mbrojtja e fundit në databazë; nuk u shtua tabelë ose migrim i re.

## Përgatitja

Provat u ekzekutuan në serverin lokal `http://localhost:3000` kundër bazës
reale Neon, me sesione të ndara të krijuara për prova. Udhëtimet ishin
fiktive: `j12-valid`, `j12-auth`, `j12-tjeter`, `j12-pa-pronar`,
`j12-fundit` dhe `j12-dyfish`. Shoferi pronar ishte
`Mendritbajrami-cmd`; udhëtarët ishin llogari prove si
`prova-udhetar-valid`, `prova-a` dhe `prova-b`. Nuk u publikuan kredenciale,
cookies, token-e ose të dhëna reale. Të gjitha udhëtimet e provës u fshinë
pas ekzekutimit.

## Provat që bëra

### Rasti 1 · Pranimi i vlefshëm

- Udhëtimi `j12-valid`, kërkesa `K-50`, vendet para pranimit **2**.
- Veprimi: shoferi pronar thirri
  `POST /api/kerkesa/50` me `{"vendim":"pranuar"}`.
- Përgjigjja reale: `200 {"sukses":true,"vendim":"pranuar","vende":1,"tashme":false}`.
  Në databazë kërkesa u shënua `pranuar`, vendet mbetën **1** dhe u krijua
  njoftimi `N-13` vetëm për këtë kërkesë.
- Udhëtari e rilexoi faqen: `Vende të lira: 1`, statusi `U pranua` dhe
  teksti `Vendi u konfirmua`.
- Përsëritja me të njëjtën ID: `200 {"vende":null,"tashme":true}`. Vendet
  mbetën **1**, kërkesa mbeti `pranuar` dhe numri i njoftimeve mbeti **1**.

### Rasti 2 · Serveri refuzon veprimin e palejuar

- Nga sesioni i udhëtarit `MendritBajrami` u thirr
  `POST /api/kerkesa/51` për udhëtimin `j12-auth`, pronar i të cilit është
  `Mendritbajrami-cmd`. Përgjigjja: `403` me
  `{"gabim":"Vetëm shoferi pronar mund të përgjigjet.","kod":"NUK_JE_PRONAR"}`.
  Kërkesa mbeti `ne_pritje` dhe vendet mbetën **1**.
- I njëjti sesion shoferi provoi kërkesën `K-52` të udhëtimit `j12-tjeter`,
  që i përket `dikush-tjeter`: `403 NUK_JE_PRONAR`, vendet **1**, statusi
  `ne_pritje`.
- Udhëtimi `j12-pa-pronar` nuk ka pronar. Kërkesa `K-53` u refuzua me
  `403 NUK_JE_PRONAR`; kjo provon se mungesa e pronarit nuk hap rrugën për
  "këdo".
- Pa sesion: `401`. ID jo numerike `abc`: `400 ID_PAVLEFSHME`. ID e panjohur
  `999999`: `404 KERKESA_NUK_U_GJET`. Vendim i pavlefshëm: `400
  VENDIM_PAVLEFSHEM`.
- Thirrja u bë drejtpërdrejt në API, pa butonin e ndërfaqes; serveri gjithsesi
  e refuzoi.

### Rasti 3 · Vendi i fundit, vetëm një fitues

- Udhëtimi `j12-fundit` u krijua me **1** vend dhe dy kërkesa në pritje:
  `K-54` (`prova-a`) dhe `K-55` (`prova-b`).
- Të dy thirrjet u nisën pa pritur përfundimin e së parës me
  `Promise.all([...])`. Përgjigjet reale: njëra `200`, tjetra `409` me
  `{"gabim":"Nuk ka më vende të lira.","kod":"PA_VENDE"}`, brenda **839 ms**.
- Në databazë vendet shkuan **1 → 0**, `K-54` u shënua `pranuar`, `K-55`
  mbeti `ne_pritje` dhe u krijua vetëm njoftimi `N-14` për `K-54`.
- Pas rileximit, udhëtari fitues pa `Vende të lira: 0`, `U pranua` dhe
  `Vendi u konfirmua`; udhëtari humbës pa `Vende të lira: 0`, `Në pritje` dhe
  `Kërkesa u dërgua · në pritje të përgjigjes së shoferit`. Asnjëri nuk kishte
  buton pranimi. Në përsëritjen e skenarit për rilexim në ndërfaqe, `K-63`
  fitoi dhe `K-64` mbeti në pritje.
- Me rend të kundërt (`K-56` dhe `K-57`): përsëri një `200` dhe një `409`
  brenda **446 ms**; `K-57` u pranua, `K-56` mbeti `ne_pritje`, vendet **0**
  dhe njoftimi `N-15` vetëm për fituesin.
- Për të provuar edhe mbrojtjen nga dy klikime të njëjta, e njëjta kërkesë u
  pranua dy herë njëherësh në një udhëtim me **2** vende: të dyja thirrjet
  kthyen `200`, por vetëm njëra ishte pranim i ri (`tashme: false`) dhe
  tjetra `tashme: true`; vendet shkuan **2 → 1** dhe u krijua **1** njoftim.

## Ku gjen

- `aplikacioni/src/lib/kerkesa.ts` — kontrolli i pronarit, kyçja e
  transaksionit, pranimi/refuzimi atomik, leximi i ri pas kyçjes dhe
  kufizimi i listës vetëm te udhëtimet e shoferit.
- `aplikacioni/src/app/api/kerkesa/[id]/route.ts` — validimi i ID-së dhe
  vendimit, statuset HTTP dhe kodet e gabimit; përgjigjja e suksesit kthen
  `vende` dhe `tashme`.
- `aplikacioni/schema.sql` — kufizimi `vende >= 0` mbetet në databazë.
- `schema-java11.sql` — tabela `njoftimet` e përdorur nga pranimi; nuk u
  ndryshua në Java 12.

## Verifikim teknik

Mjedisi: Node v24.14.0, Next.js 16.3.8.

- `npx tsc --noEmit` — përfundoi pa gabime tipi.
- `npx eslint` mbi `src/lib/kerkesa.ts` dhe
  `src/app/api/kerkesa/[id]/route.ts` — pa gabime.
- `npm run build` — përfundoi me sukses; rruga `/api/kerkesa/[id]` u ndërtua
  si rrugë dinamike.
- 29 kontrolle API/databazë dhe 14 kontrolle ndërfaqeje kaluan. Kontrollet
  përfshinë pranimin e vlefshëm, refuzimin 401/403/404/409, dy kërkesa për
  vendin e fundit në të dy rendet, dy pranime të njëjta njëherësh dhe
  rileximin e të dy udhëtarëve.

## Kufizimet

- Kyçja është për udhëtim, jo globale; pranimet e udhëtimeve të ndryshme
  vazhdojnë paralelisht.
- Prova e mbivendosjes përdor dy thirrje HTTP njëherësh, jo një test ngarkese
  me shumë klientë.
- Njoftimet mbeten si në Java 11: një rresht për kërkesë, i krijuar në të
  njëjtin transaksion me vendimin.
- Të dhënat e provës u fshinë pas ekzekutimit; ID-të e mësipërme janë nga
  ekzekutimi real i provave.

## Ndihma nga AI

Kontrollin e autorizimit, kyçjen e transaksionit, riformulimin e CTE-së,
statuset HTTP dhe skriptet e provave i ndërtova me ndihmën e asistentit AI
(OpenCode). AI ndihmoi edhe me ekzekutimin e provave kundër Neon-it real,
me skriptin e dy sesioneve dhe me verifikimin e rileximit në ndërfaqe. Të
gjitha rezultatet e mësipërme u ekzekutuan dhe u kontrolluan në këtë mjedis.
