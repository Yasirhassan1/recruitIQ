import { type RefObject, useEffect, useRef, useState } from "react";

/** How much of an element must be visible before it counts as seen. */
const VISIBLE_THRESHOLD = 0.15;

/**
 * Reports once whether an element has scrolled into view, then stops
 * watching. Without IntersectionObserver, content counts as seen at once,
 * so it is never left hidden.
 */
export function useInView<T extends Element>(): [RefObject<T | null>, boolean] {
	const ref = useRef<T>(null);
	const [inView, setInView] = useState(
		() => typeof IntersectionObserver === "undefined",
	);

	useEffect(() => {
		const element = ref.current;
		if (inView || !element) return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) {
					setInView(true);
					observer.disconnect();
				}
			},
			{ threshold: VISIBLE_THRESHOLD },
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, [inView]);

	return [ref, inView];
}
