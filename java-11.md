# Java 11 · Përgjigjja bëhet njoftim personal

Projekti: https://github.com/Mendritbajrami-cmd/rideshare-mobile

## Çfarë ndërtova

Përgjigjja e shoferit pronar nuk është më vetëm një ndryshim statusi në
ekranin e udhëtimit. Në të njëjtin transaksion atomik me ruajtjen e vendimit
ruhet edhe një rresht në tabelën `njoftimet`. Marrësi (`marresi_login`) merret
nga vetë kërkesa në server, jo nga një fushë e dërguar nga telefoni. Njoftimi
mban `kerkesa_id`, llojin e përgjigjes (`pranuar` / `refuzuar`), `created_at`
dhe `read_at` që fillon si `NULL`.

Kufizimi `UNIQUE (kerkesa_id)` garanton që e njëjta kërkesë nuk krijon dy
njoftime, edhe kur pranimi përsëritet ose dy klikime ndodhin njëherësh.
`GET /api/njoftimet` është lexim i pastër: kthen vetëm njoftimet e sesionit
aktual së bashku me numrin e palexuar, pa shkruar asnjë rresht. Klikimi i
"Hap kërkesën" i drejton `POST /api/njoftimet/[id]/lexo`; serveri kontrollon
që njoftimi i përket përdoruesit të sesionit, shënon `read_at` vetëm pas këtij
suksesi dhe nuk prej kërkesën, statusin apo vendet. Numri ulet pas përgjigjes
së serverit, jo para saj. Leximi i përsëritur është idempotent dhe nuk shton
rresht tjetër.

Në ndërfaqe, zileja në kokë tregon numrin e palexuar, ka listën e historisë
dhe një toast vetëm për ID të re gjatë sesionit të hapur. Në hapjen fillestare
dhe pas Refresh, ID-të ekzistuese merren si histori, jo si alarme të reja.
Pas rikthimit të rrjetit bëhet një lexim i menjëhershëm; lista mbetet edhe
kur toast-i zhduket. Faqja `/njoftimet/[kerkesaId]` kontrollon sërish në
server që kërkesa i lejohet udhëtarit të sesionit dhe tregon detajet e saktë
me lidhje kthimi te lista. Nuk u shtua shërbim Push dhe nuk u përdorën VAPID.

## Skedarët e ndryshuar

- `schema-java11.sql` — tabelën e re `njoftimet` me `UNIQUE (kerkesa_id)`,
  indeksin për marrësin dhe gjendjen e leximit. `created_at` dhe `read_at`
  janë `TIMESTAMPTZ` të plotësuara nga serveri.
- `aplikacioni/src/lib/kerkesa.ts` — pranimi, zbritja e vendit dhe krijimi i
  njoftimit u bashkuan në një deklaratë SQL brenda `sql.transaction([...])`.
  Refuzimi, kur ekziston si variant, ndjek të njëjtën rrjedhë. Përsëritja e
  vendimit kthen sukses pa rresht të dytë dhe pa zbritje të dytë.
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

## Verifikim teknik i kryer

Këto kontrolle u ekzekutuan në këtë mjedis me Node 20:

- `tsc --noEmit` — pa gabime tipi.
- `eslint` mbi skedarët e rinj dhe `layout.tsx` — pa gabime.
- `next build` — "Compiled successfully"; rrugët `/api/njoftimet`,
  `/api/njoftimet/[id]/lexo`, `/njoftimet` dhe `/njoftimet/[kerkesaId]`
  janë në listën e rrugëve dinamike.

Depot lokal nuk kishte skedar `.env.local` dhe as `DATABASE_URL`, prandaj
nuk u ekzekutuan këtu provat me dy sesione reale Neon/GitHub; ato nuk
paraqliten si vëzhgime të rreme. Hapat e sakta të provës janë më poshtë.

## Prova funksionale — hapat që duhen ekzekutuar me dy sesione

Përdor `schema-java11.sql` në Neon SQL Editor, dy dritare (normal + private),
udhëtimin me 2 vende dhe pronarin-shofer të udhëtimit. Shëno ID-në e
kërkeseve dhe numrin e rreshtave në `njoftimet` para dhe pas çdo hapi.

### Rasti 1 · Përgjigjja bëhet njoftim

1. Udhëtari dërgon kërkesë në pritje; shoferi e sheh pa Refresh.
2. Shoferi pranon. Udhëtari duhet të shohë zilen me `1`, një rresht
   `N-… · I PALEXUAR`, tekstin e pranimit dhe lidhjen me kërkesën e saktë.
3. Përsërit pranimin. Numri i rreshtave në `njoftimet` duhet të mbetet `1`
   dhe zileja `1`, pa toast të dytë.

### Rasti 2 · Hapja dhe shënimi si i lexuar

1. Kliko "Hap kërkesën" te njoftimi. Duhet të hapet faqja me ID-në e saktë
   të kërkesës, statusin `U pranua` dhe vendet e mbetura.
2. Zileja duhet të bëhet `0` vetëm pas përgjigjes së suksesshme të serverit;
   faqja duhet të tregojë "Njoftimi N-… u shënua si i lexuar."
3. Kthehu te lista dhe bëj Refresh. Njoftimi duhet të mbetet në histori si
   "I lexuar", me `0` të palexuar, pa alarm të ri.

### Rasti 3 · Rilidhja pa njoftime të dyfishta

1. Përdor një kërkesë tjetër në pritje. Vendos vetëm dritaren e udhëtarit te
   DevTools → Network → Offline; shoferi pranon ndërsa udhëtari është offline.
2. Kthe No throttling. Pas leximit të parë duhet të shfaqet `1` njoftim i ri.
3. Bëj dy lexima të tjera pa e hapur njoftimin. Duhet të mbeten `1` rresht
   dhe `1` e palexuar, pa toast të dytë për të njëjtën ID.

## Kufizimet

- Përditësimi është periodik çdo 5 sekonda, jo Web Push në kohë reale.
- Kërkohen dy identitete GitHub të ndryshme; dy skeda normale ndajnë sesionin.
- Toast-i është vetëm brenda sesionit të hapur të faqes; pas Refresh historia
  ngarkohet pa alarme, siç kërkohet.
- `read_at` është i vetmi ndryshim nga hapja; nuk fshihet njoftimi dhe nuk
  ndryshohet vendimi i shoferit.

## Ndihma nga AI

Logjikën e transaksionit, rrugët API, komponentin e ziles dhe kontrollin e
autorizimit i ndërtova me ndihmën e asistentit AI (OpenCode), duke ndjekur
 modelin ekzistues të `kerkesa` dhe `GjendjaUdhetimit`. AI ndihmoi edhe me
 kontrollet `tsc`, `eslint` dhe `next build`. Provat me dy sesione dhe dy
 klikime reale duhet të ekzekutohen dhe verifikohen nga studenti kundër
 Neon-it para dorëzimit përfundimtar.
