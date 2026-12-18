import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  JWT_SECRET: z.preprocess(emptyToUndefined, z.string().min(8).default("dev-only-change-in-production")),
  JWT_EXPIRES_IN: z.preprocess(emptyToUndefined, z.string().default("1d")),
  FRONTEND_URL: z.preprocess(emptyToUndefined, z.string().url().default("http://localhost:5173")),

  // Optional integration credentials (never required for server startup)
  GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  GEMINI_MODEL: z.preprocess(emptyToUndefined, z.string().default("gemini-2.5-flash")),
  GITHUB_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  GITHUB_OWNER: z.preprocess(emptyToUndefined, z.string().optional()),
  GITHUB_REPO: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_REDIRECT_URI: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_REFRESH_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  DISCORD_BOT_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  DISCORD_GUILD_ID: z.preprocess(emptyToUndefined, z.string().optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
