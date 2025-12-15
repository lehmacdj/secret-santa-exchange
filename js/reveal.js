/**
 * Reveal page logic for Secret Gift Exchange
 * Decrypts the URL fragment and displays the assignment
 */

import { decryptAssignment } from './crypto.js';

// DOM Elements
const loadingSection = document.getElementById('loading');
const errorSection = document.getElementById('error');
const revealSection = document.getElementById('reveal');
const errorMessage = document.getElementById('error-message');
const recipientName = document.getElementById('recipient-name');
const eventDetails = document.getElementById('event-details');

/**
 * Initialize the reveal page
 */
function init() {
  const fragment = window.location.hash.slice(1);

  if (!fragment) {
    showError('This link appears to be incomplete. Please check that you ' +
      'copied the entire link from your email.');
    return;
  }

  try {
    const payload = decryptAssignment(fragment);
    showAssignment(payload);
  } catch (err) {
    console.error('Decryption error:', err);
    showError('Unable to read this link. It may be corrupted or incomplete. ' +
      'Please check that you copied the entire link from your email.');
  }
}

/**
 * Show the assignment
 */
function showAssignment(payload) {
  loadingSection.classList.add('hidden');
  revealSection.classList.remove('hidden');

  recipientName.textContent = payload.recipient;

  // Build event details
  let detailsHtml = '';

  if (payload.eventName) {
    detailsHtml += `<div class="detail-row">
      <span class="detail-label">Event:</span>
      <span class="detail-value">${escapeHtml(payload.eventName)}</span>
    </div>`;
  }

  if (payload.budget) {
    detailsHtml += `<div class="detail-row">
      <span class="detail-label">Budget:</span>
      <span class="detail-value">${escapeHtml(payload.budget)}</span>
    </div>`;
  }

  if (payload.date) {
    const dateStr = new Date(payload.date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    detailsHtml += `<div class="detail-row">
      <span class="detail-label">Date:</span>
      <span class="detail-value">${escapeHtml(dateStr)}</span>
    </div>`;
  }

  if (detailsHtml) {
    eventDetails.innerHTML = detailsHtml;
    eventDetails.classList.remove('hidden');
  }
}

/**
 * Show an error message
 */
function showError(message) {
  loadingSection.classList.add('hidden');
  errorSection.classList.remove('hidden');
  errorMessage.textContent = message;
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
