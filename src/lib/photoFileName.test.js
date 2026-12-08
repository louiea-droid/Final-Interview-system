// Run with: node src/lib/photoFileName.test.js
import assert from 'node:assert/strict';

import { infoFromFileName } from './photoFileName.js';

assert.deepEqual(infoFromFileName('GELEN A. REVILLA     BS SECONDARY EDUCATION .png'), {
  name: 'GELEN A. REVILLA',
  course: 'BS SECONDARY EDUCATION',
});
assert.deepEqual(infoFromFileName('Juan Dela Cruz - BS Nursing.jpg'), { name: 'Juan Dela Cruz', course: 'BS Nursing' });
assert.deepEqual(infoFromFileName('Ana Reyes\tBSIT.webp'), { name: 'Ana Reyes', course: 'BSIT' });
// the upload page's own example: first names, then the family initial
assert.deepEqual(infoFromFileName('JOHN JUAN P.  BS NURSING.jpg'), { name: 'JOHN JUAN P.', course: 'BS NURSING' });
// an underscore between name and course
assert.deepEqual(infoFromFileName('LORRAINE M. HARINA_BS ACCOUNTANCY.jpg'), { name: 'LORRAINE M. HARINA', course: 'BS ACCOUNTANCY' });
assert.deepEqual(infoFromFileName('FATIMA KAMILLE DALUGDUG_BS CRIMINOLOGY.png'), { name: 'FATIMA KAMILLE DALUGDUG', course: 'BS CRIMINOLOGY' });
assert.deepEqual(infoFromFileName('JONI GRACE B. PATAGOC _ BS PHYSICAL EDUCATION.png'), { name: 'JONI GRACE B. PATAGOC', course: 'BS PHYSICAL EDUCATION' });
// one space only: the course starts at its degree word
assert.deepEqual(infoFromFileName('JAMEEL A. BS COMPUTER SCIENCE.png'), { name: 'JAMEEL A.', course: 'BS COMPUTER SCIENCE' });
assert.deepEqual(infoFromFileName('Ana Reyes BSED English.jpg'), { name: 'Ana Reyes', course: 'BSED English' });
assert.deepEqual(infoFromFileName('JUAN CRUZ BACHELOR OF ARTS.jpg'), { name: 'JUAN CRUZ', course: 'BACHELOR OF ARTS' });
// a degree word as the first word isn't a split (no name before it)
assert.deepEqual(infoFromFileName('Ba Lee Chan.png'), { name: 'Ba Lee Chan', course: '' });
// just a name
assert.deepEqual(infoFromFileName('Maria Santos.png'), { name: 'Maria Santos', course: '' });
// a hyphenated name isn't a separator
assert.deepEqual(infoFromFileName('Anne-Marie Lopez.png'), { name: 'Anne-Marie Lopez', course: '' });
// camera and app names give nothing
assert.equal(infoFromFileName('IMG_2041.jpg'), null);
assert.equal(infoFromFileName('WhatsApp Image 2026-11-30 at 10.01.22.jpeg'), null);
assert.equal(infoFromFileName('photo (1).png'), null);
assert.equal(infoFromFileName('portrait.png'), null);
assert.equal(infoFromFileName(undefined), null);

console.log('photoFileName tests passed');
