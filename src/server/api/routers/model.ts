import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import type { TrainedModel } from "~/types/model";

export const modelRouter = createTRPCRouter({
  getAll: protectedProcedure.query(async ({ ctx }): Promise<TrainedModel[]> => {
    const models = await ctx.db.trainedModel.findMany({
      where: { status: "completed" },
      orderBy: { createdAt: "desc" },
    });

    return models.map((model) => ({
      id: model.id,
      name: model.name ?? "",
      features: model.features,
      target: model.target ?? "",
      config: model.config as TrainedModel["config"],
      metrics: model.metrics as TrainedModel["metrics"],
      status: model.status as TrainedModel["status"],
      error: model.error,
      progress: model.progress as TrainedModel["progress"],
      createdAt: new Date(model.createdAt),
    }));
  }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.trainedModel.findUnique({
        where: { id: input.id },
      });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.trainedModel.delete({
        where: { id: input.id },
      });
    }),
});
