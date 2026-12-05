import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { betterAuth } from "better-auth";
import { Database } from "bun:sqlite";

const databasePath = process.env.AUTH_DB_PATH;
if (!databasePath) throw new Error("AUTH_DB_PATH is required");
mkdirSync(dirname(databasePath), { recursive: true });

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.TRUSTED_ORIGIN as string],
  database: new Database(databasePath),
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID as string,
      clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
    },
  },
});

if (import.meta.main) {
  Bun.serve({
    port: process.env.AUTH_PORT,
    fetch: (request) => auth.handler(request),
  });

  console.log("Server listening on %d", process.env.AUTH_PORT);
}
