import { Plus } from "lucide-react";

interface ReferenceBannerProps {
	title: string;
	description: string;
	buttonText?: string;
	actionLabel?: string;
	actionIconOnly?: boolean;
	onButtonClick?: () => void;
}

export function ReferenceBanner({
	title,
	description,
	buttonText,
	actionLabel,
	actionIconOnly = false,
	onButtonClick,
}: ReferenceBannerProps) {
	return (
		<div className="w-full bg-[#202022] hover:bg-[#262628] rounded-2xl p-5 sm:p-6 transition-colors duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
			<div>
				<h3 className="text-base sm:text-lg font-semibold text-[#f4f4f5]">
					{title}
				</h3>
				<p className="text-xs sm:text-sm text-[#909092] mt-1 max-w-xl leading-relaxed">
					{description}
				</p>
			</div>

			{actionIconOnly ? (
				<button
					type="button"
					onClick={onButtonClick}
					title={actionLabel || title}
					aria-label={actionLabel || title}
					className="w-8 h-8 rounded-[6px] text-white hover:bg-[#28282a] flex items-center justify-center transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
				>
					<Plus className="w-4 h-4" />
				</button>
			) : (
				<button
					type="button"
					onClick={onButtonClick}
					className="h-9 px-4 rounded-xl bg-[#2a2a2d] hover:bg-[#323236] transition-colors motion-safe:active:scale-95 motion-safe:transition-[colors,transform] text-xs font-medium text-[#f4f4f5] cursor-pointer shrink-0 self-start sm:self-auto"
				>
					{buttonText}
				</button>
			)}
		</div>
	);
}
