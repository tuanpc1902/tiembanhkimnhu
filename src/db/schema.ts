import { sqliteTable, text, integer, primaryKey, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  parentId: integer('parent_id').references((): AnySQLiteColumn => categories.id, { onDelete: 'restrict' }),
  slug: text('slug').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
  isSeasonal: integer('is_seasonal', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const categoryTranslations = sqliteTable(
  'category_translations',
  {
    categoryId: integer('category_id').notNull().references(() => categories.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    name: text('name').notNull(),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.locale] })],
);

export const menuItems = sqliteTable('menu_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('category_id').notNull().references(() => categories.id, { onDelete: 'restrict' }),
  price: integer('price').notNull().default(0),
  image: text('image'),
  isAvailable: integer('is_available', { mode: 'boolean' }).notNull().default(true),
  isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const menuItemTranslations = sqliteTable(
  'menu_item_translations',
  {
    menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    name: text('name').notNull().default(''),
    description: text('description').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.menuItemId, t.locale] })],
);

export const galleryImages = sqliteTable('gallery_images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  image: text('image').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const galleryImageTranslations = sqliteTable(
  'gallery_image_translations',
  {
    galleryImageId: integer('gallery_image_id').notNull().references(() => galleryImages.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    caption: text('caption').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.galleryImageId, t.locale] })],
);

export const posts = sqliteTable('posts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  coverImage: text('cover_image'),
  publishedAt: integer('published_at'),
  status: text('status', { enum: ['draft', 'published'] }).notNull().default('draft'),
});

export const postTranslations = sqliteTable(
  'post_translations',
  {
    postId: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    title: text('title').notNull().default(''),
    excerpt: text('excerpt').notNull().default(''),
    body: text('body').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.postId, t.locale] })],
);

export const pages = sqliteTable('pages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
});

export const pageTranslations = sqliteTable(
  'page_translations',
  {
    pageId: integer('page_id').notNull().references(() => pages.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    title: text('title').notNull().default(''),
    body: text('body').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.pageId, t.locale] })],
);

export const shopSettings = sqliteTable('shop_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const shopSettingTranslations = sqliteTable(
  'shop_setting_translations',
  {
    key: text('key').notNull(),
    locale: text('locale').notNull(),
    value: text('value').notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.locale] })],
);

export const uiStrings = sqliteTable(
  'ui_strings',
  {
    key: text('key').notNull(),
    locale: text('locale').notNull(),
    value: text('value').notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.locale] })],
);

export const adminUsers = sqliteTable('admin_users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
});

/** Extra photos of a menu item, after its main `image`. */
export const menuItemImages = sqliteTable('menu_item_images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'cascade' }),
  image: text('image').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

/** Messages sent through the public contact form. */
export const contactMessages = sqliteTable('contact_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  message: text('message').notNull(),
  locale: text('locale').notNull().default('vi'),
  createdAt: integer('created_at').notNull(),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
});

/** Shoppers who chose to register. Ordering never requires one; an account adds order history, favourites and saved details. */
export const customers = sqliteTable('customers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  address: text('address').notNull().default(''),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const customerSessions = sqliteTable('customer_sessions', {
  id: text('id').primaryKey(), // sha256 of the cookie token
  customerId: integer('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
});

export const favourites = sqliteTable(
  'favourites',
  {
    customerId: integer('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }),
    menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.menuItemId] })],
);

export const ORDER_STATUSES = ['new', 'confirmed', 'done', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const FULFILMENTS = ['pickup', 'delivery'] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

/** An order request from the basket. Prices are copied at order time; the shop confirms them with the customer. */
export const orders = sqliteTable('orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull().default(''),
  note: text('note').notNull().default(''),
  total: integer('total').notNull().default(0),
  hasUnpriced: integer('has_unpriced', { mode: 'boolean' }).notNull().default(false),
  status: text('status', { enum: ORDER_STATUSES }).notNull().default('new'),
  locale: text('locale').notNull().default('vi'),
  fulfilment: text('fulfilment', { enum: FULFILMENTS }).notNull().default('pickup'),
  /** When the customer wants the cake (UTC ms), if they said. */
  neededAt: integer('needed_at'),
  /** Written by the shop only; never shown to the customer. */
  staffNote: text('staff_note').notNull().default(''),
  createdAt: integer('created_at').notNull(),
});

export const orderItems = sqliteTable('order_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  menuItemId: integer('menu_item_id').references(() => menuItems.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  price: integer('price').notNull(),
  qty: integer('qty').notNull(),
});
