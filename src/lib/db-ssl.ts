/**
 * TLS settings for the Postgres connection, shared by the app and the scripts.
 * - Local databases (localhost) connect without TLS.
 * - If DATABASE_CA holds the server's CA certificate (Supabase: Project Settings -> Database -> SSL
 *   certificate), the certificate is verified, which stops anyone in the middle reading the data.
 * - Without DATABASE_CA it falls back to the previous behaviour (encrypted but not verified) so nothing
 *   breaks on deploy; set DATABASE_CA to turn verification on.
 */
export function pgSsl(url: string | undefined) {
  let host = "";
  try { host = url ? new URL(url).hostname : ""; } catch { /* unparsable url: treat as remote */ }
  if (!url || host === "localhost" || host === "127.0.0.1" || host === "::1") return false;
  const ca = process.env.DATABASE_CA?.replace(/\n/g, "\n").trim();
  return ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false };
}
