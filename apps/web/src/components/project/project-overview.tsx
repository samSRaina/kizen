import { Link } from "@tanstack/react-router";
import { Archive, Box, RotateCcw } from "lucide-react";
import {
	type KeyboardEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	ArchiveProjectModal,
	useArchiveProjectFlow,
} from "#/components/modals/archive-project-modal";
import {
	useRestoreProjectMutation,
	useUpdateProjectMutation,
} from "#/lib/api/projects";
import { formatShortDate } from "#/lib/format";
import type { Project, UpdateProjectRequest } from "#/lib/types";

interface ProjectOverviewProps {
	project: Project;
	isWorkspaceArchived?: boolean;
}

const AUTOSAVE_DEBOUNCE_MS = 500;

export function ProjectOverview({
	project,
	isWorkspaceArchived = false,
}: ProjectOverviewProps) {
	const isArchived = project.archived_at !== null;
	const isReadOnly = isArchived || isWorkspaceArchived;
	const updateProjectMutation = useUpdateProjectMutation(
		project.workspace_id,
		project.id,
	);
	const restoreProjectMutation = useRestoreProjectMutation(
		project.workspace_id,
	);
	const {
		archivingId,
		archiveError,
		clearArchiveError,
		pendingArchive,
		setPendingArchive,
		requestArchive,
	} = useArchiveProjectFlow(project.workspace_id);

	const [nameDraft, setNameDraft] = useState(project.name);
	const [descDraft, setDescDraft] = useState(project.description ?? "");
	const [saveState, setSaveState] = useState<
		"idle" | "saving" | "saved" | "error"
	>("idle");
	const [saveError, setSaveError] = useState<string | null>(null);
	const [restoreError, setRestoreError] = useState<string | null>(null);

	const titleInputRef = useRef<HTMLInputElement>(null);
	const descTextareaRef = useRef<HTMLTextAreaElement>(null);
	const debounceTimerRef = useRef<number | null>(null);
	const savedIndicatorTimerRef = useRef<number | null>(null);

	const lastSyncedRef = useRef<{
		id: string;
		name: string;
		description: string | null;
	}>({
		id: project.id,
		name: project.name,
		description: project.description,
	});
	const draftRef = useRef({
		name: project.name,
		desc: project.description ?? "",
	});
	const isArchivedRef = useRef(isReadOnly);
	isArchivedRef.current = isReadOnly;

	const mutateUpdateRef = useRef(updateProjectMutation.mutateAsync);
	mutateUpdateRef.current = updateProjectMutation.mutateAsync;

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

	// Sync incoming server updates when switching projects or when no local edits are pending
	useEffect(() => {
		const prev = lastSyncedRef.current;
		const serverDesc = project.description ?? "";
		const isNewProject = prev.id !== project.id;
		const isLocalClean =
			draftRef.current.name.trim() === prev.name &&
			(draftRef.current.desc.trim() === "" ? null : draftRef.current.desc) ===
				prev.description;

		lastSyncedRef.current = {
			id: project.id,
			name: project.name,
			description: project.description,
		};

		if (isNewProject) {
			clearTimers();
			setNameDraft(project.name);
			setDescDraft(serverDesc);
			draftRef.current = { name: project.name, desc: serverDesc };
			setSaveState("idle");
			setSaveError(null);
			setRestoreError(null);
			clearArchiveError();
			requestAnimationFrame(syncTextareaHeight);
			return;
		}

		if (isLocalClean) {
			setNameDraft(project.name);
			setDescDraft(serverDesc);
			draftRef.current = { name: project.name, desc: serverDesc };
			requestAnimationFrame(syncTextareaHeight);
		}
	}, [
		project.id,
		project.name,
		project.description,
		clearTimers,
		clearArchiveError,
		syncTextareaHeight,
	]);

	// Keep textarea height fit to content on initial mount and viewport resizes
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

		const currentName = draftRef.current.name;
		const currentDesc = draftRef.current.desc;
		const trimmedName = currentName.trim();

		if (!trimmedName) {
			setSaveState("error");
			setSaveError("Project name is required.");
			return;
		}

		const normalizedDesc = currentDesc.trim() === "" ? null : currentDesc;
		const synced = lastSyncedRef.current;
		const payload: UpdateProjectRequest = {};

		if (trimmedName !== synced.name) {
			payload.name = trimmedName;
		}
		if (normalizedDesc !== synced.description) {
			payload.description = normalizedDesc;
		}

		if (payload.name === undefined && payload.description === undefined) {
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

	// Flush pending valid edits on unmount (e.g. switching back to Tasks quickly)
	useEffect(() => {
		return () => {
			if (debounceTimerRef.current !== null) {
				window.clearTimeout(debounceTimerRef.current);
				debounceTimerRef.current = null;
				if (!isArchivedRef.current && draftRef.current.name.trim()) {
					void flushSave();
				}
			}
			if (savedIndicatorTimerRef.current !== null) {
				window.clearTimeout(savedIndicatorTimerRef.current);
			}
		};
	}, [flushSave]);

	const scheduleAutosave = useCallback(
		(nextName: string, nextDesc: string) => {
			draftRef.current = { name: nextName, desc: nextDesc };
			if (isArchivedRef.current) return;

			if (debounceTimerRef.current !== null) {
				window.clearTimeout(debounceTimerRef.current);
			}

			if (!nextName.trim()) {
				setSaveState("error");
				setSaveError("Project name is required.");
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
		setNameDraft(synced.name);
		setDescDraft(syncedDesc);
		draftRef.current = { name: synced.name, desc: syncedDesc };
		setSaveState("idle");
		setSaveError(null);
		requestAnimationFrame(syncTextareaHeight);
	}, [clearTimers, syncTextareaHeight]);

	const handleTitleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") {
			e.preventDefault();
			titleInputRef.current?.blur();
			void flushSave();
		} else if (e.key === "Escape") {
			e.preventDefault();
			revertDraft();
			titleInputRef.current?.blur();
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
			await restoreProjectMutation.mutateAsync(project.id);
		} catch (err) {
			setRestoreError(
				err instanceof Error ? err.message : "Failed to restore project.",
			);
		}
	};

	const lifecycleError = archiveError ?? restoreError;
	const isArchiving = archivingId === project.id;

	return (
		<div className="w-full flex-1 min-h-0 overflow-y-auto">
			<div className="w-full max-w-[840px] mx-auto px-5 sm:px-8 pt-10 sm:pt-[68px] pb-16 flex flex-col">
				{/* Archived Read-only Banner */}
				{isWorkspaceArchived ? (
					<div className="mb-6 px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
						<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
							Parent workspace is archived. Restore the workspace to edit or
							manage this project.
						</p>
						<Link
							to="/ws/$workspaceId"
							params={{ workspaceId: project.workspace_id }}
							search={{ tab: "overview" }}
							className="h-7 px-3 rounded-[6px] bg-[var(--color-bg-surface-hover)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-active-hover)] text-xs font-medium text-[var(--color-text-heading)] flex items-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							Open workspace
						</Link>
					</div>
				) : isArchived ? (
					<div className="mb-6 px-3.5 py-2.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
						<p className="text-xs leading-[1.5] text-[var(--color-text-secondary)]">
							This project was archived on{" "}
							<span className="font-mono tabular-nums text-[var(--color-text-heading)]">
								{formatShortDate(project.archived_at)}
							</span>{" "}
							and is read-only.
						</p>
						<button
							type="button"
							disabled={restoreProjectMutation.isPending}
							onClick={() => void handleRestore()}
							className="h-7 px-3 rounded-[6px] bg-[var(--color-cta-bg)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-bg-hover)] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
						>
							<RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
							<span>
								{restoreProjectMutation.isPending
									? "Restoring…"
									: "Restore project"}
							</span>
						</button>
					</div>
				) : null}

				{/* Monochrome Charcoal Project Icon Tile */}
				<div className="w-9 h-9 rounded-[8px] bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] shrink-0">
					<Box className="w-[18px] h-[18px]" strokeWidth={1.75} />
				</div>

				{/* Inline Editable Title & Subtitle */}
				<div className="mt-4 flex flex-col gap-1">
					<input
						ref={titleInputRef}
						type="text"
						name="projectName"
						autoComplete="off"
						aria-label="Project name"
						placeholder="Project name"
						value={nameDraft}
						readOnly={isReadOnly}
						onChange={(e) => {
							const next = e.target.value;
							setNameDraft(next);
							scheduleAutosave(next, descDraft);
						}}
						onBlur={() => void flushSave()}
						onKeyDown={handleTitleKeyDown}
						className={`w-full -mx-2 px-2 py-1 rounded-[6px] bg-transparent border border-transparent text-[1.5rem] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--color-text-heading)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors ${
							isReadOnly
								? "cursor-default"
								: "hover:bg-[var(--color-bg-hover-tint)] focus-visible:bg-[var(--color-bg-sunken)] focus-visible:border-[var(--color-border-subtle)]"
						}`}
					/>

					<textarea
						ref={descTextareaRef}
						name="projectDescription"
						autoComplete="off"
						aria-label="Project description"
						rows={1}
						value={descDraft}
						readOnly={isReadOnly}
						placeholder={
							isReadOnly ? "No description" : "Add a short description…"
						}
						onChange={(e) => {
							const next = e.target.value;
							setDescDraft(next);
							syncTextareaHeight();
							scheduleAutosave(nameDraft, next);
						}}
						onBlur={() => void flushSave()}
						onKeyDown={handleDescKeyDown}
						className={`w-full -mx-2 px-2 py-1 rounded-[6px] bg-transparent border border-transparent text-[0.875rem] leading-[1.5] text-[var(--color-text-secondary)] placeholder:text-[var(--color-text-muted)] outline-none resize-none overflow-hidden transition-colors ${
							isReadOnly
								? "cursor-default"
								: "hover:bg-[var(--color-bg-hover-tint)] focus-visible:bg-[var(--color-bg-sunken)] focus-visible:border-[var(--color-border-subtle)]"
						}`}
					/>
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
					<div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]">
						<span>
							Created{" "}
							<span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
								{formatShortDate(project.created_at)}
							</span>
						</span>
						{isArchived ? (
							<>
								<span aria-hidden="true">·</span>
								<span>
									Archived{" "}
									<span className="font-mono tabular-nums text-[var(--color-text-secondary)]">
										{formatShortDate(project.archived_at)}
									</span>
								</span>
							</>
						) : null}
					</div>

					{!isReadOnly ? (
						<button
							type="button"
							disabled={isArchiving}
							onClick={() => void requestArchive(project)}
							className="h-7 px-2.5 rounded-[6px] bg-[var(--color-bg-sunken)] border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-surface-hover)] hover:border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-heading)] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)]"
						>
							<Archive className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
							<span>{isArchiving ? "Archiving…" : "Archive project"}</span>
						</button>
					) : null}
				</div>
			</div>

			<ArchiveProjectModal
				workspaceId={project.workspace_id}
				pending={pendingArchive}
				onPendingChange={setPendingArchive}
			/>
		</div>
	);
}
