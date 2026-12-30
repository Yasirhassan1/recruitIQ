import EmailOutlined from "@mui/icons-material/EmailOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import PhoneOutlined from "@mui/icons-material/PhoneOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import type { CandidateProfileInput } from "../types";

/** Only http(s) addresses become links, whatever the stored value says. */
export function safeWebHref(value: string): string | null {
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:"
			? url.href
			: null;
	} catch {
		return null;
	}
}

/** "https://www.linkedin.com/in/cara/" reads as "linkedin.com/in/cara". */
export function displayAddress(value: string): string {
	return value
		.replace(/^https?:\/\//, "")
		.replace(/^www\./, "")
		.replace(/\/$/, "");
}

function ContactRow({
	icon,
	children,
}: {
	icon: ReactNode;
	children: ReactNode;
}) {
	return (
		<Stack
			component="li"
			direction="row"
			spacing={1.25}
			sx={{ alignItems: "center", minWidth: 0 }}
		>
			<Stack aria-hidden sx={{ color: "text.secondary", fontSize: 18 }}>
				{icon}
			</Stack>
			<Typography
				variant="body2"
				sx={{ minWidth: 0, overflowWrap: "anywhere" }}
			>
				{children}
			</Typography>
		</Stack>
	);
}

function WebLink({ value, label }: { value: string; label: string }) {
	const href = safeWebHref(value);
	if (!href) return <>{displayAddress(value)}</>;
	return (
		<Link
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			underline="hover"
			aria-label={`${label}: ${displayAddress(value)} (opens in a new tab)`}
		>
			{displayAddress(value)}
		</Link>
	);
}

type CandidateContactProps = {
	profile: CandidateProfileInput;
	email: string;
};

/** How to reach a candidate: their email plus whatever their profile adds. */
export function CandidateContact({ profile, email }: CandidateContactProps) {
	return (
		<Stack spacing={1.5}>
			{profile.headline && (
				<Typography color="textSecondary" sx={{ overflowWrap: "anywhere" }}>
					{profile.headline}
				</Typography>
			)}
			<Stack
				component="ul"
				aria-label="Contact details"
				spacing={1}
				sx={{ m: 0, p: 0, listStyle: "none" }}
			>
				<ContactRow icon={<EmailOutlined fontSize="inherit" />}>
					<Link href={`mailto:${email}`} underline="hover">
						{email}
					</Link>
				</ContactRow>
				{profile.phone && (
					<ContactRow icon={<PhoneOutlined fontSize="inherit" />}>
						<Link
							href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`}
							underline="hover"
						>
							{profile.phone}
						</Link>
					</ContactRow>
				)}
				{profile.location && (
					<ContactRow icon={<PlaceOutlined fontSize="inherit" />}>
						{profile.location}
					</ContactRow>
				)}
				{profile.linkedinUrl && (
					<ContactRow icon={<LinkOutlined fontSize="inherit" />}>
						<WebLink value={profile.linkedinUrl} label="LinkedIn" />
					</ContactRow>
				)}
				{profile.websiteUrl && (
					<ContactRow icon={<LanguageOutlined fontSize="inherit" />}>
						<WebLink value={profile.websiteUrl} label="Website" />
					</ContactRow>
				)}
			</Stack>
		</Stack>
	);
}
