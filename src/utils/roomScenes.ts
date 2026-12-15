import {
  BATHROOM_SCENE_IMAGE,
  BEDROOM_SCENE_IMAGE,
  HALL_SCENE_IMAGE,
  HERO_SHOWROOM_IMAGE,
  KITCHEN_SCENE_IMAGE,
  OFFICE_SCENE_IMAGE,
  SHOWROOM_SCENE_IMAGE,
  STAIRCASE_SCENE_IMAGE,
} from '../data/seedData';
import { PreviewEnvironment, PreviewSurface } from '../types/granite';

export type QuadPoints = [
  [number, number], // top-left
  [number, number], // top-right
  [number, number], // bottom-right
  [number, number]  // bottom-left
];

export interface ForegroundObjectRule {
  /** Bounding polygon in normalized 0..1 coordinates where foreground object sits */
  polygon: [number, number][];
  /** Optional color/luminance filter so only the foreground object pixels (e.g. white tub, dark faucet, wood ladder) are preserved while wall pixels behind it still receive granite! */
  mode: 'solid' | 'bright-object' | 'dark-or-warm-object';
  threshold?: number;
}

export interface SurfaceMaskRegion {
  /** Clip polygons defining visible areas of the surface */
  polygons: [number, number][][];
  /** Foreground objects that sit IN FRONT of the stone surface */
  foregroundRules?: ForegroundObjectRule[];
  /** True 4-corner perspective quad [TL, TR, BR, BL] */
  perspectiveQuad: QuadPoints;
  /** Optional second quad for waterfall front / vertical return faces */
  secondaryFace?: {
    polygon: [number, number][];
    perspectiveQuad: QuadPoints;
    bevelEdge?: [[number, number], [number, number]];
    cornerShadow?: [[number, number], [number, number]];
    repeats?: [number, number];
  };
  orientation: 'horizontal' | 'vertical';
  defaultRepeats: [number, number];
}

export interface RoomSceneConfig {
  environment: PreviewEnvironment;
  label: string;
  subtitle: string;
  imageUrl: string;
  defaultSurface: PreviewSurface;
  supportedSurfaces: PreviewSurface[];
  masks: Partial<Record<PreviewSurface, SurfaceMaskRegion>>;
}

