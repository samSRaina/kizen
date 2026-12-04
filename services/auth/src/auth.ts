import { betterAuth } from "better-auth";
import { jwt, username } from "better-auth/plugins";
import { Pool } from "pg";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) {
	throw new Error("BETTER_AUTH_URL environment variable is required");
}

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret) {
	throw new Error("BETTER_AUTH_SECRET environment variable is required");
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
	throw new Error("DATABASE_URL environment variable is required");
}

const trustedOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS
	? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",")
			.map((origin) => origin.trim())
			.filter(Boolean)
	: [baseURL];

export const auth = betterAuth({
	baseURL,
	secret,
	trustedOrigins,
	database: new Pool({
		connectionString: databaseUrl,
	}),
	emailAndPassword: {
		enabled: true,
	},
	advanced: {
		trustedProxyHeaders: true,
	},
	plugins: [username(), jwt()],
});
