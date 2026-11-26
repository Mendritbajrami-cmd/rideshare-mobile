"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

// Njoftimet brenda aplikacionit: lexim periodik, histori e ruajtur, numër i
// palexuar dhe toast vetëm për ID të re gjatë këtij sesioni të hapur.
// Web Push nuk përdoret në ushtrimin bazë.

type Njoftim = {
  id: number;
  kerkesa_id: number;
  udhetimi_id: string;
  lloji: "pranuar" | "refuzuar";
  created_at: string;
  read_at: string | null;
  status_kerkesa: "ne_pritje" | "pranuar" | "refuzuar";
  nisja: string;
  destinacioni: string;
  ora: string;
};

type TeDhenat = { lista: Njoftim[]; palexuar: number };

const INTERVALI_MS = 5000;

const paneli: CSSProperties = {
  position: "absolute",
  right: 0,
  top: "calc(100% + 8px)",
  width: "min(360px, 88vw)",
  maxHeight: "62vh",
  overflowY: "auto",
  zIndex: 30,
  padding: "0.85rem",
  border: "1px solid #39455b",
  borderRadius: "12px",
  background: "#111a2c",
  color: "#edf2fc",
  boxShadow: "0 12px 32px rgba(0,0,0,0.45)",
};

const karta: CSSProperties = {
  border: "1px solid #39455b",
  borderRadius: "10px",
  padding: "0.75rem",
  marginBottom: "0.6rem",
  background: "rgba(53, 72, 212, 0.08)",
};

const butoni: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: "40px",
  padding: "6px 12px",
  borderRadius: "8px",
  border: "1px solid #3548d4",
  background: "#3548d4",
  color: "white",
  cursor: "pointer",
};

const tekstiNjoftimit = (n: Njoftim) =>
  n.lloji === "pranuar"
    ? "Shoferi e pranoi kërkesën."
    : "Shoferi e refuzoi kërkesën.";

