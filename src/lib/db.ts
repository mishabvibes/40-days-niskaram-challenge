import "server-only";
import postgres from "postgres";

function create() {
  const url = new URL(process.env.POSTGRES_URL!);
  url.search = ""; // Supabase adds parameters that Postgres itself rejects
  return postgres(url.href, {
    ssl: "require",
    prepare: false, // transaction pooler
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: false,
  });
}

const g = globalThis as unknown as { __sql?: ReturnType<typeof create> };
export const db = () => (g.__sql ??= create());
