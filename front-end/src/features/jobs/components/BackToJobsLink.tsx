import { PATHS } from "../../../app/paths";
import { BackLink } from "../../../components/navigation/BackLink";

export function BackToJobsLink() {
	return <BackLink to={PATHS.recruiterJobs}>All jobs</BackLink>;
}
