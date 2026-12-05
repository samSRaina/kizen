function required(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Missing ${name}`);
	}
	return value;
}

export function getAuthServerUrl(): string {
	return required("BETTER_AUTH_URL");
}
