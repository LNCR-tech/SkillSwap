class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => { throw new HttpError(status, message); };
const required = (value, field, max = 300) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(400, `${field} must be 1-${max} characters`);
  return value.trim();
};
const optional = (value, field, max = 300) => {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.length > max) fail(400, `${field} must be at most ${max} characters`);
  return value.trim() || null;
};
const choice = (value, values, field) => {
  if (!values.includes(value)) fail(400, `Invalid ${field}`);
  return value;
};
const id = value => {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) fail(400, 'Invalid ID');
  return number;
};
const date = value => {
  const result = new Date(value);
  if (!Number.isFinite(result.getTime())) fail(400, 'Invalid date');
  return result;
};
const one = (result, message = 'Record not found') => result.rows[0] || fail(404, message);
const student = req => { if (req.user.role !== 'student') fail(403, 'Student access required'); };
const staff = req => { if (!['admin', 'moderator'].includes(req.user.role)) fail(403, 'Staff access required'); };
const admin = req => { if (req.user.role !== 'admin') fail(403, 'Administrator access required'); };

module.exports = { HttpError, fail, required, optional, choice, id, date, one, student, staff, admin };
