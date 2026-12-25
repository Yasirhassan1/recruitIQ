import { PageHeader } from "../../../components/layout/PageHeader";
import { useCurrentUser } from "../../auth/context/useAuth";
import { getFirstName } from "../getFirstName";

export function CandidateDashboardPage() {
	const user = useCurrentUser();

	return (
		<PageHeader
			title={`Welcome back, ${getFirstName(user.fullName)}`}
			description="Your profile and the progress of your applications."
		/>
	);
}
