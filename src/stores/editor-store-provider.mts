"use client";

import { createContext, createElement, useContext, type ReactNode } from "react";
import { useStore } from "zustand";
import type { EditorSelectors } from "./editor-selectors.mts";
import type { EditorStore, EditorStoreState } from "./editor-store.mts";

const EditorContext = createContext<EditorStore | null>(null);

export function EditorStoreProvider({ store, children }: { store: EditorStore; children?: ReactNode }) {
  return createElement(EditorContext.Provider, { value: store }, children);
}

export function useEditorStoreApi(): EditorStore {
  const store = useContext(EditorContext);
  if (!store) throw new Error("Use useEditorStore within an EditorStoreProvider.");
  return store;
}

export function useEditorStore<Value>(selector: (state: EditorStoreState, selectors: EditorSelectors) => Value): Value {
  const store = useEditorStoreApi();
  return useStore(store, (state) => selector(state, store.selectors));
}
