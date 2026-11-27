import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { env } from "~/env";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { db } from "~/server/db";

const networkConfig = z.object({
  learningRate: z.number().positive().max(1),
  epochs: z.number().int().min(1).max(500),
  hiddenLayers: z.number().int().min(1).max(8),
  neuronsPerLayer: z.number().int().min(1).max(256),
});

export const neuralNetworkRouter = createTRPCRouter({
  train: protectedProcedure
    .input(
      z.object({
        fileContent: z.string().min(1).max(8_000_000),
        fileName: z.string().min(1).max(200),
        selectedFeatures: z.array(z.string().min(1)).min(1),
        targetOutput: z.string().min(1),
        modelName: z.string().min(1).max(120),
        nnConfig: networkConfig,
      }),
    )
    .mutation(async ({ input }) => {
      if (input.selectedFeatures.includes(input.targetOutput)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The target column cannot also be an input feature.",
        });
      }

      const model = await db.trainedModel.create({
        data: {
          name: input.modelName,
          features: input.selectedFeatures,
          target: input.targetOutput,
          config: input.nnConfig,
          status: "training",
          metrics: {},
        },
      });

      const base64Data = input.fileContent.split(",")[1];
      if (!base64Data) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The uploaded file could not be read.",
        });
      }

      const form = new FormData();
      const blob = new Blob([Buffer.from(base64Data, "base64")], {
        type: "text/csv",
      });
      form.append("file", blob, input.fileName);
      form.append("model_id", model.id);
      form.append("features", JSON.stringify(input.selectedFeatures));
      form.append("target", input.targetOutput);
      form.append("config", JSON.stringify(input.nnConfig));

      void fetch(`${env.ML_API_URL}/train`, {
        method: "POST",
        body: form,
      })
        .then(async (response) => {
          if (response.ok) return;

          let message = "The training service rejected the job.";
          try {
            const body = (await response.json()) as { detail?: unknown };
            if (typeof body.detail === "string" && body.detail) {
              message = body.detail;
            }
          } catch {
            message = response.statusText || message;
          }

          await db.trainedModel.update({
            where: { id: model.id },
            data: { status: "failed", error: message },
          });
        })
        .catch(async (error: unknown) => {
          const message =
            error instanceof Error
              ? error.message
              : "Could not reach the training service.";
          await db.trainedModel.update({
            where: { id: model.id },
            data: { status: "failed", error: message },
          });
        });

      return {
        modelId: model.id,
        status: "training" as const,
      };
    }),

  getStatus: protectedProcedure
    .input(z.object({ modelId: z.string() }))
    .query(async ({ input }) => {
      return db.trainedModel.findUnique({
        where: { id: input.modelId },
      });
    }),

  health: protectedProcedure.query(async () => {
    try {
      const response = await fetch(`${env.ML_API_URL}/health`);
      return { isHealthy: response.ok };
    } catch {
      return { isHealthy: false };
    }
  }),
});
