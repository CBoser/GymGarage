// Boser Garage Gym sync service.
// One "vault" of app data per sync key. The key never leaves the user's devices in readable
// form on the server: only its SHA-256 hash is stored.
import { SQL } from "bun";

const sql = new SQL(Bun.env.DATABASE_URL!);
const MAX_VAULTS = Number(Bun.env.MAX_VAULTS || 1);
const MAX_BYTES = 1_500_000;
const ORIGINS = (Bun.env.ALLOWED_ORIGINS || "https://cboser.github.io").split(",").map((s) => s.trim());

await sql`create table if not exists vaults (
  id text primary key,
  data text not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)`;

const fails = new Map<string, { n: number; t: number }>();
function limited(ip: string, bump: boolean) {
  const now = Date.now(), f = fails.get(ip);
  if (!f || now - f.t > 60_000) { if (bump) fails.set(ip, { n: 1, t: now }); return false; }
  if (bump) f.n++;
  return f.n > 30;
}

function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  const h: Record<string, string> = { Vary: "Origin", "Cache-Control": "no-store" };
  if (ORIGINS.includes(o)) {
    h["Access-Control-Allow-Origin"] = o;
    h["Access-Control-Allow-Headers"] = "authorization, content-type";
    h["Access-Control-Allow-Methods"] = "GET, PUT, POST, OPTIONS";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
function json(req: Request, status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}
async function vaultId(req: Request) {
  const m = (req.headers.get("authorization") || "").match(/^Bearer ([A-Za-z0-9_-]{40,100})$/);
  if (!m) return null;
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(m[1]));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Bun.serve({
  port: Number(Bun.env.PORT || 3000),
  hostname: Bun.env.HOST || "::",
  maxRequestBodySize: MAX_BYTES + 10_000,
  async fetch(req, server) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname === "/health") return json(req, 200, { ok: true });
    if (url.pathname !== "/v1/vault") return json(req, 404, { error: "not_found" });

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || server.requestIP(req)?.address || "?";
    if (limited(ip, false)) return json(req, 429, { error: "slow_down" });
    const id = await vaultId(req);
    if (!id) { limited(ip, true); return json(req, 401, { error: "bad_key" }); }

    try {
      if (req.method === "GET") {
        const r = await sql`select data, version from vaults where id = ${id}`;
        if (!r.length) { limited(ip, true); return json(req, 404, { error: "no_vault" }); }
        return json(req, 200, { version: Number(r[0].version), data: JSON.parse(r[0].data) });
      }
      if (req.method === "POST") {
        // First device: claim a vault. Closed once MAX_VAULTS exist.
        const have = await sql`select data, version from vaults where id = ${id}`;
        if (have.length) return json(req, 200, { version: Number(have[0].version), data: JSON.parse(have[0].data) });
        const made = await sql`insert into vaults (id, data)
          select ${id}, '{}' where (select count(*) from vaults) < ${MAX_VAULTS}
          on conflict do nothing returning version`;
        if (!made.length) { limited(ip, true); return json(req, 403, { error: "closed" }); }
        return json(req, 201, { version: 1, data: {} });
      }
      if (req.method === "PUT") {
        const text = await req.text();
        if (text.length > MAX_BYTES) return json(req, 413, { error: "too_big" });
        let body: any;
        try { body = JSON.parse(text); } catch { return json(req, 400, { error: "bad_json" }); }
        if (!body || typeof body.data !== "object" || body.data === null || Array.isArray(body.data) || !Number.isInteger(body.baseVersion))
          return json(req, 400, { error: "bad_body" });
        const up = await sql`update vaults set data = ${JSON.stringify(body.data)}, version = version + 1, updated_at = now()
          where id = ${id} and version = ${body.baseVersion} returning version`;
        if (up.length) return json(req, 200, { version: Number(up[0].version) });
        const cur = await sql`select data, version from vaults where id = ${id}`;
        if (!cur.length) { limited(ip, true); return json(req, 404, { error: "no_vault" }); }
        return json(req, 409, { version: Number(cur[0].version), data: JSON.parse(cur[0].data) });
      }
      return json(req, 405, { error: "method" });
    } catch (e) {
      console.error("vault error", (e as Error).message);
      return json(req, 500, { error: "server" });
    }
  },
});
console.log("gym sync listening");
