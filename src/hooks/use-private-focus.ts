import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';

// Unmount journal data/photos while hidden; force a fresh permission check on
// navigation and foreground return, including web tab visibility changes.
export function usePrivateFocus() {
  const [scope, setScope] = useState({ visible: false, revision: 0 });
  useFocusEffect(useCallback(() => {
    const update = (visible: boolean) => setScope(previous => ({ visible, revision: previous.revision + 1 }));
    update(AppState.currentState === 'active' || AppState.currentState === null);
    const listener = AppState.addEventListener('change', state => update(state === 'active'));
    return () => { listener.remove(); update(false); };
  }, []));
  return scope;
}
