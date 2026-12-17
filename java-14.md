# RideShare — Java 14

## Çfarë ndërtova
Nga Java 13 ruajta ndreqjen e CLS ne faqen e detajeve dhe shtova provat automatike te pranimit te kerkeses. U shtua plikacioni/tests/pranim.test.mjs (3 raste: pranim i vlefshem, vend i fundit i zene, shofer tjeter pa leje) dhe skripti 
pm run test ne plikacioni/package.json. Testi nis serverin Next.js (
ext start) dhe provon API-n reale POST /api/kerkesa/[id] (e cila therrret pergjigjuKerkeses) kunder databazes reale Neon, me te dhena fiktive j14-* qe pastrohen pas testit. Gjithashtu perditesova README me hapa te qarte per nisje lokale, teste, build dhe variablat e mjedisit.

## Prova 1 — Testet dhe ndërtimi
Skedari i testit: plikacioni/tests/pranim.test.mjs. Komanda: 
pm run test (nga plikacioni/, pas 
pm run build), qe ekzekuton 
ode --test tests/pranim.test.mjs. Commit-i i testuar: 83ef45d3a314504b67c226c7de4e06a3d3da6276 (baza; kod i Java 14 u testua lokalisht para commit-it). Build: 
pm run build kaloi (Next.js 16.3.8, Turbopack, pa gabime tipi).

| Rasti | Gjendja dhe veprimi | Pritshmëria | Rezultati real pas rileximit | Niveli i provës |
| --- | --- | --- | --- | --- |
| 1 · Pranimi i vlefshëm | U7 (j14-r1, pronar driton-j14) me 1 vend, kerkesa K2 e rta-j14 ne pritje; Dritoni POST pranon K2. | Statusi 200/sukses, kerkesa pranuar, vendet 1 -> 0 (DB rilexohet). | Kaloi: status 200, ody.vende=0, DB status=pranuar, ende=0 (4514 ms). | Integrim API + DB reale (Neon), te dhena fiktive j14-*. |
| 2 · Vendi i fundit është zënë | U7 (j14-r2) me 1 vend, K1 (eni-j14) dhe K2 (rta-j14) ne pritje; Dritoni pranon K1, pastaj provon K2. | K1 pranohet; K2 refuzohet me konflikt 409 PA_VENDE; K2 mbetet 
e_pritje, vendet mbeten 0. | Kaloi: pranimi i pare 200, i dyti 409 PA_VENDE; DB K2 
e_pritje, vende 0, K1 pranuar (1820 ms). | Integrim API + DB reale (Neon), te dhena fiktive j14-*. |
| 3 · Shoferi tjetër nuk ka leje | U7 pronar driton-j14 me K2 (rta-j14) ne pritje; U9 pronar eni-j14. Beni provon te pranoje K2 te U7. | Refuzim 403 NUK_JE_PRONAR; kerkesa mbetet 
e_pritje, vendet 1. | Kaloi: 403 NUK_JE_PRONAR; DB status=ne_pritje, ende=1 (1828 ms). | Integrim API + DB reale (Neon), te dhena fiktive j14-*. |

