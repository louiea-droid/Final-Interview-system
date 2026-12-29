import { nameKey } from './staff.js';

/**
 * Who already has the name typed in `forms[index]`: a saved candidate (the
 * latest interview when there are several), else an earlier card in the same form.
 * Capitals and extra spaces are ignored. Null when the name is free or empty.
 */
export function findDuplicate(forms, index, candidates) {
  const key = nameKey(forms[index].name);
  if (!key) return null;
  const saved = candidates
    .filter((c) => nameKey(c.name) === key)
    .sort((a, b) => (b.interview_date || '').localeCompare(a.interview_date || ''))[0];
  if (saved) return { candidate: saved };
  const card = forms.slice(0, index).findIndex((form) => nameKey(form.name) === key);
  return card < 0 ? null : { card: card + 1 };
}
