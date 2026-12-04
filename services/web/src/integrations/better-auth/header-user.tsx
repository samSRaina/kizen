import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown, LogIn, LogOut, User } from "lucide-react";
import { useRef, useState } from "react";
import { useDismissableMenu } from "#/hooks/use-dismissable-menu";
import { clearCachedAuthToken } from "#/lib/api/client";
import { authClient } from "#/lib/auth-client";

export function HeaderUser() {
	const queryClient = useQueryClient();
	const { data: session, isPending } = authClient.useSession();
	const [isOpen, setIsOpen] = useState(false);
	const dropdownRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);

	useDismissableMenu({
		isOpen,
		onClose: () => setIsOpen(false),
		containerRef: dropdownRef,
		triggerRef,
	});

	if (isPending) {
		return null;
	}

	const handleSignOut = async () => {
		try {
			clearCachedAuthToken();
			await authClient.signOut();
		} catch {
			// ignore sign out errors
		}
		queryClient.clear();
		window.location.href = "/sign-in";
	};

	return (
		<div className="relative flex items-center gap-2" ref={dropdownRef}>
			{session ? (
				<>
					<button
						ref={triggerRef}
						type="button"
						onClick={() => setIsOpen((prev) => !prev)}
						className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-xs text-[#ededef] transition-colors cursor-pointer select-none"
						aria-expanded={isOpen}
						aria-haspopup="menu"
					>
						<User className="w-3.5 h-3.5 text-[#8e8e96]" />
						<span className="font-medium text-xs">
							{session.user.name || session.user.username || "Operator"}
						</span>
						<ChevronDown
							className={`w-3 h-3 text-[#8e8e96] motion-safe:transition-transform duration-150 ${
								isOpen ? "rotate-180" : ""
							}`}
						/>
					</button>

					{isOpen ? (
						<div
							role="menu"
							className="absolute right-0 top-full mt-1.5 w-48 bg-[#18181f] rounded-xl shadow-2xl p-1.5 flex flex-col z-50 select-none"
						>
							<div className="px-2.5 py-2 flex flex-col gap-0.5">
								<span className="text-xs font-medium text-[#ededef] truncate">
									{session.user.name || session.user.username || "Operator"}
								</span>
								{session.user.email ? (
									<span className="text-[11px] text-[#8e8e96] truncate">
										{session.user.email}
									</span>
								) : null}
							</div>

							<div className="h-px bg-white/[0.06] my-1" />

							<button
								type="button"
								role="menuitem"
								onClick={handleSignOut}
								className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 transition-colors cursor-pointer text-left"
							>
								<LogOut className="w-3.5 h-3.5 text-rose-400" />
								<span>Sign Out</span>
							</button>
						</div>
					) : null}
				</>
			) : (
				<Link
					to="/sign-in"
					className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ededef] bg-white/[0.06] hover:bg-white/[0.1] rounded-lg transition-colors cursor-pointer"
				>
					<LogIn className="w-3.5 h-3.5" />
					<span>Sign In</span>
				</Link>
			)}
		</div>
	);
}
