import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const rootEnvDir = path.resolve(import.meta.dirname, "../..");

const config = defineConfig(({ mode }) => {
	const env = loadEnv(mode, rootEnvDir, "");
	const authTarget = env.AUTH_INTERNAL_URL || process.env.AUTH_INTERNAL_URL;
	const apiTarget = env.API_INTERNAL_URL || process.env.API_INTERNAL_URL;
	const rawPort =
		env.WEB_PORT || process.env.WEB_PORT || env.PORT || process.env.PORT;
	const parsedPort = rawPort ? Number(rawPort) : undefined;
	const port =
		parsedPort && Number.isInteger(parsedPort) && parsedPort > 0
			? parsedPort
			: undefined;

	const proxy: Record<string, { target: string; changeOrigin: boolean }> = {};
	if (authTarget) {
		proxy["/api/auth"] = {
			target: authTarget,
			changeOrigin: true,
		};
	}
	if (apiTarget) {
		proxy["/api/v1"] = {
			target: apiTarget,
			changeOrigin: true,
		};
	}

	return {
		envDir: rootEnvDir,
		resolve: { tsconfigPaths: true },
		plugins: [devtools(), tailwindcss(), tanstackStart(), viteReact()],
		server: {
			host: true,
			port,
			allowedHosts: true,
			proxy,
		},
	};
});

export default config;
