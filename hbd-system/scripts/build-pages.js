const fs = require('fs');
const path = require('path');

const clientDir = path.join(__dirname, '..', 'client');
const uploadsDir = path.join(__dirname, '..', 'uploads');
const storeFile = path.join(__dirname, '..', 'server', 'data', 'store.json');
const personalConfigFile = path.join(__dirname, '..', 'server', 'data', 'personalConfig.json');
const outputDir = path.resolve(process.env.PAGES_OUTPUT_DIR || path.join(__dirname, '..', '..', '_site'));

const store = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
const personalConfig = store.config || JSON.parse(fs.readFileSync(personalConfigFile, 'utf8'));
if (!Array.isArray(store.memories)) {
  throw new Error('The active store must contain a memories array.');
}

const memories = store.memories.map((memory) => ({
  id: memory.id,
  date: memory.date,
  title: memory.title,
  story: memory.story,
  location: memory.location,
  photos: Array.isArray(memory.photos) ? memory.photos : [],
  song: memory.song
    ? {
        id: memory.song.id,
        uri: memory.song.uri,
        name: memory.song.name,
        artist: memory.song.artist,
        albumArt: memory.song.albumArt
      }
    : null
}));

for (const memory of memories) {
  for (const photo of memory.photos) {
    if (!photo.startsWith('/uploads/')) continue;
    const photoPath = path.resolve(uploadsDir, photo.slice('/uploads/'.length));
    if (!photoPath.startsWith(`${uploadsDir}${path.sep}`) || !fs.existsSync(photoPath)) {
      throw new Error(`Memory "${memory.id}" references a missing or invalid image: ${photo}`);
    }
  }
}

fs.cpSync(clientDir, outputDir, { recursive: true });
fs.cpSync(uploadsDir, path.join(outputDir, 'uploads'), { recursive: true });

const publicConfig = {
  partnerName: personalConfig.partnerName,
  yourName: personalConfig.yourName,
  relationshipStartDate: personalConfig.relationshipStartDate,
  birthday: personalConfig.birthday
};
const dataDir = path.join(outputDir, 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(
  path.join(dataDir, 'site-data.json'),
  `${JSON.stringify({ memories, personalConfig: publicConfig }, null, 2)}\n`
);

fs.writeFileSync(
  path.join(outputDir, 'js', 'config.js'),
  'window.HBD_CONFIG = { apiBaseUrl: "", staticSite: true };\n'
);

console.log(`Built static Pages site with ${memories.length} memories in ${outputDir}`);
