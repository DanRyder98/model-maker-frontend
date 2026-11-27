"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { api } from "~/trpc/react";
import { motion } from "framer-motion";

export function AppPasswordForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isAnimating, setIsAnimating] = useState(false);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    setAudio(new Audio("/buttonClick.wav"));
  }, []);

  const verifyPassword = api.auth.verifyAppPassword.useMutation({
    onSuccess: async (result) => {
      if (!result.success) {
        setError("Invalid password");
        setIsAnimating(false);
        return;
      }

      const signInResult = await signIn("credentials", {
        password,
        redirect: false,
        callbackUrl: "/",
      });

      if (signInResult?.error) {
        setError("Could not sign in");
        setIsAnimating(false);
        return;
      }

      window.location.assign("/");
    },
    onError: () => {
      setError("Could not sign in");
      setIsAnimating(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsAnimating(true);
    setError("");
    verifyPassword.mutate({ password });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`flex flex-col gap-4 transition-all duration-300 ease-in-out ${
        isAnimating ? "opacity-50" : "opacity-100"
      }`}
    >
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Enter app password"
        className="rounded-md bg-white/10 px-4 py-2 text-white"
        disabled={isAnimating}
      />
      {error && <p className="text-red-500">{error}</p>}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        type="submit"
        className="rounded-full bg-white/10 px-10 py-3 font-semibold hover:bg-white/20"
        disabled={isAnimating}
        onClick={() => audio?.play()}
      >
        Verify Password
      </motion.button>
    </form>
  );
}
