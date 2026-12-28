import crypto from 'crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function dateStamp(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

/**
 * Generates a unique, human-readable, collision-resistant payment ID.
 * Uses unambiguous uppercase alphanumeric characters (no 0/O/1/I).
 * Examples:
 *  - SS-PAY-20261228-7K9M4P
 *  - SS-LIBPAY-20261228-Q3T8WN
 */
export function generatePaymentId(prefix = 'PAY') {
  return `SS-${String(prefix).toUpperCase()}-${dateStamp()}-${randomCode(6)}`;
}

/**
 * Generates a collision-resistant receipt number.
 * Example: SS-FEE-2026-8M4X9K
 */
export function generateReceiptNumber(prefix = 'FEE') {
  const y = new Date().getFullYear();
  return `SS-${String(prefix).toUpperCase()}-${y}-${randomCode(6)}`;
}
