import { HomeExperience } from "@/components/home/home-experience";
import { loadPublicInventory } from "@/lib/inventory/public";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const items = await loadPublicInventory();
  return (
    <HomeExperience
      items={items}
      dilobotLive={Boolean(process.env.XAI_API_KEY?.trim())}
      fixtures={process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_UI_FIXTURES === "1"}
      photoSearch={process.env.NEXT_PUBLIC_PHOTO_SEARCH === "1"}
    />
  );
}
