// Per-field max-length guard for write routes. Checks only the fields present
// in `body`; returns a 400-ready error string, or null if everything's in bounds.
// The JSON body limit is the outer bound — these caps stop any single field from
// being filled to that limit and keep stored text sane. (LESSONS #9.)
function checkLengths(body, limits) {
  if (!body || typeof body !== 'object') return null;
  for (const [field, max] of Object.entries(limits)) {
    const v = body[field];
    if (typeof v === 'string' && v.length > max) {
      return `${field} is too long (maximum ${max} characters)`;
    }
  }
  return null;
}

module.exports = { checkLengths };
