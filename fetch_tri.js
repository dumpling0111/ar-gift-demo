const https = require('https');
const fs = require('fs');

const url = 'https://raw.githubusercontent.com/tensorflow/tfjs-models/master/face-landmarks-detection/src/shared/triangulation.ts';

https.get(url, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    if (data.includes('TRIANGULATION')) {
        fs.writeFileSync('src/utils/triangulationData.ts', data.replace("export const TRIANGULATION", "export const TRIANGULATION: number[]") + "\n\n" + fs.readFileSync('node_modules/@tensorflow-models/facemesh/dist/uv_coords.js', 'utf8').replace('exports.UV_COORDS =', 'export const UV_COORDS: [number, number][] =').replace('Object.defineProperty(exports, "__esModule", { value: true });', ''));
        console.log("Successfully extracted TRIANGULATION and UV_COORDS!");
    } else {
        console.log("Failed to find TRIANGULATION content in response:");
        console.log(data);
    }
  });
}).on('error', (e) => {
  console.error(e);
});
