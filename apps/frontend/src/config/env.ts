import { z } from "zod";
export const API_URL = z
  .string()
  .url()
  .default("http://localhost:8080")
  .parse(import.meta.env.VITE_API_URL);
export const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
