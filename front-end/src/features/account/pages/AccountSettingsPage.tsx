import Stack from "@mui/material/Stack";
import { PageHeader } from "../../../components/layout/PageHeader";
import { SettingsSection } from "../../../components/layout/SettingsSection";
import { AccountDetailsForm } from "../components/AccountDetailsForm";
import { ChangePasswordForm } from "../components/ChangePasswordForm";

export function AccountSettingsPage() {
	return (
		<>
			<PageHeader
				title="Settings"
				description="Manage your account details and password."
			/>
			<Stack spacing={3}>
				<SettingsSection
					title="Account"
					description="How your name appears across RecruitIQ."
				>
					<AccountDetailsForm />
				</SettingsSection>
				<SettingsSection
					title="Password"
					description="Changing it signs you out on every other device."
				>
					<ChangePasswordForm />
				</SettingsSection>
			</Stack>
		</>
	);
}
