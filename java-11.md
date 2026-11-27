# Java 11 · Përgjigjja bëhet njoftim personal

Projekti: https://github.com/Mendritbajrami-cmd/rideshare-mobile

## Çfarë ndërtova

Përgjigjja e shoferit pronar nuk është më vetëm një ndryshim statusi në
ekranin e udhëtimit. Në të njëjtin transaksion atomik me ruajtjen e vendimit
ruhet edhe një rresht në tabelën `njoftimet`. Marrësi (`marresi_login`) merret
nga vetë kërkesa në server, jo nga një fushë e dërguar nga telefoni. Njoftimi
mban `kerkesa_id`, llojin e përgjigjes (`pranuar` / `refuzuar`), `created_at`
dhe `read_at` që fillon si `NULL`; ID-ja e njoftimit është e qëndrueshme dhe
nuk ndryshon pas leximit.

Kufizimi `UNIQUE (kerkesa_id)` garanton që e njëjta kërkesë nuk krijon dy
njoftime, edhe kur pranimi përsëritet ose dy klikime ndodhin njëherësh.
`GET /api/njoftimet` është lexim i pastër: kthen vetëm njoftimet e sesionit
aktual së bashku me numrin e palexuar, pa shkruar asnjë rresht. Klikimi i
"Hap kërkesën" i drejton `POST /api/njoftimet/[id]/lexo`; serveri kontrollon
që njoftimi i përket përdoruesit të sesionit, shënon `read_at` vetëm pas këtij
suksesi dhe nuk prek kërkesën, statusin apo vendet. Numri ulet pas përgjigjes
së serverit, jo para saj. Leximi i përsëritur është idempotent dhe nuk shton
rresht tjetër.

Në ndërfaqe, zileja në kokë tregon numrin e palexuar, ka listën e historisë
dhe një toast vetëm për ID të re gjatë sesionit të hapur. Në hapjen fillestare
dhe pas Refresh, ID-të ekzistuese merren si histori, jo si alarme të reja.
Pas rikthimit të rrjetit bëhet një lexim i menjëhershëm; lista mbetet edhe
kur toast-i zhduket. Faqja `/njoftimet/[kerkesaId]` përdor ID-në e kërkesës së
ruajtur në njoftim dhe kontrollon sërish në server që kërkesa i lejohet
udhëtarit të sesionit. Nuk u shtua shërbim Push dhe nuk u përdorën VAPID.

## Skedarët e ndryshuar

- `schema-java11.sql` — tabela e re `njoftimet` me `UNIQUE (kerkesa_id)`,
  indeksin për marrësin dhe gjendjen e leximit. `created_at` dhe `read_at`
  janë `TIMESTAMPTZ` të plotësuara nga serveri.
- `aplikacioni/src/lib/kerkesa.ts` — pranimi, zbritja e vendit dhe krijimi i
  njoftimit u bashkuan në një deklaratë SQL brenda `sql.transaction([...])`.
  Edhe refuzimi ndjek të njëjtën rrjedhë. Përsëritja e vendimit kthen sukses
  pa rresht të dytë dhe pa zbritje të dytë.
- `aplikacioni/src/lib/njoftimet.ts` — `lexoNjoftimet`, shënimi si i lexuar
  me autorizim mbi marrësin dhe `lexoDetajetENjoftimit` me autorizim mbi
  udhëtarin e kërkesës.
- `aplikacioni/src/app/api/njoftimet/route.ts` — `GET` vetëm lexim, me
  `Cache-Control: no-store`; pa sesion `401`.
- `aplikacioni/src/app/api/njoftimet/[id]/lexo/route.ts` — `POST` që shënon
  si të lexuar vetëm njoftimin e sesionit; ID e huaj ose e pavlefshme kthen
  `404` / `400` pa ndryshuar të dhëna.
- `aplikacioni/src/components/Njoftimet.tsx` — zileja, numri, historia,
  toast-i i njëhershëm për ID të re, leximi çdo 5 sekonda pa mbivendosje,
  rikthimi menjëherë pas `online` dhe hapja e kërkesës pas konfirmimit.
