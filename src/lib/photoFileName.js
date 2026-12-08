/*
 * Reads a candidate's name and course out of a photo's file name, so
 * "GELEN A. REVILLA     BS SECONDARY EDUCATION .png" fills both boxes.
 * The name and course are split by a run of 2+ spaces, a tab, " - ", or "_".
 * With only single spaces, the course starts at its degree word (BS, BSED,
 * B.S., BACHELOR...) in capitals, after at least two name words.
 * Camera names (IMG_2041, "WhatsApp Image 2026-...") carry digits, and a
 * name never does, so those give nothing. Capitals are left as typed - the
 * Aa button fixes them.
 */
import { DEGREES } from './properCase.js';

const COURSE_WORDS = new Set([...DEGREES, 'BACHELOR', 'MASTER', 'MASTERS', 'DOCTOR', 'DIPLOMA', 'ASSOCIATE']);

/* the index of the word a course starts at, or -1. Capitals only, so "Ma" in a name isn't "MA". */
function courseStart(words) {
  return words.findIndex((word, index) => index >= 2 && COURSE_WORDS.has(word.replace(/\./g, '')));
}

export function infoFromFileName(fileName) {
  const base = (fileName ?? '').replace(/\.[^.]+$/, '');
  let [name = '', ...rest] = base.split(/\s{2,}|\t|\s+[-–]\s+|\s*_\s*/).map((part) => part.trim()).filter(Boolean);
  if (!name.includes(' ') || /\d/.test(name)) return null;
  if (!rest.length) {
    const words = name.split(' ');
    const at = courseStart(words);
    if (at > 0) [name, rest] = [words.slice(0, at).join(' '), [words.slice(at).join(' ')]];
  }
  return { name, course: rest.join(' ') };
}
