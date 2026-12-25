import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import type { UserRole } from "../auth/types";

/** In-page sections the header links to. */
export const SECTION_IDS = {
	features: "features",
	howItWorks: "how-it-works",
	audiences: "who-its-for",
	principles: "principles",
} as const;

export const NAV_LINKS = [
	{ label: "Features", sectionId: SECTION_IDS.features },
	{ label: "How it works", sectionId: SECTION_IDS.howItWorks },
	{ label: "Who it's for", sectionId: SECTION_IDS.audiences },
	{ label: "Principles", sectionId: SECTION_IDS.principles },
] as const;

export type Feature = {
	title: string;
	description: string;
	icon: SvgIconComponent;
};

export const FEATURES: readonly Feature[] = [
	{
		title: "Resume intelligence",
		description:
			"PDF and DOCX resumes become structured profiles: skills, experience, education, job titles and dates, ready to compare.",
		icon: DescriptionOutlined,
	},
	{
		title: "Semantic matching",
		description:
			"Candidates are matched to a role by meaning, not exact keywords, so a Frontend Engineer is found for a UI Developer opening.",
		icon: AutoAwesomeOutlined,
	},
	{
		title: "Explainable scores",
		description:
			"Every ranking comes with sub-scores for skills, experience and education, so you can see why a candidate ranks where they do.",
		icon: InsightsOutlined,
	},
	{
		title: "ATS pipeline",
		description:
			"Move applicants from New to AI Screened, Shortlisted, Hired or Rejected, with counts for every stage at a glance.",
		icon: AccountTreeOutlined,
	},
];

export type Step = { title: string; description: string };

export const STEPS: readonly Step[] = [
	{
		title: "Post a role",
		description:
			"Describe the job, the skills it needs and the experience you expect. Publish it when it's ready.",
	},
	{
		title: "Candidates apply",
		description:
			"Candidates find the role on the job board and apply with the resume they choose.",
	},
	{
		title: "Review a ranked shortlist",
		description:
			"Compare applicants by explained scores, then move the best ones through your pipeline.",
	},
];

export const PIPELINE_STAGES = [
	"New",
	"AI Screened",
	"Shortlisted",
	"Hired",
] as const;

export type Audience = {
	role: UserRole;
	eyebrow: string;
	title: string;
	points: readonly string[];
	cta: string;
};

export const AUDIENCES: readonly Audience[] = [
	{
		role: "recruiter",
		eyebrow: "For recruiters",
		title: "Spend your time on the right candidates",
		points: [
			"Create, publish and close job postings",
			"See every applicant with the resume they sent",
			"Rank candidates with scores you can explain",
			"Track each person through your hiring stages",
		],
		cta: "Join as a recruiter",
	},
	{
		role: "candidate",
		eyebrow: "For candidates",
		title: "Be seen for what you can do",
		points: [
			"Search open roles and read the full details",
			"Keep up to five resumes and choose one per application",
			"Apply in a couple of clicks",
			"Follow the status of every application",
		],
		cta: "Join as a candidate",
	},
];

export type Principle = { title: string; description: string };

export const PRINCIPLES: readonly Principle[] = [
	{
		title: "People make the decision",
		description:
			"AI rankings support recruiters. The final hiring decision always stays with a person.",
	},
	{
		title: "No black boxes",
		description:
			"Scores are broken down into the factors behind them, so every ranking can be questioned.",
	},
	{
		title: "Resumes stay private",
		description:
			"Files are kept in private storage and shared only through short-lived links with the recruiter you applied to.",
	},
];