- `aplikacioni/src/app/njoftimet/page.tsx` dhe
  `aplikacioni/src/app/njoftimet/[kerkesaId]/page.tsx` — lista dhe detajet
  e kërkesës sipas ID-së së ruajtur.
- `aplikacioni/src/app/layout.tsx` — zileja u vendos në kokën e aplikacionit.

## Rregullimi i "Prano" në prodhim

Në faqen e publikuar, shtypja e "Prano" ktheu
`Gabim gjatë përpunimit të kërkesës.` dhe kërkesa mbeti `ne_pritje`. E njëjta
kërkesë pranohej pa gabim nga serveri lokal mbi të njëjtën bazë Neon, ndaj
problemi nuk ishte në logjikën e pranimit. Kodi i Java 11 i publikuar e ruante
njoftimin brenda të njëjtit transaksion; tabela `njoftimet` nuk ishte krijuar
ende në Neon, kështu që deklarata SQL dështoi dhe transaksioni u anulua bashkë
me pranimin.

Rregullimi: u ekzekutua `schema-java11.sql` në Neon. Pas kësaj, e njëjta
veprë në prodhim ktheu `200 {"sukses":true,"vendim":"pranuar"}`, vendet
shkuan `2 → 1`, kërkesa u shënua `pranuar` dhe u krijua një njoftim i
palexuar për udhëtarin. Përsëritja e pranimit ktheu `200` pa e ulur vendin
përsëri dhe pa shtuar njoftim të dytë.

## Verifikim teknik

Kontrollet u ekzekutuan në këtë mjedis me Node v24.14.0 dhe Next.js 16.3.8:

- `npx tsc --noEmit` — përfundoi pa gabime tipi.
- `npx eslint` mbi skedarët e rinj dhe `layout.tsx` — pa gabime.
- `npm run build` — "Compiled successfully"; rrugët `/api/njoftimet`,
  `/api/njoftimet/[id]/lexo`, `/njoftimet` dhe `/njoftimet/[kerkesaId]`
  shfaqen si rrugë dinamike.

## Provat

Provat u ekzekutuan në serverin lokal (`http://localhost:3000`) kundër bazës
reale Neon, me dy sesione të identiteteve të ndryshme: shoferi
`Mendritbajrami-cmd` dhe udhëtari `MendritBajrami`. Udhëtimi i provës ishte
`id = 10` (Ferizaj → AAB, 08:15, 2 vende). Skripti i provës me Playwright
kontrolloi 35 gjendje dhe të gjitha kaluan.

### Rasti 1 — Përgjigjja bëhet njoftim

Hapat: Udhëtari dërgoi kërkesën K-43. Shoferi hapi `/panel/kerkesa` dhe
klikoi "Prano". Pastaj u përsërit i njëjti pranim përmes API-së dhe u lexua
lista e njoftimeve dy herë pa e hapur njoftimin.

Pritshmëria: Udhëtari ka 1 njoftim të palexuar pa e hapur; njoftimi lidhet me
kërkesën e saktë dhe ka `read_at = NULL`; përsëritja dhe leximet nuk shtojnë
rreshta.

Vëzhgimi: Kaloj — statusi në panel ndryshoi në "Pranuar" brenda **816 ms** dhe
vendet shkuan **2 → 1**. `GET /api/njoftimet` ktheu `palexuar = 1`, njoftimin
`N-6` me `kerkesa_id = 43`, `lloji = pranuar` dhe `read_at = null`. Përsëritja
e pranimit ktheu `200`, vendet mbetën **1** dhe numri i rreshtave për këtë
kërkesë mbeti **1**. Dy lexime shtesë nuk krijuan dhe nuk shënuan njoftim.
Në ekranin e udhëtarit zileja tregoi **1**, pas **6.5 sekondash** toast-i
ishte ende **0** (historia nuk alarmon në hapjen fillestare) dhe lista
shfaqi `N-6 · I PALEXUAR` me `K-43`.

