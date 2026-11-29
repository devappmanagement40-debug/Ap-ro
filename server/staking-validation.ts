import { z } from "zod";

const positiveInteger = z.union([
  z.number().int(),
  z.string().trim().regex(/^\d+$/, "Saisissez un nombre entier valide").transform(Number),
]).pipe(z.number().int().positive("La valeur doit être supérieure à zéro").max(2_147_483_647));

const validDate = z.union([
  z.string().trim().min(1).max(64).refine(
    (value) => Number.isFinite(Date.parse(value)),
    "La date de lancement est invalide",
  ),
  z.date(),
]);

export const adminStakingProductSchema = z.object({
  name: z.string().trim().min(1, "Le nom est obligatoire").max(200),
  description: z.string().max(2_000).nullable().optional(),
  price: positiveInteger,
  returnAmount: positiveInteger,
  lockDays: positiveInteger,
  launchDate: validDate.nullable().optional(),
  imageUrl: z.string().max(2_048).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const adminStakingProductUpdateSchema = adminStakingProductSchema.partial();

export const adminStakingProductBulkSchema = z.object({
  products: z.array(adminStakingProductSchema).min(1).max(20),
});
