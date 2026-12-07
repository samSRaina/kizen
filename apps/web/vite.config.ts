import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const envDir = import.meta.dirname;

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, envDir, "");
	const apiPath = "/api/v1";
	for (const [key, value] of Object.entries(env)) {
		if (process.env[key] === undefined) {
			process.env[key] = value;
		}
	}

	return {
		envDir,
		define: {
			"import.meta.env.KIZEN_API_PATH": JSON.stringify(apiPath),
		},
		server: {
			proxy: {
				[apiPath]: env.API_INTERNAL_URL || "http://127.0.0.1:8080",
			},
		},
		resolve: { tsconfigPaths: true },
		plugins: [devtools(), tailwindcss(), tanstackStart(), viteReact()],
	};
});
