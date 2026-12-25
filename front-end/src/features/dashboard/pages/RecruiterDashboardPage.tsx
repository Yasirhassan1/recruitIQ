import { PageHeader } from "../../../components/layout/PageHeader";
import { useCurrentUser } from "../../auth/context/useAuth";
import { getFirstName } from "../getFirstName";

export function RecruiterDashboardPage() {
	const user = useCurrentUser();

	return (
		<PageHeader
			title={`Welcome back, ${getFirstName(user.fullName)}`}
			description="Your jobs, applicants and shortlisted candidates."
		/>
	);
}
