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
			className={`group w-full bg-[#202022] hover:bg-[#262628] motion-safe:hover:-translate-y-0.5 rounded-2xl p-4 sm:p-5 transition-colors duration-150 motion-safe:transition-[background-color,transform] flex flex-col justify-between text-left cursor-pointer min-h-[140px] ${className}`}
		>
			<div className="w-full">
				{/* Top Category / Subtitle */}
				{category ? (
					<p className="text-[11px] text-[#909092] italic font-normal tracking-wide truncate">
						{category}
					</p>
				) : null}

				{/* Card Main Title */}
				<h3 className="text-sm sm:text-[15px] font-medium text-[#ededef] group-hover:text-white mt-1.5 leading-snug line-clamp-2">
					{title}
				</h3>

				{/* Optional Description */}
				{description ? (
					<p className="text-xs text-[#909092] mt-1.5 line-clamp-2 leading-relaxed">
						{description}
					</p>
				) : null}
			</div>

			{/* Bottom Action Row */}
			{badgeText || trailingText ? (
				<div className="w-full mt-4 flex items-center justify-between pt-1">
					{badgeText ? (
						<span className="text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-full font-mono font-medium bg-[#262628] text-[#d4d4d8]">
							{badgeText}
						</span>
					) : (
						<span />
					)}

					{trailingText ? (
						<span className="text-xs text-[#909092] group-hover:text-white transition-colors">
							{trailingText}
						</span>
					) : null}
				</div>
			) : null}
		</button>
	);
}
