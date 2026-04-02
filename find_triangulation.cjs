const fs = require('fs');
const content = fs.readFileSync('node_modules/@tensorflow-models/face-landmarks-detection/dist/constants.js', 'utf8');
const match = content.match(/\[(?:\d{1,3},\s*){1400,}\d{1,3}\]/);
if (match) {
    fs.writeFileSync('src/utils/triangulationData.ts', 'export const TRIANGULATION = ' + match[0] + ';\n');
    console.log("Success! Array length: " + match[0].split(',').length);
} else {
    console.log("Not found.");
}
