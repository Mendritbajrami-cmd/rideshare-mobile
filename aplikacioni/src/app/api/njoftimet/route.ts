import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { lexoNjoftimet } from "@/lib/njoftimet";

// Lexim i pastër: historia dhe numri i palexuar vijnë nga sesioni.
// Këtu nuk krijohet, nuk fshihet dhe nuk shënohet asnjë njoftim.
export const dynamic = "force-dynamic";

const paRuajtje = { "Cache-Control": "no-store" };

export async function GET() {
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

  try {
    const teDhenat = await lexoNjoftimet(login);
    return NextResponse.json(teDhenat, { headers: paRuajtje });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { gabim: "Nuk u lexuan dot njoftimet." },
      { status: 500, headers: paRuajtje }
    );
  }
}
