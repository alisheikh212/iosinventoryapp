CREATE TABLE `business` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`logo_uri` text,
	`phone` text,
	`email` text,
	`address` text,
	`region_code` text NOT NULL,
	`currency_code` text NOT NULL,
	`distance_unit` text NOT NULL,
	`tax_enabled` integer DEFAULT false NOT NULL,
	`tax_rate_bps` integer DEFAULT 0 NOT NULL,
	`tax_label` text DEFAULT 'Tax' NOT NULL,
	`default_labour_rate_minor` integer DEFAULT 0 NOT NULL,
	`invoice_prefix` text DEFAULT 'INV-' NOT NULL,
	`next_invoice_number` integer DEFAULT 1 NOT NULL,
	`template_id` text DEFAULT 'classic' NOT NULL,
	`include_photos_on_invoice` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `customer` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`email` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE INDEX `customer_name_idx` ON `customer` (`name`);--> statement-breakpoint
CREATE TABLE `invoice` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`number` text NOT NULL,
	`issued_at` text NOT NULL,
	`subtotal_minor` integer NOT NULL,
	`tax_minor` integer NOT NULL,
	`total_minor` integer NOT NULL,
	`currency_code` text NOT NULL,
	`tax_rate_bps` integer NOT NULL,
	`tax_label` text NOT NULL,
	`template_id` text NOT NULL,
	`business_snapshot_json` text NOT NULL,
	`paid_at` text,
	`pdf_uri` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoice_job_idx` ON `invoice` (`job_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `invoice_number_idx` ON `invoice` (`number`);--> statement-breakpoint
CREATE INDEX `invoice_issued_idx` ON `invoice` (`issued_at`);--> statement-breakpoint
CREATE TABLE `job` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text,
	`vehicle_id` text,
	`type` text DEFAULT 'invoice' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`mileage` integer,
	`labour_hours_centi` integer DEFAULT 0 NOT NULL,
	`labour_rate_minor` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`voice_transcript` text,
	`occurred_at` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicle`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `job_vehicle_idx` ON `job` (`vehicle_id`);--> statement-breakpoint
CREATE INDEX `job_customer_idx` ON `job` (`customer_id`);--> statement-breakpoint
CREATE INDEX `job_occurred_idx` ON `job` (`occurred_at`);--> statement-breakpoint
CREATE TABLE `part_item` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`description` text NOT NULL,
	`quantity_centi` integer DEFAULT 100 NOT NULL,
	`unit_cost_minor` integer DEFAULT 0 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `part_item_job_idx` ON `part_item` (`job_id`);--> statement-breakpoint
CREATE TABLE `photo` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`uri` text NOT NULL,
	`kind` text DEFAULT 'other' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `photo_job_idx` ON `photo` (`job_id`);--> statement-breakpoint
CREATE TABLE `signature` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`svg_path` text NOT NULL,
	`signed_name` text,
	`signed_at` text NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `signature_job_idx` ON `signature` (`job_id`);--> statement-breakpoint
CREATE TABLE `vehicle` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`year` integer,
	`make` text,
	`model` text,
	`plate` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`customer_id`) REFERENCES `customer`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `vehicle_customer_idx` ON `vehicle` (`customer_id`);--> statement-breakpoint
CREATE INDEX `vehicle_plate_idx` ON `vehicle` (`plate`);--> statement-breakpoint
CREATE TABLE `voice_job` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`audio_uri` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `voice_job_status_idx` ON `voice_job` (`status`);--> statement-breakpoint
CREATE TABLE `work_item` (
	`id` text PRIMARY KEY NOT NULL,
	`job_id` text NOT NULL,
	`description` text NOT NULL,
	`from_voice` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`job_id`) REFERENCES `job`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `work_item_job_idx` ON `work_item` (`job_id`);