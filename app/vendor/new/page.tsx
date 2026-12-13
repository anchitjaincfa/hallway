import type { Metadata } from "next";
import NewDropClient from "./NewDropClient";

export const metadata: Metadata = { title: "Post a drop" };

export default function Page() {
  return <NewDropClient />;
}
