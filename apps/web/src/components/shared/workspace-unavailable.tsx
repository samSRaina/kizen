import { workspaceApiUnavailableMessage } from "#/lib/api/client";

export function WorkspaceUnavailable({ title }: { title: string }) {
	return (
		<div className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6">
			<h1 className="text-lg font-medium text-[#ededef]">{title}</h1>
			<p className="mt-3 rounded-xl bg-[#121216] p-4 text-sm text-[#a1a1aa]">
				{workspaceApiUnavailableMessage}
			</p>
		</div>
	);
}
