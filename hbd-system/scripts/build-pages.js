const fs = require('fs');
const path = require('path');

const apiBaseUrl = process.env.HBD_API_URL;
if (!apiBaseUrl) {
  throw new Error('Set HBD_API_URL to the deployed backend URL before building Pages.');
}

const parsedApiUrl = new URL(apiBaseUrl);
if (parsedApiUrl.protocol !== 'https:' && parsedApiUrl.hostname !== 'localhost') {
  throw new Error('HBD_API_URL must use HTTPS except for localhost development.');
}

const clientDir = path.join(__dirname, '..', 'client');
const outputDir = path.resolve(process.env.PAGES_OUTPUT_DIR || path.join(__dirname, '..', '..', '_site'));
fs.cpSync(clientDir, outputDir, { recursive: true });

const config = { apiBaseUrl: apiBaseUrl.replace(/\/+$/, '') };
fs.writeFileSync(
  path.join(outputDir, 'js', 'config.js'),
  `window.HBD_CONFIG = ${JSON.stringify(config)};\n`
);

console.log(`Built Pages frontend in ${outputDir} using backend ${config.apiBaseUrl}`);
