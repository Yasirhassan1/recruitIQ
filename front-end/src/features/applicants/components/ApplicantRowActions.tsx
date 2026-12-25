import MoreVert from "@mui/icons-material/MoreVert";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useState } from "react";
import { STAGE_ACTION_LABELS } from "../labels";
import type { Applicant, ManualStage } from "../types";

type ApplicantRowActionsProps = {
	applicant: Applicant;
	onMove: (applicant: Applicant, target: ManualStage) => void;
	disabled: boolean;
};

export function ApplicantRowActions({
	applicant,
	onMove,
	disabled,
}: ApplicantRowActionsProps) {
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	// Hired is final: there is nothing to offer.
	if (applicant.nextStatuses.length === 0) return null;

	const closeMenu = () => setAnchor(null);

	return (
		<>
			<IconButton
				aria-label={`Move ${applicant.candidate.fullName}`}
				onClick={(event) => setAnchor(event.currentTarget)}
				disabled={disabled}
				size="small"
			>
				<MoreVert fontSize="small" />
			</IconButton>
			<Menu
				anchorEl={anchor}
				open={anchor !== null}
				onClose={closeMenu}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
			>
				{applicant.nextStatuses.map((target) => (
					<MenuItem
						key={target}
						onClick={() => {
							closeMenu();
							onMove(applicant, target);
						}}
						sx={target === "rejected" ? { color: "error.main" } : undefined}
					>
						{STAGE_ACTION_LABELS[target]}
					</MenuItem>
				))}
			</Menu>
		</>
	);
}
