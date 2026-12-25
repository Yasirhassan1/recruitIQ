import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MAX_SKILLS } from "../schemas";
import { SkillsField } from "./SkillsField";

function Harness({
	initial = [],
	error,
	onBlur = () => {},
}: {
	initial?: string[];
	error?: string;
	onBlur?: () => void;
}) {
	const [skills, setSkills] = useState(initial);
	return (
		<>
			<SkillsField
				value={skills}
				onChange={setSkills}
				onBlur={onBlur}
				error={error}
			/>
			<output aria-label="skills">{JSON.stringify(skills)}</output>
		</>
	);
}

function renderField(props: Parameters<typeof Harness>[0] = {}) {
	const user = userEvent.setup();
	render(<Harness {...props} />);
	return {
		user,
		input: screen.getByRole("combobox", { name: "Required skills" }),
	};
}

const skills = () =>
	JSON.parse(
		screen.getByRole("status", { name: "skills" }).textContent ?? "[]",
	);

describe("SkillsField", () => {
	it("adds a skill on Enter and on a comma", async () => {
		const { user, input } = renderField();

		await user.type(input, "React{Enter}");
		await user.type(input, "  Type Script ,");

		expect(skills()).toEqual(["React", "Type Script"]);
		expect(input).toHaveValue("");
		expect(
			screen.getByRole("button", { name: "Type Script" }),
		).toBeInTheDocument();
	});

	it("ignores blanks and case-insensitive duplicates", async () => {
		const { user, input } = renderField({ initial: ["React"] });

		await user.type(input, "react{Enter}");
		await user.type(input, " ,");
		await user.type(input, "REACT,");

		expect(skills()).toEqual(["React"]);
	});

	it("keeps typed text as a skill when the field loses focus", async () => {
		const onBlur = vi.fn();
		const { user, input } = renderField({ onBlur });

		await user.type(input, "SQL");
		await user.tab();

		expect(skills()).toEqual(["SQL"]);
		expect(onBlur).toHaveBeenCalledOnce();
	});

	it("removes a skill with its delete icon", async () => {
		const { user } = renderField({ initial: ["React", "SQL"] });

		await user.click(
			within(screen.getByRole("button", { name: "React" })).getByTestId(
				"CancelIcon",
			),
		);

		expect(skills()).toEqual(["SQL"]);
	});

	it("shows the hint, or the error instead of it", () => {
		const { unmount } = render(<Harness />);
		expect(
			screen.getByText(
				`Press Enter or type a comma to add. Up to ${MAX_SKILLS} skills.`,
			),
		).toBeInTheDocument();
		expect(
			screen.getByPlaceholderText("e.g. React, TypeScript"),
		).toBeInTheDocument();
		unmount();

		render(<Harness initial={["React"]} error="Add at most 30 skills" />);
		expect(screen.getByText("Add at most 30 skills")).toBeInTheDocument();
		expect(
			screen.getByRole("combobox", { name: "Required skills" }),
		).toHaveAttribute("aria-invalid", "true");
		expect(screen.queryByPlaceholderText("e.g. React, TypeScript")).toBeNull();
	});
});
