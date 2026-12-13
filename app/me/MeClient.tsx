"use client";

import { MountGate } from "@/components/MountGate";

// M3 owner: Agent A.
export default function MeClient() {
  return <MountGate>{() => <div className="wrap page"><h1>Your drops</h1></div>}</MountGate>;
}
