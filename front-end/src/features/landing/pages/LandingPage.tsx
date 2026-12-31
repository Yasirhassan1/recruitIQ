import Box from "@mui/material/Box";
import GlobalStyles from "@mui/material/GlobalStyles";
import { AudienceSection } from "../components/AudienceSection";
import { CallToActionSection } from "../components/CallToActionSection";
import { FactsStrip } from "../components/FactsStrip";
import { FeaturesSection } from "../components/FeaturesSection";
import { HeroSection } from "../components/HeroSection";
import { HowItWorksSection } from "../components/HowItWorksSection";
import { LandingFooter } from "../components/LandingFooter";
import { LandingHeader } from "../components/LandingHeader";
import { PrinciplesSection } from "../components/PrinciplesSection";

const SMOOTH_SCROLL = {
	html: { scrollBehavior: "smooth" },
	"@media (prefers-reduced-motion: reduce)": {
		html: { scrollBehavior: "auto" },
	},
} as const;

/** The public home page: what RecruitIQ does, and a way in for each role. */
export function LandingPage() {
	return (
		<>
			<GlobalStyles styles={SMOOTH_SCROLL} />
			<LandingHeader />
			<Box component="main">
				<HeroSection />
				<FactsStrip />
				<FeaturesSection />
				<HowItWorksSection />
				<AudienceSection />
				<PrinciplesSection />
				<CallToActionSection />
			</Box>
			<LandingFooter />
		</>
	);
}
