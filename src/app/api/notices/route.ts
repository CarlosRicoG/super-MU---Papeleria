import { NextResponse } from "next/server";
import { conApi } from "@/lib/api";
import { requireUser } from "@/lib/guard";
import { avisos } from "@/modules/avisos/service";

export const GET = conApi(async (req) => {
  await requireUser(req);
  return NextResponse.json(await avisos());
});
