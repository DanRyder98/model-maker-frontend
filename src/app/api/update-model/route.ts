import { type Prisma } from "@prisma/client";
import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { env } from "~/env";
import { db } from "~/server/db";

const updateSchema = z.object({
  modelId: z.string().min(1),
  status: z.enum(["training", "completed", "failed"]),
  metrics: z
    .object({
      training_loss: z.number(),
      validation_loss: z.number(),
      test_loss: z.number(),
      r2_score: z.number(),
      sample_predictions: z.array(
        z.object({
          actual: z.number(),
          predicted: z.number(),
        }),
      ),
      training_history: z.object({
        loss: z.array(z.number()),
        val_loss: z.array(z.number()),
        epochs: z.array(z.number()),
      }),
    })
    .optional(),
  error: z.string().optional(),
  progress: z
    .object({
      current_epoch: z.number(),
      current_loss: z.number(),
      current_val_loss: z.number(),
    })
    .optional(),
});

function isAuthorized(request: Request) {
  const provided = Buffer.from(request.headers.get("x-callback-secret") ?? "");
  const expected = Buffer.from(env.CALLBACK_SECRET);
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = updateSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!payload.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const body = payload.data;
  const data: Prisma.TrainedModelUpdateInput = { status: body.status };

  if (body.metrics) {
    data.metrics = body.metrics as Prisma.InputJsonValue;
  }
  if (body.progress) {
    data.progress = body.progress as Prisma.InputJsonValue;
  }
  if (body.status === "failed") {
    data.error = body.error ?? "Training failed.";
  }
  if (body.status === "completed") {
    data.error = null;
  }

  try {
    const updatedModel = await db.trainedModel.update({
      where: { id: body.modelId },
      data,
    });
    return NextResponse.json({
      id: updatedModel.id,
      status: updatedModel.status,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update model" },
      { status: 500 },
    );
  }
}
