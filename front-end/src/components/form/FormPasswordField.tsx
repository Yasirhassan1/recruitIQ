import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import { useState } from "react";
import type { FieldValues } from "react-hook-form";
import { FormTextField, type FormTextFieldProps } from "./FormTextField";

export function FormPasswordField<TValues extends FieldValues>(
	props: Omit<FormTextFieldProps<TValues>, "type" | "slotProps">,
) {
	const [isVisible, setIsVisible] = useState(false);

	return (
		<FormTextField
			{...props}
			type={isVisible ? "text" : "password"}
			slotProps={{
				input: {
					endAdornment: (
						<InputAdornment position="end">
							<IconButton
								aria-label={isVisible ? "Hide password" : "Show password"}
								onClick={() => setIsVisible((visible) => !visible)}
								edge="end"
							>
								{isVisible ? <VisibilityOff /> : <Visibility />}
							</IconButton>
						</InputAdornment>
					),
				},
			}}
		/>
	);
}