export function Njoftimet({ varianti = "koka" }: { varianti?: "koka" | "faqe" }) {
  const router = useRouter();
  const { data: session } = useSession();
  const login =
    (session?.user as { login?: string } | undefined)?.login ??
    session?.user?.name ??
    "";

  const [lista, setLista] = useState<Njoftim[]>([]);
  const [palexuar, setPalexuar] = useState(0);
  const [lidhur, setLidhur] = useState(true);
  const [ngarkuar, setNgarkuar] = useState(false);
  const [hapur, setHapur] = useState(varianti === "faqe");
  const [mesazhi, setMesazhi] = useState("");
  const [toast, setToast] = useState<Njoftim | null>(null);
  const [pritjeId, setPritjeId] = useState<number | null>(null);

  const pareRef = useRef(true);
  const njohurRef = useRef<Set<number>>(new Set());
  const lexoRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!login) return;

    let aktiv = true;
    let neFluturim = false;
    let kerkoPerseri = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let kontrollues: AbortController | undefined;

    pareRef.current = true;
    njohurRef.current = new Set();

    async function lexo() {
      if (!aktiv || neFluturim) return;
      neFluturim = true;
      kontrollues = new AbortController();
      try {
        const res = await fetch("/api/njoftimet", {
          cache: "no-store",
          signal: kontrollues.signal,
        });
        if (res.status === 401) {
          if (aktiv) setNgarkuar(false);
          ndalo = true;
          return;
        }
        if (!res.ok) throw new Error("lexim");
        const data = (await res.json()) as TeDhenat;
        if (!aktiv) return;

        const ids = new Set(data.lista.map((n) => n.id));
        if (pareRef.current) {
          // Hapja fillestare dhe Refresh: historia është histori, jo alarm.
          njohurRef.current = ids;
          pareRef.current = false;
        } else {
          const teReja = data.lista.filter((n) => !njohurRef.current.has(n.id));
          if (teReja.length > 0 && varianti === "koka") {
            setToast(teReja[teReja.length - 1]);
          }
          njohurRef.current = new Set([...njohurRef.current, ...ids]);
        }

        setLista(data.lista);
        setPalexuar(data.palexuar);
        setLidhur(true);
        setNgarkuar(true);
      } catch {
        if (aktiv) setLidhur(false); // mbajmë vlerat e fundit
      } finally {
        neFluturim = false;
        if (aktiv && !ndalo) {
          if (kerkoPerseri) {
            kerkoPerseri = false;
            lexo();
          } else {
            if (timer) clearTimeout(timer);
            timer = setTimeout(lexo, INTERVALI_MS);
          }
        }
      }
    }

    let ndalo = false;

    function lexoMenjehere() {
      if (!aktiv || ndalo) return;
      if (timer) clearTimeout(timer);
      if (neFluturim) {
        kerkoPerseri = true;
        return;
      }
      lexo();
    }

    function onRikthim() {
      lexoMenjehere();
    }

    lexoRef.current = lexoMenjehere;
    lexo();
    window.addEventListener("online", onRikthim);

    return () => {
      aktiv = false;
      ndalo = true;
      if (timer) clearTimeout(timer);
      kontrollues?.abort();
      window.removeEventListener("online", onRikthim);
      lexoRef.current = () => {};
    };
  }, [login, varianti]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function hapNjoftimin(n: Njoftim) {
    if (!navigator.onLine) {
      setMesazhi("Nuk ka lidhje. Hape përsëri kur të rikthehet rrjeti.");
      return;
    }
    setPritjeId(n.id);
    setMesazhi("");
    try {
      const res = await fetch(`/api/njoftimet/${n.id}/lexo`, {
        method: "POST",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        sukses?: boolean;
        gabim?: string;
        read_at?: string;
        palexuar?: number;
      };
      if (!res.ok || !data.sukses) {
        setMesazhi(data.gabim || "Leximi nuk u ruajt. Provo përsëri.");
        return;
      }

      // Numri ulet vetëm pas konfirmimit të serverit, jo para tij.
      setLista((prev) =>
        prev.map((x) =>
          x.id === n.id ? { ...x, read_at: data.read_at ?? new Date().toISOString() } : x
        )
      );
      if (typeof data.palexuar === "number") setPalexuar(data.palexuar);
      setToast(null);
      setHapur(false);
      router.push(`/njoftimet/${n.kerkesa_id}`);
    } catch {
      setMesazhi("Leximi nuk u ruajt. Mbetet i palexuar, provo përsëri.");
    } finally {
      setPritjeId(null);
    }
  }

  const listaHtml = (
    <>
      {!login ? (
        <p>Hyr me GitHub që të shohësh njoftimet.</p>
      ) : !ngarkuar && lista.length === 0 ? (
        <p>Po lexojmë njoftimet…</p>
      ) : lista.length === 0 ? (
        <p data-testid="pa-njoftime">🔔 Ende pa njoftime</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {lista.map((n) => (
            <li key={n.id} style={karta} data-testid={`njoftimi-${n.id}`}>
              <p style={{ margin: 0, fontWeight: 700 }}>
                N-{n.id}
                {n.read_at === null ? (
                  <span data-testid={`palexuar-${n.id}`} style={{ color: "#f0b429" }}>
                    {" "}
                    · I PALEXUAR
                  </span>
                ) : (
                  <span style={{ color: "#7bd88f" }}> · I lexuar</span>
                )}
              </p>
              <p style={{ margin: "0.4rem 0" }}>{tekstiNjoftimit(n)}</p>
              <p style={{ margin: "0.4rem 0", color: "#9fb0cc" }}>
                Kërkesa K-{n.kerkesa_id} · udhëtimi {n.udhetimi_id}
              </p>
              <p style={{ margin: "0.4rem 0", color: "#9fb0cc" }}>
                {n.nisja} → {n.destinacioni} · {n.ora}
              </p>
              <button
                type="button"
                className="action"
                style={{ ...butoni, marginTop: "0.5rem" }}
                onClick={() => hapNjoftimin(n)}
                disabled={pritjeId !== null || !lidhur}
                data-testid={`hap-njoftimin-${n.id}`}
              >
                {pritjeId === n.id
                  ? "Duke shënuar…"
                  : `Hap kërkesën K-${n.kerkesa_id}`}
              </button>
            </li>
          ))}
        </ul>
      )}
      {mesazhi ? (
        <p role="alert" style={{ color: "#f0b429", fontWeight: 600 }}>
          {mesazhi}
        </p>
      ) : null}
      <p
        data-testid="statusi-leximit-njoftimet"
        style={{ fontSize: "0.85rem", color: lidhur ? "#7bd88f" : "#f0b429" }}
      >
        {!lidhur
          ? "Po rilidhemi · njoftimet mund të jenë të vjetra"
          : ngarkuar
          ? "Gjendja u lexua nga serveri"
          : "Po lexojmë njoftimet…"}
      </p>
    </>
  );

  if (varianti === "faqe") {
    return (
      <section data-testid="lista-njoftimeve">
        <h1>Njoftimet</h1>
        <p>
          RideShare 🔔 <strong data-testid="numri-palexuar">{palexuar}</strong>
        </p>
        {listaHtml}
        <p style={{ fontSize: "0.9rem", opacity: 0.8 }}>
          Përditësim automatik çdo 5 sekonda · historia mbetet pas Refresh
        </p>
      </section>
    );
  }

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        className="action"
        style={{ ...butoni, minHeight: "38px", marginTop: 0 }}
        onClick={() => setHapur((v) => !v)}
        aria-label="Hap njoftimet"
        data-testid="njoftimet-bell"
      >
        🔔 <span data-testid="numri-palexuar">{palexuar}</span>
      </button>
      {hapur ? <div style={paneli}>{listaHtml}</div> : null}
      {toast && varianti === "koka" ? (
        <div
          role="status"
          data-testid="toast-njoftim"
          style={{
            position: "fixed",
            right: "16px",
            bottom: "16px",
            zIndex: 40,
            maxWidth: "320px",
            padding: "0.85rem 1rem",
            border: "1px solid #3548d4",
            borderRadius: "10px",
            background: "#172347",
            boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
          }}
        >
          <strong>Njoftim i ri · N-{toast.id}</strong>
          <p style={{ margin: "0.35rem 0" }}>{tekstiNjoftimit(toast)}</p>
          <button
            type="button"
            className="action"
            style={{ ...butoni, marginTop: "0.35rem" }}
            onClick={() => hapNjoftimin(toast)}
            disabled={pritjeId !== null}
          >
            Hap kërkesën K-{toast.kerkesa_id}
          </button>
        </div>
      ) : null}
    </div>
  );
}
