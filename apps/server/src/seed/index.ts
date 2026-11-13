// npm run seed — add the demo content (topics, questions, decipher words) to the database.
import { openDb } from '../db';
import { Repo } from '../db/repo';
import { ensureDataDirs, paths } from '../env';
import { seedDemo } from './seed';

ensureDataDirs();
const repo = new Repo(openDb(paths.db));
const result = seedDemo(repo);
repo.db.$client.close();
if (result.skipped) {
  console.log('Demo content is already in the database (delete it in Admin → Question bank to re-seed).');
} else {
  console.log(`Added demo content: ${result.topics} topics, ${result.questions} questions, ${result.words} decipher words.`);
}
