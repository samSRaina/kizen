import { ChevronDown, FolderGit2, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";
import { projectApiAvailable } from "#/lib/api/client";
import { useProjectsQuery } from "#/lib/api/projects";
import { useWorkspacesQuery } from "#/lib/api/workspaces";

interface ProjectSelectorProps {
	workspaceId?: string;
	selectedProjectId?: string | null;
	onSelectProject?: (projectId: string | null) => void;
}

export function ProjectSelector({
	workspaceId: propWorkspaceId,
	selectedProjectId,
	onSelectProject,
}: ProjectSelectorProps) {
	const [isOpen, setIsOpen] = useState(false);
	const dropdownRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);

	const { data: workspaces = [] } = useWorkspacesQuery();
	const activeWorkspaceId = propWorkspaceId || workspaces[0]?.id;
	const { data: projects = [], isLoading } = useProjectsQuery(
		projectApiAvailable ? activeWorkspaceId : null,
	);

	const selectedProject = selectedProjectId
		? projects.find((p) => p.id === selectedProjectId)
		: null;

	useDismissableMenu({
		isOpen,
		onClose: () => setIsOpen(false),
		containerRef: dropdownRef,
		triggerRef,
	});

	const labelText = isLoading
		? "Loading…"
		: selectedProject
			? selectedProject.name
			: "No Project";

	return (
		<div className="relative inline-block" ref={dropdownRef}>
			<button
				ref={triggerRef}
				type="button"
				onClick={() => setIsOpen((prev) => !prev)}
				className={`flex items-center gap-1.5 px-2 py-1 rounded-[6px] text-xs transition-colors cursor-pointer select-none ${
					isOpen
						? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)]"
						: "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]"
				}`}
				aria-expanded={isOpen}
				aria-haspopup="listbox"
				aria-label={`Project selector: ${labelText}`}
			>
				<FolderGit2 className="w-3.5 h-3.5" />
				<span className="font-normal text-xs truncate max-w-[120px]">
					{labelText}
				</span>
				<ChevronDown className="w-3 h-3 opacity-60 ms-0.5" />
			</button>

			{isOpen ? (
				<div
					role="listbox"
					aria-label="Select project"
					className="absolute start-0 top-full mt-1.5 w-48 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-xl p-1 z-50 text-xs flex flex-col gap-0.5"
				>
					<button
						type="button"
						role="option"
						aria-selected={!selectedProjectId}
						onClick={() => {
							onSelectProject?.(null);
							setIsOpen(false);
						}}
						className={`w-full h-7 text-start px-2.5 rounded-[6px] transition-colors flex items-center cursor-pointer ${
							!selectedProjectId
								? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
								: "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]"
						}`}
					>
						No Project
					</button>

					<div className="my-1 h-px bg-[var(--color-border-subtle)]" />

					{isLoading ? (
						<div className="flex items-center justify-center py-3 text-[var(--color-text-muted)]">
							<Loader2 className="w-4 h-4 motion-safe:animate-spin" />
						</div>
					) : projects.length === 0 ? (
						<div className="px-2.5 py-2 text-[0.6875rem] text-[var(--color-text-muted)]">
							No projects in workspace
						</div>
					) : (
						projects.map((project) => (
							<button
								key={project.id}
								type="button"
								role="option"
								aria-selected={selectedProjectId === project.id}
								onClick={() => {
									onSelectProject?.(project.id);
									setIsOpen(false);
								}}
								className={`w-full h-7 text-start px-2.5 rounded-[6px] transition-colors flex items-center justify-between cursor-pointer ${
									selectedProjectId === project.id
										? "bg-[var(--color-bg-active)] text-[var(--color-text-heading)] font-medium"
										: "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover-tint)]"
								}`}
							>
								<span className="truncate">{project.name}</span>
							</button>
						))
					)}
				</div>
			) : null}
		</div>
	);
}
