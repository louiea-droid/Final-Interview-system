/*
 * The department list, stored at settings/departments and edited on the
 * Settings page. Until it's first saved, the list is the company's fixed one
 * plus any department already used on a hire (startingDepartments).
 */
import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';

import { db } from './firebase/firestore';
import { departmentsDoc } from './firebase/collections';
import { hiresIn, normalizeDepartments, startingDepartments } from './hiring';

/** The saved list, or null while nothing has been saved yet. */
export function subscribeDepartments(listener) {
  return onSnapshot(departmentsDoc, (snapshot) => {
    const list = snapshot.data()?.list;
    listener(Array.isArray(list) ? normalizeDepartments(list) : null);
  });
}

export const saveDepartments = (list) => setDoc(departmentsDoc, { list: normalizeDepartments(list) });

/* Saves the renamed list and moves every hire in the old department to the
   new name, all in one write, so the list and the hires never disagree.
   ponytail: one batch holds 500 writes, so this tops out at ~499 hires per department. */
export function saveRename(list, rows, from, to) {
  const batch = writeBatch(db);
  batch.set(departmentsDoc, { list: normalizeDepartments(list) });
  for (const row of hiresIn(rows, from)) {
    batch.update(doc(collection(db, 'candidates'), row.id), { department: to.trim() });
  }
  return batch.commit();
}

/** The live department list for pages that already hold the candidate rows. */
export function useDepartments(rows) {
  const [saved, setSaved] = useState(null);
  useEffect(() => subscribeDepartments(setSaved), []);
  return useMemo(() => saved ?? startingDepartments(rows), [saved, rows]);
}
