import TextField, { type TextFieldProps } from "@mui/material/TextField";
import {
	type Control,
	Controller,
	type FieldPath,
	type FieldValues,
} from "react-hook-form";

export type FormTextFieldProps<TValues extends FieldValues> = Omit<
	TextFieldProps,
	"name" | "value" | "onChange" | "onBlur" | "error"
> & {
	control: Control<TValues>;
	name: FieldPath<TValues>;
};

/** An MUI TextField bound to react-hook-form, showing its validation message. */
export function FormTextField<TValues extends FieldValues>({
	control,
	name,
	helperText,
	...textFieldProps
}: FormTextFieldProps<TValues>) {
	return (
		<Controller
			control={control}
			name={name}
			render={({ field: { ref, ...field }, fieldState }) => (
				<TextField
					{...textFieldProps}
					{...field}
					inputRef={ref}
					error={Boolean(fieldState.error)}
					helperText={fieldState.error?.message ?? helperText}
				/>
			)}
		/>
	);
}
