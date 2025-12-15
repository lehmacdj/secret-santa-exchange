/**
 * Crypto utilities for Secret Gift Exchange
 * Uses tweetnacl for authenticated encryption (XSalsa20-Poly1305)
 */

// Base64URL encoding/decoding utilities
export function encodeBase64url(bytes) {
  const base64 = btoa(String.fromCharCode(...bytes));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBase64url(str) {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '==='.slice(0, (4 - base64.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

/**
 * Encrypt an assignment payload
 * @param {string} recipientName - Name of the gift recipient
 * @param {Object} eventMetadata - Optional event details
 * @returns {string} Base64URL-encoded encrypted payload
 */
export function encryptAssignment(recipientName, eventMetadata = {}) {
  const payload = JSON.stringify({
    recipient: recipientName,
    ...eventMetadata
  });

  const key = window.nacl.randomBytes(32);
  const nonce = window.nacl.randomBytes(24);
  const messageBytes = new TextEncoder().encode(payload);

  const ciphertext = window.nacl.secretbox(messageBytes, nonce, key);

  // Concatenate: key || nonce || ciphertext
  const combined = new Uint8Array(32 + 24 + ciphertext.length);
  combined.set(key, 0);
  combined.set(nonce, 32);
  combined.set(ciphertext, 56);

  return encodeBase64url(combined);
}

/**
 * Decrypt an assignment payload
 * @param {string} encodedPayload - Base64URL-encoded encrypted payload
 * @returns {Object} Decrypted payload with recipient and event details
 * @throws {Error} If decryption fails
 */
export function decryptAssignment(encodedPayload) {
  const combined = decodeBase64url(encodedPayload);

  if (combined.length < 57) {
    throw new Error('Invalid payload: too short');
  }

  const key = combined.slice(0, 32);
  const nonce = combined.slice(32, 56);
  const ciphertext = combined.slice(56);

  const decrypted = window.nacl.secretbox.open(ciphertext, nonce, key);

  if (!decrypted) {
    throw new Error('Decryption failed');
  }

  const payloadStr = new TextDecoder().decode(decrypted);
  return JSON.parse(payloadStr);
}
