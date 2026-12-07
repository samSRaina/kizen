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

	// On client mount, sync with localStorage if no explicit URL param was provided
	useEffect(() => {
		if (urlCollapsed !== null) {
			setIsCollapsed(urlCollapsed === "true");
			return;
		}
		try {
			const stored = localStorage.getItem(STORAGE_KEY);
			if (stored !== null) {
				setIsCollapsed(JSON.parse(stored));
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

	return (
		<div className="kizen-shell h-dvh w-full overflow-hidden flex flex-col bg-[#111112] text-[#f4f4f5] font-sans">
			{/* Top persistent taskbar */}
			<Taskbar
				isSidebarOpen={isSidebarOpen}
				onToggleSidebar={handleToggleSidebar}
			/>

			{/* Shell Body: Sidebar + Framed Main Viewport Window */}
			<div className="flex-1 min-h-0 relative flex overflow-hidden bg-[#111112]">
				{/* Left collapsible sidebar */}
				<Sidebar id="app-sidebar" isOpen={isSidebarOpen} />

				{/* Main layout window inset inside #111112 chrome with 1px hairline border */}
				<div
					className={`flex-1 min-h-0 mr-2 mb-2 flex flex-col bg-[#19191a] border border-[#222224] rounded-lg overflow-hidden motion-safe:transition-[margin-left] motion-safe:duration-200 motion-safe:ease-in-out ${
						isSidebarOpen ? "ml-[210px]" : "ml-2"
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
