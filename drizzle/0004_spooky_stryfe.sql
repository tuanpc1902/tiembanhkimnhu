ALTER TABLE `orders` ADD `fulfilment` text DEFAULT 'pickup' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `needed_at` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `staff_note` text DEFAULT '' NOT NULL;