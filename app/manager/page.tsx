import type { Metadata } from "next";
import ManagerClient from "./ManagerClient";

export const metadata: Metadata = { title: "Property manager" };

export default function Page() {
  return <ManagerClient />;
}
