import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useCreateWorkspaceMutation } from "#/lib/api/workspaces";
import { ModalDialog } from "./modal-dialog";

interface CreateWorkspaceModalProps {
	isOpen: boolean;
	onClose: () => void;
}

export function CreateWorkspaceModal({
	isOpen,
	onClose,
}: CreateWorkspaceModalProps) {
	const navigate = useNavigate();
	const createWorkspaceMutation = useCreateWorkspaceMutation();
	const titleId = useId();
	const nameInputRef = useRef<HTMLInputElement>(null);

	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [rate, setRate] = useState("85");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (isOpen) {
			setName("");
			setDescription("");
			setRate("85");
			setError(null);
		}
	}, [isOpen]);

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		const trimmedName = name.trim();
		if (!trimmedName) {
			setError("Workspace name is required.");
			return;
		}

		const parsedRate = Number.parseInt(rate, 10);
		if (Number.isNaN(parsedRate) || parsedRate < 0) {
			setError("Hourly rate must be a non-negative number.");
			return;
		}

		setError(null);
		try {
			const newWs = await createWorkspaceMutation.mutateAsync({
				name: trimmedName,
				description: description.trim() || null,
				default_hourly_rate: parsedRate,
			});
			onClose();
			navigate({
				to: "/ws/$workspaceId",
				params: { workspaceId: newWs.id },
			});
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to create workspace.",
			);
		}
	};

	return (
		<ModalDialog
			isOpen={isOpen}
			onClose={onClose}
			titleId={titleId}
			initialFocusRef={nameInputRef}
		>
			{/* Header */}
			<div className="flex items-start justify-between">
				<div>
					<h1
						id={titleId}
						className="text-lg font-semibold text-[#f4f4f5] tracking-tight"
					>
						Create Workspace
					</h1>
					<p className="text-xs text-[#909092] mt-0.5">
						Set up an operational workspace for client engagements.
					</p>
				</div>
				<button
					type="button"
					onClick={onClose}
					aria-label="Close dialog"
					className="px-2 py-1 rounded-lg text-xs text-[#909092] hover:text-[#ededef] hover:bg-white/[0.06] transition-colors cursor-pointer"
				>
					Close
				</button>
			</div>

			{/* Error message */}
			{error ? (
				<div className="p-3 rounded-xl bg-[#202022] border border-white/10 text-[#ededef] text-xs">
					{error}
				</div>
			) : null}

			{/* Form */}
			<form onSubmit={handleSubmit} className="flex flex-col gap-4">
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="ws-name"
						className="text-xs font-medium text-[#909092]"
					>
						Workspace Name *
					</label>
					<input
						ref={nameInputRef}
						id="ws-name"
						type="text"
						required
						placeholder="e.g. Acme Client Ops"
						value={name}
						onChange={(e) => setName(e.target.value)}
						className="w-full bg-[#19191a] text-sm text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none focus:ring-1 focus:ring-white/20 transition-shadow"
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="ws-rate"
						className="text-xs font-medium text-[#909092]"
					>
						Default Hourly Rate ($/hr) *
					</label>
					<input
						id="ws-rate"
						type="number"
						min="0"
						step="1"
						required
						placeholder="85"
						value={rate}
						onChange={(e) => setRate(e.target.value)}
						className="w-full bg-[#19191a] text-sm text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none focus:ring-1 focus:ring-white/20 transition-shadow font-mono"
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="ws-desc"
						className="text-xs font-medium text-[#909092]"
					>
						Description (optional)
					</label>
					<textarea
						id="ws-desc"
						rows={2}
						placeholder="Short summary of client scope or project details..."
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						className="w-full bg-[#19191a] text-xs text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none resize-none focus:ring-1 focus:ring-white/20 transition-shadow"
					/>
				</div>

				{/* Actions */}
				<div className="flex items-center justify-end gap-2.5 pt-2">
					<button
						type="button"
						onClick={onClose}
						className="px-4 py-2 text-xs font-medium text-[#909092] hover:text-[#ededef] hover:bg-white/[0.04] rounded-xl transition-colors cursor-pointer"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={createWorkspaceMutation.isPending}
						className="px-5 py-2 text-xs font-medium rounded-xl bg-white text-black hover:bg-zinc-200 transition-colors motion-safe:active:scale-[0.99] motion-safe:transition-[colors,transform] cursor-pointer disabled:opacity-50"
					>
						{createWorkspaceMutation.isPending
							? "Creating..."
							: "Create Workspace"}
					</button>
				</div>
			</form>
		</ModalDialog>
	);
}
