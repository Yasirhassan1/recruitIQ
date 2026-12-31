// Photos from Unsplash, used under the Unsplash License; see
// ../assets/photos/CREDITS.md for each photographer.
import candidateLaptop720 from "../assets/photos/candidate-laptop-720.webp";
import candidateLaptop1280 from "../assets/photos/candidate-laptop-1280.webp";
import recruiterInterview720 from "../assets/photos/recruiter-interview-720.webp";
import recruiterInterview1280 from "../assets/photos/recruiter-interview-1280.webp";
import teamDiscussion720 from "../assets/photos/team-discussion-720.webp";
import teamDiscussion1280 from "../assets/photos/team-discussion-1280.webp";

export type Photo = {
	src: string;
	srcSet: string;
	alt: string;
	/** Every photo is cropped to 3:2. */
	width: number;
	height: number;
};

function photo(small: string, large: string, alt: string): Photo {
	return {
		src: large,
		srcSet: `${small} 720w, ${large} 1280w`,
		alt,
		width: 1280,
		height: 853,
	};
}

export const PHOTOS = {
	recruiter: photo(
		recruiterInterview720,
		recruiterInterview1280,
		"A recruiter taking notes while she interviews a candidate across a desk.",
	),
	candidate: photo(
		candidateLaptop720,
		candidateLaptop1280,
		"A smiling candidate working on her laptop by a bright office window.",
	),
	team: photo(
		teamDiscussion720,
		teamDiscussion1280,
		"Two colleagues talking through notes at a meeting table.",
	),
} as const;
