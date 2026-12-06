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
  `item_type` VARCHAR(20) NOT NULL,
  `item_time` DATE NOT NULL,
  `item_desc` TEXT NULL,
  `images` JSON NULL,
  `video` VARCHAR(512) NOT NULL DEFAULT '',
  `status` VARCHAR(20) NOT NULL DEFAULT '待联系',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_openid_created` (`openid`, `created_at`),
  KEY `idx_created` (`created_at`)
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
  `content` VARCHAR(500) NOT NULL,
  `avatar_url` VARCHAR(512) NOT NULL DEFAULT '',
  `user_nickname` VARCHAR(64) NOT NULL DEFAULT '',
  `is_egg` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_conv_created` (`conversation_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cs_presence` (
  `id` VARCHAR(32) NOT NULL,
  `admin_last_active_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
