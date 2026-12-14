/**
 * Animación de la mascota de la portada: sigue el cursor con inercia
 * (lerp por frame), cabeza con rotación limitada, parpadeo y
 * micro-movimientos en reposo. Un solo requestAnimationFrame, pausado
 * fuera del viewport. Con prefers-reduced-motion no se anima nada:
 * la mascota queda estática (sigue viéndose el SVG).
 */

const PUPIL_MAX_X = 5;
const PUPIL_MAX_Y = 3.5;
const HEAD_MAX_DEG = 7;
const IDLE_AFTER_MS = 2500;
const HOP_MS = 450;

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function initHomeMascot(): void {
	const root = document.querySelector<SVGSVGElement>('[data-mascot]');
	if (!root) return;
	const head = root.querySelector<SVGGElement>('.mascot-head');
	const pupils = root.querySelector<SVGGElement>('.mascot-pupils');
	const eyes = root.querySelector<SVGGElement>('.mascot-eyes');
	const floatGroup = root.querySelector<SVGGElement>('.mascot-float');
	if (!head || !pupils || !eyes) return;

	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

	let targetX = 0;
	let targetY = 0;
	let pupilX = 0;
	let pupilY = 0;
	let headDeg = 0;
	let lastPointerAt = 0;
	let hopStartedAt = -Infinity;
	let blinkAt = performance.now() + 2600;
	let blinkUntil = 0;
	let raf = 0;
	let running = false;

	const onPointerMove = (event: PointerEvent) => {
		const rect = root.getBoundingClientRect();
		const centerX = rect.left + rect.width / 2;
		const centerY = rect.top + rect.height / 2;
		targetX = clamp((event.clientX - centerX) / 360, -1, 1);
		targetY = clamp((event.clientY - centerY) / 360, -1, 1);
		lastPointerAt = performance.now();
	};

	const onPointerDown = () => {
		hopStartedAt = performance.now();
	};

	const loop = (now: number) => {
		const idle = now - lastPointerAt > IDLE_AFTER_MS;
		const goalX = idle ? Math.sin(now * 0.0006) * 0.55 : targetX;
		const goalY = idle ? Math.cos(now * 0.00045) * 0.35 : targetY;

		// Inercia: acercamiento exponencial al objetivo cada frame.
		pupilX += (goalX * PUPIL_MAX_X - pupilX) * 0.08;
		pupilY += (goalY * PUPIL_MAX_Y - pupilY) * 0.08;
		headDeg += (clamp(goalX * HEAD_MAX_DEG, -HEAD_MAX_DEG, HEAD_MAX_DEG) - headDeg) * 0.06;

		pupils.setAttribute('transform', `translate(${pupilX.toFixed(2)} ${pupilY.toFixed(2)})`);
		head.setAttribute('transform', `rotate(${headDeg.toFixed(2)} 100 118)`);

		if (now >= blinkAt) {
			blinkUntil = now + 130;
			blinkAt = now + 2600 + Math.random() * 2600;
		}
		const eyeScaleY = now < blinkUntil ? 0.12 : 1;
		eyes.setAttribute('transform', `translate(100 92) scale(1 ${eyeScaleY}) translate(-100 -92)`);

		if (floatGroup) {
			let bob = Math.sin(now * 0.002) * (idle ? 2 : 0.8);
			const hopElapsed = now - hopStartedAt;
			if (hopElapsed < HOP_MS) {
				bob -= Math.sin((hopElapsed / HOP_MS) * Math.PI) * 14;
			}
			floatGroup.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`);
		}

		raf = requestAnimationFrame(loop);
	};

	const start = () => {
		if (running) return;
		running = true;
		lastPointerAt = 0; // arranca en modo reposo hasta el primer movimiento
		raf = requestAnimationFrame(loop);
	};
	const stop = () => {
		running = false;
		cancelAnimationFrame(raf);
	};

	window.addEventListener('pointermove', onPointerMove, { passive: true });
	root.addEventListener('pointerdown', onPointerDown);

	// Solo animar con la mascota visible (ahorra CPU fuera del hero).
	if (typeof IntersectionObserver === 'function') {
		const observer = new IntersectionObserver(entries => {
			if (entries.some(entry => entry.isIntersecting)) start();
			else stop();
		}, { threshold: 0.15 });
		observer.observe(root);
	} else {
		start();
	}
}
