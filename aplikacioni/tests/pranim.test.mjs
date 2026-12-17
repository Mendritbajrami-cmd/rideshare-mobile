import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(new URL("../package.json", import.meta.url));
const { neon } = require("@neondatabase/serverless");
const { encode } = require("next-auth/jwt");

function env(name) {
  const raw = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const m = raw.match(new RegExp(`^${name}=(.*)$`, "m"));
  if (!m) return "";
  let v = m[1].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  return v;
}

const sql = neon(env("DATABASE_URL"));
const secret = env("AUTH_SECRET");
const BAZA = "http://127.0.0.1:3014";

async function token(login) {
  const now = Math.floor(Date.now() / 1000);
  return encode({
    token: { name: login, email: `${login}@example.test`, sub: login, login, iat: now, exp: now + 3600, jti: randomUUID() },
    secret,
  });
}

async function pastro(tripId) {
  await sql`DELETE FROM njoftimet WHERE kerkesa_id IN (SELECT id FROM kerkesa WHERE udhetimi_id = ${tripId})`;
  await sql`DELETE FROM kerkesa WHERE udhetimi_id = ${tripId}`;
  await sql`DELETE FROM udhetimet WHERE id = ${tripId}`;
}
async function krijoUdh(id, shofer, vende) {
  await pastro(id);
  await sql`INSERT INTO udhetimet (id, nisja, destinacioni, ora, vendtakimi, vende, pronari, shofer_id)
    VALUES (${id}, 'J14 Prove', 'AAB', '14:00', 'Pika J14', ${vende}, ${shofer}, ${shofer})`;
}
async function krijoKerkese(udhetimiId, udhetari) {
  const rows = await sql`INSERT INTO kerkesa (udhetimi_id, udhetari_login, status)
    VALUES (${udhetimiId}, ${udhetari}, 'ne_pritje') RETURNING id`;
  return Number(rows[0].id);
}
async function lexo(kerkesaId) {
  const rows = await sql`SELECT k.status, u.vende FROM kerkesa k JOIN udhetimet u ON u.id = k.udhetimi_id WHERE k.id = ${kerkesaId}`;
  return { status: rows[0].status, vende: Number(rows[0].vende) };
}
async function prano(kerkesaId, tokenValue) {
  const r = await fetch(`${BAZA}/api/kerkesa/${kerkesaId}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `next-auth.session-token=${tokenValue}` },
    body: JSON.stringify({ vendim: "pranuar" }),
  });
  const body = await r.json().catch(() => null);
  return { status: r.status, body };
}

let server;
async function nisServerin() {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3014"], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, NEXTAUTH_URL: BAZA, PORT: "3014" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${BAZA}/udhetimi/10`);
      if (r.status === 200 || r.status === 404) return;
    } catch {}
    await delay(300);
  }
  throw new Error("Serveri i testit nuk u nis ne kohe.");
}

const TRIPS = ["j14-r1", "j14-r2", "j14-r3-u7", "j14-r3-u9"];
async function pastroTeGjitha() { for (const id of TRIPS) await pastro(id); }

test.before(async () => { await pastroTeGjitha(); await nisServerin(); });
test.after(async () => {
  await pastroTeGjitha();
  if (server && !server.killed) server.kill();
});

test("Rasti 1: pranimi i vlefshem konsumon vetem nje vend", async () => {
  await krijoUdh("j14-r1", "driton-j14", 1); // U7, 1 vend
  const k2 = await krijoKerkese("j14-r1", "arta-j14"); // Arta ne pritje
  const tokenDriton = await token("driton-j14");

  const rez = await prano(k2, tokenDriton); // Dritoni pranon K2

  assert.equal(rez.status, 200);
  assert.equal(rez.body.sukses, true);
  assert.equal(rez.body.vende, 0);
  const pas = await lexo(k2); // rilexim nga DB
  assert.equal(pas.status, "pranuar");
  assert.equal(pas.vende, 0);
});

test("Rasti 2: vendi i fundit i zene nuk e pranon kerkesen tjeter", async () => {
  await krijoUdh("j14-r2", "driton-j14", 1);
  const k1 = await krijoKerkese("j14-r2", "beni-j14");  // ekziston para pranimit te K1
  const k2 = await krijoKerkese("j14-r2", "arta-j14");
  const tokenDriton = await token("driton-j14");

  const iPari = await prano(k1, tokenDriton); // K1 pranohet, vendi mbaron
  const iDyti = await prano(k2, tokenDriton); // K2 duhet te bllokohet

  assert.equal(iPari.status, 200);
  assert.equal(iDyti.status, 409);
  assert.equal(iDyti.body.kod, "PA_VENDE");
  const pasK2 = await lexo(k2);
  const pasK1 = await lexo(k1);
  assert.equal(pasK2.status, "ne_pritje");
  assert.equal(pasK2.vende, 0);
  assert.equal(pasK1.status, "pranuar");
});

test("Rasti 3: shoferi tjeter nuk mund te pranoje kerkesen e udhetimit te huaj", async () => {
  await krijoUdh("j14-r3-u7", "driton-j14", 1); // U7 i Dritonit
  await krijoUdh("j14-r3-u9", "beni-j14", 1);   // U9 i Benit
  const k2 = await krijoKerkese("j14-r3-u7", "arta-j14");
  const tokenBeni = await token("beni-j14"); // Beni provon U7

  const rez = await prano(k2, tokenBeni);

  assert.equal(rez.status, 403);
  assert.equal(rez.body.kod, "NUK_JE_PRONAR");
  const pas = await lexo(k2);
  assert.equal(pas.status, "ne_pritje");
  assert.equal(pas.vende, 1);
});
