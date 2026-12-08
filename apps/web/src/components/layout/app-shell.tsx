import { useLocation } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { Sidebar } from "./sidebar";
import { Taskbar } from "./taskbar";

interface AppShellProps {
	children: ReactNode;
}

const STORAGE_KEY = "kizen:sidebar:collapsed";

export function AppShell({ children }: AppShellProps) {
	const searchStr = useLocation({ select: (loc) => loc.searchStr });
	const searchParams = new URLSearchParams(searchStr);
	const urlCollapsed = searchParams.get("collapsed");

	// Default to false so SSR and client initial hydration match
	const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
		if (urlCollapsed !== null) {
			return urlCollapsed === "true";
		}
		return false;
	});

	// On client mount, sync with localStorage or collapse automatically on narrow viewports
	useEffect(() => {
		if (urlCollapsed !== null) {
			setIsCollapsed(urlCollapsed === "true");
			return;
		}
		try {
			const stored = localStorage.getItem(STORAGE_KEY);
			if (stored !== null) {
				setIsCollapsed(JSON.parse(stored));
				return;
			}
			if (!window.matchMedia("(min-width: 768px)").matches) {
				setIsCollapsed(true);
			}
		} catch {
			// ignore storage errors
		}
	}, [urlCollapsed]);

	const isSidebarOpen = !isCollapsed;

	const handleToggleSidebar = () => {
		setIsCollapsed((prev) => {
			const next = !prev;
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
			} catch {
				// ignore storage errors
			}
			return next;
		});
	};

	const handleCloseMobileSidebar = () => {
		if (
			typeof window !== "undefined" &&
			!window.matchMedia("(min-width: 768px)").matches
		) {
			setIsCollapsed(true);
		}
	};

	useEffect(() => {
		if (!isSidebarOpen) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				event.key === "Escape" &&
				!window.matchMedia("(min-width: 768px)").matches
			) {
				setIsCollapsed(true);
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [isSidebarOpen]);

	return (
		<div className="kizen-shell h-dvh w-full overflow-hidden flex flex-col bg-[var(--color-bg-chrome)] text-[var(--color-text-primary)] font-sans">
			{/* Top persistent taskbar */}
			<Taskbar
				isSidebarOpen={isSidebarOpen}
				onToggleSidebar={handleToggleSidebar}
			/>

			{/* Shell Body: Sidebar + Framed Main Viewport Window */}
			<div className="flex-1 min-h-0 relative flex overflow-hidden bg-[var(--color-bg-chrome)]">
				{/* Mobile backdrop scrim when sidebar overlays narrow viewports */}
				{isSidebarOpen ? (
					<button
						type="button"
						aria-label="Close navigation sidebar"
						onClick={handleCloseMobileSidebar}
						className="md:hidden fixed inset-0 top-9 z-20 bg-black/50 cursor-default"
					/>
				) : null}

				{/* Left collapsible sidebar */}
				<Sidebar
					id="app-sidebar"
					isOpen={isSidebarOpen}
					onNavigate={handleCloseMobileSidebar}
				/>

				{/* Main layout window inset inside #111112 chrome with 1px hairline border */}
				<div
					className={`flex-1 min-w-0 min-h-0 me-2 mb-2 flex flex-col bg-[var(--color-bg-canvas)] border border-[var(--color-border-hairline)] rounded-lg overflow-hidden motion-safe:transition-[margin-inline-start] motion-safe:duration-200 motion-safe:ease-in-out ${
						isSidebarOpen ? "ms-2 md:ms-[210px]" : "ms-2"
					}`}
				>
					<main className="flex-1 min-h-0 overflow-y-auto flex flex-col">
						{children}
					</main>
				</div>
			</div>
		</div>
	);
}

export default AppShell;
