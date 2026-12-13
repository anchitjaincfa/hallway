import type { Metadata } from "next";
import VendorClient from "./VendorClient";

export const metadata: Metadata = { title: "Vendor" };

export default function Page() {
  return <VendorClient />;
}
