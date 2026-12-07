import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";

export interface AIModel {
	id: string;
	name: string;
	tier: "Flash" | "Pro";
	speed: "High" | "Standard";
	contextWindow: string;
	default?: boolean;
}

export const AVAILABLE_MODELS: AIModel[] = [
	{
		id: "gemini-3.8-flash-high",
		name: "Gemini 3.8 Flash",
		tier: "Flash",
		speed: "High",
		contextWindow: "1M tokens",
		default: true,
	},
	{
		id: "gemini-3.8-pro",
		name: "Gemini 3.8 Pro",
		tier: "Pro",
		speed: "Standard",
		contextWindow: "2M tokens",
	},
	{
		id: "gemini-3.0-flash",
		name: "Gemini 3.0 Flash",
		tier: "Flash",
		speed: "High",
		contextWindow: "1M tokens",
	},
];

interface ModelSelectorProps {
	selectedModelId?: string;
	onSelectModel?: (model: AIModel) => void;
}

export function ModelSelector({
	selectedModelId = "gemini-3.8-flash-high",
	onSelectModel,
}: ModelSelectorProps) {
	const [isOpen, setIsOpen] = useState(false);
	const dropdownRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);

	const selectedModel =
		AVAILABLE_MODELS.find((m) => m.id === selectedModelId) ||
		AVAILABLE_MODELS[0];

	useDismissableMenu({
		isOpen,
		onClose: () => setIsOpen(false),
		containerRef: dropdownRef,
		triggerRef,
	});

	return (
		<div className="relative inline-block" ref={dropdownRef}>
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setIsOpen((prev) => !prev)}
				className={`flex items-center gap-1.5 px-2 py-1 rounded-[6px] text-xs transition-colors cursor-pointer select-none ${
					isOpen
						? "bg-[#28282a] text-[#fefefe]"
						: "text-[#909092] hover:text-[#e4e4e7] hover:bg-white/[0.04]"
				}`}
				aria-expanded={isOpen}
				aria-haspopup="listbox"
				aria-label={`Model selector: ${selectedModel.name}`}
			>
				<span className="font-normal text-[12px]">{selectedModel.name}</span>
				{selectedModel.speed ? (
					<span className="text-[10px] text-[#71717a] font-normal">
						{selectedModel.speed}
					</span>
				) : null}
				<ChevronDown className="w-3 h-3 opacity-60 ml-0.5" />
			</button>

			{isOpen ? (
				<div
					role="listbox"
					aria-label="Select model"
					className="absolute left-0 bottom-full mb-1.5 w-60 rounded-xl bg-[#222224] border border-white/[0.08] shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5"
				>
					<div className="px-2.5 py-1 text-[11px] font-medium text-[#909092]">
						Model Selection
					</div>
					{AVAILABLE_MODELS.map((model) => {
						const isSelected = model.id === selectedModel.id;
						return (
							<button
								key={model.id}
								type="button"
								role="option"
								aria-selected={isSelected}
								onClick={() => {
									onSelectModel?.(model);
									setIsOpen(false);
								}}
								className={`w-full text-left px-2.5 py-1.5 rounded-[6px] transition-colors flex items-center justify-between cursor-pointer ${
									isSelected
										? "bg-[#28282a] text-[#fefefe] font-medium"
										: "text-[#909092] hover:text-[#e4e4e7] hover:bg-white/[0.04]"
								}`}
							>
								<div className="flex flex-col">
									<span className="font-medium text-[12px]">{model.name}</span>
									<span className="text-[10px] text-[#71717a]">
										{model.speed} · {model.contextWindow}
									</span>
								</div>
								{model.tier === "Pro" ? (
									<span className="text-[10px] font-mono text-[#909092]">
										Pro
									</span>
								) : null}
							</button>
						);
					})}
				</div>
			) : null}
		</div>
	);
}
