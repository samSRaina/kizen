const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});

const SHORT_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
	hour: "numeric",
	minute: "2-digit",
});

const SHORT_DATETIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	hour: "numeric",
	minute: "2-digit",
});

export function formatShortDate(isoDate: string | null | undefined): string {
	if (!isoDate) return "—";
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return SHORT_DATE_FORMATTER.format(parsed);
}

export function formatTimeOnly(isoDate: string | null | undefined): string {
	if (!isoDate) return "—";
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return SHORT_TIME_FORMATTER.format(parsed);
}

export function formatDateTimeShort(
	isoDate: string | null | undefined,
): string {
	if (!isoDate) return "—";
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return SHORT_DATETIME_FORMATTER.format(parsed);
}

export function formatDurationMs(durationMs: number): string {
	const safeMs = Math.max(0, durationMs);
	const totalSeconds = Math.floor(safeMs / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	if (hours > 0) {
		return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
	}
	if (minutes > 0) {
		return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
	}
	return `${seconds}s`;
}

export function durationMsBetween(
	startIso: string,
	endIso: string | null | undefined,
	nowMs: number = Date.now(),
): number {
	const startMs = Date.parse(startIso);
	const endMs = endIso ? Date.parse(endIso) : nowMs;
	if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
	return Math.max(0, endMs - startMs);
}

export function toLocalDateTimeInput(
	isoDate: string | null | undefined,
): string {
	if (!isoDate) return "";
	const d = new Date(isoDate);
	if (Number.isNaN(d.getTime())) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalDateTimeInput(localStr: string): string | null {
	if (!localStr.trim()) return null;
	const d = new Date(localStr);
	if (Number.isNaN(d.getTime())) return null;
	return d.toISOString();
}
