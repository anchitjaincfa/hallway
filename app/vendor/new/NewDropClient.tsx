"use client";

import { MountGate } from "@/components/MountGate";

// M3 owner: Agent C.
export default function NewDropClient() {
  return <MountGate>{() => <div className="wrap page"><h1>Post a drop</h1></div>}</MountGate>;
}
