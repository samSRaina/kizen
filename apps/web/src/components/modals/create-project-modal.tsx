import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, FolderGit2, Loader2, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useCreateProjectMutation } from "#/lib/api/projects";
import { ModalDialog } from "./modal-dialog";

interface CreateProjectModalProps {
	isOpen: boolean;
	onClose: () => void;
	workspaceId: string;
	defaultRate?: number;
}

const WHITESPACE_SPLIT_RE = /\s+/;

export function CreateProjectModal({
	isOpen,
	onClose,
	workspaceId,
	defaultRate = 85,
}: CreateProjectModalProps) {
	const navigate = useNavigate();
	const createProjectMutation = useCreateProjectMutation(workspaceId);
	const titleId = useId();
	const nameInputRef = useRef<HTMLInputElement>(null);

	const [name, setName] = useState("");
	const [prefix, setPrefix] = useState("");
	const [description, setDescription] = useState("");
	const [rate, setRate] = useState(String(defaultRate));
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (isOpen) {
			setName("");
			setPrefix("");
			setDescription("");
			setRate(String(defaultRate));
			setError(null);
		}
	}, [isOpen, defaultRate]);

	const handleNameChange = (val: string) => {
		setName(val);
		if (!prefix || prefix.length < 5) {
			const words = val.trim().split(WHITESPACE_SPLIT_RE);
			const suggested =
				words.length > 1
					? words
							.map((w) => w[0])
							.join("")
							.toUpperCase()
							.slice(0, 4)
					: val.slice(0, 4).toUpperCase();
			if (suggested) {
				setPrefix(suggested);
			}
		}
	};

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		const trimmedName = name.trim();
		if (!trimmedName) {
			setError("Project name is required.");
			return;
		}

		const parsedRate = Number.parseInt(rate, 10);
		const hourlyRate = Number.isNaN(parsedRate) ? defaultRate : parsedRate;

		setError(null);
		try {
			const newProj = await createProjectMutation.mutateAsync({
				name: trimmedName,
				ticket_id_prefix: prefix.trim().toUpperCase() || undefined,
				description: description.trim() || null,
				default_hourly_rate: hourlyRate,
			});
			onClose();
			navigate({
				to: "/ws/$workspaceId/p/$projectId",
				params: {
					workspaceId,
					projectId: newProj.id,
				},
			});
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to create project.",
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
				<div className="flex items-center gap-3">
					<div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
						<FolderGit2 className="w-5 h-5" />
					</div>
					<div>
						<h1
							id={titleId}
							className="text-lg font-semibold text-[#f4f4f5] tracking-tight"
						>
							Create Project
						</h1>
						<p className="text-xs text-[#8e8e96] mt-0.5">
							Add a project to organize tickets and deliverables.
						</p>
					</div>
				</div>
				<button
					type="button"
					onClick={onClose}
					aria-label="Close dialog"
					className="p-1 rounded-lg text-[#71717a] hover:text-[#ededef] hover:bg-white/[0.06] transition-colors cursor-pointer"
				>
					<X className="w-4 h-4" />
				</button>
			</div>

			{/* Error message */}
			{error ? (
				<div className="p-3 rounded-xl bg-red-950/30 text-red-400 text-xs flex items-center gap-2">
					<AlertCircle className="w-4 h-4 shrink-0" />
					<span>{error}</span>
				</div>
			) : null}

			{/* Form */}
			<form onSubmit={handleSubmit} className="flex flex-col gap-4">
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="proj-name"
						className="text-xs font-medium text-[#8e8e96]"
					>
						Project Name <span className="text-red-400">*</span>
					</label>
					<input
						ref={nameInputRef}
						id="proj-name"
						type="text"
						required
						placeholder="e.g. Core Web App"
						value={name}
						onChange={(e) => handleNameChange(e.target.value)}
						className="w-full bg-[#18181f] text-sm text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none focus:ring-1 focus:ring-white/20 transition-shadow"
					/>
				</div>

				<div className="grid grid-cols-2 gap-3">
					<div className="flex flex-col gap-1.5">
						<label
							htmlFor="proj-prefix"
							className="text-xs font-medium text-[#8e8e96]"
						>
							Ticket Prefix
						</label>
						<input
							id="proj-prefix"
							type="text"
							maxLength={6}
							placeholder="e.g. CORE"
							value={prefix}
							onChange={(e) => setPrefix(e.target.value.toUpperCase())}
							className="w-full bg-[#18181f] text-sm text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none focus:ring-1 focus:ring-white/20 transition-shadow font-mono uppercase"
						/>
					</div>

					<div className="flex flex-col gap-1.5">
						<label
							htmlFor="proj-rate"
							className="text-xs font-medium text-[#8e8e96]"
						>
							Rate ($/hr)
						</label>
						<input
							id="proj-rate"
							type="number"
							min="0"
							step="1"
							placeholder={String(defaultRate)}
							value={rate}
							onChange={(e) => setRate(e.target.value)}
							className="w-full bg-[#18181f] text-sm text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none focus:ring-1 focus:ring-white/20 transition-shadow font-mono"
						/>
					</div>
				</div>

				<div className="flex flex-col gap-1.5">
					<label
						htmlFor="proj-desc"
						className="text-xs font-medium text-[#8e8e96]"
					>
						Description (optional)
					</label>
					<textarea
						id="proj-desc"
						rows={2}
						placeholder="Project scope, objectives, or milestones..."
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						className="w-full bg-[#18181f] text-xs text-[#ededef] placeholder-[#52525b] px-3.5 py-2.5 rounded-xl outline-none resize-none focus:ring-1 focus:ring-white/20 transition-shadow"
					/>
				</div>

				{/* Actions */}
				<div className="flex items-center justify-end gap-2.5 pt-2">
					<button
						type="button"
						onClick={onClose}
						className="px-4 py-2 text-xs font-medium text-[#8e8e96] hover:text-[#ededef] hover:bg-white/[0.04] rounded-xl transition-colors cursor-pointer"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={createProjectMutation.isPending}
						className="px-5 py-2 text-xs font-medium rounded-xl bg-white text-black hover:bg-zinc-200 transition-colors motion-safe:active:scale-[0.99] motion-safe:transition-[colors,transform] cursor-pointer flex items-center gap-2 disabled:opacity-50"
					>
						{createProjectMutation.isPending ? (
							<Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
						) : null}
						<span>Create Project</span>
					</button>
				</div>
			</form>
		</ModalDialog>
	);
}
