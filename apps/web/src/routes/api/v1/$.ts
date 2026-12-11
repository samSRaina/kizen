import { createFileRoute } from "@tanstack/react-router";
import { getApiServerUrl } from "#/lib/api-server";

async function proxyApiRequest(request: Request): Promise<Response> {
	const incomingUrl = new URL(request.url);
	const targetUrl = new URL(
		`${incomingUrl.pathname}${incomingUrl.search}`,
		getApiServerUrl(),
	);

	const headers = new Headers(request.headers);
	headers.delete("host");
	headers.delete("connection");
	headers.delete("content-length");
	if (!headers.has("x-forwarded-host")) {
		headers.set("x-forwarded-host", incomingUrl.host);
	}
	if (!headers.has("x-forwarded-proto")) {
		headers.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));
	}

	const hasBody = request.method !== "GET" && request.method !== "HEAD";
	const body = hasBody ? await request.arrayBuffer() : undefined;

	let upstream: Response;
	try {
		upstream = await fetch(targetUrl, {
			method: request.method,
			headers,
			body,
			redirect: "manual",
		});
	} catch {
		return new Response(
			JSON.stringify({
				type: "about:blank",
				title: "Bad Gateway",
				status: 502,
				detail: "API service unavailable.",
				instance: incomingUrl.pathname,
			}),
			{
				status: 502,
				headers: {
					"Content-Type": "application/problem+json",
				},
			},
		);
	}

	const responseHeaders = new Headers(upstream.headers);
	const setCookies = upstream.headers.getSetCookie?.();
	if (setCookies && setCookies.length > 0) {
		responseHeaders.delete("set-cookie");
		for (const cookie of setCookies) {
			responseHeaders.append("set-cookie", cookie);
		}
	}

	const responseBody =
		upstream.status === 204 ||
		upstream.status === 304 ||
		request.method === "HEAD"
			? null
			: upstream.body;

	return new Response(responseBody, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: responseHeaders,
	});
}

export const Route = createFileRoute("/api/v1/$")({
	server: {
		handlers: {
			GET: ({ request }) => proxyApiRequest(request),
			HEAD: ({ request }) => proxyApiRequest(request),
			POST: ({ request }) => proxyApiRequest(request),
			PUT: ({ request }) => proxyApiRequest(request),
			PATCH: ({ request }) => proxyApiRequest(request),
			DELETE: ({ request }) => proxyApiRequest(request),
			OPTIONS: ({ request }) => proxyApiRequest(request),
		},
	},
});
