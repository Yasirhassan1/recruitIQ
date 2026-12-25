import { QueryClient } from "@tanstack/react-query";
import { type RenderOptions, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import {
	createMemoryRouter,
	type InitialEntry,
	MemoryRouter,
	RouterProvider,
} from "react-router";
import { AppProviders } from "../app/AppProviders";
import { routes } from "../app/routes";

/** A fresh client per test, with retries off so failures surface immediately. */
export function createTestQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: { retry: false, gcTime: Number.POSITIVE_INFINITY },
			mutations: { retry: false },
		},
	});
}

type ProviderOptions = {
	initialRoute?: string;
	queryClient?: QueryClient;
};

/**
 * Renders a single component inside the app providers (theme, query client,
 * auth) and a memory router.
 */
export function renderWithProviders(
	ui: ReactElement,
	{
		initialRoute = "/",
		queryClient = createTestQueryClient(),
		...renderOptions
	}: ProviderOptions & Omit<RenderOptions, "wrapper"> = {},
) {
	return {
		user: userEvent.setup(),
		queryClient,
		...render(
			<AppProviders queryClient={queryClient}>
				<MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
			</AppProviders>,
			renderOptions,
		),
	};
}

/** Renders the real application route tree at `entry` (a path, or a location with state). */
export function renderRoute(entry: InitialEntry) {
	const router = createMemoryRouter(routes, { initialEntries: [entry] });
	const queryClient = createTestQueryClient();
	return {
		user: userEvent.setup(),
		router,
		queryClient,
		...render(
			<AppProviders queryClient={queryClient}>
				<RouterProvider router={router} />
			</AppProviders>,
		),
	};
}
