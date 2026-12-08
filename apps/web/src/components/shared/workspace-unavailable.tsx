export function WorkspaceUnavailable({ title }: { title: string }) {
	return (
		<div className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
			<h1 className="text-lg leading-[1.25] font-medium text-[var(--color-text-heading)] [text-wrap:balance]">
				{title}
			</h1>
			<p className="mt-3 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] p-4 text-sm leading-[1.5] text-[var(--color-text-muted)] [text-wrap:pretty]">
				{title} will be available when its service is connected.
			</p>
		</div>
	);
}
