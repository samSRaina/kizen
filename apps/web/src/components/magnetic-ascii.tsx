import { cancelFrame, frame, springValue } from "motion";
import { useEffect, useRef } from "react";
import styles from "./magnetic-ascii.module.css";

type MagneticAsciiProps = {
	/** Repeating text inside the two chevrons. */
	text?: string;
	className?: string;
	/** Enable local displacement under a mouse, pen, or touch. */
	interactive?: boolean;
};

const defaultText = "kizen";
const fieldGlyphs = " .:;-~=+*";
const fieldInk = "#3f3f44";
const markInk = "#ededef";
const pointerSpring = { stiffness: 880, damping: 33, mass: 0.32 };
const rimColors = Array.from({ length: 32 }, (_, i) => {
	const t = i / 31;
	return `rgb(${Math.round(63 + 174 * t)} ${Math.round(63 + 174 * t)} ${Math.round(68 + 171 * t)})`;
});

type Pointer = { x: number; y: number; strength: number };

type TrailPoint = { x: number; y: number; time: number };
const trailLifetime = 0.32;

function draw(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	phrase: string[],
	time: number,
	pointer: Pointer,
	trail: TrailPoint[],
) {
	const scale = Math.min(
		Math.max(width, height) / 1280,
		Math.min(width, height) / 640,
	);
	const fontSize = Math.max(6.5, 11 * scale, width / 320, height / 160);
	ctx.font = `${fontSize}px "JetBrains Mono Variable", ui-monospace, monospace`;
	ctx.textBaseline = "middle";
	ctx.fontKerning = "none";
	const pitch = ctx.measureText("M").width;
	const leading = fontSize * 1.2;
	const columns = Math.ceil(width / pitch);
	const rows = Math.ceil(height / leading);
	const markHeight =
		Math.min(height, width / 1.75) * (width < 600 ? 0.67 : 0.52);
	const markWidth = markHeight * 1.75;
	const stroke = markWidth * 0.295;
	const radius = fontSize * 9.5;
	const offset = Math.floor(time * 3);
	const slide = (time * 3 - offset) * pitch;

	ctx.clearRect(0, 0, width, height);
	ctx.fillStyle = rimColors[16];
	for (const point of trail) {
		const age = (time - point.time) / trailLifetime;
		ctx.globalAlpha = 0.36 * (1 - age) ** 2;
		const spread = radius * (0.17 + age * 0.13);
		ctx.fillText("·", point.x, point.y - spread);
		ctx.fillText(":", point.x - spread, point.y);
		ctx.fillText("·", point.x + spread, point.y);
		ctx.fillText("·", point.x, point.y + spread);
	}
	ctx.globalAlpha = 1;
	for (let row = 0; row < rows; row++) {
		const y = (height - (rows - 1) * leading) / 2 + row * leading;
		const fromMiddle = Math.abs(y - height / 2) / (markHeight / 2);
		// Both ribbons step right toward their midpoint on the same glyph grid.
		const edge = (width - markWidth) / 2 + (1 - fromMiddle) * markWidth * 0.26;
		const secondEdge = edge + markWidth * 0.445;
		const v = y / leading;
		const bend = Math.sin(v * 0.095 + time * 0.18) * 1.25;
		const dy = y - pointer.y;
		let run = "";
		let runInk = "";
		let runX = 0;

		// Paint undisturbed neighbours together. Only the pointer needs individual glyphs.
		const flush = () => {
			if (run) {
				ctx.fillStyle = runInk;
				ctx.fillText(run, runX, y);
				run = "";
			}
		};

		for (let col = 0; col < columns; col++) {
			const cellX = col * pitch;
			const markCenter = cellX + pitch / 2 - slide;
			const inMark =
				fromMiddle <= 1 &&
				((markCenter >= edge && markCenter < edge + stroke) ||
					(markCenter >= secondEdge && markCenter < secondEdge + stroke));
			const x = inMark ? cellX - slide : cellX;
			const field =
				Math.sin(col * 0.061 + bend + time * 0.25) * 0.49 +
				Math.cos(col * 0.033 - v * 0.14 - time * 0.21) * 0.33 +
				Math.sin(col * 0.097 + v * 0.064 + time * 0.12) * 0.18;
			const level = Math.max(0, Math.min(8, Math.floor((field + 0.24) * 7.5)));
			const glyph = inMark
				? phrase[(col + row * 7 + offset) % phrase.length]
				: fieldGlyphs[level];
			const ink = inMark ? markInk : fieldInk;
			const dx = x + pitch / 2 - pointer.x;
			const distanceSquared = dx * dx + dy * dy;

			if (pointer.strength > 0.001 && distanceSquared < radius * radius) {
				flush();
				const distance = Math.sqrt(distanceSquared);
				const wave =
					0.5 + 0.5 * Math.cos((distance / radius) * 12 - time * 3.4);
				const falloff = (1 - distance / radius) ** 2 * pointer.strength;
				const glow = falloff * (0.65 + wave * 0.85);
				// Soften the center so a glyph crossing the pointer moves continuously.
				const push =
					(radius * (0.25 + wave * 0.1) * falloff) /
					Math.hypot(distance, pitch);
				// Even a quiet patch picks up a few marks along the displaced rim.
				const rimGlyph = inMark
					? glyph
					: fieldGlyphs[Math.max(level, Math.round(5 * glow))];
				ctx.fillStyle = inMark
					? markInk
					: rimColors[Math.round(Math.min(1, glow * 2) * 31)];
				ctx.fillText(rimGlyph, x + dx * push, y + dy * push);
			} else {
				if (ink !== runInk) flush();
				if (!run) {
					if (glyph === " ") continue;
					runX = x;
					runInk = ink;
				}
				run += glyph;
			}
		}
		flush();
	}
}

