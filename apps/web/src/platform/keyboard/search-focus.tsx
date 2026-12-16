'use client';

import {
  createContext,
  type PropsWithChildren,
  type RefObject,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react';

export type SearchInputRegistration = {
  /** Higher values win when several search fields are mounted. */
  priority: number;
  ref: RefObject<HTMLInputElement | null>;
};

type SearchFocusContextValue = {
  register: (registration: SearchInputRegistration) => () => void;
  /**
   * Focuses the highest-priority registered search field. When none is
   * focusable, remembers the request so the next registered field takes focus
   * after navigation.
   */
  requestFocus: () => boolean;
};

const SearchFocusContext = createContext<SearchFocusContextValue | null>(null);

export function useSearchFocus(): SearchFocusContextValue {
  const context = useContext(SearchFocusContext);

  if (!context) {
    throw new Error('useSearchFocus must be used inside SearchFocusProvider');
  }

  return context;
}

export function SearchFocusProvider({ children }: PropsWithChildren) {
  const registrations = useRef(new Set<SearchInputRegistration>());
  const pending = useRef(false);

  const focus = useCallback(() => {
    const ordered = [...registrations.current].sort(
      (left, right) => right.priority - left.priority,
    );

    for (const { ref } of ordered) {
      const input = ref.current;

      if (!input) {
        continue;
      }

      input.focus();

      if (document.activeElement === input) {
        input.select();
        return true;
      }
    }

    return false;
  }, []);

  const register = useCallback(
    (registration: SearchInputRegistration) => {
      registrations.current.add(registration);

      if (pending.current && focus()) {
        pending.current = false;
      }

      return () => {
        registrations.current.delete(registration);
      };
    },
    [focus],
  );

  const requestFocus = useCallback(() => {
    if (focus()) {
      return true;
    }

    pending.current = true;
    return false;
  }, [focus]);

  const value = useMemo(
    () => ({ register, requestFocus }),
    [register, requestFocus],
  );

  return (
    <SearchFocusContext.Provider value={value}>
      {children}
    </SearchFocusContext.Provider>
  );
}
