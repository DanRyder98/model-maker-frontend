import { authRouter } from "~/server/api/routers/auth";
import { modelRouter } from "~/server/api/routers/model";
import { neuralNetworkRouter } from "~/server/api/routers/neural-network";
import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";

export const appRouter = createTRPCRouter({
  neuralNetwork: neuralNetworkRouter,
  model: modelRouter,
  auth: authRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
