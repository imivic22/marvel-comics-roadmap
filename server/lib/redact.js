// Log-redaction helpers — keep enough to debug, never the whole secret.
// Full values may still be shown in development; call sites gate on NODE_ENV.

// '+18085551234' -> '***1234'
function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 4 ? `***${digits.slice(-4)}` : '***';
}

// 'jane.doe@example.com' -> 'j***@example.com'
function maskEmail(email) {
  const s = String(email || '');
  const at = s.lastIndexOf('@');
  if (at <= 0) return '***';
  return `${s[0]}***@${s.slice(at + 1)}`;
}

module.exports = { maskPhone, maskEmail };
