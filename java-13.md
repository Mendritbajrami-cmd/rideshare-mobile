# RideShare · Java 13

## Pika e nisjes

- Faqja dhe skenari fiktiv: `/udhetimi/10` — detajet e udhëtimit fiktiv
  "Ferizaj – AAB" (ora 08:15, 1 vend i lirë) nga lista publike me të dhëna
  fiktive për ushtrime. Faqja është publike, prandaj të gjashtë auditimet u
  bënë pa hyrje (vizitor i paloguar), me të njëjtin skenar. Commit-i i
  nisjes: `6edd1a8a752ee484d175a6bf0af6584981b5b7ab` (Java 12).
- Pajisja ose emulimi, gjerësia, shfletuesi dhe versioni: Lighthouse 12.8.2
  (CLI) mbi Chrome Headless 158, emulim Mobile: viewport 412 × 823 px, DPR
  1.75, user-agent Moto G Power (2022) / Android 11.
- Mënyra e nisjes, profili i rrjetit dhe gjendja e cache-it: versioni i
  prodhimit lokal me `npm run build` dhe `npm run start`
  (`NEXTAUTH_URL=http://localhost:3000`), Next.js 16.3.8, Node v24.14.0,
  kundër bazës reale Neon me të dhëna fiktive. Për të gjashtë auditimet:
  Lighthouse Navigation · Mobile · Performance, rrjet i simuluar
  `mobileSlow4G` (RTT 150 ms, ~1.6 Mbps, CPU 4× më i ngadalshëm) dhe profil
  i ri Chrome pa cache dhe pa cookie për çdo auditim. Të njëjtat flamuj CLI
  u përdorën para dhe pas ndryshimit.
- Problemi që pashë dhe çfarë parashikova: në hapjen e detajeve pa hyrje,
  seksioni "Gjendja e udhëtimit" shfaqej fillimisht me "Vende të lira: 1",
  "Statusi" dhe "Po lexojmë gjendjen…", e pastaj pas përgjigjes `401` nga
  `/api/udhetimet/10/gjendja` zëvendësohej me ftesën e hyrjes. Seksioni
  shkurtohej dhe blloku i butonit "☆ Ruaj udhëtimin" lëvizte lart: Lighthouse
  e raportoi layout shift-in me burim `body > main > div`
  (`<div style="margin-top:1rem">`, wrapper-i i `PreferimiButoni`), vlera
  0.02446684246761555, blloku 166 px i lartë (rect-i pas zhvendosjes
  `top: 476`, `bottom: 642`). Parashikova që CLS të jetë > 0 në matjet para
  dhe se, duke e nisur seksionin në gjendjen "i paloguar" që në server,
  butoni të mos lëvizë dhe CLS të bjerë në 0.

## Matjet

Përdor të njëjtën metrikë me të njëjtën njësi dhe kushtet e mësipërme.

| Versioni | Commit | Metrika / njësia | Matja 1 | Matja 2 | Matja 3 | Mediana |
| --- | --- | --- | --- | --- | --- | --- |
| Para | `6edd1a8a752ee484d175a6bf0af6584981b5b7ab` | CLS (pa dimension) | 0.02446684246761555 | 0.02446684246761555 | 0.02446684246761555 | 0.02446684246761555 |
| Pas | `3554fde0639542e3d2c372a45d7468716e949ff1` | CLS (pa dimension) | 0 | 0 | 0 | 0 |

Mediana e CLS u ul nga **0.02446684246761555** në **0** (ulje
0.02446684246761555, rreth 0.024). Të tre matjet para ishin identike; edhe
të tre matjet pas ishin zero.

## Ndryshimi

