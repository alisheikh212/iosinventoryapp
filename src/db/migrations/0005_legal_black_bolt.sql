ALTER TABLE `business` ADD `payment_terms_days` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `invoice` ADD `due_at` text;