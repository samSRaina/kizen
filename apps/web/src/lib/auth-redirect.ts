const redirectBase = "https://local.invalid";

export function getReturnPath(value: unknown): string {
	if (
		typeof value !== "string" ||
		!value.startsWith("/") ||
		value.startsWith("//")
	) {
		return "/";
	}

	try {
		const url = new URL(value, redirectBase);
		const pathname = decodeURIComponent(url.pathname);
		if (
			url.origin !== redirectBase ||
			pathname.startsWith("//") ||
			pathname.includes("\\") ||
			/^\/(?:sign-in|sign-up|api)(?:\/|$)/i.test(pathname)
		) {
			return "/";
		}

		return url.pathname + url.search + url.hash;
	} catch {
		return "/";
	}
}

export function validateAuthSearch(search: Record<string, unknown>): {
	error?: string;
	redirect?: string;
} {
	return {
		error: typeof search.error === "string" ? search.error : undefined,
		redirect:
			search.redirect === undefined
				? undefined
				: getReturnPath(search.redirect),
	};
}
