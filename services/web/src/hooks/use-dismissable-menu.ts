import { type RefObject, useEffect, useRef } from "react";

interface UseDismissableMenuOptions {
	isOpen: boolean;
	onClose: () => void;
	containerRef: RefObject<HTMLElement | null>;
	triggerRef?: RefObject<HTMLElement | null>;
}

export function useDismissableMenu({
	isOpen,
	onClose,
	containerRef,
	triggerRef,
}: UseDismissableMenuOptions) {
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;

	useEffect(() => {
		if (!isOpen) return;

		function handleMouseDown(event: MouseEvent) {
			if (
				containerRef.current &&
				!containerRef.current.contains(event.target as Node)
			) {
				onCloseRef.current();
			}
		}

		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") {
				onCloseRef.current();
				triggerRef?.current?.focus();
			}
		}

		document.addEventListener("mousedown", handleMouseDown);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("mousedown", handleMouseDown);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [isOpen, containerRef, triggerRef]);
}
