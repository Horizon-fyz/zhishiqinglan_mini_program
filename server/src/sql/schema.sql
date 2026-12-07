CREATE DATABASE IF NOT EXISTS `zhishiqinglan`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `zhishiqinglan`;

CREATE TABLE IF NOT EXISTS `users` (
  `openid` VARCHAR(64) NOT NULL,
  `nick_name` VARCHAR(64) NOT NULL DEFAULT '',
  `avatar_url` VARCHAR(512) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bookings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `openid` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `location` VARCHAR(500) NOT NULL,
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `address_name` VARCHAR(255) NOT NULL DEFAULT '',
  `item_type` VARCHAR(20) NOT NULL,
  `item_time` DATETIME NOT NULL,
  `urgency` VARCHAR(20) NOT NULL DEFAULT 'today',
  `item_desc` TEXT NULL,
  `images` JSON NULL,
  `video` VARCHAR(512) NOT NULL DEFAULT '',
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
  `admin_remark` TEXT NULL,
  `cancel_reason` VARCHAR(200) NOT NULL DEFAULT '',
  `cancelled_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_openid_created` (`openid`, `created_at`),
  KEY `idx_created` (`created_at`),
  KEY `idx_status_created` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `booking_status_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `booking_id` BIGINT UNSIGNED NOT NULL,
  `status` VARCHAR(20) NOT NULL,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `operator_openid` VARCHAR(64) NOT NULL DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_booking_created` (`booking_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cs_conversations` (
  `openid` VARCHAR(64) NOT NULL,
  `user_avatar` VARCHAR(512) NOT NULL DEFAULT '',
  `user_nickname` VARCHAR(64) NOT NULL DEFAULT '',
  `last_message` VARCHAR(500) NOT NULL DEFAULT '',
  `last_time` DATETIME(3) NULL,
  `unread_user` INT NOT NULL DEFAULT 0,
  `unread_admin` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`openid`),
  KEY `idx_last_time` (`last_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cs_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `conversation_id` VARCHAR(64) NOT NULL,
  `from_role` ENUM('user', 'admin', 'system') NOT NULL,
  `message_type` VARCHAR(20) NOT NULL DEFAULT 'text',
  `content` VARCHAR(500) NOT NULL DEFAULT '',
  `media_url` VARCHAR(512) NOT NULL DEFAULT '',
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `address` VARCHAR(255) NOT NULL DEFAULT '',
  `avatar_url` VARCHAR(512) NOT NULL DEFAULT '',
  `user_nickname` VARCHAR(64) NOT NULL DEFAULT '',
  `is_egg` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_conv_created` (`conversation_id`, `created_at`),
  KEY `idx_conv_id` (`conversation_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cs_presence` (
  `id` VARCHAR(32) NOT NULL,
  `admin_last_active_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
