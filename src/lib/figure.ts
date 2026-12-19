/*
 * The numbers that describe where the figure sits on the page and how the
 * camera is pointed at it.
 *
 * Kept apart from the components that use them because they are needed on both
 * sides of a split: the canvas has to set up its camera and draw its buttons
 * from these, while the figure itself, three.js and a three megabyte model are
 * a separate chunk that is only fetched once the model view is asked for.
 */

// Metres. The model is rescaled to this, so it also sets the scale of every
// distance derived from it.
export const HEIGHT = 1.8;

// The two whole-body captures, numbered by their position in the picker.
// Keep their original file IDs stable for remembered choices. Both exports
// face backwards, with a further 18 degree adjustment for the sweater.
export const FIGURES = [
  {
    id: "scan-02",
    label: "Model 1",
    versions: [
      // The capture as it came back, with no skeleton in it and so no poses
      // offered for it. Turned here, because it was captured back to the camera.
      {
        id: "scan-02",
        url: "/models/scan-02.glb",
        shift: 0,
        rise: 0,
        yaw: Math.PI,
        rigged: false,
      },
    ],
  },
  {
    id: "model3",
    label: "Model 2",
    versions: [
      {
        id: "model3",
        url: "/models/model3.glb",
        shift: 0,
        rise: 0,
        yaw: Math.PI - Math.PI / 10,
        rigged: false,
      },
    ],
  },
] as const;

export type Figure = (typeof FIGURES)[number];
export type FigureId = Figure["id"];
export type Version = Figure["versions"][number];
export type VersionId = Version["id"];

export const OPENING: VersionId = "scan-02";

const modelKey = "studio-model";

export function roomModel(): VersionId {
  try {
    const saved = localStorage.getItem(modelKey);
    return FIGURES.find(({ id }) => id === saved)?.id ?? OPENING;
  } catch {
    return OPENING;
  }
}

export function rememberModel(id: VersionId) {
  try {
    localStorage.setItem(modelKey, id);
  } catch {
    // The room still uses the selected model for this visit.
  }
}

export function versionOf(id: VersionId): Version {
  for (const figure of FIGURES) {
    const found = (figure.versions as readonly Version[]).find(
      (version) => version.id === id,
    );
    if (found) return found;
  }

  return FIGURES[0].versions[0];
}

export function figureOf(id: VersionId): Figure {
  return (
    FIGURES.find((figure) =>
      (figure.versions as readonly Version[]).some(
        (version) => version.id === id,
      ),
    ) ?? FIGURES[0]
  );
}

// Degrees, vertical.
export const FOV = 35;

/*
 * Metres. The furthest the camera may ever be pulled back from the figure.
 *
 * The nearest star sits 14 metres out (`src/components/starfield.tsx`), so this
 * is what keeps the field from being flown into: past it the stars nearest the
 * camera start to slide against the ones behind them and the sky stops reading
 * as a backdrop. It is a ceiling rather than the limit itself, which is worked
 * out from the framings the buttons can ask for and the shape of the frame; it
 * only binds when the frame is a good deal taller than it is wide, where the
 * widest pose has to stand a long way off to fit across it.
 */
export const HORIZON = 12;

// The camera sits above whatever it is looking at, angled very slightly down.
export const CAMERA_RISE = HEIGHT * 0.22;

// How much of the frame is left empty around the part being shown. 1 would
// crop to it exactly. Generous, because the frame is small and its buttons are
// not: a row of them stands across the top and the bottom at a fixed size, and
// at 1.3 the head of a figure that has drifted up its full height reached them.
const MARGIN = 1.45;

/*
 * The figure has a frame of its own on the page: a small rectangle beside the
 * introduction, taller than it is wide, which the canvas fills exactly. So it
 * stands in the middle of the canvas, and the camera only has to be far enough
 * back to fit it, with nothing to offset.
 *
 * ASPECT is that frame's width over its height. The frame is drawn from this
 * same number, so the camera's opening distance and the box it is opening in
 * cannot drift apart.
 */
export const ASPECT = 4 / 5;

/*
 * The three framings, as fractions of the figure's height measured from its
 * feet: the band of the body each one has to fit on screen, and how wide that
 * band is at its widest point. Proportions of a standing figure, not of this
 * particular mesh, so they survive the swap from one capture to the next: the
 * hips sit a little above half of a person's height, and the head is the top
 * eighth.
 */
export const VIEWS = [
  // Width here is what must not be cropped, which is not always the whole
  // silhouette: the full-body view has to hold the arms, but a torso shot that
  // loses the hands at the edges of a narrow frame is still a torso shot, and
  // insisting on the arm span there would pull the camera back far enough to
  // show the knees.
  { id: "full", label: "Full body", bottom: 0, top: 1, width: 0.44 },
  { id: "torso", label: "Torso", bottom: 0.52, top: 1, width: 0.32 },
  { id: "head", label: "Head", bottom: 0.85, top: 1, width: 0.16 },
] as const;

export type View = (typeof VIEWS)[number];
export type ViewId = View["id"];

// The framing the model view opens on: from the chest up, which is close
// enough to read the scan as a face rather than a silhouette.
export const OPENING_VIEW: ViewId = "torso";

// The view a button names, falling back to the first for the same reason
// versionOf does.
export function viewOf(id: ViewId): View {
  return VIEWS.find((view) => view.id === id) ?? VIEWS[0];
}

/*
 * Where the camera has to be to fit one of those bands. The vertical field of
 * view is fixed, so the distance that fits the band's height is fixed too; the
 * distance that fits its width depends on the shape of the space the figure is
 * given. Taking the larger of the two is what keeps a head from being cropped
 * down the sides in a narrow frame, where fitting the height alone is not
 * enough.
 *
 * span is how wide the figure is being made by whatever it is doing, in the same
 * units as a view's own width, and is taken instead of it when it is the larger.
 * A view's width describes a figure standing still, so a pose that reaches wider
 * than that, which is a T pose and nothing else so far, would otherwise be
 * framed by a number that was never about it.
 */
export function framing(view: View, aspect: number, span = 0) {
  const halfFov = Math.tan((FOV * Math.PI) / 360);
  const height = (view.top - view.bottom) * HEIGHT * MARGIN;
  const width = Math.max(view.width, span) * HEIGHT * MARGIN;

  return {
    focus: ((view.top + view.bottom) / 2) * HEIGHT,
    distance: Math.max(
      height / 2 / halfFov,
      width / 2 / (halfFov * aspect),
    ),
  };
}

/**
 * The framing the canvas opens on, before it has measured itself, and how far
 * the camera is tilted down at it.
 *
 * That is OPENING_VIEW, and the controls are handed the same one as their first
 * view, so they find the camera already where they would have eased it to.
 *
 * The aspect is the one the frame is drawn at. It only has to be close enough
 * not to be seen jumping: the first frame after mount corrects it against the
 * canvas's real size. At this shape it is the height that decides the distance
 * anyway, so the two agree exactly.
 *
 * The pitch has to be handed to the camera rather than left to it. Given no
 * rotation, the canvas points a new camera at the origin, which out here is the
 * point between the figure's feet, and the controls then aim it at the middle of
 * the figure the moment they load: a several degree pitch that swings the whole
 * sky with it, arriving a second into the page. Opening at the angle the
 * controls are going to hold means there is nothing to correct.
 */
export function opening(aspect = ASPECT) {
  const fit = framing(viewOf(OPENING_VIEW), aspect);

  return {
    focus: fit.focus,
    distance: fit.distance,
    pitch: -Math.atan2(CAMERA_RISE, fit.distance),
  };
}
