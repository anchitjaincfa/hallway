import DropClient from "./DropClient";

export default async function Page({ params }: { params: Promise<{ slug: string; dropId: string }> }) {
  const { slug, dropId } = await params;
  return <DropClient slug={slug} dropId={dropId} />;
}
