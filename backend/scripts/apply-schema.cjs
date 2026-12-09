const path = require('node:path');
const { spawn } = require('node:child_process');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.DB_PASSWORD) {
  console.error('Set DB_PASSWORD in backend/.env before applying the schema.');
  process.exit(1);
}

const executable = process.env.PSQL_BIN || (process.platform === 'win32'
  ? 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe'
  : 'psql');
const schema = path.join(__dirname, '..', 'database', 'database.sql');
const child = spawn(executable, [
  '-h', process.env.DB_HOST || '127.0.0.1',
  '-p', process.env.DB_PORT || '5432',
  '-U', process.env.DB_USER || 'postgres',
  '-d', 'postgres',
  '-v', 'ON_ERROR_STOP=1',
  '-f', schema,
], {
  stdio: 'inherit',
  env: { ...process.env, PGPASSWORD: process.env.DB_PASSWORD },
});
child.once('error', error => {
  console.error('Could not start psql: ' + error.message);
  process.exitCode = 1;
});
child.once('exit', code => { process.exitCode = code ?? 1; });
