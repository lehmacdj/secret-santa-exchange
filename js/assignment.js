/**
 * Assignment algorithm for Secret Gift Exchange
 * Uses a single Hamiltonian cycle to guarantee:
 * - No self-assignments (A -> A)
 * - No 2-cycles/swaps (A -> B and B -> A)
 */

/**
 * Generate a cryptographically secure random integer in [0, max)
 * @param {number} max - Upper bound (exclusive)
 * @returns {number} Random integer
 */
function secureRandomInt(max) {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0] % max;
}

/**
 * Fisher-Yates shuffle using crypto.getRandomValues()
 * @param {Array} array - Array to shuffle (modified in place)
 * @returns {Array} The shuffled array
 */
function secureShuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/**
 * Generate gift exchange assignments
 * Creates a single cycle where each person gives to the next
 *
 * @param {Array<{name: string, email: string}>} participants - List of participants
 * @returns {Array<{giver: Object, receiver: Object}>} Assignment pairs
 * @throws {Error} If fewer than 3 participants
 */
export function generateAssignments(participants) {
  if (participants.length < 3) {
    throw new Error('Need at least 3 participants to avoid swaps');
  }

  // Create a shuffled copy
  const shuffled = secureShuffle([...participants]);

  // Create cycle: each person gives to the next in shuffled order
  // Last person gives to first
  const assignments = [];
  for (let i = 0; i < shuffled.length; i++) {
    assignments.push({
      giver: shuffled[i],
      receiver: shuffled[(i + 1) % shuffled.length]
    });
  }

  return assignments;
}

/**
 * Validate participants list
 * @param {Array<{name: string, email: string}>} participants
 * @returns {{valid: boolean, errors: string[], warnings: string[]}}
 */
export function validateParticipants(participants) {
  const errors = [];
  const warnings = [];

  if (participants.length < 3) {
    errors.push('Need at least 3 participants (2 people would always swap)');
  }

  const emails = new Set();
  const names = new Set();

  participants.forEach((p, i) => {
    if (!p.name || !p.name.trim()) {
      errors.push(`Participant ${i + 1}: Name is required`);
    } else if (names.has(p.name.trim().toLowerCase())) {
      warnings.push(`Participant ${i + 1} has the same name "${p.name}" as another participant`);
    } else {
      names.add(p.name.trim().toLowerCase());
    }

    if (!p.email || !p.email.trim()) {
      errors.push(`Participant ${i + 1}: Email is required`);
    } else if (emails.has(p.email.trim().toLowerCase())) {
      errors.push(`Participant ${i + 1}: Duplicate email "${p.email}"`);
    } else {
      emails.add(p.email.trim().toLowerCase());
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
