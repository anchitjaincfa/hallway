import Link from "next/link";
import { BRAND } from "@/lib/hallway";

// M3 owner: Agent D (landing). Server-rendered; no demo state needed here.
export default function Home() {
  return (
    <div className="wrap page stack">
      <h1>{BRAND.name}</h1>
      <p className="lede">{BRAND.tagline}</p>
      <div className="row">
        <Link className="btn btn-primary" href="/b/calloway">
          Open the demo building
        </Link>
        <Link className="btn btn-secondary" href="/how-it-works">
          How it works
        </Link>
      </div>
    </div>
  );
}
