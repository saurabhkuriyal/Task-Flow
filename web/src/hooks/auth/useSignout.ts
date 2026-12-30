"use client";

import { useState } from "react";
import { ROUTES } from "@/constants/routes";
import { useUser } from "@/context/UserContext";
import { authService } from "@/services/auth.service";

export function useSignout() {
  const { clearUser } = useUser();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signoutError, setSignoutError] = useState<string | null>(null);

  async function signout() {
    setIsSigningOut(true);
    setSignoutError(null);

    try {
      await authService.signout();
    } catch {
      setSignoutError("Could not sign out. Try again.");
      setIsSigningOut(false);
      return;
    }

    clearUser();
    window.location.replace(ROUTES.AUTH.SIGNUP);
  }

  return { signout, isSigningOut, signoutError };
}
