"use client";

import { MountGate } from "@/components/MountGate";

// M3 owner: Agent B. Printable lobby poster with a QR code to /b/<slug>.
export default function PosterClient() {
  return <MountGate>{() => <div className="wrap page"><h1>Lobby poster</h1></div>}</MountGate>;
}
