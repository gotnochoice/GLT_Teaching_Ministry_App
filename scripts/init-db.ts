import { Pool } from "pg";
import { pgSsl } from "../src/lib/db-ssl";

import { DDL } from "./schema-sql";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url, ssl: pgSsl(url) });
  await pool.query(DDL);
  await pool.end();
  console.log("Database tables ready.");
}
main().catch((e) => { console.error(e); process.exit(1); });
