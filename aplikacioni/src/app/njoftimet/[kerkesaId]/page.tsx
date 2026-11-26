import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { lexoDetajetENjoftimit } from "@/lib/njoftimet";

export const dynamic = "force-dynamic";

const statusi = (s: string) =>
  s === "pranuar" ? "U pranua" : s === "refuzuar" ? "U refuzua" : "Në pritje";

export default async function DetajetENjoftimit({
  params,
}: {
  params: Promise<{ kerkesaId: string }>;
}) {
  const { kerkesaId } = await params;
  const id = Number(kerkesaId);
  const session = await getServerSession(authOptions);
  const login =
    (session?.user as { login?: string } | undefined)?.login ??
    session?.user?.name ??
    "";

  if (!session?.user || !login) {
    return (
      <main>
        <p>Hyr me GitHub që të hapësh kërkesën e njoftimit.</p>
        <Link href="/njoftimet">← Kthehu te njoftimet</Link>
      </main>
    );
  }

  if (!Number.isInteger(id) || id <= 0) {
    return (
      <main>
        <p role="alert">Kërkesa e kërkuar nuk është e vlefshme.</p>
        <Link href="/njoftimet">← Kthehu te njoftimet</Link>
      </main>
    );
  }

  let detajet;
  try {
    detajet = await lexoDetajetENjoftimit(id, login);
  } catch {
    return (
      <main>
        <p role="alert">Nuk u lidhëm me databazën. Provo përsëri.</p>
        <Link href="/njoftimet">← Kthehu te njoftimet</Link>
      </main>
    );
  }

  if (!detajet) {
    return (
      <main>
        <p role="alert">Kjo kërkesë nuk të lejohet ose nuk ka njoftim.</p>
        <Link href="/njoftimet">← Kthehu te njoftimet</Link>
      </main>
    );
  }

  return (
    <main>
      <p>DETAJET · K-{detajet.kerkesa_id}</p>
      <h1>Kërkesa K-{detajet.kerkesa_id} · udhëtimi {detajet.udhetimi_id}</h1>
      <p>Kërkesa e {login}</p>
      <p data-testid="detajet-linja">
        {detajet.nisja} → {detajet.destinacioni} · {detajet.ora}
      </p>
      <p data-testid="detajet-statusi">Statusi: {statusi(detajet.status)}</p>
      <p data-testid="detajet-vende">Vende të lira: {detajet.vende}</p>
      <p
        role="status"
        data-testid="njoftim-i-lexuar"
        style={{ fontWeight: 600, color: "#7bd88f", marginTop: "1rem" }}
      >
        {detajet.read_at
          ? `Njoftimi N-${detajet.njoftim_id} u shënua si i lexuar.`
          : `Njoftimi N-${detajet.njoftim_id} është ende i palexuar. Hape nga lista.`}
      </p>
      <p style={{ marginTop: "1.5rem" }}>
        <Link className="action" href="/njoftimet">
          ← Kthehu te njoftimet
        </Link>
      </p>
    </main>
  );
}
