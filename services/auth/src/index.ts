import { auth } from "./auth";

const rawPort = process.env.PORT ?? process.env.AUTH_PORT;
if (!rawPort) {
	throw new Error("PORT or AUTH_PORT environment variable is required");
}

const port = Number(rawPort);
if (!Number.isInteger(port) || port <= 0) {
	throw new Error(`Invalid port value: ${rawPort}`);
}

Bun.serve({
	port,
	fetch(req) {
		const url = new URL(req.url);
		if (url.pathname === "/health") {
			return Response.json({ status: "ok" });
		}
		if (url.pathname.startsWith("/api/auth")) {
			return auth.handler(req);
		}
		return new Response("Not Found", { status: 404 });
	},
});
