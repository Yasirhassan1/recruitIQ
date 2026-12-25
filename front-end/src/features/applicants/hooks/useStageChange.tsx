import { type ReactNode, useState } from "react";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { RECRUITER_STAGE_LABELS } from "../labels";
import type { Applicant, ManualStage } from "../types";
import { useMoveApplicant } from "./useApplicants";

type Move = { applicant: Applicant; target: ManualStage };

type ConfirmCopy = {
	title: (name: string) => string;
	description: (name: string) => string;
	confirmLabel: string;
	destructive: boolean;
};

/** Moves that are hard to undo ask first; shortlisting does not. */
const CONFIRMATIONS: Partial<Record<ManualStage, ConfirmCopy>> = {
	rejected: {
		title: (name) => `Reject ${name}?`,
		description: (name) =>
			`${name} will be shown as not selected for this job. You can shortlist them again later.`,
		confirmLabel: "Reject",
		destructive: true,
	},
	hired: {
		title: (name) => `Mark ${name} as hired?`,
		description: () =>
			"Hired is the final stage. It can't be changed afterwards.",
		confirmLabel: "Mark as hired",
		destructive: false,
	},
};

type StageChange = {
	move: (applicant: Applicant, target: ManualStage) => void;
	/** The applicant being moved, if any; their actions are disabled meanwhile. */
	pendingApplicantId: string | null;
	/** Render this once; it is the confirmation dialog. */
	confirmDialog: ReactNode;
};

export function useStageChange(jobId: string): StageChange {
	const notify = useNotify();
	const mutation = useMoveApplicant(jobId);
	const [toConfirm, setToConfirm] = useState<Move | null>(null);

	const run = ({ applicant, target }: Move) => {
		mutation.mutate(
			{ applicantId: applicant.id, status: target },
			{
				onSuccess: () =>
					notify(
						`${applicant.candidate.fullName} moved to ${RECRUITER_STAGE_LABELS[target].label}`,
					),
				onError: (error) => notify(getApiErrorMessage(error), "error"),
				onSettled: () => setToConfirm(null),
			},
		);
	};

	const move = (applicant: Applicant, target: ManualStage) => {
		if (CONFIRMATIONS[target]) setToConfirm({ applicant, target });
		else run({ applicant, target });
	};

	const copy = toConfirm ? CONFIRMATIONS[toConfirm.target] : undefined;
	const name = toConfirm?.applicant.candidate.fullName ?? "";

	return {
		move,
		pendingApplicantId: mutation.isPending
			? (mutation.variables?.applicantId ?? null)
			: null,
		confirmDialog: (
			<ConfirmDialog
				open={toConfirm !== null}
				title={copy?.title(name) ?? ""}
				description={copy?.description(name) ?? ""}
				confirmLabel={copy?.confirmLabel ?? ""}
				destructive={copy?.destructive}
				isConfirming={mutation.isPending}
				onConfirm={() => toConfirm && run(toConfirm)}
				onCancel={() => setToConfirm(null)}
			/>
		),
	};
}
