const Delaunator = require('delaunator');
const uv = require('./node_modules/@tensorflow-models/facemesh/dist/uv_coords.js').UV_COORDS;
const d = Delaunator.from(uv);
const fs = require('fs');

const ts = `// Auto-generated using Delaunator on UV_COORDS
export const UV_COORDS: [number, number][] = ${JSON.stringify(uv)};
export const TRIANGULATION: number[] = ${JSON.stringify(Array.from(d.triangles))};
`;

fs.writeFileSync('src/utils/triangulationData.ts', ts);
console.log('Successfully generated triangulation data!', d.triangles.length);
