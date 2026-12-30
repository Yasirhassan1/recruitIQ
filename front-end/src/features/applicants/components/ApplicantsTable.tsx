import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { formatDate } from "../../../lib/format/formatDate";
import { visuallyHidden } from "../../../theme/visuallyHidden";
import { MatchScore } from "../../screening/components/MatchScore";
import type { Applicant, ApplicantActions } from "../types";
import { ApplicantRowActions } from "./ApplicantRowActions";
import { ApplicantStageChip } from "./ApplicantStageChip";
import { ResumeDownloadButton } from "./ResumeDownloadButton";

const SKELETON_ROWS = 5;
const DESKTOP_ONLY = { display: { xs: "none", sm: "table-cell" } } as const;

type ApplicantsTableProps = ApplicantActions & {
	applicants: Applicant[] | undefined;
	isLoading: boolean;
	/** Older rows are shown while a new page or filter loads. */
	isRefreshing: boolean;
};

export function ApplicantsTable({
	applicants,
	isLoading,
	isRefreshing,
	onMove,
	pendingApplicantId,
	onDownloadResume,
	downloadingApplicantId,
	onViewMatch,
}: ApplicantsTableProps) {
	return (
		<TableContainer
			sx={{
				// Contains the visually hidden header label, which is absolutely
				// positioned and would otherwise widen the page on narrow screens.
				position: "relative",
				opacity: isRefreshing ? 0.6 : 1,
				transition: (theme) => theme.transitions.create("opacity"),
			}}
		>
			<Table aria-label="Applicants" aria-busy={isLoading || isRefreshing}>
				<TableHead>
					<TableRow>
						<TableCell>Candidate</TableCell>
						<TableCell>Match</TableCell>
						<TableCell sx={DESKTOP_ONLY}>Applied</TableCell>
						<TableCell>Stage</TableCell>
						<TableCell align="right">
							<Typography component="span" sx={visuallyHidden}>
								Actions
							</Typography>
						</TableCell>
					</TableRow>
				</TableHead>
				<TableBody>
					{isLoading
						? Array.from({ length: SKELETON_ROWS }, (_, index) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
								<TableRow key={index}>
									<TableCell>
										<Skeleton width="45%" />
										<Skeleton width="60%" />
									</TableCell>
									<TableCell>
										<Skeleton width={90} />
									</TableCell>
									<TableCell sx={DESKTOP_ONLY}>
										<Skeleton width={90} />
									</TableCell>
									<TableCell>
										<Skeleton width={80} />
									</TableCell>
									<TableCell />
								</TableRow>
							))
						: applicants?.map((applicant) => (
								<TableRow key={applicant.id} hover>
									<TableCell sx={{ maxWidth: 360 }}>
										<Typography
											sx={{ fontWeight: 600, overflowWrap: "anywhere" }}
										>
											{applicant.candidate.fullName}
										</Typography>
										<Typography
											variant="body2"
											color="textSecondary"
											sx={{ overflowWrap: "anywhere" }}
										>
											{applicant.candidate.email}
										</Typography>
									</TableCell>
									<TableCell>
										<MatchScore
											score={applicant.matchScore}
											state={applicant.screening}
											name={applicant.candidate.fullName}
											onOpen={() => onViewMatch(applicant)}
										/>
									</TableCell>
									<TableCell sx={{ ...DESKTOP_ONLY, whiteSpace: "nowrap" }}>
										{formatDate(applicant.appliedAt)}
									</TableCell>
									<TableCell>
										<ApplicantStageChip status={applicant.status} />
									</TableCell>
									<TableCell align="right">
										<Stack
											direction="row"
											spacing={0.5}
											sx={{ justifyContent: "flex-end" }}
										>
											<ResumeDownloadButton
												applicant={applicant}
												onDownload={onDownloadResume}
												isDownloading={downloadingApplicantId === applicant.id}
											/>
											<ApplicantRowActions
												applicant={applicant}
												onMove={onMove}
												disabled={pendingApplicantId === applicant.id}
											/>
										</Stack>
									</TableCell>
								</TableRow>
							))}
				</TableBody>
			</Table>
		</TableContainer>
	);
}
