export function getApiServerUrl(): string {
	const internalUrl = process.env.API_INTERNAL_URL;
	if (internalUrl) return internalUrl;

	const apiPort = process.env.API_PORT;
	if (apiPort) return `http://127.0.0.1:${apiPort}`;

	return "http://127.0.0.1:8080";
}
