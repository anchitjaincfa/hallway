import type { Metadata } from "next";
import PosterClient from "./PosterClient";

export const metadata: Metadata = { title: "Lobby poster" };

export default function Page() {
  return <PosterClient />;
}
