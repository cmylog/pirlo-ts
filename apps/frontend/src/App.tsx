import { useState } from "react";
import {
  ClerkProvider,
  SignedIn,
  SignedOut,
  SignInButton,
  UserButton,
} from "@clerk/clerk-react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { publicApi, useApiClient } from "@/api";
import { API_URL, CLERK_PUBLISHABLE_KEY } from "@/config/env";
import { ZHealthResponse } from "@pirlo/zod";
const client = new QueryClient();
function Profile() {
  const api = useApiClient();
  const [message, setMessage] = useState("");
  return (
    <form
      className="mt-6 flex flex-wrap items-center gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const displayName = String(
          new FormData(e.currentTarget).get("displayName"),
        );
        try {
          const result = await api.saveProfile({ body: { displayName } });
          setMessage(
            result.status === 200 ? "Profile saved" : "Unable to save profile",
          );
        } catch {
          setMessage("API unavailable");
        }
      }}
    >
      <UserButton />
      <input
        className="border rounded px-3 py-2"
        name="displayName"
        required
        maxLength={80}
        aria-label="Display name"
        placeholder="Display name"
      />
      <button type="submit">Save</button>
      <span role="status">{message}</span>
    </form>
  );
}
function Status() {
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ["status"],
    queryFn: async () =>
      ZHealthResponse.parse((await publicApi.Health.getHealth()).body),
    retry: false,
  });
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-slate-900">
      <h1 className="text-3xl font-semibold tracking-tight">
        Pirlo <span className="text-slate-500">/ API status</span>
      </h1>
      <div
        className="my-8 divide-y rounded-xl border px-5 shadow-sm"
        aria-live="polite"
      >
        <p className="flex justify-between py-4">
          API{" "}
          <strong>
            {isError ? "Unreachable" : (data?.status ?? "Checking…")}
          </strong>
        </p>
        {!isError &&
          data &&
          Object.entries(data.checks).map(
            ([name, check]) =>
              check && (
                <p className="flex justify-between py-4 capitalize" key={name}>
                  {name}
                  <span className="normal-case">
                    {check.status} · {check.response_time}
                  </span>
                </p>
              ),
          )}
      </div>
      <div className="flex items-center gap-5">
        <button
          className="rounded-lg bg-slate-900 px-4 py-2 text-white"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          Refresh
        </button>
        <a className="underline" href={`${API_URL}/docs`}>
          API reference
        </a>
      </div>
      {CLERK_PUBLISHABLE_KEY && (
        <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
          <div className="mt-8">
            <SignedOut>
              <SignInButton />
            </SignedOut>
            <SignedIn>
              <Profile />
            </SignedIn>
          </div>
        </ClerkProvider>
      )}
    </main>
  );
}
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <Status />
    </QueryClientProvider>
  );
}
