import { ensureDataDirs, paths } from '../env';
import { openDb } from './index';

ensureDataDirs();
const db = openDb(paths.db);
db.$client.close();
console.log(`Database ready: ${paths.db}`);
