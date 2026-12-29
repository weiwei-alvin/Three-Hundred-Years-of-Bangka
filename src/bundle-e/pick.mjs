/**
 * Screen-space picking tolerances matching `index.html` `identify()` (L1265, L1269).
 */
export const GEAR_PICK_TOLERANCE = Object.freeze({
  badgeMousePx: 18,
  badgeTouchPx: 28,
  badgeDepthBias: 0.4,
  ringDepthBias: 0.24,
});

/**
 * Resolve a pointer/tap hit for riverbank gear while strictly enforcing BK-12 AC#2:
 * - Clicking through an open hole in `act1-fishing-net` (where the ray passes
 *   between discrete twine strands onto ground, water, or sky) MUST return `null`
 *   and NEVER snap across holes to the fishing net or an adjacent prop.
 * - Clicking the empty gap between `fishing-net`, `clay-pot`, and `carrying-pole`
 *   MUST return `null`.
 * - Clicking a closer solid occluder or non-interactive background mesh MUST
 *   block behind-wall props, badges, and rings (no wall-hack misfires).
 * - Mirrors `index.html` `identify()` (L1256-1271) priority:
 *   1. Unoccluded `badgeHit` within screen tolerance (`28 px` touch / `18 px` mouse)
 *   2. Unoccluded `ringHit` (`distance < near + 0.24`)
 *   3. Frontmost opaque mesh intersection ONLY (`intersections[0]`), provided
 *      `userData.item` is set and `userData.interactive !== false`.
 *
 * @param {readonly Array<{ distance: number, object?: { userData?: { item?: any, interactive?: boolean, ignorePick?: boolean } } }>} intersections
 *   Raycaster hits sorted ascending by `distance` (frontmost first), including ground/occluders.
 * @param {{ item: any, distance: number, screenDistPx?: number, touch?: boolean, interactive?: boolean } | null} [badgeHit=null]
 *   Closest candidate badge within viewport projection, or `null`.
 * @param {{ item: any, distance: number, interactive?: boolean } | null} [ringHit=null]
 *   Closest visible ground ring intersection, or `null`.
 * @returns {any | null} Matched interactive item object, or `null` on gap/hole/occlusion.
 */
export function pickGearHit(intersections, badgeHit = null, ringHit = null) {
  const sorted = Array.isArray(intersections)
    ? intersections
        .filter((h) => h && Number.isFinite(h.distance) && !h.object?.userData?.ignorePick)
        .sort((a, b) => a.distance - b.distance)
    : [];

  const firstHit = sorted[0] ?? null;
  const near = firstHit ? firstHit.distance : Infinity;
  const firstUserData = firstHit?.object?.userData;
  const firstInteractive = firstUserData?.interactive !== false;
  const firstItem = firstInteractive ? (firstUserData?.item ?? null) : null;

  // 1. Badge priority (strictly bounded by screen pixel radius & depth occlusion)
  if (badgeHit && badgeHit.item && badgeHit.interactive !== false) {
    const maxPx = badgeHit.touch
      ? GEAR_PICK_TOLERANCE.badgeTouchPx
      : GEAR_PICK_TOLERANCE.badgeMousePx;
    const withinRadius =
      badgeHit.screenDistPx === undefined || badgeHit.screenDistPx < maxPx;
    const sameAsFrontHit =
      firstItem != null &&
      (firstItem === badgeHit.item ||
        (firstItem.id != null && firstItem.id === badgeHit.item.id));
    const unoccluded =
      badgeHit.distance < near + GEAR_PICK_TOLERANCE.badgeDepthBias ||
      sameAsFrontHit;
    if (withinRadius && unoccluded) {
      return badgeHit.item;
    }
  }

  // 2. Ground ring priority (strictly bounded by depth occlusion)
  if (ringHit && ringHit.item && ringHit.interactive !== false) {
    if (ringHit.distance < near + GEAR_PICK_TOLERANCE.ringDepthBias) {
      return ringHit.item;
    }
  }

  // 3. Frontmost geometry hit ONLY — never fall through ground/empty gaps/holes!
  return firstItem;
}
