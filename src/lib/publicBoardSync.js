/*
 * The public copy of the board's people, at publicBoard/data - the only thing
 * about candidates and staff that /visual (or anyone signed out) can read.
 * An open admin page keeps it up to date; publicBoard.js decides what's in it.
 */

import { useEffect, useRef } from 'react';
import { getDoc, onSnapshot, setDoc } from 'firebase/firestore';

import { useToast } from '../components/ToastProvider';
import { layoutKey } from './boards';
import { normalizeBoardSettings } from './boardSettings';
import { nowKey } from './candidateVisibility';
import { boardSettingsDoc, candidatesCollection, publicBoardDoc, staffCollection } from './firebase/collections';
import { publicBoardData } from './publicBoard';

/** Calls `listener` with { candidates, staff } now and after each change. */
export function subscribePublicBoard(listener) {
  return onSnapshot(publicBoardDoc, (snapshot) => {
    const data = snapshot.data();
    listener({ candidates: data?.candidates ?? [], staff: data?.staff ?? [] });
  });
}

const RECHECK_MS = 5 * 60 * 1000;

/** Mounted once, by the admin shell. */
export function usePublicBoardSync() {
  const showToast = useToast();
  const toastRef = useRef(showToast);
  toastRef.current = showToast;

  useEffect(() => {
    const live = {}; // candidates, staff, settings - each once the server has sent it
    let savedKey; // what publicBoard/data holds; undefined until read
    let busy = false;
    let again = false;
    let warned = false;
    let stopped = false;

    async function sync() {
      if (stopped || !live.candidates || !live.staff || !live.settings) return;
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      try {
        if (savedKey === undefined) savedKey = layoutKey((await getDoc(publicBoardDoc)).data() ?? null);
        const next = publicBoardData(live.candidates, live.staff, live.settings, nowKey());
        const key = layoutKey(next);
        if (key !== savedKey && !stopped) {
          await setDoc(publicBoardDoc, next);
          savedKey = key;
          warned = false;
        }
      } catch (error) {
        console.warn('Could not update the public board copy:', error);
        if (!warned && !stopped) {
          warned = true;
          toastRef.current.error("The TV couldn't be updated with your latest changes. Check that you're signed in as an admin.");
        }
      }
      busy = false;
      if (again) {
        again = false;
        sync();
      }
    }

    /* Only what the server has confirmed: an offline start reads as empty, and a
       save still on its way may be refused - neither may reach the TV. */
    const follow = (source, name, read) =>
      onSnapshot(
        source,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
          live[name] = read(snapshot);
          sync();
        },
        (error) => console.warn(`Could not follow ${name} for the public board copy:`, error)
      );
    const rows = (snapshot) => snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));

    const stops = [
      follow(candidatesCollection, 'candidates', rows),
      follow(staffCollection, 'staff', rows),
      follow(boardSettingsDoc, 'settings', (snapshot) => normalizeBoardSettings(snapshot.data())),
    ];
    // days pass without a database change: the 30 days ahead move on, and finished interviews drop out
    const timer = window.setInterval(sync, RECHECK_MS);
    return () => {
      stopped = true;
      stops.forEach((stop) => stop());
      window.clearInterval(timer);
    };
  }, []);
}