- Çfarë ndryshova dhe në cilin skedar: Përdora sesionin që faqja e detajeve e
  lexon tashmë në server (`getServerSession`). Në
  `aplikacioni/src/app/udhetimi/[id]/page.tsx` i dhashë `GjendjaUdhetimit`
  prop-in `hyrjeNisje={!session?.user}`. Në
  `aplikacioni/src/components/GjendjaUdhetimit.tsx` pranova prop-in opsional
  `hyrjeNisje = false` dhe e përdora si vlerën fillestare të gjendjes `hyrje`
  (`useState(hyrjeNisje)`). Kështu vizitori pa sesion merr që në HTML-në e
  serverit të njëjtin bllok hyrjeje si pas përgjigjes 401; nuk ka më zmadhim
  e tkurrje të seksionit dhe butoni qëndron në vend. Për përdoruesit e kyçur
  sjellja mbetet e njëjta; nuk ndryshova API, bazë, stil, tekst apo
  funksionalitet tjetër.
- Çfarë tregojnë matjet dhe çfarë mund të ketë ndikuar në to: CLS ra nga
  mediana 0.02446684246761555 në 0 dhe në të tre auditimet pas nuk u
  regjistrua asnjë layout shift (`layout-shifts` bosh). LCP mbeti rreth 2.7 s
  në të dy variantet (para: 2712.07, 2708.20, 2713.61 ms; pas: 2727.16,
  2709.35, 2711.19 ms) dhe rezultati i përgjithshëm i Performance mbeti 0.96.
  Luhatjet e vogla të LCP (~±10–15 ms) nuk lidhen me ndryshimin; faktorë të
  mundshëm janë rrjeti i simuluar, ngarkesa e CPU-së dhe kohëzgjatja e
  kërkesave lokale. Masa që ndryshoi është CLS.
- Lidhja e provës ose e pamjes pa të dhëna personale: raportet e plota
  Lighthouse [para-1.html](prova-java13/para-1.html) dhe
  [pas-1.html](prova-java13/pas-1.html), me pamjet
  [para-1.png](prova-java13/para-1.png) dhe
  [pas-1.png](prova-java13/pas-1.png). Të dhënat janë fiktive; nuk ka cookie,
  sesion apo të dhëna personale.

## Rasti 1 · Lista mbërrin më shpejt

- Filtri që provova dhe detajet që u hapën: Ky version nuk e ka filtrin e
  listës sipas qytetit, prandaj nuk shtova filtër të ri dhe nuk pretendoj
  matje të filtrit; filtri mbeti pa provuar. Hapa listën publike `/` dhe
  gjeta kartën e udhëtimit fiktiv `j13-1vend` — "J13 Prova – AAB J13", ora
  13:00, "Vende të lira: 1". Klikova "Shiko detajet" dhe u hap
  `/udhetimi/j13-1vend` me titullin "J13 Prova – AAB J13" dhe "Vendtakimi:
  Biblioteka J13"; faqja e matur me Lighthouse ishte `/udhetimi/10`.

## Rasti 2 · Pamja mbetet e qëndrueshme

- Pamja në telefon dhe çfarë ndodhi me butonin gjatë ngarkimit: Në emulimin
  412 × 823 px, para ndryshimit seksioni i gjendjes u tkurr pas 401 dhe
  blloku i butonit "☆ Ruaj udhëtimin" lëvizi 166 px lart, duke dhënë CLS
  0.02446684246761555 në tri matjet. Pas ndryshimit, HTML-i i serverit për
  vizitorin pa sesion përmban ftesën "Hyr me GitHub që të shohësh gjendjen
  dhe të veprosh." (dhe nuk përmban "Statusi:"), kështu që i njëjti bllok
  mbetet në vend; Lighthouse nuk regjistroi asnjë layout shift dhe CLS ishte
  0 në të tre matjet. Butoni mbeti në vend edhe në provën e rezervimit pas
  rifreskimit të pamjeve.

## Rasti 3 · Optimizimi ruan saktësinë

