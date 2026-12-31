import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import PersonOutlineOutlined from "@mui/icons-material/PersonOutlineOutlined";
import type { UserRole } from "../auth/types";
import type { Photo } from "./media/photos";
import { PHOTOS } from "./media/photos";
import type { ScreenName } from "./media/screens";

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
	/** A short name for the feature, shown above the heading. */
	label: string;
	title: string;
	description: string;
	points: readonly string[];
	icon: SvgIconComponent;
	screen: ScreenName;
	/** What the screenshot shows, for people who can't see it. */
	alt: string;
	/** Shows only part of a tall screenshot, at this width / height. */
	cropRatio?: number;
	/** Which part, as a CSS object-position; the top by default. */
	cropPosition?: string;
};

export const FEATURES: readonly Feature[] = [
	{
		label: "Resume intelligence",
		title: "Every resume becomes a structured profile",
		description:
			"PDF and DOCX resumes are read the moment they arrive. Skills, roles, employers, dates and degrees come out as a profile you can compare.",
		points: [
			"Skills recognised across different wordings",
			"Years of experience counted without double counting",
			"Highest degree and institution picked out",
		],
		icon: DescriptionOutlined,
		screen: "resume",
		alt: "Example: the profile RecruitIQ extracted from a resume, listing skills, a job with its dates, and a master's degree.",
	},
	{
		label: "Semantic matching",
		title: "A shortlist ranked by meaning, not keywords",
		description:
			"Candidates are matched to the role by what their experience means, so a UI Developer is found for a Frontend Engineer opening.",
		points: [
			"Sort any job's applicants by best match",
			"Search by name or email, filter by stage",
			"Download the resume each person sent",
		],
		icon: AutoAwesomeOutlined,
		screen: "applicants",
		alt: "Example: the applicants for a Senior Frontend Engineer role, sorted by best match, each with a match score and a pipeline stage.",
	},
	{
		label: "Explainable scores",
		title: "See exactly why a candidate ranks where they do",
		description:
			"Every score breaks down into skills, experience, education and profile relevance, with the weight each one carries. Nothing is hidden.",
		points: [
			"Matched and missing skills, side by side",
			"Experience and education against what the job asks",
			"Contact details next to the evidence",
		],
		icon: InsightsOutlined,
		screen: "match",
		alt: "Example: a candidate's 91 overall match, explained by skills 80, experience 100, education 100 and profile relevance 98, with matched and missing skills.",
		// The breakdown and skills; the hero already shows the top of this panel.
		cropRatio: 600 / 800,
		cropPosition: "center 72%",
	},
	{
		label: "ATS pipeline",
		title: "Move every applicant through one clear pipeline",
		description:
			"Drag applicants from New to AI Screened, Shortlisted, Hired or Rejected. Counts for every stage stay in view.",
		points: [
			"A board and a list view of the same pipeline",
			"Screening moves new applicants on automatically",
			"Every decision stays with your team",
		],
		icon: AccountTreeOutlined,
		screen: "board",
		alt: "Example: a hiring board with columns for New, AI Screened, Shortlisted, Rejected and Hired, each holding applicant cards with match scores.",
	},
	{
		label: "Candidate portal",
		title: "Candidates always know where they stand",
		description:
			"Candidates keep their profile and resumes in one place, apply in a couple of clicks and follow every application.",
		points: [
			"Up to five resumes, choose one per application",
			"A profile with contact details and links",
			"A clear status for every application",
		],
		icon: PersonOutlineOutlined,
		screen: "candidateDashboard",
		alt: "Example: a candidate's dashboard with application counts, a shortlisted application, their profile, resumes and the newest jobs.",
	},
];

export type Fact = { value: string; label: string };

/** Plain facts about the product; no invented customers or results. */
export const FACTS: readonly Fact[] = [
	{ value: "PDF + DOCX", label: "Resumes read automatically" },
	{ value: "4", label: "Explained parts behind every score" },
	{ value: "5", label: "Stages from New to Hired" },
	{ value: "1", label: "Decision maker: always a person" },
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
	photo: Photo;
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
		photo: PHOTOS.recruiter,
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
		photo: PHOTOS.candidate,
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
