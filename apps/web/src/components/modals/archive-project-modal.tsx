import { useCallback } from "react";
import { useArchiveProjectMutation } from "#/lib/api/projects";
import { fetchTask } from "#/lib/api/tasks";
import type { Project } from "#/lib/types";
import {
	ArchiveConfirmModal,
	type PendingArchiveTarget,
	useArchiveWithStintFlow,
} from "./archive-confirm-modal";

export type PendingArchiveConfirmation = PendingArchiveTarget<Project>;

export function useArchiveProjectFlow(workspaceId: string) {
	const archiveProjectMutation = useArchiveProjectMutation(workspaceId);
	const mutateArchive = useCallback(
		({ id, confirmedStintId }: { id: string; confirmedStintId?: string }) =>
			archiveProjectMutation.mutateAsync(
				confirmedStintId ? { projectId: id, confirmedStintId } : id,
			),
		[archiveProjectMutation],
	);

	return useArchiveWithStintFlow<Project>("project", mutateArchive);
}

interface ArchiveProjectModalProps {
	workspaceId: string;
	pending: PendingArchiveConfirmation | null;
	onPendingChange: (next: PendingArchiveConfirmation | null) => void;
	onArchived?: (project: Project) => void;
}

export function ArchiveProjectModal({
	workspaceId,
	pending,
	onPendingChange,
	onArchived,
}: ArchiveProjectModalProps) {
	const archiveProjectMutation = useArchiveProjectMutation(workspaceId);

	const mutateArchive = useCallback(
		({ id, confirmedStintId }: { id: string; confirmedStintId?: string }) =>
			archiveProjectMutation.mutateAsync(
				confirmedStintId ? { projectId: id, confirmedStintId } : id,
			),
		[archiveProjectMutation],
	);

	const resolveTaskTitle = useCallback(
		async (project: Project, taskId: string, signal: AbortSignal) => {
			const task = await fetchTask(workspaceId, project.id, taskId, signal);
			return task.title;
		},
		[workspaceId],
	);

	return (
		<ArchiveConfirmModal
			entityLabel="project"
			consequenceText="makes the project read-only until restored"
			pending={pending}
			onPendingChange={onPendingChange}
			archiveMutateAsync={mutateArchive}
			isPending={archiveProjectMutation.isPending}
			resolveTaskTitle={resolveTaskTitle}
			onArchived={onArchived}
		/>
	);
}
