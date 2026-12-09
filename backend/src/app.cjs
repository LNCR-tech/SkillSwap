const express = require('express');
const { pool, transaction } = require('./models/db.cjs');
const { HttpError, fail } = require('./http.cjs');
const authModel = require('./models/auth.cjs')(pool);
const coreModel = require('./models/core.cjs')(pool);
const expansionModel = require('./models/expansion.cjs')(pool);
const authController = require('./controllers/auth.cjs')(authModel);
const coreController = require('./controllers/core.cjs')({ model: coreModel, transaction });
const expansionController = require('./controllers/expansion.cjs')({ model: expansionModel, transaction });
const authenticate = require('./middleware/auth.cjs')(authModel);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

const api = express.Router();
require('./routes/auth.cjs')(app, api, authController, authenticate);
require('./routes/core.cjs')(app, api, coreController);
require('./routes/expansion.cjs')(api, expansionController);
app.use('/api', api);

app.use('/api', (_req, _res) => fail(404, 'Endpoint not found'));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Image is too large' });
  if (error.code === '23505') return res.status(409).json({ error: 'A matching record already exists' });
  if (error.code === '23503') return res.status(409).json({ error: 'Related record is missing or in use' });
  if (error.code === '23514' || error.code === '22P02') return res.status(400).json({ error: 'Invalid data' });
  console.error(error);
  res.status(500).json({ error: 'Server error' });
});

module.exports = app;
