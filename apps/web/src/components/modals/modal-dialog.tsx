import { type ReactNode, type RefObject, useEffect, useRef } from "react";

interface ModalDialogProps {
	isOpen: boolean;
	onClose: () => void;
	titleId: string;
	initialFocusRef?: RefObject<HTMLElement | null>;
	children: ReactNode;
}

function isPointerOutsideDialog(
	event: PointerEvent,
	dialog: HTMLDialogElement,
): boolean {
	const rect = dialog.getBoundingClientRect();
	return (
		event.clientX < rect.left ||
		event.clientX > rect.right ||
		event.clientY < rect.top ||
		event.clientY > rect.bottom
	);
}

export function ModalDialog({
	isOpen,
	onClose,
	titleId,
	initialFocusRef,
	children,
}: ModalDialogProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;

		if (isOpen) {
			if (!dialog.open) {
				dialog.showModal();
			}
			initialFocusRef?.current?.focus();
		} else if (dialog.open) {
			dialog.close();
		}
	}, [isOpen, initialFocusRef]);

	// Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g. Safari)
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog || !isOpen || "closedBy" in HTMLDialogElement.prototype) {
			return;
		}

		let pressedOutside = false;

		const handlePointerDown = (event: PointerEvent) => {
			pressedOutside = isPointerOutsideDialog(event, dialog);
		};

		const handlePointerUp = (event: PointerEvent) => {
			if (pressedOutside && isPointerOutsideDialog(event, dialog)) {
				dialog.close();
			}
			pressedOutside = false;
		};

		dialog.addEventListener("pointerdown", handlePointerDown);
		dialog.addEventListener("pointerup", handlePointerUp);
		return () => {
			dialog.removeEventListener("pointerdown", handlePointerDown);
			dialog.removeEventListener("pointerup", handlePointerUp);
		};
	}, [isOpen]);

	const handleClose = () => {
		const dialog = dialogRef.current;
		if (dialog) {
			dialog.returnValue = "";
		}
		if (isOpen) {
			onClose();
		}
	};

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			onClose={handleClose}
			{...({ closedby: "any" } as Record<string, string>)}
			className="m-auto w-[calc(100%-2rem)] max-w-md bg-[var(--color-bg-chrome)] border border-[var(--color-border-default)] text-[var(--color-text-body)] rounded-lg p-0 shadow-2xl"
		>
			{isOpen ? (
				<div className="p-5 sm:p-6 flex flex-col gap-5">{children}</div>
			) : null}
		</dialog>
	);
}
