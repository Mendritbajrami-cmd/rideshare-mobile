# RideShare

Aplikacioni RideShare per lenden Mobile 2026/2027. Projekti Next.js ndodhet ne dosjen plikacioni/ dhe te dhenat e udhetimeve/kerkesave ruhen ne Neon Postgres.

## Nisja lokale

1. Hyr ne dosjen e aplikacionit:
   `ash
   cd aplikacioni
   `
2. Instalo varesite:
   `ash
   npm ci
   `
3. Krijo plikacioni/.env.local (ky skedar nuk duhet te publikohet) me variablat:
   - DATABASE_URL
   - AUTH_SECRET (ose NEXTAUTH_SECRET)
   - AUTH_GITHUB_ID (ose GITHUB_ID)
   - AUTH_GITHUB_SECRET (ose GITHUB_SECRET)
   - NEXTAUTH_URL (lokalisht zakonisht http://localhost:3000)
4. Nis aplikacionin:
   `ash
   npm run dev
   `
5. Hap http://localhost:3000.

## Testet dhe build-i

Nga plikacioni/:

`ash
npm run test
npm run build
`


pm run test ekzekuton 3 provat e pranimit te kerkeses (	ests/pranim.test.mjs) kundrejt API-se se aplikacionit dhe databazes se konfiguruar ne .env.local (perdor te dhena prove me prefiks j14-* dhe i pastron pas testit).

## Deploy

Per Vercel, vendos Root Directory ne plikacioni dhe shto te njejtat variabla mjedisi (DATABASE_URL, AUTH_SECRET/NEXTAUTH_SECRET, AUTH_GITHUB_ID/GITHUB_ID, AUTH_GITHUB_SECRET/GITHUB_SECRET, NEXTAUTH_URL). Mos ngarko .env.local ne Git.