- Kërkesa fiktive dhe numri i vendeve para/pas pranimit: Krijova udhëtimin
  fiktiv `j13-1vend` ("J13 Prova – AAB J13", ora 13:00, 1 vend, pronar/shofer
  `Mendritbajrami-cmd`). Udhëtari `prova-udhetar-valid` dërgoi kërkesën
  `K-66` nga faqja e detajeve: vendet mbetën **1**, statusi `ne_pritje`.
  Shoferi pronar e pranoi në ndërfaqe: statusi u shënua `pranuar`, vendet
  shkuan **1 → 0** dhe u krijua njoftimi `N-22` për udhëtarin (`lloji =
  pranuar`, `read_at = null`). Pas rifreskimit të të dy pamjeve, udhëtari pa
  "Vende të lira: 0", "U pranua" dhe "Vendi u konfirmua"; shoferi pa "Vende
  të lira: 0", "U pranua" dhe "Pranimi u ruajt"; `/panel/kerkesa` e shfaqi
  kërkesën si "Pranuar" pa buton "Prano". Kontrolli i pranimit në ndërfaqe
  zgjati rreth 631 ms deri sa u shfaq statusi i ri.
- Çfarë ndodhi kur riprovova veprimin dhe kur hapa një llogari tjetër:
  Përsëritja e `POST /api/kerkesa/66` me `{"vendim":"pranuar"}` nga i njëjti
  shofer ktheu `200 {"sukses":true,"vendim":"pranuar","vende":null,"tashme":true}`;
  vendet mbetën **0**, statusi `pranuar` dhe numri i njoftimeve mbeti **1**.
  Llogaria tjetër `prova-a` hapi `/udhetimi/j13-1vend` dhe pa "PA KËRKESË /
  Nuk ke kërkesë për këtë udhëtim" dhe 0 vende, pa asnjë element të kërkesës
  `K-66`; `GET /api/udhetimet/j13-1vend/gjendja` ktheu `roli: "udhetar"` dhe
  `kerkesat: []`; `POST /api/kerkesa/66` nga ajo llogari ktheu
  `403 {"kod":"NUK_JE_PRONAR"}`; `GET /api/njoftimet` nuk përmbante `N-22`;
  `/njoftimet/66` shfaqi "Kjo kërkesë nuk të lejohet ose nuk ka njoftim."
  Udhëtari e pa `N-22` si "I PALEXUAR" në `/njoftimet` dhe API-ja e ktheu me
  `lloji: "pranuar"` dhe `read_at: null`. Të gjitha 30 kontrollet e skriptit
  kaluan; udhëtimi `j13-1vend` dhe të dhënat e tij u fshinë pas provës;
  udhëtimi 10 mbeti i pandryshuar. Verifikimi teknik: `npx tsc --noEmit`,
  `npx eslint` mbi dy skedarët e ndryshuar dhe `npm run build` përfunduan pa
  gabime.
- Çfarë dështoi ose mbeti pa provuar: Në provën e parë të skriptit një
  kontroll i vetëm i testit dështoi sepse priste "Pa kërkesë" me shkronja të
  vogla, ndërsa CSS-ja e shfaq titullin me uppercase ("PA KËRKESË"); kjo nuk
  ishte gabim i aplikacionit. Pas rregullimit të kontrollit, e njëjta provë
  kaloi 30/30. Mbeti pa provuar: filtri i listës sipas qytetit (aplikacioni
  nuk e ka), matja e CLS për përdorues të kyçur (auditimet u bënë pa hyrje)
  dhe klikimi "Hap kërkesën K-66" për ta shënuar njoftimin si të lexuar (u
  verifikua vetëm ekzistimi dhe gjendja e palexuar; shënimi si i lexuar u
  provua në Java 11). Nuk ka të dhëna të tjera që të kenë dështuar.

## Dorëzimi

- Lidhja e Issue-t, pasi ta hapësh:
  https://github.com/arbenl/arbenl-mobile-assignments-2026-2027/issues/1315
- Çfarë korrigjova, nëse kërkoi korrigjim kontrolli: Kontrolli automatik i
  dorëzimit kaloi 2/2 pa kërkuar korrigjim (raporti u gjet dhe `package.json`
  me `dev`/`build`). Pas kontrollit të parë në commit-in
  `c4c9cc0dbd8ebdca6824395b0e102691e72e2e66`, i vetmi ndryshim ishte shtimi i
  kësaj lidhjeje; u kërkua `rikontrollo` në të njëjtin Issue.
