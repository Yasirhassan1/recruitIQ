import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
import { server } from "./server";

// Rendering the full MUI app is slow on a cold, parallel run; the default 1s
// wait for findBy* queries is too tight. This is a ceiling, not a delay.
const ASYNC_UTIL_TIMEOUT_MS = 3_000;
configure({ asyncUtilTimeout: ASYNC_UTIL_TIMEOUT_MS });

// jsdom has no matchMedia; MUI's useMediaQuery and colour-scheme detection need it.
// Every query reports "no match", i.e. a small screen with a light system theme.
Object.defineProperty(window, "matchMedia", {
	writable: true,
	value: (query: string): MediaQueryList => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: () => {},
		removeListener: () => {},
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false,
	}),
});

// "error" only logs and fails the request; the test itself would still pass
// (and Vitest hides logs of passing tests). Collect unmocked requests and fail
// the test that made them, so a missing handler can never go unnoticed.
const unhandledRequests: string[] = [];

beforeAll(() => {
	server.listen({ onUnhandledFrame: "error" });
	server.events.on("request:unhandled", ({ request }) => {
		unhandledRequests.push(`${request.method} ${request.url}`);
	});
});

beforeEach(() => {
	unhandledRequests.length = 0;
});

afterEach(() => {
	const unmocked = unhandledRequests.splice(0);
	cleanup();
	server.resetHandlers();
	window.localStorage.clear();
	document.documentElement.className = "";
	if (unmocked.length > 0) {
		throw new Error(`Unmocked API requests:\n${unmocked.join("\n")}`);
	}
});

afterAll(() => {
	server.close();
});
