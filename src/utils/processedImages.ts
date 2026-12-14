import { getImage } from "astro:assets";
import images from "./allImages";

interface Photo {
	src: string;
	width: number;
	height: number;
}

export interface ProcessedImage {
	slug: string;
	date: Date | null;
	aliases: string[];
	original: Photo;
	display: Photo & { srcSet: string };
	thumbnail: { src: string; srcSet: string };
}

let processedImages: Promise<ProcessedImage[]> | undefined;

export function getProcessedImages(): Promise<ProcessedImage[]> {
	if (import.meta.env.DEV) return loadProcessedImages();
	processedImages ??= loadProcessedImages();
	return processedImages;
}

function loadProcessedImages(): Promise<ProcessedImage[]> {
	return Promise.all(
		images.map(async ({ metadata, slug, capturedAt, aliases }) => {
			// One transform family lets the download and display share the full-size WebP.
			// Reading dimensions directly from metadata would publish the private source.
			const image = await getImage({
				src: metadata,
				widths: [448, 640, 1280, 1920, 2560],
				quality: 80,
				format: "webp",
			});
			// Astro caps sorted candidates at the source width, including small originals.
			const thumbnails = image.srcSet.values.filter(({ transform }) => transform.width! <= 640);
			const display = image.srcSet.values.findLast(({ transform }) => transform.width! <= 1920)!;
			return {
				slug,
				date: capturedAt === null ? null : new Date(capturedAt),
				aliases,
				original: {
					src: image.src,
					width: image.attributes.width as number,
					height: image.attributes.height as number,
				},
				display: {
					src: display.url,
					width: display.transform.width!,
					height: display.transform.height!,
					srcSet: image.srcSet.attribute,
				},
				thumbnail: {
					src: thumbnails.at(-1)!.url,
					srcSet: thumbnails.map(({ url, descriptor }) => `${url} ${descriptor}`).join(", "),
				},
			};
		}),
	);
}
