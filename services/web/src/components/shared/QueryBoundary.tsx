import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

interface QueryBoundaryProps<TData, TError = Error> {
	query: UseQueryResult<TData, TError>;
	children: (data: TData) => ReactNode;
	isEmpty?: (data: TData) => boolean;
	loadingFallback?: ReactNode;
	emptyFallback?: ReactNode;
}

function defaultIsEmpty(data: unknown): boolean {
	if (data == null) return true;
	if (Array.isArray(data)) return data.length === 0;
	return false;
}

function getErrorMessage(error: unknown): string {
	return error instanceof Error && error.message
		? error.message
		: "Failed to load data.";
}

export function QueryBoundary<TData, TError = Error>({
	query,
	children,
	isEmpty = defaultIsEmpty,
	loadingFallback = "Loading...",
	emptyFallback = "No data available.",
}: QueryBoundaryProps<TData, TError>) {
	if (query.isPending) {
		return <output>{loadingFallback}</output>;
	}

	if (query.isError && query.data === undefined) {
		return (
			<div role="alert">
				<p>{getErrorMessage(query.error)}</p>
				<button
					type="button"
					onClick={() => {
						void query.refetch();
					}}
				>
					Retry
				</button>
			</div>
		);
	}

	const statusBar =
		query.isFetching || query.isStale ? (
			<div>
				{query.isFetching ? <output>Refreshing...</output> : null}
				{query.isStale && !query.isFetching ? (
					<>
						<span>Stale data</span>{" "}
						<button
							type="button"
							onClick={() => {
								void query.refetch();
							}}
						>
							Refresh
						</button>
					</>
				) : null}
			</div>
		) : null;

	const data = query.data;
	if (data === undefined || isEmpty(data)) {
		return (
			<div>
				{statusBar}
				<div>{emptyFallback}</div>
			</div>
		);
	}

	return (
		<div>
			{statusBar}

			{query.isError ? (
				<div role="alert">
					<span>{getErrorMessage(query.error)}</span>{" "}
					<button
						type="button"
						onClick={() => {
							void query.refetch();
						}}
					>
						Retry
					</button>
				</div>
			) : null}

			{children(data)}
		</div>
	);
}