/** Decorative ASCII field with a centered double chevron. Defaults to a 2:1 panel. */
export function MagneticAscii({
	text = defaultText,
	className,
	interactive = true,
}: MagneticAsciiProps) {
	const ref = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;

		const phrase = Array.from(
			`${text.trim().replace(/\s+/g, " ") || defaultText} `,
		);
		const allowMotion = window.matchMedia(
			"(prefers-reduced-motion: no-preference)",
		);
		const x = springValue<number>(0, pointerSpring);
		const y = springValue<number>(0, pointerSpring);
		const strength = springValue<number>(0, { stiffness: 300, damping: 35 });
		const trail: TrailPoint[] = [];
		let lastSample: TrailPoint | undefined;
		let over = false;
		let visible = false;
		let width = 0;
		let height = 0;
		let time = 0;
		let lastPaint = 0;

		const paint = () =>
			draw(
				ctx,
				width,
				height,
				phrase,
				time,
				{
					x: x.get(),
					y: y.get(),
					strength: strength.get(),
				},
				trail,
			);
		const tick = ({ timestamp: now }: { timestamp: number }) => {
			time += Math.min(Math.max(0, now - lastPaint), 50) / 1000;
			lastPaint = now;
			while (trail.length && time - trail[0].time >= trailLifetime)
				trail.shift();
			if (
				over &&
				(!lastSample ||
					(time - lastSample.time >= 0.025 &&
						Math.hypot(x.get() - lastSample.x, y.get() - lastSample.y) >= 4))
			) {
				lastSample = { x: x.get(), y: y.get(), time };
				trail.push(lastSample);
			}
			paint();
		};
		const sync = () => {
			cancelFrame(tick);
			if (!allowMotion.matches || !visible || document.hidden) {
				over = false;
				trail.length = 0;
				lastSample = undefined;
				x.jump(x.get());
				y.jump(y.get());
				strength.jump(0);
			}
			if (!width || !height || !visible || document.hidden) return;
			paint();
			if (allowMotion.matches) {
				lastPaint = performance.now();
				frame.render(tick, true);
			}
		};
		const resize = new ResizeObserver(([entry]) => {
			({ width, height } = entry.contentRect);
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			if (width && height)
				ctx.setTransform(
					canvas.width / width,
					0,
					0,
					canvas.height / height,
					0,
					0,
				);
			sync();
		});
		const visibility = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			sync();
		});
		const move = (event: PointerEvent) => {
			if (!allowMotion.matches || !visible || document.hidden) return;
			const rect = canvas.getBoundingClientRect();
			if (!rect.width || !rect.height) return;
			const localX = ((event.clientX - rect.left) * width) / rect.width;
			const localY = ((event.clientY - rect.top) * height) / rect.height;
			if (over) {
				x.set(localX);
				y.set(localY);
			} else {
				// Start at the entry point so the first ripple never sweeps across the art.
				x.jump(localX);
				y.jump(localY);
				strength.set(1);
				over = true;
			}
		};
		const leave = () => {
			if (!over) return;
			over = false;
			lastSample = undefined;
			strength.set(0);
		};
		const release = (event: PointerEvent) => {
			if (event.pointerType !== "mouse") leave();
		};

		resize.observe(canvas);
		visibility.observe(canvas);
		const listeners = new AbortController();
		const options = { signal: listeners.signal, passive: true };
		allowMotion.addEventListener("change", sync, options);
		document.addEventListener("visibilitychange", sync, options);
		if (interactive) {
			canvas.addEventListener("pointerdown", move, options);
			canvas.addEventListener("pointermove", move, options);
			canvas.addEventListener("pointerleave", leave, options);
			canvas.addEventListener("pointercancel", leave, options);
			canvas.addEventListener("pointerup", release, options);
		}
		return () => {
			cancelFrame(tick);
			x.destroy();
			y.destroy();
			strength.destroy();
			resize.disconnect();
			visibility.disconnect();
			listeners.abort();
		};
	}, [text, interactive]);

	return (
		<div
			aria-hidden="true"
			className={[styles.panel, className].filter(Boolean).join(" ")}
		>
			<canvas ref={ref} className={styles.canvas} />
		</div>
	);
}
