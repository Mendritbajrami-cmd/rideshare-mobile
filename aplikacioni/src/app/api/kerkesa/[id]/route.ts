import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { pergjigjuKerkeses } from "@/lib/kerkesa";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ gabim: "Nuk je i autentikuar." }, { status: 401 });
  }

  const shoferLogin =
    (session.user as { login?: string }).login ?? session.user.name ?? "";

  if (!shoferLogin) {
    return NextResponse.json({ gabim: "Nuk mund të identifikohemi." }, { status: 400 });
  }

  const { id } = await params;
  const kerkesaId = Number(id);

  if (!Number.isInteger(kerkesaId) || kerkesaId <= 0) {
    return NextResponse.json(
      { gabim: "ID e kërkesës nuk është e vlefshme.", kod: "ID_PAVLEFSHME" },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const vendim = body?.vendim;

  if (vendim !== "pranuar" && vendim !== "refuzuar") {
    return NextResponse.json(
      { gabim: "Vendim i pavlefshëm.", kod: "VENDIM_PAVLEFSHEM" },
      { status: 400 }
    );
  }

  const rez = await pergjigjuKerkeses(kerkesaId, shoferLogin, vendim);
  if (!rez.ok) {
    return NextResponse.json(
      { gabim: rez.arsyeja, kod: rez.kod },
      { status: rez.status }
    );
  }

  return NextResponse.json({
    sukses: true,
    vendim,
    vende: rez.vende ?? null,
    tashme: rez.tashme ?? false,
  });
}
