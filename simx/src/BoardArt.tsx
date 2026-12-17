import boardArtUrl from "./assets/unbdev-board-front-v4.svg"
import { VIEWBOX } from "./layout"

/**
 * Draws the UNB Dev Board front artwork inside the simulator scene.
 *
 * The artwork is the supplied V4 front render: an SVG wrapper around a cropped
 * raster board image. It is loaded through an `<image>` element rather than
 * inlined, so the interaction script embedded in the wrapper cannot run; the
 * panel owns every live interaction. The scene dimensions and the overlay
 * calibration in `layout.ts` come from the coordinate layer embedded in the
 * same file, which keeps the BLiXel, motor, matrix and button overlays aligned
 * with the artwork.
 */
export function BoardArt({ onError }: { onError?: () => void }) {
    return (
        <g id="board-art" className="board-art">
            <image
                href={boardArtUrl}
                x={0}
                y={0}
                width={VIEWBOX.width}
                height={VIEWBOX.height}
                preserveAspectRatio="xMidYMid meet"
                onError={onError}
            />
        </g>
    )
}
