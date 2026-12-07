import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const envDir = import.meta.dirname;

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, envDir, "");
	const apiServer = new URL(
		env.VITE_API_BASE_URL || "http://localhost:8080/api/v1",
	);
	for (const [key, value] of Object.entries(env)) {
		if (process.env[key] === undefined) {
			process.env[key] = value;
		}
	}

	return {
		envDir,
		define: {
			"import.meta.env.KIZEN_API_PATH": JSON.stringify(
				apiServer.pathname.replace(/\/$/, ""),
			),
			"import.meta.env.KIZEN_DEFAULT_API_ORIGIN": JSON.stringify(
				apiServer.origin,
			),
		},
		resolve: { tsconfigPaths: true },
		plugins: [devtools(), tailwindcss(), tanstackStart(), viteReact()],
	};
});
