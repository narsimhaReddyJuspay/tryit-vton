import { pgTable, serial, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";

/**
 * shop_config — one row per Shopify shop.
 * Stores all VTON widget settings per shop.
 */
export const shopConfig = pgTable("shop_config", {
  id: serial("id").primaryKey(),

  /** Shopify shop domain, e.g. "my-store.myshopify.com" */
  shopDomain: text("shop_domain").notNull().unique(),

  /** Which provider to use: vertex | gemini_api | ... */
  provider: text("provider").notNull().default("vertex"),

  /** Which model to use for image generation */
  model: text("model").default("gemini-2.0-flash-exp-image-generation"),

  /** Default try-on mode: full_body | upper_body | lower_body | accessory */
  defaultMode: text("default_mode").notNull().default("full_body"),

  /** Enable the "try from cart" widget */
  cartWidgetEnabled: boolean("cart_widget_enabled").notNull().default(true),

  /** Enable the "try on product page" widget */
  productWidgetEnabled: boolean("product_widget_enabled").notNull().default(true),

  /** Brand accent colour (hex) for the widget UI */
  accentColor: text("accent_color").notNull().default("#9333ea"),

  /** Widget button label */
  buttonLabel: text("button_label").notNull().default("Try It On ✨"),

  /** Max images a customer can upload at once */
  maxUploads: integer("max_uploads").notNull().default(3),

  /** Custom CSS (injected into the widget iframe) */
  customCss: text("custom_css").default(""),

  /** Optional extra prompt prepended to every generation */
  systemPrompt: text("system_prompt").default(""),

  /** JSON blob for future extensibility */
  extraJson: text("extra_json").default("{}"),

  /** Timestamps */
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type ShopConfig = typeof shopConfig.$inferSelect;
export type NewShopConfig = typeof shopConfig.$inferInsert;
