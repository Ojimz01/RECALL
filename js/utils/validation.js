/**
 * Pure validation functions used by forms and repositories.
 * Each returns `{ valid, error }` so callers can display clear messages.
 */

const MAX_DECK_TITLE_LENGTH = 120;
const MAX_DECK_DESCRIPTION_LENGTH = 280;
const MAX_CARD_SIDE_LENGTH = 2000;

export const STUDY_RATINGS = Object.freeze({
  REMEMBERED: 'remembered',
  AGAIN: 'again',
});

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateDeckTitle(title) {
  const text = typeof title === 'string' ? title.trim() : '';

  if (!text) return { valid: false, error: 'Give your deck a title.' };
  if (text.length > MAX_DECK_TITLE_LENGTH) {
    return {
      valid: false,
      error: `Deck titles must be ${MAX_DECK_TITLE_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, error: null };
}

export function validateDeckDescription(description) {
  const text = typeof description === 'string' ? description.trim() : '';

  if (text.length > MAX_DECK_DESCRIPTION_LENGTH) {
    return {
      valid: false,
      error: `Descriptions must be ${MAX_DECK_DESCRIPTION_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, error: null };
}

export function validateCardSide(text, sideName = 'Side') {
  const value = typeof text === 'string' ? text.trim() : '';

  if (!value) return { valid: false, error: `${sideName} cannot be empty.` };
  if (value.length > MAX_CARD_SIDE_LENGTH) {
    return {
      valid: false,
      error: `${sideName} must be ${MAX_CARD_SIDE_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, error: null };
}

export function validateStudyRating(rating) {
  if (rating !== STUDY_RATINGS.REMEMBERED && rating !== STUDY_RATINGS.AGAIN) {
    return { valid: false, error: 'Choose Remembered or Review again.' };
  }
  return { valid: true, error: null };
}
