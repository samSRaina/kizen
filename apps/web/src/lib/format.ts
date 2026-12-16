const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});

export function formatShortDate(isoDate: string | null | undefined): string {
	if (!isoDate) return "—";
	const parsed = new Date(isoDate);
	if (Number.isNaN(parsed.getTime())) return "—";
	return SHORT_DATE_FORMATTER.format(parsed);
}
