"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import {
  submitOnboarding,
  checkUsernameAvailable,
  checkHandleAvailable,
  type OnboardingFormState,
} from "./actions";

const initialState: OnboardingFormState = {};

function FieldHint({
  error,
  available,
  checking,
  okMessage,
}: {
  error?: string;
  available?: boolean | null;
  checking?: boolean;
  okMessage?: string;
}) {
  if (error) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-red-400">
        <XCircle size={12} /> {error}
      </p>
    );
  }
  if (checking) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
        <Loader2 size={12} className="animate-spin" /> Checking availability…
      </p>
    );
  }
  if (available === true) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-emerald-400">
        <CheckCircle size={12} /> {okMessage ?? "Available!"}
      </p>
    );
  }
  if (available === false) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-red-400">
        <XCircle size={12} /> Already taken.
      </p>
    );
  }
  return null;
}

export default function OnboardingForm() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    submitOnboarding,
    initialState
  );

  // Username availability
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(
    null
  );
  const [usernameChecking, setUsernameChecking] = useState(false);

  // Handle availability
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [handleChecking, setHandleChecking] = useState(false);

  const handleUsernameBlur = useCallback(
    async (e: React.FocusEvent<HTMLInputElement>) => {
      const val = e.target.value.trim();
      if (!val || !/^[a-z0-9_]+$/.test(val)) {
        setUsernameAvailable(null);
        return;
      }
      setUsernameChecking(true);
      try {
        const { available } = await checkUsernameAvailable(val);
        setUsernameAvailable(available);
      } finally {
        setUsernameChecking(false);
      }
    },
    []
  );

  const handleHandleBlur = useCallback(
    async (e: React.FocusEvent<HTMLInputElement>) => {
      const val = e.target.value.trim();
      if (!val || !/^[a-z0-9._-]{3,30}$/.test(val)) {
        setHandleAvailable(null);
        return;
      }
      setHandleChecking(true);
      try {
        const { available } = await checkHandleAvailable(val);
        setHandleAvailable(available);
      } finally {
        setHandleChecking(false);
      }
    },
    []
  );

  useEffect(() => {
    if (state.success) {
      router.replace("/");
    }
  }, [state.success, router]);

  // Redirect on success
  if (state.success) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <CheckCircle size={40} className="text-emerald-400" />
        <p className="text-lg font-semibold text-white">
          Account set up! Redirecting…
        </p>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-control border border-slate-700 bg-veyro-bg px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-veyro-coral focus:outline-none focus:ring-1 focus:ring-veyro-coral transition";
  const labelClass = "mb-1.5 block text-sm font-medium text-slate-300";

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-card border border-slate-700 bg-veyro-surface p-8 shadow-2xl"
    >
      {/* Global error */}
      {state.error && (
        <div className="rounded-lg border border-red-800 bg-red-950/50 px-4 py-3 text-sm text-red-400">
          {state.error}
        </div>
      )}

      {/* Username */}
      <div>
        <label htmlFor="username" className={labelClass}>
          Username
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          placeholder="e.g. john_doe"
          className={inputClass}
          onBlur={handleUsernameBlur}
          onChange={() => setUsernameAvailable(null)}
          pattern="[a-z0-9_]+"
          required
        />
        <FieldHint
          error={state.fieldErrors?.username}
          available={usernameAvailable}
          checking={usernameChecking}
          okMessage="Username is available!"
        />
        {!state.fieldErrors?.username && (
          <p className="mt-1 text-xs text-slate-500">
            Lowercase letters, numbers, and underscores only.
          </p>
        )}
      </div>

      {/* Display Name */}
      <div>
        <label htmlFor="display_name" className={labelClass}>
          Display name
        </label>
        <input
          id="display_name"
          name="display_name"
          type="text"
          placeholder="e.g. John Doe"
          maxLength={50}
          className={inputClass}
          required
        />
        <FieldHint error={state.fieldErrors?.display_name} />
      </div>

      {/* Channel Name */}
      <div>
        <label htmlFor="channel_name" className={labelClass}>
          Channel name
        </label>
        <input
          id="channel_name"
          name="channel_name"
          type="text"
          placeholder="e.g. John's Gaming Channel"
          maxLength={100}
          className={inputClass}
          required
        />
        <FieldHint error={state.fieldErrors?.channel_name} />
      </div>

      {/* Handle */}
      <div>
        <label htmlFor="handle" className={labelClass}>
          Channel handle
        </label>
        <div className="flex items-center">
          <span className="flex h-11 items-center rounded-l-xl border border-r-0 border-slate-700 bg-slate-800 px-3 text-sm text-slate-400">
            @
          </span>
          <input
            id="handle"
            name="handle"
            type="text"
            placeholder="yourhandle"
            minLength={3}
            maxLength={30}
            className="w-full rounded-r-control border border-slate-700 bg-veyro-bg px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-veyro-coral focus:outline-none focus:ring-1 focus:ring-veyro-coral transition"
            onBlur={handleHandleBlur}
            onChange={() => setHandleAvailable(null)}
            pattern="[a-z0-9._\-]{3,30}"
            required
          />
        </div>
        <FieldHint
          error={state.fieldErrors?.handle}
          available={handleAvailable}
          checking={handleChecking}
          okMessage="Handle is available!"
        />
        {!state.fieldErrors?.handle && (
          <p className="mt-1 text-xs text-slate-500">
            3–30 characters: lowercase letters, numbers, dots, underscores, or hyphens.
          </p>
        )}
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        loading={isPending}
        className="mt-2"
      >
        {isPending ? "Setting up…" : "Create my account"}
      </Button>
    </form>
  );
}
