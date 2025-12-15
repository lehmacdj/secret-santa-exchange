/**
 * Organizer interface logic for Secret Gift Exchange
 */

import { encryptAssignment } from './crypto.js';
import { generateAssignments, validateParticipants } from './assignment.js';

// Storage key
const STORAGE_KEY = 'secretGiftExchange';

// Default email template with placeholders
const DEFAULT_TEMPLATE = `Hi {name},

You're participating in {eventName}!

Click the link below to see who you'll be giving a gift to:
{link}

Details:
- Budget: {budget}
- Exchange Date: {date}

This link is unique to you - please don't share it!

Happy gifting!`;

// State
let participants = [
  { name: '', email: '' },
  { name: '', email: '' },
  { name: '', email: '' }
];
let generatedEmails = [];
let currentAssignments = [];
let emailTemplate = DEFAULT_TEMPLATE;
let currentEventMetadata = {};

/**
 * Save current state to localStorage
 */
function saveState() {
  const state = {
    participants,
    eventName: document.getElementById('event-name')?.value || '',
    budget: document.getElementById('budget')?.value || '',
    exchangeDate: document.getElementById('exchange-date')?.value || ''
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // localStorage might be unavailable
  }
}

/**
 * Load state from localStorage
 */
function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const state = JSON.parse(saved);
      if (state.participants && state.participants.length >= 3) {
        participants = state.participants;
      }
      return state;
    }
  } catch (e) {
    // localStorage might be unavailable or corrupted
  }
  return null;
}

/**
 * Generate a backup link containing all exchange data
 */
function generateBackupLink() {
  const data = {
    emails: generatedEmails.map(e => ({
      to: e.to,
      giverName: e.giverName,
      receiverName: e.receiverName,
      subject: e.subject,
      link: e.link
    })),
    metadata: currentEventMetadata,
    template: emailTemplate
  };

  const json = JSON.stringify(data);
  const encoded = btoa(unescape(encodeURIComponent(json)));
  const baseUrl = window.location.origin + window.location.pathname;
  return `${baseUrl}#backup:${encoded}`;
}

/**
 * Load exchange data from backup link
 */
function loadFromBackupLink() {
  const hash = window.location.hash;
  if (!hash.startsWith('#backup:')) {
    return false;
  }

  try {
    const encoded = hash.slice(8); // Remove '#backup:'
    const json = decodeURIComponent(escape(atob(encoded)));
    const data = JSON.parse(json);

    if (!data.emails || !Array.isArray(data.emails)) {
      return false;
    }

    // Restore state
    currentEventMetadata = data.metadata || {};
    emailTemplate = data.template || DEFAULT_TEMPLATE;

    // Regenerate email bodies with current template
    generatedEmails = data.emails.map(e => ({
      ...e,
      body: generateEmailBodyFromData(e.giverName, e.link, currentEventMetadata)
    }));

    return true;
  } catch (err) {
    console.error('Failed to load backup link:', err);
    return false;
  }
}

/**
 * Generate email body from stored data (used when loading from backup)
 */
