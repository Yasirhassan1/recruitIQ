import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import type { Photo } from "../media/photos";

type PhotoImageProps = {
	photo: Photo;
	sizes: string;
	sx?: SxProps<Theme>;
};

/** A licensed photo, lazily loaded, filling its box. */
export function PhotoImage({ photo, sizes, sx }: PhotoImageProps) {
	return (
		<Box
			component="img"
			src={photo.src}
			srcSet={photo.srcSet}
			sizes={sizes}
			alt={photo.alt}
			width={photo.width}
			height={photo.height}
			loading="lazy"
			decoding="async"
			sx={[
				{ display: "block", width: "100%", height: "100%", objectFit: "cover" },
				...(Array.isArray(sx) ? sx : [sx]),
			]}
		/>
	);
}
