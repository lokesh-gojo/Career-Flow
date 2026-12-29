import crypto from "node:crypto";
import { handle, jsonError, jsonOk } from "@/lib/server/http";
import {
  isSupabaseConfigured,
  supabaseSelect,
  supabaseUpsert,
} from "@/lib/server/supabase";

export const runtime = "nodejs";

interface SupabaseEscoRow {
  id: string;
  uri: string;
  preferred_label: string;
  skill_type: string;
  track: string;
  query_term: string;
}

export async function GET(request: Request) {
  return handle(async () => {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const track = (searchParams.get("track") || "").trim();
    const listAll = searchParams.get("list") === "true";

    if (!q && !track && !listAll) {
      return jsonError("Query parameter 'q' is required.", 400);
    }

    if (!q && (track || listAll)) {
      const filter = track
        ? `select=id,uri,preferred_label,skill_type,track,query_term&track=eq.${encodeURIComponent(track)}&order=preferred_label.asc&limit=100`
        : "select=id,uri,preferred_label,skill_type,track,query_term&order=preferred_label.asc&limit=100";
      const rows = (await supabaseSelect<SupabaseEscoRow>("esco_skills", filter)) ?? [];
      return jsonOk({
        query: track || "*",
        source: "supabase/esco_skills",
        results: rows.map((r) => ({
          title: r.preferred_label,
          uri: r.uri,
          type: r.skill_type,
          track: r.track,
        })),
      });
    }

    try {
      const url = `https://ec.europa.eu/esco/api/search?text=${encodeURIComponent(q)}&type=skill&language=en&limit=5`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(5000),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        const cached =
          (await supabaseSelect<SupabaseEscoRow>(
            "esco_skills",
            `select=id,uri,preferred_label,skill_type,track,query_term&preferred_label=ilike.*${encodeURIComponent(q)}*&limit=10`
          )) ?? [];
        return jsonOk({
          query: q,
          source: cached.length > 0 ? "supabase-cache" : "fallback",
          results: cached.map((r) => ({
            title: r.preferred_label,
            uri: r.uri,
            type: r.skill_type,
            track: r.track,
          })),
        });
      }
      const data = (await res.json()) as {
        _embedded?: {
          results?: Array<{
            title?: string;
            uri?: string;
            className?: string;
          }>;
        };
      };
      const results = (data._embedded?.results ?? []).map((item) => ({
        title: item.title || q,
        uri: item.uri || "",
        type: item.className || "Skill",
      }));

      if (isSupabaseConfigured() && results.length > 0) {
        const rows = results
          .filter((r) => Boolean(r.uri))
          .map((r) => ({
            id: `esco-${crypto.createHash("sha256").update(r.uri).digest("hex").slice(0, 12)}`,
            uri: r.uri,
            preferred_label: r.title,
            skill_type: r.type,
            track: "Dynamic Search",
            query_term: q,
            source_url: "https://ec.europa.eu/esco/api",
          }));
        if (rows.length > 0) {
          await supabaseUpsert("esco_skills", rows, "uri");
        }
      }

      return jsonOk({
        query: q,
        source: "ec.europa.eu/esco/api",
        results,
      });
    } catch {
      const cached =
        (await supabaseSelect<SupabaseEscoRow>(
          "esco_skills",
          `select=id,uri,preferred_label,skill_type,track,query_term&preferred_label=ilike.*${encodeURIComponent(q)}*&limit=10`
        )) ?? [];
      return jsonOk({
        query: q,
        source: cached.length > 0 ? "supabase-cache" : "offline-fallback",
        results: cached.map((r) => ({
          title: r.preferred_label,
          uri: r.uri,
          type: r.skill_type,
          track: r.track,
        })),
      });
    }
  });
}
