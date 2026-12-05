import { useSessionQuery } from "#/lib/auth-queries";

interface CenterHeroProps {
	customGreeting?: string;
}

export function CenterHero({ customGreeting }: CenterHeroProps) {
	const { data: session } = useSessionQuery();
	const userName = session?.user.name.split(" ")[0];

	const greeting =
		customGreeting ||
		(userName
			? `Hey ${userName}, what should we build today?`
			: "What should we build today?");

	return (
		<div className="flex flex-col items-center justify-center">
			{/* Clean typography greeting without logos */}
			<h1 className="text-2xl sm:text-3xl font-medium text-[#ededef] tracking-tight text-center leading-snug">
				{greeting}
			</h1>
		</div>
	);
}
