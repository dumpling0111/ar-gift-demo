const f = require('@tensorflow-models/facemesh');
const fs = require('fs');

if (f.TRIANGULATION) {
  let content = 'export const TRIANGULATION = ' + JSON.stringify(f.TRIANGULATION) + ';\n';
  if (f.UV_COORDS) {
    content += 'export const UV_COORDS = ' + JSON.stringify(f.UV_COORDS) + ';\n';
  }
  fs.writeFileSync('src/utils/triangulationData.ts', content);
  console.log('Successfully wrote triangulationData.ts');
} else {
  console.log('Failed to find TRIANGULATION');
}
