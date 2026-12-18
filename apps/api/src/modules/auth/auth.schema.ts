import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;