function generateEmailBodyFromData(giverName, link, metadata) {
  const eventName = metadata.eventName || 'Secret Gift Exchange';
  const budget = metadata.budget || 'No specific budget set';

  let dateStr = 'TBD';
  if (metadata.date) {
    dateStr = new Date(metadata.date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  return emailTemplate
    .replace(/\{name\}/g, giverName)
    .replace(/\{eventName\}/g, eventName)
    .replace(/\{link\}/g, link)
    .replace(/\{budget\}/g, budget)
    .replace(/\{date\}/g, dateStr);
}

/**
 * Update the backup link display
 */
function updateBackupLink() {
  const backupLinkInput = document.getElementById('backup-link');
  if (backupLinkInput && generatedEmails.length > 0) {
    backupLinkInput.value = generateBackupLink();
  }
}

// DOM Elements
const participantList = document.getElementById('participant-list');
const addBtn = document.getElementById('add-participant');
const generateBtn = document.getElementById('generate-btn');
const entrySection = document.getElementById('entry-section');
const resultsSection = document.getElementById('results-section');
const emailList = document.getElementById('email-list');
const copyAllBtn = document.getElementById('copy-all-btn');
const startOverBtn = document.getElementById('start-over-btn');
const errorDisplay = document.getElementById('error-display');
const warningDisplay = document.getElementById('warning-display');
const assignmentsPreview = document.getElementById('assignments-preview');
const resetTemplateBtn = document.getElementById('reset-template-btn');
const revealAssignmentsBtn = document.getElementById('reveal-assignments-btn');
const revealAssignmentsSection = document.getElementById('reveal-assignments-section');

/**
 * Initialize the application
 */
export function init() {
  // Check if loading from a backup link
  if (loadFromBackupLink()) {
    setupEventListeners();
    showResultsFromBackup();
    return;
  }

  // Load saved state
  const savedState = loadState();
  if (savedState) {
    if (savedState.eventName) {
      document.getElementById('event-name').value = savedState.eventName;
    }
    if (savedState.budget) {
      document.getElementById('budget').value = savedState.budget;
    }
    if (savedState.exchangeDate) {
      document.getElementById('exchange-date').value = savedState.exchangeDate;
    }
  }

  renderParticipants();
  setupEventListeners();
}

/**
 * Show results when loading from backup link
 */
function showResultsFromBackup() {
  entrySection.classList.add('hidden');
  resultsSection.classList.remove('hidden');

  // Hide assignments preview (we don't store that in backup)
  assignmentsPreview.classList.add('hidden');

  // Initialize template editor
  const templateEditor = document.getElementById('template-editor');
  if (templateEditor) {
    templateEditor.value = emailTemplate;
    templateEditor.addEventListener('input', handleTemplateChange);
  }

  // Render email cards and backup link
  renderEmailCards();
  updateBackupLink();
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  addBtn.addEventListener('click', addParticipant);
  generateBtn.addEventListener('click', handleGenerate);
  copyAllBtn.addEventListener('click', copyAllEmails);
  startOverBtn.addEventListener('click', startOver);

  // Save state when event metadata changes
  document.getElementById('event-name').addEventListener('input', saveState);
  document.getElementById('budget').addEventListener('input', saveState);
  document.getElementById('exchange-date').addEventListener('change', saveState);

  // Reset template button
  if (resetTemplateBtn) {
    resetTemplateBtn.addEventListener('click', resetTemplate);
  }

  // Copy backup link button
  const copyBackupBtn = document.getElementById('copy-backup-btn');
  if (copyBackupBtn) {
    copyBackupBtn.addEventListener('click', copyBackupLink);
  }

  // Reveal assignments button
  if (revealAssignmentsBtn) {
    revealAssignmentsBtn.addEventListener('click', confirmRevealAssignments);
  }
}

/**
 * Confirm and reveal assignments
 */
function confirmRevealAssignments() {
  const confirmed = confirm(
    'Are you sure you want to reveal who has whom?\n\n' +
    'This will show all gift assignments. Only do this if you ' +
    'need to verify the assignments or help a participant.'
  );

  if (confirmed) {
    revealAssignments();
  }
}

/**
 * Reveal the assignments
 */
function revealAssignments() {
  if (currentAssignments.length === 0) {
    // Try to reconstruct from emails if we have them
    if (generatedEmails.length > 0) {
      assignmentsPreview.innerHTML = `
        <h3>Assignments</h3>
        <ul class="assignments-list">
          ${generatedEmails.map(e =>
            `<li><strong>${escapeHtml(e.giverName)}</strong> gives to
                 <strong>${escapeHtml(e.receiverName)}</strong></li>`
          ).join('')}
        </ul>
      `;
    }
  } else {
    assignmentsPreview.innerHTML = `
      <h3>Assignments</h3>
      <ul class="assignments-list">
        ${currentAssignments.map(a =>
          `<li><strong>${escapeHtml(a.giver.name)}</strong> gives to
               <strong>${escapeHtml(a.receiver.name)}</strong></li>`
        ).join('')}
      </ul>
    `;
  }

  assignmentsPreview.classList.remove('hidden');
  revealAssignmentsSection.classList.add('hidden');
}

/**
 * Copy the backup link to clipboard
 */
async function copyBackupLink() {
  const backupLinkInput = document.getElementById('backup-link');
  const copyBtn = document.getElementById('copy-backup-btn');
  if (!backupLinkInput) return;

  try {
    await navigator.clipboard.writeText(backupLinkInput.value);
    if (copyBtn) {
      copyBtn.textContent = 'Copied!';
      setTimeout(() => copyBtn.textContent = 'Copy Link', 2000);
    }
  } catch (err) {
    // Fallback
    backupLinkInput.select();
    document.execCommand('copy');
    if (copyBtn) {
      copyBtn.textContent = 'Copied!';
      setTimeout(() => copyBtn.textContent = 'Copy Link', 2000);
    }
  }
}

/**
 * Render the participant list
 */
function renderParticipants() {
  participantList.innerHTML = '';

  participants.forEach((p, index) => {
    const row = document.createElement('div');
    row.className = 'participant-row';
    row.innerHTML = `
      <span class="participant-number">${index + 1}</span>
      <input type="text" class="input-name" placeholder="Name"
             value="${escapeHtml(p.name)}" data-index="${index}">
      <input type="email" class="input-email" placeholder="Email"
             value="${escapeHtml(p.email)}" data-index="${index}">
      <button type="button" class="btn-remove" data-index="${index}"
              ${participants.length <= 3 ? 'disabled' : ''}>Remove</button>
    `;
    participantList.appendChild(row);
  });

  // Add event listeners to inputs and remove buttons
  document.querySelectorAll('.input-name').forEach(input => {
    input.addEventListener('input', (e) => {
      participants[e.target.dataset.index].name = e.target.value;
      saveState();
    });
  });

  document.querySelectorAll('.input-email').forEach(input => {
    input.addEventListener('input', (e) => {
      participants[e.target.dataset.index].email = e.target.value;
      saveState();
    });
  });

  document.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      removeParticipant(parseInt(e.target.dataset.index));
    });
  });
}

