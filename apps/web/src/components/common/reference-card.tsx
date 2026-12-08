import type { ReactNode } from "react";

interface ReferenceCardProps {
	category?: string;
	title: string;
	description?: string;
	badgeText?: string;
	trailingText?: ReactNode;
	onClick?: () => void;
	className?: string;
}

export function ReferenceCard({
	category,
	title,
	description,
	badgeText,
	trailingText,
	onClick,
	className = "",
}: ReferenceCardProps) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={`group w-full bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-default)] motion-safe:hover:-translate-y-0.5 rounded-lg p-3.5 sm:p-4 transition-colors duration-150 motion-safe:transition-[background-color,border-color,transform] flex flex-col justify-between text-start cursor-pointer min-h-[112px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] ${className}`}
		>
			<div className="w-full min-w-0">
				{/* Top Category / Metadata */}
				{category ? (
					<p
						title={category}
						className="text-[0.6875rem] leading-[1.3] text-[var(--color-text-muted)] font-medium uppercase tracking-[0.04em] truncate"
					>
						{category}
					</p>
				) : null}

				{/* Card Main Title */}
				<h3
					title={title}
					className="text-[0.9375rem] leading-[1.35] font-medium text-[var(--color-text-body)] group-hover:text-[var(--color-text-heading)] mt-1.5 line-clamp-2 break-words [text-wrap:balance]"
				>
					{title}
				</h3>

				{/* Optional Description */}
				{description ? (
					<p
						title={description}
						className="text-xs leading-[1.45] text-[var(--color-text-muted)] mt-1.5 line-clamp-2 break-words [text-wrap:pretty]"
					>
						{description}
					</p>
				) : null}
			</div>

			{/* Bottom Action Row */}
			{badgeText || trailingText ? (
				<div className="w-full mt-3.5 flex items-center justify-between gap-2 pt-1">
					{badgeText ? (
						<span className="text-[0.6875rem] leading-[1.2] px-2 py-0.5 rounded-md font-mono tabular-nums font-medium bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]">
							{badgeText}
						</span>
					) : (
						<span />
					)}

					{trailingText ? (
						<span className="text-xs leading-[1.25] text-[var(--color-text-muted)] group-hover:text-[var(--color-text-heading)] transition-colors">
							{trailingText}
						</span>
					) : null}
				</div>
			) : null}
		</button>
	);
}
