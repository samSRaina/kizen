import { Check } from "lucide-react";
import {
	type CSSProperties,
	type KeyboardEvent,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	type ToggleEvent,
	useCallback,
	useId,
	useRef,
	useState,
} from "react";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";

export interface PopoverMenuOption<T extends string> {
	value: T;
	label: string;
	icon?: ReactNode;
}

interface TopLayerSelectProps<T extends string> {
	value: T;
	options: readonly PopoverMenuOption<T>[];
	onSelect: (value: T) => void;
	ariaLabel: string;
	title?: string;
	align?: "start" | "end";
	triggerClassName: string;
	triggerContent: ReactNode;
	menuWidthClass?: string;
}

function supportsNativePopover(): boolean {
	return (
		typeof HTMLElement !== "undefined" &&
		Object.hasOwn(HTMLElement.prototype, "popover")
	);
}

function supportsPositionArea(): boolean {
	return (
		typeof CSS !== "undefined" &&
		typeof CSS.supports === "function" &&
		CSS.supports("position-area: block-end")
	);
}

export function TopLayerSelect<T extends string>({
	value,
	options,
	onSelect,
	ariaLabel,
	title,
	align = "start",
	triggerClassName,
	triggerContent,
	menuWidthClass = "w-40",
}: TopLayerSelectProps<T>) {
	const [isOpen, setIsOpen] = useState(false);

	const rawId = useId();
	const sanitizedId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
	const popoverId = `menu-${sanitizedId}`;
	const anchorName = `--anchor-${sanitizedId}`;

	const containerRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const popoverRef = useRef<HTMLDivElement>(null);
	const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

	const positionFallbackPopover = useCallback(() => {
		const trigger = triggerRef.current;
		const popover = popoverRef.current;
		if (!trigger || !popover || supportsPositionArea()) return;

		const triggerRect = trigger.getBoundingClientRect();
		const menuRect = popover.getBoundingClientRect();
		const margin = 8;
		const gap = 6;

		const preferredLeft =
			align === "end" ? triggerRect.right - menuRect.width : triggerRect.left;
		const maxLeft = window.innerWidth - menuRect.width - margin;
		const left = Math.max(margin, Math.min(maxLeft, preferredLeft));

		const fitsBelow =
			triggerRect.bottom + gap + menuRect.height + margin <= window.innerHeight;
		const top = fitsBelow
			? triggerRect.bottom + gap
			: Math.max(margin, triggerRect.top - gap - menuRect.height);

		popover.style.left = `${left}px`;
		popover.style.top = `${top}px`;
	}, [align]);

	useDismissableMenu({
		isOpen: isOpen && !supportsNativePopover(),
		onClose: () => setIsOpen(false),
		containerRef,
		triggerRef,
	});

	const focusOptionByIndex = (index: number) => {
		const clamped = Math.max(0, Math.min(options.length - 1, index));
		optionRefs.current[clamped]?.focus();
	};

	const closePopover = (restoreFocus: boolean) => {
		if (supportsNativePopover()) {
			popoverRef.current?.hidePopover();
		}
		setIsOpen(false);
		if (restoreFocus) {
			triggerRef.current?.focus();
		}
	};

	const handleToggle = (event: ToggleEvent<HTMLDivElement>) => {
		const nextOpen = event.newState === "open";
		setIsOpen(nextOpen);
		if (nextOpen) {
			positionFallbackPopover();
			const selectedIdx = options.findIndex((o) => o.value === value);
			requestAnimationFrame(() => {
				focusOptionByIndex(selectedIdx >= 0 ? selectedIdx : 0);
			});
		}
	};

	const handleTriggerClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
		e.stopPropagation();
		if (supportsNativePopover()) return;
		setIsOpen((prev) => {
			const next = !prev;
			if (next) {
				requestAnimationFrame(() => {
					positionFallbackPopover();
					const selectedIdx = options.findIndex((o) => o.value === value);
					focusOptionByIndex(selectedIdx >= 0 ? selectedIdx : 0);
				});
			}
			return next;
		});
	};

	const stopDragInitiation = (
		e: ReactPointerEvent<HTMLElement> | ReactMouseEvent<HTMLElement>,
	) => {
		e.stopPropagation();
	};

	const handleMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
		const activeIdx = optionRefs.current.indexOf(
			document.activeElement as HTMLButtonElement | null,
		);
		switch (e.key) {
			case "ArrowDown": {
				e.preventDefault();
				e.stopPropagation();
				focusOptionByIndex((activeIdx + 1) % options.length);
				break;
			}
			case "ArrowUp": {
				e.preventDefault();
				e.stopPropagation();
				focusOptionByIndex(activeIdx <= 0 ? options.length - 1 : activeIdx - 1);
				break;
			}
			case "Home": {
				e.preventDefault();
				e.stopPropagation();
				focusOptionByIndex(0);
				break;
			}
			case "End": {
				e.preventDefault();
				e.stopPropagation();
				focusOptionByIndex(options.length - 1);
				break;
			}
			case "Escape": {
				e.preventDefault();
				e.stopPropagation();
				closePopover(true);
				break;
			}
		}
	};

	return (
		<div ref={containerRef} className="relative inline-flex">
			<button
				ref={triggerRef}
				type="button"
				popoverTarget={popoverId}
				onPointerDown={stopDragInitiation}
				onMouseDown={stopDragInitiation}
				onClick={handleTriggerClick}
				title={title}
				aria-label={ariaLabel}
				aria-haspopup="listbox"
				aria-expanded={isOpen}
				aria-controls={popoverId}
				style={{ anchorName } as CSSProperties}
				className={triggerClassName}
			>
				{triggerContent}
			</button>

			<div
				ref={popoverRef}
				id={popoverId}
				popover="auto"
				data-open={isOpen ? "true" : "false"}
				data-align={align}
				onPointerDown={stopDragInitiation}
				onMouseDown={stopDragInitiation}
				onToggle={handleToggle}
				onKeyDown={handleMenuKeyDown}
				role="listbox"
				aria-label={ariaLabel}
				style={{ positionAnchor: anchorName } as CSSProperties}
				className={`kizen-popover ${menuWidthClass} flex-col rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-[0_16px_40px_rgba(0,0,0,0.55)] p-1 z-50 text-xs gap-0.5 overscroll-contain`}
			>
				{options.map((opt, idx) => {
					const isSelected = opt.value === value;
					return (
						<button
							key={opt.value}
							ref={(el) => {
								optionRefs.current[idx] = el;
							}}
							type="button"
							role="option"
							aria-selected={isSelected}
							onClick={(e) => {
								e.stopPropagation();
								closePopover(true);
								if (opt.value !== value) {
									onSelect(opt.value);
								}
							}}
							className={`w-full h-7 flex items-center justify-between gap-2 px-2 rounded-[5px] text-start transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)] ${
								isSelected
									? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
									: "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-hover-tint)] hover:text-[var(--color-text-primary)]"
							}`}
						>
							<span className="flex items-center gap-2 min-w-0">
								{opt.icon}
								<span className="truncate">{opt.label}</span>
							</span>
							{isSelected ? (
								<Check
									className="w-3 h-3 shrink-0 text-[var(--color-text-heading)]"
									aria-hidden="true"
								/>
							) : null}
						</button>
					);
				})}
			</div>
		</div>
	);
}
