import BuildingClient from "./BuildingClient";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BuildingClient slug={slug} />;
}
