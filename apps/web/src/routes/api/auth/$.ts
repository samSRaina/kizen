import { createFileRoute } from "@tanstack/react-router";
import { getAuthServerUrl } from "#/lib/auth-server";

async function proxyAuthRequest(request: Request): Promise<Response> {
	const incomingUrl = new URL(request.url);
	const targetUrl = new URL(
		`${incomingUrl.pathname}${incomingUrl.search}`,
		getAuthServerUrl(),
	);

	const headers = new Headers(request.headers);
	headers.delete("host");
	if (!headers.has("x-forwarded-host")) {
		headers.set("x-forwarded-host", incomingUrl.host);
	}
	if (!headers.has("x-forwarded-proto")) {
		headers.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));
	}

	const hasBody = request.method !== "GET" && request.method !== "HEAD";
	const body = hasBody ? await request.arrayBuffer() : undefined;

	const upstream = await fetch(targetUrl, {
		method: request.method,
		headers,
		body,
		redirect: "manual",
	});

	const responseHeaders = new Headers(upstream.headers);
	const setCookies = upstream.headers.getSetCookie?.();
	if (setCookies && setCookies.length > 0) {
		responseHeaders.delete("set-cookie");
		for (const cookie of setCookies) {
			responseHeaders.append("set-cookie", cookie);
		}
	}

	return new Response(upstream.body, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: responseHeaders,
	});
}

export const Route = createFileRoute("/api/auth/$")({
	server: {
		handlers: {
			GET: ({ request }) => proxyAuthRequest(request),
			POST: ({ request }) => proxyAuthRequest(request),
			PUT: ({ request }) => proxyAuthRequest(request),
			PATCH: ({ request }) => proxyAuthRequest(request),
			DELETE: ({ request }) => proxyAuthRequest(request),
			OPTIONS: ({ request }) => proxyAuthRequest(request),
		},
	},
});
