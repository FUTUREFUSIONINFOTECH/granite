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
  /** Color/luminance filter so only foreground objects are preserved while background surface pixels receive granite */
  mode: 'solid' | 'bright-object' | 'dark-or-warm-object';
  threshold?: number;
}

export interface SurfaceMaskRegion {
  /** Clip polygons defining visible areas of the surface */
  polygons: [number, number][][];
  /** Foreground objects that sit IN FRONT of the stone surface */
  foregroundRules?: ForegroundObjectRule[];
  /** Optional pixel filter restricting granite application to matching material pixels */
  surfaceColorFilter?: 'warm-wood';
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

export const CUSTOM_SURFACE_PRESETS: Record<'floor' | 'wall' | 'countertop', QuadPoints> = {
  floor: [
    [0.14, 0.60],
    [0.86, 0.60],
    [0.98, 0.99],
    [0.02, 0.99],
  ],
  wall: [
    [0.08, 0.08],
    [0.92, 0.08],
    [0.92, 0.68],
    [0.08, 0.68],
  ],
  countertop: [
    [0.24, 0.56],
    [0.76, 0.56],
    [0.84, 0.78],
    [0.16, 0.78],
  ],
};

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
            [0.032, 1.0],
            [0.320, 0.635],
            [0.320, 0.610],
            [0.378, 0.585],
            [0.648, 0.585],
            [0.648, 0.635],
            [0.676, 0.640],
            [0.676, 0.745],
            [0.825, 0.855],
            [0.956, 0.998],
            [0.956, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Far lounge area rug + sofa seating
            polygon: [
              [0.382, 0.585],
              [0.646, 0.585],
              [0.646, 0.625],
              [0.382, 0.625],
            ],
            mode: 'solid',
          },
          {
            // Right sculpted geometric stone console
            polygon: [
              [0.676, 0.640],
              [0.970, 0.640],
              [0.970, 0.970],
              [0.676, 0.970],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.24, 0.585],
          [0.76, 0.585],
          [1.08, 1.0],
          [0.02, 1.0],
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
            [0.0, 0.878],
            [0.126, 0.805],
            [0.315, 0.684],
            [0.315, 0.610],
            [0.375, 0.606],
            [0.432, 0.606],
            [0.432, 0.578],
            [0.578, 0.578],
            [0.666, 0.642],
            [0.708, 0.668],
            [1.0, 0.916],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep woven area rug intact at its exact floor coordinates
            polygon: [
              [0.484, 0.596],
              [0.616, 0.596],
              [0.668, 0.650],
              [0.468, 0.650],
            ],
            mode: 'solid',
          },
          {
            // Keep left wooden console bench legs cleanly in front of floor granite
            polygon: [
              [0.120, 0.570],
              [0.322, 0.570],
              [0.322, 0.812],
              [0.120, 0.812],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.30, 0.578],
          [0.68, 0.578],
          [1.18, 1.0],
          [-0.14, 1.0],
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
            [0.0, 0.835],
            [0.165, 0.675],
            [0.310, 0.648],
            [0.415, 0.635],
            [0.315, 0.735],
            [0.935, 0.766],
            [0.790, 0.635],
            [0.825, 0.612],
            [1.0, 0.715],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            polygon: [
              [0.91, 0.56],
              [1.0, 0.56],
              [1.0, 0.715],
              [0.91, 0.715],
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
            [1.0, 0.715],
            [0.85, 0.63],
          ],
        ],
        perspectiveQuad: [
          [0.85, 0.05],
          [1.02, 0.0],
          [1.02, 0.715],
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
        polygons: [
          [
            [0.445, 0.566],
            [0.642, 0.566],
            [0.675, 0.708],
            [0.354, 0.708],
          ],
        ],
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
            polygon: [
              [0.535, 0.625],
              [0.605, 0.625],
              [0.634, 0.685],
              [0.538, 0.685],
            ],
            mode: 'solid',
          },
          {
            polygon: [
              [0.515, 0.520],
              [0.568, 0.520],
              [0.568, 0.652],
              [0.515, 0.652],
            ],
            mode: 'dark-or-warm-object',
          },
          {
            polygon: [
              [0.556, 0.674],
              [0.638, 0.674],
              [0.642, 0.798],
              [0.558, 0.798],
            ],
            mode: 'solid',
          },
          {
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
            polygon: [
              [0.31, 0.64],
              [0.36, 0.64],
              [0.36, 0.94],
              [0.31, 0.94],
            ],
            mode: 'dark-or-warm-object',
          },
          {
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
            polygon: [
              [0.056, 0.165],
              [0.168, 0.232],
              [0.168, 0.542],
              [0.056, 0.552],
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
              [0.115, 0.540],
              [0.170, 0.540],
              [0.170, 0.675],
              [0.115, 0.675],
            ],
            mode: 'dark-or-warm-object',
          },
          {
            polygon: [
              [0.0, 0.505],
              [0.048, 0.505],
              [0.052, 0.815],
              [0.0, 0.815],
            ],
            mode: 'solid',
          },
          {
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
        // Exact stepped profile matching the curved oak treads, risers, and foreground wood landing
        polygons: [
          [
            [0.340, 0.292],
            [0.392, 0.292],
            [0.458, 0.376],
            [0.522, 0.458],
            [0.582, 0.530],
            [0.634, 0.592],
            [0.692, 0.642],
            [0.752, 0.668],
            [0.752, 0.688],
            [0.796, 0.706],
            [0.796, 0.728],
            [0.858, 0.755],
            [0.858, 0.780],
            [0.896, 0.795],
            [0.896, 0.818],
            [0.936, 0.835],
            [0.936, 0.864],
            [0.696, 0.962],
            [0.565, 1.0],
            [0.0, 1.0],
            [0.0, 0.942],
            [0.514, 0.822],
            [0.694, 0.954],
            [0.694, 0.886],
            [0.652, 0.886],
            [0.652, 0.824],
            [0.620, 0.824],
            [0.620, 0.768],
            [0.590, 0.768],
            [0.590, 0.715],
            [0.558, 0.715],
            [0.558, 0.664],
            [0.530, 0.664],
            [0.530, 0.618],
            [0.502, 0.618],
            [0.502, 0.573],
            [0.529, 0.573],
            [0.529, 0.536],
            [0.506, 0.536],
            [0.506, 0.502],
            [0.486, 0.502],
            [0.486, 0.470],
            [0.464, 0.470],
            [0.464, 0.440],
            [0.443, 0.440],
            [0.443, 0.412],
            [0.422, 0.412],
            [0.422, 0.385],
            [0.402, 0.385],
            [0.402, 0.360],
            [0.382, 0.360],
            [0.382, 0.335],
            [0.360, 0.335],
            [0.360, 0.312],
            [0.340, 0.312],
          ],
        ],
        // Apply only to warm wood tread/riser/landing pixels so white wall & glass balustrade clamps stay crisp
        surfaceColorFilter: 'warm-wood',
        foregroundRules: [
          {
            // Keep curved handrail cap on glass balustrade crisp in front of steps
            polygon: [
              [0.420, 0.215],
              [0.674, 0.458],
              [0.674, 0.682],
              [0.654, 0.682],
              [0.654, 0.475],
              [0.415, 0.232],
            ],
            mode: 'dark-or-warm-object',
          },
        ],
        perspectiveQuad: [
          [0.32, 0.28],
          [0.64, 0.28],
          [0.98, 1.0],
          [-0.04, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 5],
      },
      Floor: {
        polygons: [
          [
            [0.0, 0.68],
            [0.24, 0.68],
            [0.44, 0.82],
            [0.514, 0.822],
            [0.696, 0.962],
            [0.565, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
            // Keep left brown living-room rug intact
            polygon: [
              [0.0, 0.700],
              [0.195, 0.700],
              [0.230, 0.805],
              [0.0, 0.855],
            ],
            mode: 'solid',
          },
        ],
        perspectiveQuad: [
          [0.0, 0.68],
          [0.52, 0.68],
          [0.72, 1.0],
          [-0.08, 1.0],
        ],
        orientation: 'horizontal',
        defaultRepeats: [3, 4],
      },
      'Selected Wall Areas': {
        polygons: [
          [
            [0.42, 0.0],
            [0.65, 0.0],
            [0.65, 0.56],
            [0.42, 0.30],
          ],
        ],
        perspectiveQuad: [
          [0.42, 0.0],
          [0.65, 0.0],
          [0.65, 0.56],
          [0.42, 0.30],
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
            [0.0, 0.718],
            [0.365, 0.542],
            [0.560, 0.542],
            [0.560, 0.665],
            [0.745, 0.718],
            [1.0, 0.785],
            [1.0, 1.0],
            [0.0, 1.0],
          ],
        ],
        foregroundRules: [
          {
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
          [0.24, 0.542],
          [0.72, 0.542],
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
            [1.0, 0.78],
            [0.65, 0.58],
          ],
        ],
        perspectiveQuad: [
          [0.65, 0.0],
          [1.0, -0.04],
          [1.0, 0.78],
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
        polygons: [CUSTOM_SURFACE_PRESETS.floor],
        perspectiveQuad: CUSTOM_SURFACE_PRESETS.floor,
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
    const isWall = surface === 'Selected Wall Areas' || surface === 'Kitchen Wall' || surface === 'Bathroom Wall';
    return {
      polygons: [customQuad],
      perspectiveQuad: customQuad,
      orientation: isWall ? 'vertical' : 'horizontal',
      defaultRepeats: isWall ? [2, 3] : [3, 4],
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