/**
 * Add a new participant row
 */
function addParticipant() {
  participants.push({ name: '', email: '' });
  renderParticipants();
  saveState();
  // Focus the new name input
  const inputs = document.querySelectorAll('.input-name');
  inputs[inputs.length - 1].focus();
}

/**
 * Remove a participant
 */
function removeParticipant(index) {
  if (participants.length <= 3) return;
  participants.splice(index, 1);
  renderParticipants();
  saveState();
}

/**
 * Handle the generate button click
 */
function handleGenerate() {
  hideError();
  hideWarning();

  // Get event metadata
  const eventMetadata = {
    eventName: document.getElementById('event-name').value.trim(),
    budget: document.getElementById('budget').value.trim(),
    date: document.getElementById('exchange-date').value
  };

  // Validate participants
  const validation = validateParticipants(participants);
  if (!validation.valid) {
    showError(validation.errors.join('\n'));
    return;
  }

  try {
    // Generate assignments
    const assignments = generateAssignments(participants);

    // Generate email data
    const baseUrl = window.location.origin + window.location.pathname
      .replace('index.html', '').replace(/\/$/, '');

    generatedEmails = generateEmailData(assignments, baseUrl, eventMetadata);

    // Show results with any warnings
    showResults(assignments, eventMetadata, validation.warnings);
  } catch (err) {
    showError(err.message);
  }
}

/**
 * Generate email data for all assignments
 */
function generateEmailData(assignments, baseUrl, eventMetadata) {
  return assignments.map(({ giver, receiver }) => {
    // Only include non-empty metadata
    const metadata = {};
    if (eventMetadata.eventName) metadata.eventName = eventMetadata.eventName;
    if (eventMetadata.budget) metadata.budget = eventMetadata.budget;
    if (eventMetadata.date) metadata.date = eventMetadata.date;

    const encryptedPayload = encryptAssignment(receiver.name, metadata);
    const personalLink = `${baseUrl}/reveal.html#${encryptedPayload}`;

    const subject = `Your Secret Gift Exchange Assignment${
      eventMetadata.eventName ? ` - ${eventMetadata.eventName}` : ''
    }`;

    const body = generateEmailBody(giver.name, personalLink, eventMetadata);

    return {
      to: giver.email,
      giverName: giver.name,
      receiverName: receiver.name,
      subject,
      body,
      link: personalLink
    };
  });
}

/**
 * Generate email body text from template
 */
