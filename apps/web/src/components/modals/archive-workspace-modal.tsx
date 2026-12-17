import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { queryKeys } from "#/lib/api/query-keys";
import { useArchiveWorkspaceMutation } from "#/lib/api/workspaces";
import type { Task, Workspace } from "#/lib/types";
import {
	ArchiveConfirmModal,
	type PendingArchiveTarget,
	useArchiveWithStintFlow,
} from "./archive-confirm-modal";

export type PendingArchiveWorkspaceConfirmation =
	PendingArchiveTarget<Workspace>;

export function useArchiveWorkspaceFlow() {
	const archiveWorkspaceMutation = useArchiveWorkspaceMutation();
	const mutateArchive = useCallback(
		({ id, confirmedStintId }: { id: string; confirmedStintId?: string }) =>
			archiveWorkspaceMutation.mutateAsync(
				confirmedStintId ? { workspaceId: id, confirmedStintId } : id,
			),
		[archiveWorkspaceMutation],
	);

	return useArchiveWithStintFlow<Workspace>("workspace", mutateArchive);
}

interface ArchiveWorkspaceModalProps {
	pending: PendingArchiveWorkspaceConfirmation | null;
	onPendingChange: (next: PendingArchiveWorkspaceConfirmation | null) => void;
	onArchived?: (workspace: Workspace) => void;
}

export function ArchiveWorkspaceModal({
	pending,
	onPendingChange,
	onArchived,
}: ArchiveWorkspaceModalProps) {
	const queryClient = useQueryClient();
	const archiveWorkspaceMutation = useArchiveWorkspaceMutation();

	const mutateArchive = useCallback(
		({ id, confirmedStintId }: { id: string; confirmedStintId?: string }) =>
			archiveWorkspaceMutation.mutateAsync(
				confirmedStintId ? { workspaceId: id, confirmedStintId } : id,
			),
		[archiveWorkspaceMutation],
	);

	const resolveTaskTitle = useCallback(
		async (_workspace: Workspace, taskId: string) => {
			const cachedLists = queryClient.getQueriesData<Task[]>({
				queryKey: queryKeys.tasks.lists(),
			});
			for (const [, list] of cachedLists) {
				const found = list?.find((t) => t.id === taskId);
				if (found) return found.title;
			}
			return null;
		},
		[queryClient],
	);

	return (
		<ArchiveConfirmModal
			entityLabel="workspace"
			consequenceText="makes the workspace and its projects read-only until restored"
			pending={pending}
			onPendingChange={onPendingChange}
			archiveMutateAsync={mutateArchive}
			isPending={archiveWorkspaceMutation.isPending}
			resolveTaskTitle={resolveTaskTitle}
			onArchived={onArchived}
		/>
	);
}
