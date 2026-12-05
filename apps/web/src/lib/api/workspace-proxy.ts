function workspaceResponse(
	body: BodyInit | null,
	status: number,
	contentType: string,
) {
	return new Response(body, {
		status,
		headers: {
			"Cache-Control": "no-store",
			"Content-Type": contentType,
			"Cross-Origin-Resource-Policy": "same-origin",
		},
	});
}

export async function proxyWorkspaceRequest(request: Request, path: string) {
	const incoming = new URL(request.url);
	const isCreate = request.method === "POST";
	if (
		isCreate &&
		(request.headers.get("sec-fetch-site") === "cross-site" ||
			(request.headers.has("origin") &&
				request.headers.get("origin") !== incoming.origin))
	) {
		return workspaceResponse("Forbidden", 403, "text/plain");
	}

	const headers = new Headers();
	for (const name of ["cookie", "content-type"]) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}

	try {
		const origin = process.env.API_INTERNAL_URL || "http://localhost:8080";
		const options: RequestInit & { duplex: "half" } = {
			method: request.method,
			headers,
			body: isCreate ? request.body : undefined,
			duplex: "half",
			redirect: "manual",
			signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]),
		};
		const upstream = await fetch(new URL(path, origin), options);
		return workspaceResponse(
			upstream.body,
			upstream.status,
			upstream.headers.get("content-type") || "text/plain",
		);
	} catch {
		return workspaceResponse(
			"Workspace service unavailable",
			502,
			"text/plain",
		);
	}
}
