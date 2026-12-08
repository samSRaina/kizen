import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { ChevronDown, LogOut } from "lucide-react";
import {
	type CSSProperties,
	type ToggleEvent,
	useCallback,
	useId,
	useRef,
	useState,
} from "react";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";
import { queryKeys } from "#/lib/api/query-keys";
import { authClient } from "#/lib/auth-client";
import { authQueryKeys, useSessionQuery } from "#/lib/auth-queries";

function supportsNativePopover(): boolean {
	return (
		typeof HTMLElement !== "undefined" &&
		Object.hasOwn(HTMLElement.prototype, "popover")
	);
}

function supportsPositionArea(): boolean {
	return (
		typeof CSS !== "undefined" &&
		typeof CSS.supports === "function" &&
		CSS.supports("position-area: block-end")
	);
}

export default function BetterAuthHeader() {
	const queryClient = useQueryClient();
	const router = useRouter();
	const { data: session, isPending } = useSessionQuery();
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [isOpen, setIsOpen] = useState(false);

	const rawId = useId();
	const sanitizedId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
	const popoverId = `user-menu-${sanitizedId}`;
	const anchorName = `--user-trigger-${sanitizedId}`;

	const containerRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const popoverRef = useRef<HTMLDivElement>(null);

	const positionFallbackPopover = useCallback(() => {
		const trigger = triggerRef.current;
		const popover = popoverRef.current;
		if (!trigger || !popover || supportsPositionArea()) return;

		const triggerRect = trigger.getBoundingClientRect();
		const menuRect = popover.getBoundingClientRect();
		const margin = 8;
		const gap = 6;

		const preferredLeft = triggerRect.right - menuRect.width;
		const maxLeft = window.innerWidth - menuRect.width - margin;
		const left = Math.max(margin, Math.min(maxLeft, preferredLeft));

		const fitsBelow =
			triggerRect.bottom + gap + menuRect.height + margin <= window.innerHeight;
		const top = fitsBelow
			? triggerRect.bottom + gap
			: Math.max(margin, triggerRect.top - gap - menuRect.height);

		popover.style.left = `${left}px`;
		popover.style.top = `${top}px`;
	}, []);

	// Legacy dismiss fallback only when native Popover API is unavailable
	useDismissableMenu({
		isOpen: isOpen && !supportsNativePopover(),
		onClose: () => setIsOpen(false),
		containerRef,
		triggerRef,
	});

	const handleToggle = (event: ToggleEvent<HTMLDivElement>) => {
		const nextOpen = event.newState === "open";
		setIsOpen(nextOpen);
		if (nextOpen) {
			positionFallbackPopover();
		}
	};

	const handleTriggerClick = () => {
		if (supportsNativePopover()) return;
		setIsOpen((prev) => {
			const next = !prev;
			if (next) {
				requestAnimationFrame(positionFallbackPopover);
			}
			return next;
		});
	};

	async function handleSignOut() {
		if (isSigningOut) {
			return;
		}
		setIsSigningOut(true);
		try {
			const result = await authClient.signOut();
			if (result.error) return;
			if (supportsNativePopover()) {
				popoverRef.current?.hidePopover();
			}
			setIsOpen(false);
			await Promise.all([
				queryClient.cancelQueries({ queryKey: authQueryKeys.session() }),
				queryClient.cancelQueries({ queryKey: queryKeys.workspaces.all }),
			]);
			queryClient.setQueryData(authQueryKeys.session(), null);
			queryClient.removeQueries({ queryKey: queryKeys.workspaces.all });
			await router.invalidate();
		} finally {
			setIsSigningOut(false);
		}
	}

	if (isPending) {
		return <div className="header-auth-skeleton" />;
	}

	if (session?.user) {
		const displayName = session.user.name || session.user.email || "Account";
		const initial = displayName.charAt(0).toUpperCase();

		return (
			<div ref={containerRef} className="relative flex items-center">
				<button
					ref={triggerRef}
					type="button"
					popoverTarget={popoverId}
					onClick={handleTriggerClick}
					aria-expanded={isOpen}
					aria-controls={popoverId}
					aria-label={`Account menu for ${displayName}`}
					style={{ anchorName } as CSSProperties}
					className={`flex items-center gap-2 px-1.5 py-1 rounded-[6px] transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-border-focus)] ${
						isOpen
							? "bg-[var(--color-bg-active)]"
							: "hover:bg-[var(--color-bg-hover-tint)]"
					}`}
				>
					{session.user.image ? (
						<img
							src={session.user.image}
							alt={displayName}
							className="w-[22px] h-[22px] rounded-[6px] object-cover shrink-0 bg-[var(--color-bg-elevated)]"
						/>
					) : (
						<span className="w-[22px] h-[22px] rounded-[6px] bg-[var(--color-bg-active)] text-[var(--color-text-heading)] text-[0.6875rem] font-medium flex items-center justify-center shrink-0">
							{initial}
						</span>
					)}
					<span className="text-[0.78125rem] font-normal leading-none tracking-[-0.005em] text-[var(--color-text-primary)] truncate max-w-[76px] sm:max-w-[140px]">
						{displayName}
					</span>
					<ChevronDown
						className={`w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0 motion-safe:transition-transform motion-safe:duration-150 ${
							isOpen ? "rotate-180" : ""
						}`}
						strokeWidth={1.75}
						aria-hidden="true"
					/>
				</button>

				<div
					ref={popoverRef}
					id={popoverId}
					popover="auto"
					data-open={isOpen ? "true" : "false"}
					onToggle={handleToggle}
					style={{ positionAnchor: anchorName } as CSSProperties}
					className="user-menu-popover min-w-[188px] flex-col rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] shadow-2xl p-1 text-xs text-[var(--color-text-body)]"
				>
					<div className="px-2.5 py-1.5 border-b border-[var(--color-border-subtle)] mb-1">
						<p className="text-xs font-medium text-[var(--color-text-heading)] truncate">
							{displayName}
						</p>
						{session.user.email && session.user.email !== displayName ? (
							<p className="text-[0.6875rem] text-[var(--color-text-muted)] truncate mt-0.5">
								{session.user.email}
							</p>
						) : null}
					</div>
					<button
						type="button"
						onClick={() => void handleSignOut()}
						disabled={isSigningOut}
						className="w-full h-7 flex items-center gap-2 px-2.5 rounded-[6px] text-start text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-heading)] hover:bg-[var(--color-bg-active)] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[var(--color-border-focus)]"
					>
						<LogOut className="w-3.5 h-3.5 shrink-0" />
						<span>{isSigningOut ? "Signing out…" : "Sign out"}</span>
					</button>
				</div>
			</div>
		);
	}

	return (
		<div className="header-auth-actions">
			<Link to="/sign-in" className="header-auth-link-secondary">
				Sign In
			</Link>
			<Link to="/sign-up" className="header-auth-link-primary">
				Sign Up
			</Link>
		</div>
	);
}