export const ROOM_SCENES: Record<PreviewEnvironment, RoomSceneConfig> = {
  'Living Room': {
    environment: 'Living Room',
    label: 'Living Room',
    subtitle: 'Sunlit glass living hall & console',
    imageUrl: HERO_SHOWROOM_IMAGE,
    defaultSurface: 'Floor',
    supportedSurfaces: ['Floor', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Floor: {
        polygons: [
          [
            [0.04, 1.0],
            [0.32, 0.635],
            [0.38, 0.635],
            [0.38, 0.60],
            [0.65, 0.60],
            [0.675, 0.64],
            [0.68, 0.745],
            [0.825, 0.855],
            [0.97, 0.885],
            [0.97, 1.0],
          ],
        ],
        perspectiveQuad: [
          [0.24, 0.635],
          [0.76, 0.635],
          [1.06, 1.0],
          [0.06, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 4],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.745, 0.0],
            [1.0, 0.0],
            [1.0, 0.66],
            [0.745, 0.63],
          ],
        ],
        foregroundRules: [
          {
            // Framed wall artwork & console vase
            polygon: [
              [0.77, 0.07],
              [0.94, 0.04],
              [0.94, 0.45],
              [0.77, 0.45],
            ],
            mode: 'solid',
          },
        ],
        perspectiveQuad: [
          [0.745, 0.0],
          [1.02, -0.05],
          [1.02, 0.68],
          [0.745, 0.63],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  Hall: {
    environment: 'Hall',
    label: 'Grand Hall',
    subtitle: 'Double-height foyer & wide open floor',
    imageUrl: HALL_SCENE_IMAGE,
    defaultSurface: 'Floor',
    supportedSurfaces: ['Floor', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Floor: {
        polygons: [
          [
            [0.0, 0.74],
            [0.125, 0.72],
            [0.31, 0.65],
            [0.37, 0.615],
            [0.66, 0.615],
            [1.0, 0.835],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep center hall woven rug intact on top of granite floor
            polygon: [
              [0.47, 0.652],
              [0.668, 0.652],
              [0.672, 0.718],
              [0.468, 0.718],
            ],
            mode: 'solid',
          },
          {
            // Keep wooden console bench legs in front of floor granite
            polygon: [
              [0.122, 0.57],
              [0.32, 0.57],
              [0.32, 0.812],
              [0.122, 0.812],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.28, 0.615],
          [0.72, 0.615],
          [1.15, 1.0],
          [-0.15, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [4, 5],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.0, 0.0],
            [0.312, 0.16],
            [0.312, 0.64],
            [0.0, 0.735],
          ],
        ],
        foregroundRules: [
          {
            // Keep framed painting & wooden console + ceramic lamp/vase in front of wall
            polygon: [
              [0.11, 0.30],
              [0.31, 0.32],
              [0.31, 0.72],
              [0.11, 0.73],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.0, 0.0],
          [0.315, 0.16],
          [0.315, 0.64],
          [0.0, 0.74],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  Bedroom: {
    environment: 'Bedroom',
    label: 'Master Bedroom',
    subtitle: 'Serene suite with open foreground floor',
    imageUrl: BEDROOM_SCENE_IMAGE,
    defaultSurface: 'Floor',
    supportedSurfaces: ['Floor', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Floor: {
        polygons: [
          [
            [0.0, 0.72],
            [0.24, 0.64],
            [0.34, 0.64],
            [0.315, 0.735],
            [0.935, 0.766],
            [0.79, 0.635],
            [1.0, 0.70],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep right-hand upholstered bench legs & seat intact
            polygon: [
              [0.91, 0.56],
              [1.0, 0.56],
              [1.0, 0.71],
              [0.91, 0.71],
            ],
            mode: 'solid',
          },
        ],
        perspectiveQuad: [
          [0.2, 0.635],
          [0.84, 0.635],
          [1.14, 1.0],
          [-0.12, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [4, 4],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.85, 0.05],
            [1.0, 0.0],
            [1.0, 0.70],
            [0.85, 0.63],
          ],
        ],
        perspectiveQuad: [
          [0.85, 0.05],
          [1.02, 0.0],
          [1.02, 0.70],
          [0.85, 0.63],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  Kitchen: {
    environment: 'Kitchen',
    label: 'Kitchen',
    subtitle: 'Island countertop, backsplash & floor',
    imageUrl: KITCHEN_SCENE_IMAGE,
    defaultSurface: 'Kitchen Countertop',
    supportedSurfaces: ['Kitchen Countertop', 'Floor', 'Kitchen Wall', 'Customizable Surfaces'],
    masks: {
      'Kitchen Countertop': {
        // Horizontal island top slab
        polygons: [
          [
            [0.445, 0.566],
            [0.642, 0.566],
            [0.675, 0.708],
            [0.354, 0.708],
          ],
        ],
        // Waterfall front slab face rendered separately in vertical perspective with a crisp bevel edge
        secondaryFace: {
          polygon: [
            [0.354, 0.708],
            [0.675, 0.708],
            [0.675, 1.0],
            [0.354, 1.0],
          ],
          perspectiveQuad: [
            [0.354, 0.708],
            [0.675, 0.708],
            [0.675, 1.0],
            [0.354, 1.0],
          ],
          bevelEdge: [
            [0.354, 0.708],
            [0.675, 0.708],
          ],
          repeats: [2, 2],
        },
        foregroundRules: [
          {
            // Keep recessed sink basin intact inside countertop
            polygon: [
              [0.535, 0.625],
              [0.605, 0.625],
              [0.634, 0.685],
              [0.538, 0.685],
            ],
            mode: 'solid',
          },
          {
            // Brass gooseneck faucet
            polygon: [
              [0.515, 0.520],
              [0.568, 0.520],
              [0.568, 0.652],
              [0.515, 0.652],
            ],
            mode: 'dark-or-warm-object',
          },
          {
            // Folded linen cloth hanging over front waterfall edge
            polygon: [
              [0.556, 0.674],
              [0.638, 0.674],
              [0.642, 0.798],
              [0.558, 0.798],
            ],
            mode: 'solid',
          },
          {
            // Ceramic bowls, fresh herbs & olive oil bottles on island
            polygon: [
              [0.398, 0.540],
              [0.522, 0.540],
              [0.522, 0.665],
              [0.398, 0.665],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.445, 0.566],
          [0.642, 0.566],
          [0.675, 0.708],
          [0.354, 0.708],
        ],
        orientation: 'horizontal',
        defaultRepeats: [2, 2],
      },
      Floor: {
        polygons: [
          [
            [0.0, 0.675],
            [0.355, 0.675],
            [0.355, 1.0],
            [0.0, 1.0],
          ],
          [
            [0.68, 0.69],
            [1.0, 0.69],
            [1.0, 1.0],
            [0.68, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Bar stools on left of island
            polygon: [
              [0.31, 0.64],
              [0.36, 0.64],
              [0.36, 0.94],
              [0.31, 0.94],
            ],
            mode: 'dark-or-warm-object',
          },
          {
            // Right woven rug under armchair
            polygon: [
              [0.735, 0.76],
              [0.995, 0.76],
              [0.995, 0.94],
              [0.735, 0.94],
            ],
            mode: 'solid',
          },
        ],
        perspectiveQuad: [
          [0.08, 0.67],
          [0.92, 0.67],
          [1.12, 1.0],
          [-0.12, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [4, 4],
      },
      'Kitchen Wall': {
        polygons: [
          [
            [0.452, 0.39],
            [0.582, 0.39],
            [0.582, 0.53],
            [0.452, 0.53],
          ],
          [
            [0.83, 0.14],
            [1.0, 0.08],
            [1.0, 0.68],
            [0.83, 0.64],
          ],
        ],
        perspectiveQuad: [
          [0.45, 0.10],
          [1.0, 0.08],
          [1.0, 0.68],
          [0.45, 0.62],
        ],
        orientation: 'vertical',
        defaultRepeats: [3, 2],
      },
    },
  },
  Bathroom: {
    environment: 'Bathroom',
    label: 'Spa Bathroom',
    subtitle: 'Freestanding tub, floating vanity & shower',
    imageUrl: BATHROOM_SCENE_IMAGE,
    defaultSurface: 'Bathroom Floor',
    supportedSurfaces: ['Bathroom Floor', 'Bathroom Wall', 'Floor', 'Customizable Surfaces'],
    masks: {
      'Bathroom Floor': {
        polygons: [
          [
            [0.0, 0.870],
            [0.203, 0.720],
            [0.292, 0.715],
            [0.398, 0.688],
            [0.614, 0.688],
            [0.728, 0.705],
            [0.935, 0.915],
            [0.935, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep woven bathmat crisp
            polygon: [
              [0.742, 0.822],
              [0.875, 0.822],
              [0.922, 0.922],
              [0.745, 0.922],
            ],
            mode: 'solid',
          },
          {
            // Keep foreground bench & blanket crisp
            polygon: [
              [0.185, 0.922],
              [0.775, 0.922],
              [0.805, 1.0],
              [0.175, 1.0],
            ],
            mode: 'solid',
          },
          {
            // Keep white freestanding tub cleanly on top of floor stone
            polygon: [
              [0.088, 0.678],
              [0.135, 0.658],
              [0.215, 0.633],
              [0.292, 0.622],
              [0.292, 0.700],
              [0.275, 0.768],
              [0.238, 0.822],
              [0.172, 0.846],
              [0.118, 0.832],
              [0.094, 0.755],
            ],
            mode: 'solid',
          },
          {
            // Keep wooden ladder rails on far left
            polygon: [
              [0.020, 0.80],
              [0.068, 0.80],
              [0.068, 0.97],
              [0.020, 0.97],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.22, 0.688],
          [0.76, 0.688],
          [1.06, 1.0],
          [-0.06, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 4],
      },
      Floor: {
        polygons: [
          [
            [0.0, 0.870],
            [0.203, 0.720],
            [0.292, 0.715],
            [0.398, 0.688],
            [0.614, 0.688],
            [0.728, 0.705],
            [0.935, 0.915],
            [0.935, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            polygon: [
              [0.742, 0.822],
              [0.875, 0.822],
              [0.922, 0.922],
              [0.745, 0.922],
            ],
            mode: 'solid',
          },
          {
            polygon: [
              [0.185, 0.922],
              [0.775, 0.922],
              [0.805, 1.0],
              [0.175, 1.0],
            ],
            mode: 'solid',
          },
          {
            polygon: [
              [0.088, 0.678],
              [0.135, 0.658],
              [0.215, 0.633],
              [0.292, 0.622],
              [0.292, 0.700],
              [0.275, 0.768],
              [0.238, 0.822],
              [0.172, 0.846],
              [0.118, 0.832],
              [0.094, 0.755],
            ],
            mode: 'solid',
          },
          {
            polygon: [
              [0.020, 0.80],
              [0.068, 0.80],
              [0.068, 0.97],
              [0.020, 0.97],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.22, 0.688],
          [0.76, 0.688],
          [1.06, 1.0],
          [-0.06, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 4],
      },
      'Bathroom Wall': {
        // Left travertine window wall strictly below ceiling soffit, meeting the back alcove wall at x=0.203
        polygons: [
          [
            [0.0, 0.0],
            [0.058, 0.0],
            [0.203, 0.145],
            [0.203, 0.720],
            [0.0, 0.870],
          ],
        ],
        secondaryFace: {
          // Back alcove wall behind freestanding tub
          polygon: [
            [0.203, 0.145],
            [0.292, 0.145],
            [0.292, 0.715],
            [0.203, 0.720],
          ],
          perspectiveQuad: [
            [0.203, 0.145],
            [0.292, 0.145],
            [0.292, 0.715],
            [0.203, 0.720],
          ],
          cornerShadow: [
            [0.203, 0.145],
            [0.203, 0.720],
          ],
          repeats: [1, 3],
        },
        foregroundRules: [
          {
            // Keep black-framed window & outdoor foliage 100% intact
            polygon: [
              [0.056, 0.165],
              [0.168, 0.232],
              [0.168, 0.542],
              [0.056, 0.552],
            ],
            mode: 'solid',
          },
          {
            // Keep white freestanding tub completely in front of both wall planes
            polygon: [
              [0.088, 0.678],
              [0.135, 0.658],
              [0.215, 0.633],
              [0.292, 0.622],
              [0.292, 0.700],
              [0.275, 0.768],
              [0.238, 0.822],
              [0.172, 0.846],
              [0.118, 0.832],
              [0.094, 0.755],
            ],
            mode: 'solid',
          },
          {
            // Keep matte black freestanding tub faucet intact
            polygon: [
              [0.115, 0.540],
              [0.170, 0.540],
              [0.170, 0.675],
              [0.115, 0.675],
            ],
            mode: 'dark-or-warm-object',
          },
          {
            // Keep grey hanging towel on left ladder in front of wall
            polygon: [
              [0.0, 0.505],
              [0.048, 0.505],
              [0.052, 0.815],
              [0.0, 0.815],
            ],
            mode: 'solid',
          },
          {
            // Keep wooden towel ladder rails on far left in front of wall
            polygon: [
              [0.008, 0.325],
              [0.045, 0.325],
              [0.068, 0.96],
              [0.032, 0.96],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.0, 0.0],
          [0.203, 0.145],
          [0.203, 0.720],
          [0.0, 0.870],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  Staircase: {
    environment: 'Staircase',
    label: 'Staircase',
    subtitle: 'Architectural treads, risers & landing',
    imageUrl: STAIRCASE_SCENE_IMAGE,
    defaultSurface: 'Staircase',
    supportedSurfaces: ['Staircase', 'Floor', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Staircase: {
        polygons: [
          [
            [0.36, 0.27],
            [0.44, 0.27],
            [0.64, 0.60],
            [0.94, 0.76],
            [0.94, 0.87],
            [0.70, 0.94],
            [0.54, 0.73],
            [0.36, 0.36],
          ],
          [
            [0.0, 0.90],
            [0.66, 0.87],
            [0.70, 0.94],
            [0.68, 1.0],
            [0.0, 1.0],
          ],
        ],
        perspectiveQuad: [
          [0.34, 0.27],
          [0.62, 0.27],
          [0.96, 1.0],
          [-0.04, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 5],
      },
      Floor: {
        polygons: [
          [
            [0.0, 0.76],
            [0.50, 0.76],
            [0.70, 0.94],
            [0.68, 1.0],
            [0.0, 1.0],
          ],
        ],
        perspectiveQuad: [
          [0.04, 0.76],
          [0.56, 0.76],
          [0.72, 1.0],
          [-0.08, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 3],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.44, 0.0],
            [0.64, 0.0],
            [0.64, 0.58],
            [0.44, 0.36],
          ],
        ],
        perspectiveQuad: [
          [0.44, 0.0],
          [0.64, 0.0],
          [0.64, 0.58],
          [0.44, 0.36],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  Office: {
    environment: 'Office',
    label: 'Executive Office',
    subtitle: 'Glass curtain suite & acoustic timber wall',
    imageUrl: OFFICE_SCENE_IMAGE,
    defaultSurface: 'Floor',
    supportedSurfaces: ['Floor', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Floor: {
        polygons: [
          [
            [0.0, 0.71],
            [0.37, 0.54],
            [0.56, 0.54],
            [0.56, 0.68],
            [0.74, 0.72],
            [1.0, 0.78],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep executive chair & dark desk legs intact above granite floor
            polygon: [
              [0.555, 0.545],
              [0.795, 0.545],
              [0.795, 0.785],
              [0.555, 0.785],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.24, 0.54],
          [0.72, 0.54],
          [1.14, 1.0],
          [-0.14, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [4, 5],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.65, 0.0],
            [1.0, 0.0],
            [1.0, 0.77],
            [0.65, 0.58],
          ],
        ],
        perspectiveQuad: [
          [0.65, 0.0],
          [1.0, -0.04],
          [1.0, 0.77],
          [0.65, 0.58],
        ],
        orientation: 'vertical',
        defaultRepeats: [3, 3],
      },
    },
  },
  'Commercial Shop': {
    environment: 'Commercial Shop',
    label: 'Commercial Shop',
    subtitle: 'Retail boutique & reception counter',
    imageUrl: SHOWROOM_SCENE_IMAGE,
    defaultSurface: 'Floor',
    supportedSurfaces: ['Floor', 'Kitchen Countertop', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Floor: {
        polygons: [
          [
            [0.0, 0.72],
            [0.36, 0.65],
            [0.44, 0.73],
            [0.58, 0.73],
            [0.62, 0.66],
            [0.83, 0.68],
            [1.0, 0.76],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep entrance black doormat intact
            polygon: [
              [0.825, 0.665],
              [1.0, 0.69],
              [1.0, 0.765],
              [0.825, 0.705],
            ],
            mode: 'solid',
          },
        ],
        perspectiveQuad: [
          [0.24, 0.65],
          [0.82, 0.65],
          [1.15, 1.0],
          [-0.15, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [4, 4],
      },
      'Kitchen Countertop': {
        polygons: [
          [
            [0.44, 0.55],
            [0.58, 0.55],
            [0.58, 0.73],
            [0.44, 0.73],
          ],
        ],
        foregroundRules: [
          {
            // Keep person standing at reception counter intact
            polygon: [
              [0.535, 0.49],
              [0.585, 0.49],
              [0.585, 0.73],
              [0.535, 0.73],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.44, 0.55],
          [0.58, 0.55],
          [0.58, 0.73],
          [0.44, 0.73],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 2],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.0, 0.0],
            [0.24, 0.14],
            [0.24, 0.66],
            [0.0, 0.72],
          ],
        ],
        perspectiveQuad: [
          [0.0, 0.0],
          [0.24, 0.14],
          [0.24, 0.66],
          [0.0, 0.72],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  Showroom: {
    environment: 'Showroom',
    label: 'Showroom',
    subtitle: 'Architectural gallery & display lobby',
    imageUrl: SHOWROOM_SCENE_IMAGE,
    defaultSurface: 'Floor',
    supportedSurfaces: ['Floor', 'Selected Wall Areas', 'Customizable Surfaces'],
    masks: {
      Floor: {
        polygons: [
          [
            [0.0, 0.72],
            [0.36, 0.65],
            [0.44, 0.73],
            [0.58, 0.73],
            [0.62, 0.66],
            [0.83, 0.68],
            [1.0, 0.76],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            polygon: [
              [0.825, 0.665],
              [1.0, 0.69],
              [1.0, 0.765],
              [0.825, 0.705],
            ],
            mode: 'solid',
          },
        ],
        perspectiveQuad: [
          [0.24, 0.65],
          [0.82, 0.65],
          [1.15, 1.0],
          [-0.15, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [4, 4],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.0, 0.0],
            [0.24, 0.14],
            [0.24, 0.66],
            [0.0, 0.72],
          ],
        ],
        perspectiveQuad: [
          [0.0, 0.0],
          [0.24, 0.14],
          [0.24, 0.66],
          [0.0, 0.72],
        ],
        orientation: 'vertical',
        defaultRepeats: [2, 3],
      },
    },
  },
  'Custom Space': {
    environment: 'Custom Space',
    label: 'Custom Photo',
    subtitle: 'Upload your own room & position surface',
    imageUrl: HALL_SCENE_IMAGE,
    defaultSurface: 'Customizable Surfaces',
    supportedSurfaces: ['Customizable Surfaces', 'Floor', 'Kitchen Countertop', 'Selected Wall Areas'],
    masks: {
      'Customizable Surfaces': {
        polygons: [
          [
            [0.12, 0.60],
            [0.88, 0.60],
            [0.98, 0.98],
            [0.02, 0.98],
          ],
        ],
        perspectiveQuad: [
          [0.12, 0.60],
          [0.88, 0.60],
          [0.98, 0.98],
          [0.02, 0.98],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 4],
      },
    },
  },
};

export function getSurfaceMask(
  env: PreviewEnvironment,
  surface: PreviewSurface,
  customQuad?: QuadPoints
): SurfaceMaskRegion {
  if (env === 'Custom Space' && customQuad) {
    return {
      polygons: [customQuad],
      perspectiveQuad: customQuad,
      orientation: 'horizontal',
      defaultRepeats: [3, 4],
    };
  }
  const scene = ROOM_SCENES[env];
  return (
    scene.masks[surface] ||
    scene.masks[scene.defaultSurface] || {
      polygons: [
        [
          [0.05, 0.64],
          [0.95, 0.64],
          [1.0, 1.0],
          [0.0, 1.0],
        ],
      ],
      perspectiveQuad: [
        [0.05, 0.64],
        [0.95, 0.64],
        [1.0, 1.0],
        [0.0, 1.0],
      ],
      orientation: 'horizontal',
      defaultRepeats: [3, 4],
    }
  );
}
