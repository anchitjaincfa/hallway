"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/** The site origin, read on the client only (empty string on the server and during hydration). */
export function useOrigin(): string {
  return useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
}
