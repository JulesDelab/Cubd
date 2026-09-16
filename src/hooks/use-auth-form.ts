import { useRef, useState } from "react";
import { authError } from "../lib/auth";

export function useAuthForm() {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try { await action(); } catch (failure) { setError(authError(failure)); }
    finally { locked.current = false; setBusy(false); }
  };
  return { busy, error, setError, run };
}
