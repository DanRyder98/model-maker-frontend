import { AnimatedHome } from "./_components/AnimatedHome";

import { auth } from "~/server/auth";
import { HydrateClient } from "~/trpc/server";

export default async function Home() {
  const session = await auth();

  return (
    <HydrateClient>
      <AnimatedHome session={session} />
    </HydrateClient>
  );
}
