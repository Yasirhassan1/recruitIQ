import Autocomplete from "@mui/material/Autocomplete";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import { addSkill, MAX_SKILLS } from "../schemas";

type SkillsFieldProps = {
	value: string[];
	onChange: (skills: string[]) => void;
	onBlur: () => void;
	error?: string;
};

// Typing a comma adds the skill, as well as pressing Enter.
const SKILL_SEPARATOR = ",";

export function SkillsField({
	value,
	onChange,
	onBlur,
	error,
}: SkillsFieldProps) {
	const [draft, setDraft] = useState("");

	const commitDraft = () => {
		if (draft.trim()) onChange(addSkill(value, draft));
		setDraft("");
	};

	return (
		<Autocomplete
			multiple
			freeSolo
			options={[]}
			value={value}
			inputValue={draft}
			onInputChange={(_, text, reason) => {
				if (reason === "reset") return;
				if (text.endsWith(SKILL_SEPARATOR)) {
					onChange(addSkill(value, text.slice(0, -1)));
					setDraft("");
					return;
				}
				setDraft(text);
			}}
			onChange={(_, skills) => {
				// Enter adds the typed text; removing a chip passes the remaining list.
				onChange(
					skills.reduce<string[]>((all, skill) => addSkill(all, skill), []),
				);
				setDraft("");
			}}
			onBlur={() => {
				commitDraft();
				onBlur();
			}}
			renderValue={(skills, getItemProps) =>
				skills.map((skill, index) => {
					const { key, ...itemProps } = getItemProps({ index });
					return <Chip key={key} label={skill} size="small" {...itemProps} />;
				})
			}
			renderInput={(params) => (
				<TextField
					{...params}
					label="Required skills"
					placeholder={
						value.length === 0 ? "e.g. React, TypeScript" : undefined
					}
					error={Boolean(error)}
					helperText={
						error ??
						`Press Enter or type a comma to add. Up to ${MAX_SKILLS} skills.`
					}
				/>
			)}
		/>
	);
}
