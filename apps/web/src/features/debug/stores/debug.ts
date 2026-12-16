import { create } from 'zustand';

export interface DebugState {
  eventHistory: {
    timestamp: number;
    type: keyof AppEvents;
    payload: AppEvents[keyof AppEvents];
  }[];
  isEventHistoryEnabled: boolean;
  isAuthorized: boolean;
}

export interface DebugStateActions {
  pushEventToHistory: (
    type: keyof AppEvents,
    payload: AppEvents[keyof AppEvents],
  ) => void;
  setIsEventHistoryEnabled: (isHistoryEnabled: boolean) => void;
  clearEventHistory: () => void;
  setIsAuthorized: (isAuthorized: boolean) => void;
}

export interface DebugStore extends DebugState, DebugStateActions {}

const initialState: DebugState = {
  eventHistory: [],
  isEventHistoryEnabled: false,
  isAuthorized: false,
};

export const useDebugStore = create<DebugStore>((set) => ({
  ...initialState,
  pushEventToHistory: (type, payload) =>
    set((state) => ({
      eventHistory: [
        { type, payload, timestamp: Date.now() },
        ...state.eventHistory,
      ].slice(0, 100),
    })),
  setIsEventHistoryEnabled: (isHistoryEnabled) =>
    set({ isEventHistoryEnabled: isHistoryEnabled }),
  clearEventHistory: () => set({ eventHistory: [] }),
  setIsAuthorized: (isAuthorized) => set({ isAuthorized }),
}));
