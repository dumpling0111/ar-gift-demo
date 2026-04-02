const fs = require('fs');
const consts = require('@tensorflow-models/face-landmarks-detection/dist/constants');
const pairs = consts.MEDIAPIPE_FACE_MESH_CONNECTED_KEYPOINTS_PAIRS;

// Each triplet of pairs in MEDIAPIPE_FACE_MESH_CONNECTED_KEYPOINTS_PAIRS is a triangle edge loop loop [A,B], [B,C], [C,A].
// So picking the first element of each pair reconstructs the perfect index list!
const tri = pairs.map(p => p[0]);

const uvPath = 'node_modules/@tensorflow-models/facemesh/dist/uv_coords.js';
const uvRaw = fs.readFileSync(uvPath, 'utf8');
const uvClean = uvRaw
  .replace('exports.UV_COORDS =', 'export const UV_COORDS: [number, number][] =')
  .replace('Object.defineProperty(exports, "__esModule", { value: true });', '');

const tsContent = `// Auto-extracted True Triangulation Array from MediaPipe pairs
export const TRIANGULATION: number[] = ${JSON.stringify(tri)};
${uvClean}
`;

fs.writeFileSync('src/utils/triangulationData.ts', tsContent);
console.log('Successfully written triangulationData.ts with length: ' + tri.length);
