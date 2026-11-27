"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { type Session } from "next-auth";
import { NeuralNetworkForm } from "./NeuralNetworkForm";
import { AppPasswordForm } from "./AppPasswordForm";

export function AnimatedHome({ session }: { session: Session | null }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 1.75 }}
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden"
    >
      <div className="gradient-bg" />
      <div className="gradient-bg-2" />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.75, delay: 0.75 }}
        className="container relative z-10 flex flex-col items-center justify-center gap-12 px-4 py-16"
      >
        <div className="flex flex-col items-center gap-2">
          <motion.div
            initial={{
              scale: 1,
              filter:
                "brightness(1) drop-shadow(0 0 0px rgba(255, 165, 165, 0))",
            }}
            whileHover={{
              scale: 1.05,
              filter:
                "brightness(1.05) drop-shadow(0 0 35px rgba(255, 255, 255, 0.47))",
              transition: { duration: 0.5 },
            }}
          >
            <Image
              src="/ModelMakerLogo.png"
              alt="Model Maker Logo"
              width={500}
              height={500}
              className="mb-8 rounded-lg"
            />
          </motion.div>
          <div className="flex flex-col items-center justify-center gap-4">
            {!session && <AppPasswordForm />}
            {session && (
              <p className="text-center text-2xl text-white">
                Logged in as {session.user?.name}
              </p>
            )}
            {session && (
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Link
                  href="/api/auth/signout"
                  className="rounded-full bg-white/10 px-10 py-3 font-semibold no-underline transition hover:bg-white/20"
                >
                  Sign out
                </Link>
              </motion.div>
            )}
          </div>
        </div>

        {session?.user && <NeuralNetworkForm />}
      </motion.div>
    </motion.main>
  );
}
