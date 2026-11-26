import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import {
  lexoNjoftimet,
  shhenoNjoftiminSiTeLexuar,
} from "@/lib/njoftimet";

export const dynamic = "force-dynamic";

const paRuajtje = { "Cache-Control": "no-store" };

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json(
      { gabim: "Nuk je i autentikuar." },
      { status: 401, headers: paRuajtje }
    );
  }

  const login =
    (session.user as { login?: string }).login ?? session.user.name ?? "";
  if (!login) {
    return NextResponse.json(
      { gabim: "Nuk mund të identifikohemi." },
      { status: 400, headers: paRuajtje }
    );
  }

  const { id } = await params;
  const njoftimId = Number(id);
  if (!Number.isInteger(njoftimId) || njoftimId <= 0) {
    return NextResponse.json(
      { gabim: "Njoftim i pavlefshëm." },
      { status: 400, headers: paRuajtje }
    );
  }

  try {
    const rez = await shhenoNjoftiminSiTeLexuar(njoftimId, login);
    if (!rez.ok) {
      // Mos zbulojë nëse ID-ja i përket një përdoruesi tjetër.
      return NextResponse.json(
        { gabim: "Njoftimi nuk u gjet." },
        { status: 404, headers: paRuajtje }
      );
    }

    const gjendja = await lexoNjoftimet(login);
    return NextResponse.json(
      {
        sukses: true,
        tashme: rez.tashme,
        read_at: rez.read_at,
        palexuar: gjendja.palexuar,
      },
      { headers: paRuajtje }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { gabim: "Leximi nuk u ruajt. Provo përsëri." },
      { status: 500, headers: paRuajtje }
    );
  }
}
