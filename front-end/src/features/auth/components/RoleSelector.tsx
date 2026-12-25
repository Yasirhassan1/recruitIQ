import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useId } from "react";
import type { UserRole } from "../types";

const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] =
	[
		{
			value: "candidate",
			label: "Candidate",
			description: "I'm looking for a job",
		},
		{ value: "recruiter", label: "Recruiter", description: "I'm hiring" },
	];

type RoleSelectorProps = {
	value: UserRole;
	onChange: (role: UserRole) => void;
	error?: string;
};

export function RoleSelector({ value, onChange, error }: RoleSelectorProps) {
	const labelId = useId();

	return (
		<FormControl error={Boolean(error)}>
			<FormLabel id={labelId} sx={{ mb: 1, typography: "body2" }}>
				Account type
			</FormLabel>
			<ToggleButtonGroup
				exclusive
				fullWidth
				color="primary"
				value={value}
				aria-labelledby={labelId}
				onChange={(_, next: UserRole | null) => {
					// Ignore clicks on the already-selected option (MUI emits null).
					if (next) onChange(next);
				}}
			>
				{ROLE_OPTIONS.map((option) => (
					<ToggleButton
						key={option.value}
						value={option.value}
						sx={{ flexDirection: "column", alignItems: "flex-start", py: 1.25 }}
					>
						<Typography component="span" sx={{ fontWeight: 600, fontSize: 14 }}>
							{option.label}
						</Typography>
						<Typography
							component="span"
							variant="caption"
							sx={{ color: "text.secondary" }}
						>
							{option.description}
						</Typography>
					</ToggleButton>
				))}
			</ToggleButtonGroup>
			{error && <FormHelperText>{error}</FormHelperText>}
		</FormControl>
	);
}