### Rasti 2 — Hapja e kërkesës së saktë dhe shënimi si i lexuar

Hapat: Fillimisht u provua një ID e pavlefshme njoftimi. Pastaj u klikua
"Hap kërkesën K-43" te njoftimi, u kthye te udhëtimi dhe faqja u rifreskua.

Pritshmëria: Hapja kalon te kërkesa e ruajtur, serveri e shënon si të lexuar
vetëm pas suksesit, numri bie në 0 dhe historia mbetet pas kthimit/Refresh.

Vëzhgimi: Kaloj — `POST /api/njoftimet/999999/lexo` ktheu **404**, `read_at`
mbeti `null` dhe ndërfaqja nuk pretendoi sukses. Klikimi hapi
`/njoftimet/43` brenda **1963 ms**; faqja tregoi `K-43`, `Statusi: U pranua`
dhe "Njoftimi N-6 u shënua si i lexuar." Pas kësaj API-ja ktheu
`palexuar = 0` me `read_at` të plotësuar, dhe rreshti në databazë kishte
`read_at = 2026-11-27T21:32:43.275Z`. Pas kthimit te udhëtimi dhe pas
Refresh, zileja mbeti **0** dhe njoftimi mbeti në histori si "I lexuar".

### Rasti 3 — Udhëtari offline, pranimi dhe rilidhja

Hapat: Udhëtimi 10 u rivendos në 2 vende. Udhëtari dërgoi kërkesën K-44 dhe
e la faqen hapur; pastaj dritarja e udhëtarit u vendos offline. Shoferi
pranoi ndërsa udhëtari ishte offline. Udhëtari u kthye online pa Refresh.
Pastaj u pritën dy lexime të tjera pa e hapur njoftimin.

Pritshmëria: Offline nuk shfaq njoftim të rremë; pas rilidhjes vjen 1 njoftim
dhe 1 toast; dy leximet shtesë nuk shtojnë rresht dhe nuk shfaqin toast të
dytë.

Vëzhgimi: Kaloj — offline udhëtari shfaqi "Po rilidhemi…" dhe zileja mbeti
**0** ndërsa shoferi pranoi. Pas kthimit online, toast-i u shfaq brenda
**209 ms**, zileja u bë **1** dhe njoftimi i ri u shfaq një herë. Pas 6.5 s
(toast-i u zhduk) dhe dy leximeve të tjera (11 s), numri i shfaqjeve të
toast-it mbeti **1**, historia kishte vetëm **1** kartë për K-44 dhe serveri
ktheu **1** rresht me **1** të palexuar.

## Kufizimet

- Përditësimi është periodik çdo 5 sekonda, jo Web Push në kohë reale;
  vonesa maksimale është një interval leximi.
- Kërkohen dy identitete GitHub të ndryshme; dy skeda normale ndajnë sesionin.
- Toast-i është vetëm brenda sesionit të hapur të faqes; pas Refresh historia
  ngarkohet pa alarme, siç kërkohet.
- `read_at` është i vetmi ndryshim nga hapja; njoftimi nuk fshihet dhe vendimi
  i shoferit nuk ndryshohet.
- Njoftimi lidhet me kërkesën (`UNIQUE (kerkesa_id)`); përsëritja e vendimit
  nuk shton rresht tjetër.

## Ndihma nga AI

Logjikën e transaksionit, rrugët API, komponentin e ziles dhe kontrollin e
autorizimit i ndërtova me ndihmën e asistentit AI (OpenCode), duke ndjekur
modelin ekzistues të `kerkesa` dhe `GjendjaUdhetimit`. AI ndihmoi edhe me
aplikimin e `schema-java11.sql` në Neon, me diagnostikimin e gabimit të
pranimit në prodhim dhe me skriptin e provës me dy sesione, ndërprerje
rrjeti dhe kontrolle SQL. Të 35 kontrollet e provës u ekzekutuan dhe u
verifikuan kundër Neon-it real.
