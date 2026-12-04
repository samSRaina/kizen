import type { ReactNode } from "react";

interface AuthLayoutProps {
	title: string;
	footer: ReactNode;
	children: ReactNode;
}

export function AuthLayout({ title, footer, children }: AuthLayoutProps) {
	return (
		<main>
			<section>
				<h1>{title}</h1>
				{children}
			</section>
			<footer>{footer}</footer>
		</main>
	);
}
