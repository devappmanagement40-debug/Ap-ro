import { z } from "zod";

export const MAX_LEADER_SALARY_USDT = 9_999_999_999_999.99;
export const MAX_LEADER_SALARY_REWARD_USDT = 9_999_999.99999999;
export const MAX_LEADER_SALARY_SORT_ORDER = 2_147_483_647;

const numericInput = z.preprocess(
  (value) => typeof value === "string" && value.trim() !== "" ? Number(value) : value,
  z.number().finite(),
);

const nameSchema = z.string().trim().min(1).max(200);
const descriptionSchema = z.string().trim().max(2_000);
const localImageUrlSchema = z.string().trim().max(500).refine(
  (value) => value === "" || /^\/(?!\/)[A-Za-z0-9._/-]+$/.test(value),
  "L’image doit être ajoutée depuis la galerie du site",
);
const investmentThresholdSchema = numericInput.pipe(
  z.number()
    .positive()
    .max(MAX_LEADER_SALARY_USDT)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-5, {
      message: "Le seuil doit avoir au plus deux décimales",
    }),
);
const rewardUsdtSchema = numericInput.pipe(
  z.number()
    .positive()
    .max(MAX_LEADER_SALARY_REWARD_USDT)
    .refine((value) => Math.abs(value * 100_000_000 - Math.round(value * 100_000_000)) < 1e-5, {
      message: "Le gain doit avoir au plus huit décimales",
    }),
);
const sortOrderSchema = numericInput.pipe(
  z.number().int().min(0).max(MAX_LEADER_SALARY_SORT_ORDER),
);

export const leaderSalaryTierCreateSchema = z.object({
  name: nameSchema,
  description: descriptionSchema.default(""),
  imageUrl: localImageUrlSchema.optional(),
  requiredInvestmentUsdt: investmentThresholdSchema,
  rewardUsdt: rewardUsdtSchema,
  sortOrder: sortOrderSchema,
}).strict();

export const leaderSalaryTierUpdateSchema = z.object({
  name: nameSchema.optional(),
  description: descriptionSchema.optional(),
  imageUrl: localImageUrlSchema.optional(),
  requiredInvestmentUsdt: investmentThresholdSchema.optional(),
  rewardUsdt: rewardUsdtSchema.optional(),
  sortOrder: sortOrderSchema.optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "Au moins un champ doit être modifié",
});

export const leaderSalaryTierIdSchema = z.string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(MAX_LEADER_SALARY_SORT_ORDER));

export type LeaderSalaryTierCreateInput = z.infer<typeof leaderSalaryTierCreateSchema>;
export type LeaderSalaryTierUpdateInput = z.infer<typeof leaderSalaryTierUpdateSchema>;
