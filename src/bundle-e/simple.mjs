import {SHELTER_SPECS, BACKGROUND_SHELTERS} from './shelters-module.mjs';
import {transformLocalCollisionBoxes, isPointBlockedByBoxes} from './shared.mjs';

export const shelters = [...Object.values(SHELTER_SPECS), ...BACKGROUND_SHELTERS];
const walls = Object.values(SHELTER_SPECS).flatMap(spec =>
  transformLocalCollisionBoxes(spec.collisionBoxes, spec.placement));

export function blocked(x,z) {
  // The workbench starts at x=1.74. Preserve the full ±1.60 m walkable
  // centre line while keeping the normal shoulder clearance at walls/posts.
  return walls.some(box => isPointBlockedByBoxes(x,z,[box],box.id==='side-workbench' ? .139 : .26));
}

export {pickGearHit} from './pick.mjs';

export {shelterFinish,plasterGrain} from './architecture.mjs';
