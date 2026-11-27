import { timingSafeEqual } from "crypto";
import { z } from "zod";

import { env } from "~/env";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

export const authRouter = createTRPCRouter({
  verifyAppPassword: publicProcedure
    .input(z.object({ password: z.string() }))
    .mutation(({ input }) => {
      const provided = Buffer.from(input.password);
      const expected = Buffer.from(env.APP_PASSWORD);
      const matches =
        provided.length === expected.length &&
        timingSafeEqual(provided, expected);

      return { success: matches };
    }),
});
