import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

type SectionHeadingProps = {
	eyebrow: string;
	title: string;
	description?: string;
	id?: string;
};

export function SectionHeading({
	eyebrow,
	title,
	description,
	id,
}: SectionHeadingProps) {
	return (
		<Stack
			spacing={1.5}
			sx={{
				maxWidth: 640,
				mx: "auto",
				mb: { xs: 5, md: 7 },
				textAlign: "center",
			}}
		>
			<Typography
				component="p"
				variant="overline"
				sx={{ color: "primary.main", fontWeight: 700, letterSpacing: "0.12em" }}
			>
				{eyebrow}
			</Typography>
			<Typography
				id={id}
				variant="h2"
				sx={{ fontSize: { xs: "1.75rem", md: "2.25rem" }, lineHeight: 1.2 }}
			>
				{title}
			</Typography>
			{description && (
				<Typography
					sx={{ color: "text.secondary", fontSize: { md: "1.0625rem" } }}
				>
					{description}
				</Typography>
			)}
		</Stack>
	);
}
