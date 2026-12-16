import { handle, jsonOk } from "@/lib/server/http";
import { getTaskBrief, listTaskBriefs } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("all") === "true") {
      return jsonOk(listTaskBriefs());
    }
    const track = searchParams.get("track") ?? undefined;
    return jsonOk(getTaskBrief(track));
  });
}
