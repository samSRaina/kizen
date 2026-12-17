import { Archive, RotateCcw } from "lucide-react";
import {
	type KeyboardEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	ArchiveWorkspaceModal,
	useArchiveWorkspaceFlow,
} from "#/components/modals/archive-workspace-modal";
import {
	useRestoreWorkspaceMutation,
	useUpdateWorkspaceMutation,
} from "#/lib/api/workspaces";
import { formatShortDate } from "#/lib/format";
import type { UpdateWorkspaceRequest, Workspace } from "#/lib/types";

interface WorkspaceOverviewProps {
	workspace: Workspace;
}

const AUTOSAVE_DEBOUNCE_MS = 500;
const MAX_INT32 = 2_147_483_647;

function parseHourlyRate(raw: string): number | null {
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) return null;
	const parsed = Number.parseInt(trimmed, 10);
	if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_INT32) {
		return null;
	}
	return parsed;
}

export function WorkspaceOverview({ workspace }: WorkspaceOverviewProps) {
	const isArchived = workspace.archived_at !== null;
	const updateWorkspaceMutation = useUpdateWorkspaceMutation(workspace.id);
	const restoreWorkspaceMutation = useRestoreWorkspaceMutation();
	const {
		archivingId,
		archiveError,
		clearArchiveError,
		pendingArchive,
		setPendingArchive,
		requestArchive,
	} = useArchiveWorkspaceFlow();

	const [nameDraft, setNameDraft] = useState(workspace.name);
	const [descDraft, setDescDraft] = useState(workspace.description ?? "");
	const [rateDraft, setRateDraft] = useState(
		String(workspace.default_hourly_rate),
	);
	const [saveState, setSaveState] = useState<
		"idle" | "saving" | "saved" | "error"
	>("idle");
	const [saveError, setSaveError] = useState<string | null>(null);
	const [restoreError, setRestoreError] = useState<string | null>(null);

	const titleInputRef = useRef<HTMLInputElement>(null);
	const descTextareaRef = useRef<HTMLTextAreaElement>(null);
	const rateInputRef = useRef<HTMLInputElement>(null);
	const debounceTimerRef = useRef<number | null>(null);
	const savedIndicatorTimerRef = useRef<number | null>(null);

	const lastSyncedRef = useRef<{
		id: string;
		name: string;
		description: string | null;
		rate: number;
	}>({
		id: workspace.id,
		name: workspace.name,
		description: workspace.description,
		rate: workspace.default_hourly_rate,
	});

	const draftRef = useRef({
		name: workspace.name,
		desc: workspace.description ?? "",
		rate: String(workspace.default_hourly_rate),
	});
	const isArchivedRef = useRef(isArchived);
	isArchivedRef.current = isArchived;

	const mutateUpdateRef = useRef(updateWorkspaceMutation.mutateAsync);
	mutateUpdateRef.current = updateWorkspaceMutation.mutateAsync;

	const clearTimers = useCallback(() => {
		if (debounceTimerRef.current !== null) {
			window.clearTimeout(debounceTimerRef.current);
			debounceTimerRef.current = null;
		}
		if (savedIndicatorTimerRef.current !== null) {
			window.clearTimeout(savedIndicatorTimerRef.current);
			savedIndicatorTimerRef.current = null;
		}
	}, []);

	const syncTextareaHeight = useCallback(() => {
		const el = descTextareaRef.current;
		if (!el) return;
		el.style.height = "auto";
		el.style.height = `${el.scrollHeight}px`;
	}, []);

	// Sync incoming server updates when switching workspaces or when no local edits are pending
	useEffect(() => {
		const prev = lastSyncedRef.current;
		const serverDesc = workspace.description ?? "";
		const serverRateStr = String(workspace.default_hourly_rate);
		const isNewWorkspace = prev.id !== workspace.id;
		const parsedRate = parseHourlyRate(draftRef.current.rate);
		const isLocalClean =
			draftRef.current.name.trim() === prev.name &&
			(draftRef.current.desc.trim() === "" ? null : draftRef.current.desc) ===
				prev.description &&
			parsedRate === prev.rate;

		lastSyncedRef.current = {
			id: workspace.id,
			name: workspace.name,
			description: workspace.description,
			rate: workspace.default_hourly_rate,
		};

		if (isNewWorkspace) {
			clearTimers();
			setNameDraft(workspace.name);
			setDescDraft(serverDesc);
			setRateDraft(serverRateStr);
			draftRef.current = {
				name: workspace.name,
				desc: serverDesc,
				rate: serverRateStr,
			};
			setSaveState("idle");
			setSaveError(null);
			setRestoreError(null);
			clearArchiveError();
			requestAnimationFrame(syncTextareaHeight);
			return;
		}

		if (isLocalClean) {
			setNameDraft(workspace.name);
			setDescDraft(serverDesc);
			setRateDraft(serverRateStr);
			draftRef.current = {
				name: workspace.name,
				desc: serverDesc,
				rate: serverRateStr,
			};
			requestAnimationFrame(syncTextareaHeight);
		}
	}, [
		workspace.id,
		workspace.name,
		workspace.description,
		workspace.default_hourly_rate,
		clearTimers,
		clearArchiveError,
		syncTextareaHeight,
	]);

	useEffect(() => {
		syncTextareaHeight();
		const el = descTextareaRef.current;
		if (!el || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(syncTextareaHeight);
		observer.observe(el);
		return () => observer.disconnect();
	}, [syncTextareaHeight]);

	const flushSave = useCallback(async () => {
		if (debounceTimerRef.current !== null) {
			window.clearTimeout(debounceTimerRef.current);
			debounceTimerRef.current = null;
		}
		if (isArchivedRef.current) return;

		const { name, desc, rate } = draftRef.current;
		const trimmedName = name.trim();
		if (!trimmedName) {
			setSaveState("error");
			setSaveError("Workspace name is required.");
			return;
		}

		const parsedRate = parseHourlyRate(rate);
		if (parsedRate === null) {
			setSaveState("error");
			setSaveError("Hourly rate must be a whole number 0 or greater.");
			return;
		}

		const normalizedDesc = desc.trim() === "" ? null : desc;
		const synced = lastSyncedRef.current;
		const payload: UpdateWorkspaceRequest = {};

		if (trimmedName !== synced.name) {
			payload.name = trimmedName;
		}
		if (normalizedDesc !== synced.description) {
			payload.description = normalizedDesc;
		}
		if (parsedRate !== synced.rate) {
			payload.default_hourly_rate = parsedRate;
		}

		if (
			payload.name === undefined &&
			payload.description === undefined &&
			payload.default_hourly_rate === undefined
		) {
			return;
		}

		setSaveState("saving");
		setSaveError(null);

		try {
			const updated = await mutateUpdateRef.current(payload);
			lastSyncedRef.current = {
				id: updated.id,
				name: updated.name,
				description: updated.description,
				rate: updated.default_hourly_rate,
			};
			setSaveState("saved");
			if (savedIndicatorTimerRef.current !== null) {
				window.clearTimeout(savedIndicatorTimerRef.current);
			}
			savedIndicatorTimerRef.current = window.setTimeout(() => {
				setSaveState((prev) => (prev === "saved" ? "idle" : prev));
			}, 1800);
		} catch (err) {
			setSaveState("error");
			setSaveError(
				err instanceof Error ? err.message : "Failed to save changes.",
			);
		}
	}, []);

	// Flush pending valid edits on unmount
	useEffect(() => {
		return () => {
			if (debounceTimerRef.current !== null) {
				window.clearTimeout(debounceTimerRef.current);
				debounceTimerRef.current = null;
				if (
					!isArchivedRef.current &&
					draftRef.current.name.trim() &&
					parseHourlyRate(draftRef.current.rate) !== null
				) {
					void flushSave();
				}
			}
			if (savedIndicatorTimerRef.current !== null) {
				window.clearTimeout(savedIndicatorTimerRef.current);
			}
		};
	}, [flushSave]);

	const scheduleAutosave = useCallback(
		(nextName: string, nextDesc: string, nextRate: string) => {
			draftRef.current = { name: nextName, desc: nextDesc, rate: nextRate };
			if (isArchivedRef.current) return;

			if (debounceTimerRef.current !== null) {
				window.clearTimeout(debounceTimerRef.current);
			}

			if (!nextName.trim()) {
				setSaveState("error");
				setSaveError("Workspace name is required.");
				return;
			}

			if (parseHourlyRate(nextRate) === null) {
				setSaveState("error");
				setSaveError("Hourly rate must be a whole number 0 or greater.");
				return;
			}

			setSaveError(null);
			setSaveState((prev) => (prev === "error" ? "idle" : prev));
			debounceTimerRef.current = window.setTimeout(() => {
				void flushSave();
			}, AUTOSAVE_DEBOUNCE_MS);
		},
		[flushSave],
	);

	const revertDraft = useCallback(() => {
		clearTimers();
		const synced = lastSyncedRef.current;
		const syncedDesc = synced.description ?? "";
		const syncedRate = String(synced.rate);
		setNameDraft(synced.name);
		setDescDraft(syncedDesc);
		setRateDraft(syncedRate);
		draftRef.current = {
			name: synced.name,
			desc: syncedDesc,
			rate: syncedRate,
		};
		setSaveState("idle");
		setSaveError(null);
		requestAnimationFrame(syncTextareaHeight);
	}, [clearTimers, syncTextareaHeight]);

	const handleSingleLineKeyDown = (
		e: KeyboardEvent<HTMLInputElement>,
		inputEl: HTMLInputElement | null,
	) => {
		if (e.key === "Enter") {
			e.preventDefault();
			inputEl?.blur();
			void flushSave();
		} else if (e.key === "Escape") {
			e.preventDefault();
			revertDraft();
			inputEl?.blur();
		}
	};

	const handleDescKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.key === "Escape") {
			e.preventDefault();
			revertDraft();
			descTextareaRef.current?.blur();
		}
	};

	const handleRestore = async () => {
		setRestoreError(null);
		try {
			await restoreWorkspaceMutation.mutateAsync(workspace.id);
		} catch (err) {
			setRestoreError(
				err instanceof Error ? err.message : "Failed to restore workspace.",
			);
		}
	};

	const initial = (nameDraft.trim().charAt(0) || "W").toUpperCase();
	const lifecycleError = archiveError ?? restoreError;
	const isArchiving = archivingId === workspace.id;
	const rateWidthCh = Math.max(2, rateDraft.length);

	return (
		<div className="w-full flex-1 min-h-0 overflow-y-auto">
			<div className="w-full max-w-[840px] mx-auto px-5 sm:px-8 pt-10 sm:pt-[68px] pb-16 flex flex-col">
				{/* Archived Read-only Banner */}
				{isArchived ? (
					<div className="mb-6 px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
						<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
							This workspace was archived on{" "}
							<span className="font-mono tabular-nums text-[var(--color-text-heading)]">
								{formatShortDate(workspace.archived_at)}
							</span>{" "}
							and is read-only.
						</p>
						<button
							type="button"
							disabled={restoreWorkspaceMutation.isPending}
							onClick={() => void handleRestore()}
							className="h-7 px-3 rounded-[6px] bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
							<span>
								{restoreWorkspaceMutation.isPending
									? "Restoring…"
									: "Restore workspace"}
							</span>
						</button>
					</div>
				) : null}

				{/* Monochrome Charcoal Workspace Monogram Tile */}
				<div className="w-9 h-9 rounded-[8px] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-center text-sm font-medium text-[var(--color-text-secondary)] shrink-0 select-none">
					{initial}
				</div>

				{/* Inline Editable Title & Subtitle */}
				<div className="mt-4 flex flex-col gap-1">
					<input
						ref={titleInputRef}
						type="text"
						name="workspaceName"
						autoComplete="off"
						aria-label="Workspace name"
						placeholder="Workspace name"
						value={nameDraft}
						readOnly={isArchived}
						onChange={(e) => {
							const next = e.target.value;
							setNameDraft(next);
							scheduleAutosave(next, descDraft, rateDraft);
						}}
						onBlur={() => void flushSave()}
						onKeyDown={(e) => handleSingleLineKeyDown(e, titleInputRef.current)}
						className={`w-full -mx-2 px-2 py-1 rounded-[6px] bg-transparent border border-transparent text-[1.5rem] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--color-text-heading)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors ${
							isArchived
								? "cursor-default"
								: "hover:bg-[var(--color-bg-hover-tint)] focus-visible:bg-[var(--color-bg-sunken)] focus-visible:border-[var(--color-border-subtle)]"
						}`}
					/>

					<textarea
						ref={descTextareaRef}
						name="workspaceDescription"
						autoComplete="off"
						aria-label="Workspace description"
						rows={1}
						value={descDraft}
						readOnly={isArchived}
						placeholder={
							isArchived ? "No description" : "Add a short description…"
						}
						onChange={(e) => {
							const next = e.target.value;
							setDescDraft(next);
							syncTextareaHeight();
							scheduleAutosave(nameDraft, next, rateDraft);
						}}
						onBlur={() => void flushSave()}
						onKeyDown={handleDescKeyDown}
						className={`w-full -mx-2 px-2 py-1 rounded-[6px] bg-transparent border border-transparent text-[0.875rem] leading-[1.5] text-[var(--color-text-secondary)] placeholder:text-[var(--color-text-muted)] outline-none resize-none overflow-hidden transition-colors ${
							isArchived
								? "cursor-default"
								: "hover:bg-[var(--color-bg-hover-tint)] focus-visible:bg-[var(--color-bg-sunken)] focus-visible:border-[var(--color-border-subtle)]"
						}`}
					/>
				</div>

				{/* Compact Inline Editable Rate Chip */}
				<div className="mt-3 flex flex-wrap items-center gap-2">
					<label
						className={`h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] inline-flex items-center gap-1 text-xs transition-colors ${
							isArchived
								? "cursor-default"
								: "hover:border-[var(--color-border-default)] focus-within:bg-[var(--color-bg-surface)] focus-within:border-[var(--color-border-focus)] cursor-text"
						}`}
					>
						<span className="font-mono text-[var(--color-text-muted)] select-none">
							$
						</span>
						<input
							ref={rateInputRef}
							type="text"
							inputMode="numeric"
							name="workspaceHourlyRate"
							autoComplete="off"
							aria-label="Default hourly rate"
							value={rateDraft}
							readOnly={isArchived}
							style={{ width: `${rateWidthCh}ch` }}
							onChange={(e) => {
								const next = e.target.value;
								setRateDraft(next);
								scheduleAutosave(nameDraft, descDraft, next);
							}}
							onBlur={() => void flushSave()}
							onKeyDown={(e) =>
								handleSingleLineKeyDown(e, rateInputRef.current)
							}
							className="min-w-[2ch] max-w-[10ch] bg-transparent border-0 p-0 font-mono tabular-nums text-xs font-medium text-[var(--color-text-heading)] outline-none"
						/>
						<span className="text-[var(--color-text-muted)] select-none">
							/ hr
						</span>
					</label>
				</div>

				{/* Autosave / Error Status Row */}
				<div className="mt-2 min-h-[20px] flex items-center">
					{saveState === "error" && saveError ? (
						<p
							role="alert"
							aria-live="polite"
							className="text-xs text-[var(--color-danger-text)]"
						>
							{saveError}
						</p>
					) : saveState === "saving" ? (
						<span className="text-[0.6875rem] text-[var(--color-text-muted)]">
							Saving…
						</span>
					) : saveState === "saved" ? (
						<span className="text-[0.6875rem] text-[var(--color-text-muted)]">
							Saved
						</span>
					) : null}
				</div>

				{/* Lifecycle Error Banner */}
				{lifecycleError ? (
					<div
						role="alert"
						className="mt-3 px-3 py-2 rounded-lg bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] text-[var(--color-danger-text)] text-xs flex items-center justify-between gap-2"
					>
						<span className="min-w-0 truncate">{lifecycleError}</span>
						<button
							type="button"
							onClick={() => {
								clearArchiveError();
								setRestoreError(null);
							}}
							className="text-[0.6875rem] underline underline-offset-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Dismiss
						</button>
					</div>
				) : null}

				{/* Quiet Metadata & Lifecycle Footer */}
				<div className="mt-8 pt-5 border-t border-[var(--color-border-hairline)] flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-muted)]">
						<span>
							Created{" "}
							<span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
								{formatShortDate(workspace.created_at)}
							</span>
						</span>
						<span aria-hidden="true">·</span>
						<span>
							Updated{" "}
							<span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
								{formatShortDate(workspace.updated_at)}
							</span>
						</span>
						{isArchived ? (
							<>
								<span aria-hidden="true">·</span>
								<span>
									Archived{" "}
									<span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
										{formatShortDate(workspace.archived_at)}
									</span>
								</span>
							</>
						) : null}
					</div>

					{!isArchived ? (
						<button
							type="button"
							disabled={isArchiving}
							onClick={() => void requestArchive(workspace)}
							className="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Archive className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
							<span>{isArchiving ? "Archiving…" : "Archive workspace"}</span>
						</button>
					) : null}
				</div>
			</div>

			<ArchiveWorkspaceModal
				pending={pendingArchive}
				onPendingChange={setPendingArchive}
			/>
		</div>
	);
}
