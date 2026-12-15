// Creates an empty src/data/healthExport.json if it does not exist yet.
// The real file holds personal health data and is kept out of git, but
// the app needs the file to exist to build. Runs after `npm install`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'healthExport.json');
if (!fs.existsSync(file)) {
  fs.writeFileSync(file, JSON.stringify({ generatedAt: null, profile: null, days: [] }));
  console.log('Created an empty src/data/healthExport.json');
}