function generateEmailBody(giverName, personalLink, eventMetadata) {
  const eventName = eventMetadata.eventName || 'Secret Gift Exchange';
  const budget = eventMetadata.budget || 'No specific budget set';

  let dateStr = 'TBD';
  if (eventMetadata.date) {
    dateStr = new Date(eventMetadata.date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  return emailTemplate
    .replace(/\{name\}/g, giverName)
    .replace(/\{eventName\}/g, eventName)
    .replace(/\{link\}/g, personalLink)
    .replace(/\{budget\}/g, budget)
    .replace(/\{date\}/g, dateStr);
}

/**
 * Regenerate all email bodies with current template
 */
function regenerateEmailBodies() {
  generatedEmails.forEach(email => {
    email.body = generateEmailBody(email.giverName, email.link, currentEventMetadata);
  });
  renderEmailCards();
}

/**
 * Render email cards
 */
function renderEmailCards() {
  emailList.innerHTML = '';
  generatedEmails.forEach((email, index) => {
    const card = document.createElement('div');
    card.className = 'email-card';
    card.innerHTML = `
      <div class="email-header">
        <span class="email-recipient">To: ${escapeHtml(email.to)}</span>
        <span class="email-giver">(${escapeHtml(email.giverName)})</span>
      </div>
      <div class="email-subject">Subject: ${escapeHtml(email.subject)}</div>
      <pre class="email-body">${escapeHtml(email.body)}</pre>
      <div class="email-actions">
        <button class="btn-copy" data-index="${index}">Copy Email</button>
        <a class="btn-mailto" href="${generateMailtoLink(email)}"
           target="_blank">Open in Email Client</a>
      </div>
    `;
    emailList.appendChild(card);
  });

  // Add copy button listeners
  document.querySelectorAll('.btn-copy').forEach(btn => {
    btn.addEventListener('click', (e) => {
      copyEmail(parseInt(e.target.dataset.index));
      e.target.textContent = 'Copied!';
      setTimeout(() => e.target.textContent = 'Copy Email', 2000);
    });
  });
}

/**
 * Show the results section
 */
function showResults(assignments, eventMetadata, warnings = []) {
  // Store metadata and assignments
  currentEventMetadata = eventMetadata;
  currentAssignments = assignments;

  entrySection.classList.add('hidden');
  resultsSection.classList.remove('hidden');

  // Show warnings if any
  if (warnings.length > 0) {
    showWarning(warnings.join('\n'));
  }

  // Ensure assignments are hidden and reveal button is visible
  assignmentsPreview.classList.add('hidden');
  if (revealAssignmentsSection) {
    revealAssignmentsSection.classList.remove('hidden');
  }

  // Initialize template editor
  const templateEditor = document.getElementById('template-editor');
  if (templateEditor) {
    templateEditor.value = emailTemplate;
    templateEditor.addEventListener('input', handleTemplateChange);
  }

  // Render email cards and backup link
  renderEmailCards();
  updateBackupLink();
}

/**
 * Handle template editor changes
 */
function handleTemplateChange(e) {
  emailTemplate = e.target.value;
  regenerateEmailBodies();
}

/**
 * Reset template to default
 */
function resetTemplate() {
  emailTemplate = DEFAULT_TEMPLATE;
  const templateEditor = document.getElementById('template-editor');
  if (templateEditor) {
    templateEditor.value = emailTemplate;
  }
  regenerateEmailBodies();
}

/**
 * Generate a mailto link
 */
function generateMailtoLink(email) {
  const subject = encodeURIComponent(email.subject);
  // Note: body length is limited in mailto links, may be truncated
  const body = encodeURIComponent(email.body);
  return `mailto:${email.to}?subject=${subject}&body=${body}`;
}

/**
 * Copy a single email to clipboard
 */
async function copyEmail(index) {
  const email = generatedEmails[index];
  const text = `To: ${email.to}\nSubject: ${email.subject}\n\n${email.body}`;

  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    // Fallback for older browsers
    fallbackCopy(text);
  }
}

/**
 * Copy all emails to clipboard
 */
async function copyAllEmails() {
  const allText = generatedEmails.map(email =>
    `${'='.repeat(50)}\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.body}`
  ).join('\n\n');

  try {
    await navigator.clipboard.writeText(allText);
    copyAllBtn.textContent = 'Copied All!';
    setTimeout(() => copyAllBtn.textContent = 'Copy All Emails', 2000);
  } catch (err) {
    fallbackCopy(allText);
  }
}

/**
 * Fallback copy method for older browsers
 */
function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

/**
 * Start over - reset to entry view
 */
function startOver() {
  resultsSection.classList.add('hidden');
  entrySection.classList.remove('hidden');
  generatedEmails = [];
  currentAssignments = [];

  // Re-render participants and reset reveal state
  renderParticipants();
  assignmentsPreview.classList.add('hidden');
  if (revealAssignmentsSection) {
    revealAssignmentsSection.classList.remove('hidden');
  }
}

/**
 * Show error message
 */
function showError(message) {
  errorDisplay.textContent = message;
  errorDisplay.classList.remove('hidden');
}

/**
 * Hide error message
 */
function hideError() {
  errorDisplay.classList.add('hidden');
}

/**
 * Show warning message
 */
function showWarning(message) {
  if (warningDisplay) {
    warningDisplay.textContent = message;
    warningDisplay.classList.remove('hidden');
  }
}

/**
 * Hide warning message
 */
function hideWarning() {
  if (warningDisplay) {
    warningDisplay.classList.add('hidden');
  }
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
