import VendorDropClient from "./VendorDropClient";

export default async function Page({ params }: { params: Promise<{ dropId: string }> }) {
  const { dropId } = await params;
  return <VendorDropClient dropId={dropId} />;
}
