import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useInView } from "./useInView";

function Probe() {
	const [ref, inView] = useInView<HTMLDivElement>();
	return <div ref={ref}>{inView ? "seen" : "hidden"}</div>;
}

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;

/** A controllable IntersectionObserver: `reveal()` reports the element visible. */
function stubIntersectionObserver() {
	const observer = {
		callback: null as Callback | null,
		observe: vi.fn(),
		disconnect: vi.fn(),
	};
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(callback: Callback) {
				observer.callback = callback;
			}
			observe = observer.observe;
			disconnect = observer.disconnect;
		},
	);
	return {
		observer,
		report: (isIntersecting: boolean) =>
			act(() => observer.callback?.([{ isIntersecting }])),
	};
}

describe("useInView", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("shows content at once where IntersectionObserver is unavailable", () => {
		vi.stubGlobal("IntersectionObserver", undefined);

		render(<Probe />);

		expect(screen.getByText("seen")).toBeInTheDocument();
	});

	it("waits until the element scrolls into view, then stops watching", () => {
		const { observer, report } = stubIntersectionObserver();
		render(<Probe />);
		const element = screen.getByText("hidden");
		expect(observer.observe).toHaveBeenCalledWith(element);

		report(false);
		expect(screen.getByText("hidden")).toBeInTheDocument();

		report(true);
		expect(screen.getByText("seen")).toBeInTheDocument();
		expect(observer.disconnect).toHaveBeenCalled();
	});

	it("stops watching when the element goes away", () => {
		const { observer } = stubIntersectionObserver();
		const { unmount } = render(<Probe />);

		unmount();

		expect(observer.disconnect).toHaveBeenCalled();
	});
});
