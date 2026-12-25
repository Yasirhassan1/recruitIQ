import { describe, expect, it } from "vitest";
import { canClose, canPublish, publishLabel } from "./jobActions";

// Mirrors the backend rules in app/services/job_service.py.
describe("job status transitions", () => {
	it.each([
		["draft", true, false, "Publish"],
		["published", false, true, "Publish"],
		["closed", true, false, "Reopen"],
	] as const)(
		"%s: publish=%s close=%s label=%s",
		(status, publish, close, label) => {
			expect(canPublish(status)).toBe(publish);
			expect(canClose(status)).toBe(close);
			expect(publishLabel(status)).toBe(label);
		},
	);
});
