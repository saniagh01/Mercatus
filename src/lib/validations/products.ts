import { z } from "zod";

export const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  price: z.coerce.number().min(0, "Price cannot be negative"),
  stock_quantity: z.coerce
    .number()
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative")
    .default(0),
  low_stock_threshold: z.coerce
    .number()
    .int("Threshold must be a whole number")
    .min(0, "Threshold cannot be negative")
    .default(5),
  business_id: z.string().uuid().optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  image_path: z.string().trim().optional().nullable(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

/*XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX*/

export const updateProductSchema = createProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export type UpdateProductInput = z.infer<typeof updateProductSchema>;