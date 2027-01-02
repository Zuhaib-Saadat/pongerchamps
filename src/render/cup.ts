// The trophy of the National Champion. It is only built for somebody who swings it.
import * as THREE from 'three';
import { ball, merge, paint, ring, tube, turned, vinyl } from './shape.ts';

const GOLD = '#ffc53a',
  DEEP = '#e39a1c';
/** It stands on y = 0 with its foot; the hand holds it a little above that. */
export const HELD = 0.06;
export function cup(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    merge([
      paint(tube(0.062, 0.07, 0.045, 20), '#3a2a4e', [0, 0.0225, 0]),
      paint(
        turned(
          [
            [0.05, 0.045],
            [0.022, 0.07],
            [0.018, 0.1],
            [0.036, 0.125],
            [0.088, 0.18],
            [0.104, 0.25],
            [0.108, 0.3],
            [0.092, 0.298],
            [0.084, 0.24],
            [0.001, 0.17],
          ],
          24,
          26,
        ),
        GOLD,
      ),
      ...[-1, 1].map(s =>
        paint(ring(0.05, 0.011, Math.PI * 1.15, 16), DEEP, [s * 0.1, 0.225, 0], [1, 1.15, 1], [0, 0, s > 0 ? -1.85 : 1.3]),
      ),
      paint(ball(0.03, 12, 8), '#fff3c4', [0, 0.235, -0.097], [1, 1, 0.4]),
      paint(ball(0.03, 12, 8), '#fff3c4', [0, 0.235, 0.097], [1, 1, 0.4]),
    ]),
    vinyl({ roughness: 0.3, metalness: 0.35 }),
  );
  mesh.castShadow = true;
  return mesh;
}
