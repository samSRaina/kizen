import { betterAuth } from "better-auth";
import { Database } from "bun:sqlite";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.TRUSTED_ORIGIN as string],
  database: new Database("./auth.db"),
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
