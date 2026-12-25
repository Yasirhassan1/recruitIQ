import { setupServer } from "msw/node";
import { env } from "../config/env";

/** Mock API. Tests register handlers with `server.use(...)`. */
export const server = setupServer();

export function apiUrl(path: string): string {
	return `${env.apiBaseUrl}${path}`;
}
