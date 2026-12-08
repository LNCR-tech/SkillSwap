const app = require('./app.cjs');
const { pool } = require('./models/db.cjs');
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';

pool.query('SELECT 1').then(() => {
  app.listen(port, host, () => console.log(`SkillSwap API listening at http://${host}:${port}`));
}).catch(error => {
  console.error('Cannot connect to PostgreSQL:', error.message);
  process.exitCode = 1;
  pool.end();
});
