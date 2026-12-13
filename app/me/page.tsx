import type { Metadata } from "next";
import MeClient from "./MeClient";

export const metadata: Metadata = { title: "Your drops" };

export default function Page() {
  return <MeClient />;
}
