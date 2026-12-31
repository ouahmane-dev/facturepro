import { useState, useEffect } from 'react';
import { loadState, saveState } from '../utils/storage';

export default function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    const stored = loadState(key);
    if (stored !== null) return stored;
    return typeof initial === 'function' ? initial() : initial;
  });
  useEffect(() => { saveState(key, value); }, [key, value]);
  return [value, setValue];
}