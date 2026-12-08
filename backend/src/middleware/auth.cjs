const jwt = require('jsonwebtoken');
const { fail, id } = require('../http.cjs');

module.exports = model => async (req, _res, next) => {
  const token = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) fail(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'skillswap' }); }
  catch { fail(401, 'Invalid or expired token'); }
  const user = (await model.findById(id(payload.sub))).rows[0];
  if (!user || !user.is_active) fail(401, 'Account unavailable');
  req.user = user;
  next();
};
