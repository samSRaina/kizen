import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import apiSpec from "../../api/openapi-spec/openapi.json" with { type: "json" };

const rootEnvDir = path.resolve(import.meta.dirname, "../..");
const authEnvDir = path.resolve(import.meta.dirname, "../auth");
const apiServer = new URL(apiSpec.servers[0].url);

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, rootEnvDir, "");
	for (const [key, value] of Object.entries(env)) {
		if (process.env[key] === undefined) {
			process.env[key] = value;
		}
	}
	const { AUTH_PORT } = loadEnv(mode, authEnvDir, "AUTH_PORT");
	if (process.env.AUTH_PORT === undefined && AUTH_PORT) {
		process.env.AUTH_PORT = AUTH_PORT;
	}

	return {
		envDir: rootEnvDir,
		define: {
			"import.meta.env.KIZEN_API_PATH": JSON.stringify(apiServer.pathname),
			"import.meta.env.KIZEN_DEFAULT_API_ORIGIN": JSON.stringify(apiServer.origin),
		},
		resolve: { tsconfigPaths: true },
		plugins: [devtools(), tailwindcss(), tanstackStart(), viteReact()],
	};
});
