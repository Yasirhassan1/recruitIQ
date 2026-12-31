import Box from "@mui/material/Box";
import {
	SCREENS,
	type ScreenName,
	screenFileUrl,
	screenSrcSet,
} from "../media/screens";
import { useResolvedColorMode } from "../media/useResolvedColorMode";

type ScreenImageProps = {
	name: ScreenName;
	alt: string;
	/** The `sizes` attribute: how wide the image shows at each breakpoint. */
	sizes: string;
	/** Only for the hero image, which is likely the largest paint. */
	priority?: boolean;
	/** Shows only part of a tall screen, at this width / height ratio. */
	cropRatio?: number;
	/** Which part of a cropped screen shows, as a CSS object-position. */
	cropPosition?: string;
};

/** A screenshot of the app in the colour mode the page is shown in. */
export function ScreenImage({
	name,
	alt,
	sizes,
	priority = false,
	cropRatio,
	cropPosition = "top",
}: ScreenImageProps) {
	const mode = useResolvedColorMode();
	const screen = SCREENS[name];
	const largest = screen.widths[screen.widths.length - 1] ?? screen.width;
	return (
		<Box
			component="img"
			src={screenFileUrl(name, mode, largest)}
			srcSet={screenSrcSet(name, mode)}
			sizes={sizes}
			alt={alt}
			width={screen.width}
			height={screen.height}
			decoding="async"
			{...(priority
				? { fetchPriority: "high" as const }
				: { loading: "lazy" as const })}
			sx={{
				display: "block",
				width: "100%",
				height: "auto",
				...(cropRatio && {
					aspectRatio: String(cropRatio),
					objectFit: "cover",
					objectPosition: cropPosition,
				}),
			}}
		/>
	);
}
