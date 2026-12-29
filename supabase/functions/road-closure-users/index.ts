// Lets closure admins manage who can edit road closures. The secret key stays on the server.
// Logins are shared with the project tracker, so this never changes a login it did not create.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const secret = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version", "Access-Control-Allow-Methods": "POST" };

class Refused extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
// deno-lint-ignore no-explicit-any
const ok = ({ data, error }: any) => { if (error) throw error; return data; };
const table = () => db.from("road_closure_admins");

function newPassword() {
  const pick = (from: string, n: number) => {
    let out = "";
    while (out.length < n) {
      const b = crypto.getRandomValues(new Uint8Array(1))[0];
      if (b < 256 - (256 % from.length)) out += from[b % from.length]; // no bias
    }
    return out;
  };
  const low = "abcdefghjkmnpqrstuvwxyz";
  return `${pick(low.toUpperCase(), 2)}${pick(low, 3)}-${pick(low, 5)}-${pick("23456789", 4)}`;
}
async function allLogins() {
  const out = [];
  for (let page = 1; ; page++) {
    const { users } = ok(await db.auth.admin.listUsers({ page, perPage: 1000 }));
    out.push(...users);
    if (users.length < 1000) return out;
  }
}
// A password may be replaced only for a login made here that has no access to the tracker
// deno-lint-ignore no-explicit-any
async function canReset(login: any) {
  if (login?.app_metadata?.created_by !== "road-closures") return false;
  const p = ok(await db.from("user_profiles").select("account_status").eq("id", login.id).maybeSingle());
  return p?.account_status !== "approved";
}

// deno-lint-ignore no-explicit-any
async function run(body: any, me: string) {
  const role = body.role === "admin" ? "admin" : "editor";
  const id = String(body.id ?? "");
  if (["role", "remove", "password"].includes(body.action)) {
    if (id === me) throw new Refused("You can't change your own access. Ask another admin.");
    if (!/^[0-9a-f-]{36}$/i.test(id) || !ok(await table().select("user_id").eq("user_id", id).maybeSingle())) throw new Refused("This user is no longer on the list.", 404);
  }
  switch (body.action) {
    case "list": {
      const rows = ok(await table().select("*").order("added_at"));
      const logins = new Map((await allLogins()).map((u) => [u.id, u]));
      return { users: await Promise.all(rows.map(async (r: { user_id: string; name: string; role: string; added_at: string }) => {
        const u = logins.get(r.user_id);
        return { id: r.user_id, name: r.name, role: r.role, addedAt: r.added_at, email: u?.email ?? "", lastSignIn: u?.last_sign_in_at ?? null, me: r.user_id === me, canReset: r.user_id !== me && await canReset(u) };
      })) };
    }
    case "add": {
      const email = String(body.email ?? "").trim().toLowerCase(), name = String(body.name ?? "").trim().slice(0, 100);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refused("Enter a valid email address.");
      if (!name) throw new Refused("Enter the person's name.");
      const password = newPassword();
      const made = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name }, app_metadata: { created_by: "road-closures" } });
      let login = made.data?.user;
      if (made.error) {
        if (made.error.code !== "email_exists") throw made.error;
        login = (await allLogins()).find((u) => u.email?.toLowerCase() === email) ?? null;
        if (!login) throw made.error;
      }
      const added = await table().insert({ user_id: login!.id, role, name });
      if (added.error) {
        if (!made.error) await db.auth.admin.deleteUser(login!.id); // don't leave a login nobody knows about
        if (added.error.code === "23505") throw new Refused("This person is already on the list.");
        throw added.error;
      }
      return made.error ? { existing: true } : { password };
    }
    case "role":
      ok(await table().update({ role }).eq("user_id", id));
      return {};
    case "remove":
      ok(await table().delete().eq("user_id", id));
      return {};
    case "password": {
      const { user } = ok(await db.auth.admin.getUserById(id));
      if (!await canReset(user)) throw new Refused("This login is also used for the project tracker, so its password can't be changed here.", 403);
      const password = newPassword();
      ok(await db.auth.admin.updateUserById(id, { password }));
      return { password };
    }
  }
  throw new Refused("Unknown action.");
}

Deno.serve(async (req) => {
  const reply = (status: number, data: unknown) => Response.json(data, { status, headers: { ...cors, "Cache-Control": "no-store" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data } = await db.auth.getUser(token);
    if (!token || !data?.user) throw new Refused("Sign in first.", 401);
    const mine = ok(await table().select("role").eq("user_id", data.user.id).maybeSingle());
    if (mine?.role !== "admin") throw new Refused("Only closure admins can manage users.", 403);
    return reply(200, await run(await req.json().catch(() => ({})), data.user.id));
  } catch (e) {
    if (e instanceof Refused) return reply(e.status, { error: e.message });
    console.error(e);
    return reply(500, { error: "Something went wrong. Try again." });
  }
});
