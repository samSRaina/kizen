export function getAuthServerUrl(): string {
	const internalUrl = process.env.AUTH_INTERNAL_URL;
	if (internalUrl) return internalUrl;

	const authPort = process.env.AUTH_PORT;
	if (authPort) return `http://localhost:${authPort}`;

	throw new Error("Missing AUTH_INTERNAL_URL or AUTH_PORT");
}
