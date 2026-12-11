import { migrate } from '../src/db/migrate.js';
import { pool } from '../src/db/pool.js';

const applied = await migrate().finally(() => pool.end());
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'The database is already up to date.');