Gabimi i perkohshem (lokal, i rikthyer): ne pergjigjuKerkeses hoqa perkohesisht zbritjen e vendit (UPDATE udhetimet SET vende = vende - 1 u be SET vende = vende). Ekzekutova kontrollin e rastit 1 me server lokal Next start (port 3015) dhe pritshmeria/realiteti: pritej status 200, body.vende 0, db.status pranuar, db.vende 0; doli PRANIMI.status=200 body.vende=1 db.status=pranuar db.vende=1 (KALON=false) — pranimi u ruajt por vendi nuk u konsumua. E riktheva ndryshimin dhe ritestimi i plote kaloi: 
pm run test → 3/3 pass (dhe 
pm run build kaloi). Vleresimi para publikimit u be manualisht/lokalisht (s'ka workflow CI ne repo).

## Prova 2 — Demonstrimi publik
Adresa publike: https://rideshare-mobile-seven.vercel.app/ (Vercel, projekti mendrits-team/rideshare-mobile).
Commit-i i publikuar ne GitHub: 94ee46782d85c5a5dd443f26ef05884aaf00a84e (deg main). Faqja publike https://rideshare-mobile-seven.vercel.app/ u hap dhe ktheu 200 (RideShare/lista). Vercel eshte i lidhur me repo-n dhe deploy-et automatike ndodhin nga GitHub; statusi i deployment-it te ketij commit-i duhet konfirmuar ne Vercel dashboard (akses i kufizuar nga ky mjedis).

Kerkesa/pranimi ne prodh: tentova te riprodhoj rrjedhen (kerkese si udhetar + pranim si shofer) me sesione NextAuth te nënshkruara lokalisht me te njejtin AUTH_SECRET dhe thirrje POST ne prodhim. Rezultati: thirrjet e API-se kthenin 401 (sesion i pavlefshem ne prodhim), qe tregon se sekretet e prodhimit ndryshojne nga mjedisi lokal; nuk bera veprime shkaterruese dhe nuk pretendova sukses pranimi ne prodhim.
Prova e automatizuar e pranimit u verifikua lokalisht me 3/3 teste + build; baza eshte Neon (e perbashket) dhe i njejti kod do te publikohet ne Vercel. Pajisja e verifikimit: Windows (PC lokal) + Chrome/CLI; kohe rreth 2026-12-17 19:19Z. Mbetet per t'u bere manualisht ne telefon me dy sesione reale GitHub (Arta/Dritoni): kerkese, pranim, rifreskim i te dy pamjeve.

## Prova 3 — Udhëzimet në README
README (rrenja): README.md — permban rrugen plikacioni/, hapat 
pm ci, 
pm run dev, 
pm run test, 
pm run build, dhe emrat e variablave.
Komanda per nisje lokale (nga plikacioni/): 
pm ci pastaj 
pm run dev (hap http://localhost:3000).
Komanda per prova: 
pm run test (pas 
pm run build); per build: 
pm run build.
Variablat e mjedisit (pa vlera): DATABASE_URL, AUTH_SECRET/NEXTAUTH_SECRET, AUTH_GITHUB_ID/GITHUB_ID, AUTH_GITHUB_SECRET/GITHUB_SECRET, NEXTAUTH_URL.

## Kufizimet dhe hapi i ardhshëm
- Nuk verifikova ne prodhim pranimin end-to-end me dy llogari reale (Arta/Dritoni) sepse sesionet lokale te nenshkruara nuk pranohen nga prodhimi (sekret tjetër). Do ta provoj manualisht ne telefon me dy sesione GitHub reale: kerkese, pranim, rifreskim i te dy pamjeve.
- Testet jane integrim API/DB (jo E2E browser ne prodh); nuk mbulojne ngarkese te larte konkurente pervec rastit te vendit te fundit. Hapi tjeter: test E2E Playwright me dy sesione.
- Deployment-i i commit-it Java 14 duhet konfirmuar pas push-it (Vercel auto-deploy).

## Dorëzimi
- Lidhja e Issue-t: https://github.com/arbenl/arbenl-mobile-assignments-2026-2027/issues/1317
- Kontrolli automatik: 2/2 kontrolle teknike kaluan (commit `5cbbd985e66f7c248a9f75987b8173e04fa80d03`).

## Përdorimi i AI
Perdor OpenCode (GPT-5.2) per te shkruar testet (	ests/pranim.test.mjs), skriptin 	est, README dhe kete raport. I verifikova vet: ekzekutova 
pm run test (3/3 pass), prova e gabimit te perkohshem (deshtoi siç pritej) + rikthim + ritestim, 
pm run build kaloi, dhe kontrollova qe faqja publike pergjigjet. Nuk perdora te dhena personale.


