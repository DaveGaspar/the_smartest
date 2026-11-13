CREATE TABLE `decipher_words` (
	`id` text PRIMARY KEY NOT NULL,
	`word_hy` text NOT NULL,
	`word_en` text NOT NULL,
	`hint_hy` text,
	`hint_en` text,
	`times_used` integer DEFAULT 0 NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `game_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`game_id` text NOT NULL,
	`at` integer NOT NULL,
	`version` integer NOT NULL,
	`type` text NOT NULL,
	`payload_json` text,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `game_events_game_idx` ON `game_events` (`game_id`);--> statement-breakpoint
CREATE TABLE `game_players` (
	`game_id` text NOT NULL,
	`player_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`name` text NOT NULL,
	`joined_at` integer NOT NULL,
	PRIMARY KEY(`game_id`, `player_id`),
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `game_players_token_idx` ON `game_players` (`token_hash`);--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`title` text NOT NULL,
	`created_at` integer NOT NULL,
	`ended_at` integer,
	`version` integer NOT NULL,
	`state_json` text NOT NULL,
	`content_json` text NOT NULL,
	`content_rev` integer NOT NULL,
	`standings_json` text
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`rounds` text NOT NULL,
	`topic_id` text,
	`points` integer DEFAULT 1 NOT NULL,
	`text_hy` text NOT NULL,
	`text_en` text NOT NULL,
	`options_hy` text,
	`options_en` text,
	`correct_index` integer,
	`answer_hy` text,
	`answer_en` text,
	`host_note_hy` text,
	`host_note_en` text,
	`image_path` text,
	`audio_path` text,
	`audio_start_sec` real,
	`audio_end_sec` real,
	`timer_starts_after_audio` integer DEFAULT false NOT NULL,
	`times_used` integer DEFAULT 0 NOT NULL,
	`last_used_at` integer,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `questions_topic_idx` ON `questions` (`topic_id`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value_json` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`name_hy` text NOT NULL,
	`name_en` text NOT NULL,
	`emoji` text,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
