import "server-only";
import { getSql } from "./db";

export type LlojiNjoftimit = "pranuar" | "refuzuar";

export type Njoftim = {
  id: number;
  kerkesa_id: number;
  udhetimi_id: string;
  lloji: LlojiNjoftimit;
  created_at: string;
  read_at: string | null;
  status_kerkesa: "ne_pritje" | "pranuar" | "refuzuar";
  nisja: string;
  destinacioni: string;
  ora: string;
};

function siTekst(vlera: unknown): string {
  if (vlera == null) return "";
  return vlera instanceof Date ? vlera.toISOString() : String(vlera);
}

function readAt(vlera: unknown): string | null {
  if (vlera == null) return null;
  return vlera instanceof Date ? vlera.toISOString() : String(vlera);
}

// Serveri vendos marrësin nga sesioni. Asnjë parametr nga klijenti nuk mund
// të zgjedhë një udhëtar tjetër. Leximi nuk shkruan asnjë rresht të ri.
export async function lexoNjoftimet(
  loginSesionit: string
): Promise<{ lista: Njoftim[]; palexuar: number }> {
  const sql = getSql();
  const rows = await sql`
    SELECT n.id, n.kerkesa_id, k.udhetimi_id, n.lloji,
           n.created_at, n.read_at, k.status AS status_kerkesa,
           u.nisja, u.destinacioni, u.ora
    FROM njoftimet n
    JOIN kerkesa k ON k.id = n.kerkesa_id
    JOIN udhetimet u ON u.id = k.udhetimi_id
    WHERE LOWER(TRIM(n.marresi_login)) = LOWER(TRIM(${loginSesionit}))
    ORDER BY n.created_at DESC, n.id DESC
  `;

  const lista: Njoftim[] = rows.map((n) => ({
    id: Number(n.id),
    kerkesa_id: Number(n.kerkesa_id),
    udhetimi_id: String(n.udhetimi_id),
    lloji: n.lloji as LlojiNjoftimit,
    created_at: siTekst(n.created_at),
    read_at: readAt(n.read_at),
    status_kerkesa: n.status_kerkesa as Njoftim["status_kerkesa"],
    nisja: String(n.nisja),
    destinacioni: String(n.destinacioni),
    ora: String(n.ora),
  }));

  return {
    lista,
    palexuar: lista.filter((n) => n.read_at === null).length,
  };
}

// Shënimi si i lexuar bëhet vetëm për njoftimin e përdoruesit aktual.
// ID-ja e njoftimit nuk mjafton: kushti mbi marrësin është pjesë e UPDATE.
// Kërkesa, vendet dhe statusi i saj nuk preken.
export async function shhenoNjoftiminSiTeLexuar(
  njoftimId: number,
  loginSesionit: string
): Promise<
  | {
      ok: true;
      tashme: boolean;
      kerkesa_id: number;
      read_at: string;
    }
  | { ok: false; arsyeja: string }
> {
  const sql = getSql();
  const updated = await sql`
    UPDATE njoftimet
    SET read_at = NOW()
    WHERE id = ${njoftimId}
      AND LOWER(TRIM(marresi_login)) = LOWER(TRIM(${loginSesionit}))
      AND read_at IS NULL
    RETURNING id, kerkesa_id, read_at
  `;

  if (updated.length > 0) {
    return {
      ok: true,
      tashme: false,
      kerkesa_id: Number(updated[0].kerkesa_id),
      read_at: siTekst(updated[0].read_at),
    };
  }

  // Leximi i përsëritur është idempotent, por vetëm për marrësin e vërtetë.
  const ekziston = await sql`
    SELECT id, kerkesa_id, read_at
    FROM njoftimet
    WHERE id = ${njoftimId}
      AND LOWER(TRIM(marresi_login)) = LOWER(TRIM(${loginSesionit}))
  `;
  if (ekziston.length > 0 && ekziston[0].read_at != null) {
    return {
      ok: true,
      tashme: true,
      kerkesa_id: Number(ekziston[0].kerkesa_id),
      read_at: siTekst(ekziston[0].read_at),
    };
  }

  return { ok: false, arsyeja: "Njoftimi nuk u gjet ose nuk është i yti." };
}

export type DetajetENjoftimit = {
  njoftim_id: number;
  kerkesa_id: number;
  udhetimi_id: string;
  status: "ne_pritje" | "pranuar" | "refuzuar";
  nisja: string;
  destinacioni: string;
  ora: string;
  vende: number;
  read_at: string | null;
};

// Faqja e detajeve kontrollon sërish autorizimin: vetëm udhëtari i asaj
// kërkese mund ta hapë atë, edhe nëse e shkruan URL-në direkt.
export async function lexoDetajetENjoftimit(
  kerkesaId: number,
  loginSesionit: string
): Promise<DetajetENjoftimit | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT n.id AS njoftim_id, k.id AS kerkesa_id, k.udhetimi_id, k.status,
           u.nisja, u.destinacioni, u.ora, u.vende, n.read_at
    FROM njoftimet n
    JOIN kerkesa k ON k.id = n.kerkesa_id
    JOIN udhetimet u ON u.id = k.udhetimi_id
    WHERE k.id = ${kerkesaId}
      AND LOWER(TRIM(k.udhetari_login)) = LOWER(TRIM(${loginSesionit}))
  `;
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    njoftim_id: Number(r.njoftim_id),
    kerkesa_id: Number(r.kerkesa_id),
    udhetimi_id: String(r.udhetimi_id),
    status: r.status as DetajetENjoftimit["status"],
    nisja: String(r.nisja),
    destinacioni: String(r.destinacioni),
    ora: String(r.ora),
    vende: Number(r.vende),
    read_at: readAt(r.read_at),
  };
}
