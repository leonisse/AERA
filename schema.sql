CREATE DATABASE IF NOT EXISTS aera_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE aera_db;

                                      
CREATE TABLE IF NOT EXISTS users (
  user_id            CHAR(36)     NOT NULL,
  full_name          VARCHAR(120) NOT NULL,
  email              VARCHAR(191) NOT NULL,
  password_hash      VARCHAR(255) NOT NULL,
  password_salt      VARCHAR(64)  NOT NULL,
  avatar_url         MEDIUMTEXT   NULL,
  province           VARCHAR(120) NULL,
  city               VARCHAR(120) NULL COMMENT 'Legacy location value; use province for new profiles',
  country            VARCHAR(100) NOT NULL DEFAULT 'Philippines',
  household_size     VARCHAR(30)  NOT NULL DEFAULT '1 person',
  preferred_units    VARCHAR(30)  NOT NULL DEFAULT 'Metric (kg, km)',
  language           VARCHAR(40)  NOT NULL DEFAULT 'English',
  timezone           VARCHAR(64)  NOT NULL DEFAULT 'Philippine Time (UTC+08:00)',
  terms_version      VARCHAR(20)  NOT NULL DEFAULT '2026-11',
  terms_accepted_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

                                       
  notify_report      BOOLEAN      NOT NULL DEFAULT TRUE,
  notify_reminders   BOOLEAN      NOT NULL DEFAULT TRUE,
  notify_community   BOOLEAN      NOT NULL DEFAULT FALSE,
  profile_visibility ENUM('Only me', 'Community', 'Everyone') NOT NULL DEFAULT 'Community',
  show_on_board      BOOLEAN      NOT NULL DEFAULT TRUE,
  show_badges        BOOLEAN      NOT NULL DEFAULT TRUE,
  show_progress      BOOLEAN      NOT NULL DEFAULT TRUE,
  share_history      BOOLEAN      NOT NULL DEFAULT FALSE,
  show_guide         BOOLEAN      NOT NULL DEFAULT TRUE,
  anonymous_mode     BOOLEAN      NOT NULL DEFAULT FALSE,

  password_changed_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at          DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  INDEX idx_users_country_province (country, province)
) ENGINE=InnoDB;

                                                             
CREATE TABLE IF NOT EXISTS user_focus_preferences  (
  user_id     CHAR(36)    NOT NULL,
  focus_area  VARCHAR(80) NOT NULL,
  PRIMARY KEY (user_id, focus_area),
  CONSTRAINT fk_focus_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

                                   
CREATE TABLE IF NOT EXISTS emission_factors (
  factor_id        INT           NOT NULL AUTO_INCREMENT,
  category         ENUM('Transportation', 'Energy', 'Food', 'Shopping', 'Waste') NOT NULL,
  activity_type    VARCHAR(100)  NOT NULL,
  unit             VARCHAR(32)   NOT NULL,
  kg_co2e_per_unit DECIMAL(10,4) NOT NULL,
  country          VARCHAR(100)  NOT NULL DEFAULT 'Global',
  updated_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (factor_id),
  UNIQUE KEY uq_factor_cat_type_country (category, activity_type, country)
) ENGINE=InnoDB;

                                                       
CREATE TABLE IF NOT EXISTS activities (
  activity_id     CHAR(36)      NOT NULL,
  user_id         CHAR(36)      NOT NULL,
  category        ENUM('Transportation', 'Energy', 'Food', 'Shopping', 'Waste') NOT NULL,
  activity_type   VARCHAR(100)  NOT NULL,
  quantity        DECIMAL(10,2) NOT NULL,
  unit            VARCHAR(32)   NOT NULL,
  emissions_kg    DECIMAL(10,3) NOT NULL,
  activity_date   DATE          NOT NULL,
  source          ENUM('manual', 'voice') NOT NULL DEFAULT 'manual',
  transcript      TEXT          NULL,
  note            VARCHAR(255)  NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (activity_id),
  INDEX idx_activities_user_date (user_id, activity_date),
  INDEX idx_activities_user_cat (user_id, category),
  CONSTRAINT fk_activities_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

                           
CREATE TABLE IF NOT EXISTS goals (
  goal_id         CHAR(36)      NOT NULL,
  user_id         CHAR(36)      NOT NULL,
  name            VARCHAR(120)  NOT NULL,
  category        ENUM('All', 'Transportation', 'Energy', 'Food', 'Shopping', 'Waste') NOT NULL DEFAULT 'All',
  target_kg_co2e  DECIMAL(10,2) NOT NULL,
  start_date      DATE          NOT NULL,
  end_date        DATE          NOT NULL,
  status          ENUM('Active', 'Achieved', 'Missed') NOT NULL DEFAULT 'Active',
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (goal_id),
  INDEX idx_goals_user_dates (user_id, start_date, end_date),
  CONSTRAINT fk_goals_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

                                                                         
CREATE TABLE IF NOT EXISTS challenges (
  challenge_id    CHAR(36)      NOT NULL,
  creator_user_id CHAR(36)      NULL,                                     
  title           VARCHAR(120)  NOT NULL,
  icon            VARCHAR(16)   NOT NULL DEFAULT '🌱',
  category        VARCHAR(60)   NOT NULL,
  scope           ENUM('global', 'national', 'local') NOT NULL DEFAULT 'global',
  country         VARCHAR(100)  NULL,
  province        VARCHAR(120)  NULL,
  city            VARCHAR(120)  NULL COMMENT 'Legacy challenge location',
  tracking_type   ENUM('checkin', 'days', 'meatfree', 'reduction', 'transport_days', 'waste_days', 'energy_days') NOT NULL DEFAULT 'checkin',
  target_value    INT           NOT NULL,
  reward_points   INT           NOT NULL DEFAULT 150,
  badge_icon      VARCHAR(16)   NOT NULL DEFAULT '🌱',
  badge_title     VARCHAR(100)  NOT NULL,
  start_date      DATE          NOT NULL,
  end_date        DATE          NOT NULL,
  description     VARCHAR(300)  NOT NULL,
  rules_json      JSON          NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (challenge_id),
  INDEX idx_challenges_scope_loc (scope, country, province),
  INDEX idx_challenges_dates (start_date, end_date),
  CONSTRAINT fk_challenges_creator
    FOREIGN KEY (creator_user_id) REFERENCES users (user_id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

                          
CREATE TABLE IF NOT EXISTS challenge_participants (
  challenge_id    CHAR(36) NOT NULL,
  user_id         CHAR(36) NOT NULL,
  joined_at       DATE     NOT NULL,
  completed_at    DATE     NULL,
  awarded_points  INT      NOT NULL DEFAULT 0,
  show_progress   BOOLEAN  NOT NULL DEFAULT TRUE,

  PRIMARY KEY (challenge_id, user_id),
  INDEX idx_participants_user (user_id),
  CONSTRAINT fk_cp_challenge
    FOREIGN KEY (challenge_id) REFERENCES challenges (challenge_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_cp_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

                                                 
CREATE TABLE IF NOT EXISTS challenge_checkins (
  checkin_id      BIGINT   NOT NULL AUTO_INCREMENT,
  challenge_id    CHAR(36) NOT NULL,
  user_id         CHAR(36) NOT NULL,
  checkin_date    DATE     NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (checkin_id),
  UNIQUE KEY uq_checkin_once_per_day (challenge_id, user_id, checkin_date),
  CONSTRAINT fk_checkin_participant
    FOREIGN KEY (challenge_id, user_id)
    REFERENCES challenge_participants (challenge_id, user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

                               
CREATE TABLE IF NOT EXISTS user_achievements (
  achievement_id  CHAR(36)     NOT NULL,
  user_id         CHAR(36)     NOT NULL,
  badge_code      VARCHAR(64)  NOT NULL,
  badge_title     VARCHAR(100) NOT NULL,
  badge_icon      VARCHAR(16)  NOT NULL DEFAULT '🌱',
  earned_on       DATE         NOT NULL,

  PRIMARY KEY (achievement_id),
  UNIQUE KEY uq_user_badge (user_id, badge_code),
  CONSTRAINT fk_achievements_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

                                                          
CREATE TABLE IF NOT EXISTS ai_tips_cache (
  tip_id          BIGINT       NOT NULL AUTO_INCREMENT,
  user_id         CHAR(36)     NOT NULL,
  activity_hash   CHAR(64)     NOT NULL,
  tips_json       JSON         NOT NULL,
  generated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (tip_id),
  UNIQUE KEY uq_tips_user_hash (user_id, activity_hash),
  CONSTRAINT fk_tips_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
