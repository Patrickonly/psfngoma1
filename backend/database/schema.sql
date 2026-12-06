-- =====================================================================
-- PSF Connect — Private Sector Digital Platform
-- Full MySQL 8 schema  (utf8mb4, InnoDB)
-- Run:  mysql -u root -p < backend/database/schema.sql
--   or: cd backend && npm run db:setup   (schema + demo data)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS psf_connect
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE psf_connect;

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS provinces (
  id          TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name        VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS districts (
  id          SMALLINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  province_id TINYINT UNSIGNED NOT NULL,
  name        VARCHAR(60) NOT NULL UNIQUE,
  FOREIGN KEY (province_id) REFERENCES provinces(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contribution_levels (
  level       TINYINT UNSIGNED PRIMARY KEY,
  amount      INT UNSIGNED NOT NULL,              -- RWF per year
  label       VARCHAR(40) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_categories (
  id          SMALLINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name_en     VARCHAR(80) NOT NULL,
  name_rw     VARCHAR(80) NOT NULL,
  name_fr     VARCHAR(80) NOT NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Users & auth
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  full_name       VARCHAR(120) NOT NULL,
  email           VARCHAR(160) NULL UNIQUE,
  email_verified  TINYINT(1) NOT NULL DEFAULT 1,
  phone           VARCHAR(20)  NULL UNIQUE,         -- +2507XXXXXXXX
  password_hash   VARCHAR(100) NOT NULL,
  role            ENUM('president','vice_president','coordinator','business_owner',
                       'district_officer','admin') NOT NULL DEFAULT 'business_owner',
  district_id     SMALLINT UNSIGNED NULL,           -- for district officers
  language        ENUM('rw','en','fr') NOT NULL DEFAULT 'rw',
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at   DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (district_id) REFERENCES districts(id),
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_resets (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  code_hash   VARCHAR(100) NOT NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_verifications (
  user_id       INT UNSIGNED PRIMARY KEY,
  code_hash     VARCHAR(100) NOT NULL,
  attempts      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at    DATETIME NOT NULL,
  last_sent_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Businesses & RDB certificate review
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS businesses (
  id                    INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  owner_id              INT UNSIGNED NOT NULL,
  name                  VARCHAR(160) NOT NULL,
  representative_name   VARCHAR(120) NOT NULL,
  category_id           SMALLINT UNSIGNED NULL,
  activity              VARCHAR(200) NULL,
  phone                 VARCHAR(20)  NOT NULL,
  email                 VARCHAR(160) NULL,
  level                 TINYINT UNSIGNED NOT NULL,
  province_id           TINYINT UNSIGNED NOT NULL,
  district_id           SMALLINT UNSIGNED NOT NULL,
  sector                VARCHAR(80) NOT NULL,
  cell                  VARCHAR(80) NOT NULL,
  village               VARCHAR(80) NOT NULL,
  rdb_reg_number        VARCHAR(60) NULL,
  rdb_certificate_path  VARCHAR(255) NULL,
  status                ENUM('pending','needs_correction','approved','rejected') NOT NULL DEFAULT 'pending',
  review_note           TEXT NULL,
  reviewed_by           INT UNSIGNED NULL,
  reviewed_at           DATETIME NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id)    REFERENCES users(id),
  FOREIGN KEY (category_id) REFERENCES business_categories(id),
  FOREIGN KEY (level)       REFERENCES contribution_levels(level),
  FOREIGN KEY (province_id) REFERENCES provinces(id),
  FOREIGN KEY (district_id) REFERENCES districts(id),
  FOREIGN KEY (reviewed_by) REFERENCES users(id),
  INDEX idx_biz_status (status),
  INDEX idx_biz_district (district_id),
  FULLTEXT INDEX ft_biz_name (name, activity)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_reviews (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  business_id  INT UNSIGNED NOT NULL,
  reviewer_id  INT UNSIGNED NOT NULL,
  decision     ENUM('approved','needs_correction','rejected') NOT NULL,
  note         TEXT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewer_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Contributions & payments
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contributions (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  business_id  INT UNSIGNED NOT NULL,
  year         SMALLINT UNSIGNED NOT NULL,
  level        TINYINT UNSIGNED NOT NULL,
  amount_due   INT UNSIGNED NOT NULL,
  amount_paid  INT UNSIGNED NOT NULL DEFAULT 0,
  status       ENUM('unpaid','partial','paid') NOT NULL DEFAULT 'unpaid',
  invoice_number   VARCHAR(40) NULL UNIQUE,         -- INV-2026-000001
  invoice_sent_at  DATETIME NULL,
  last_reminder_at DATETIME NULL,
  reminder_count   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_contrib (business_id, year),
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (level)       REFERENCES contribution_levels(level),
  INDEX idx_contrib_year_status (year, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id                   INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reference_id         VARCHAR(60) NOT NULL UNIQUE,       -- PSF-YYYYMMDD-XXXXXX
  contribution_id      INT UNSIGNED NOT NULL,
  business_id          INT UNSIGNED NOT NULL,
  user_id              INT UNSIGNED NOT NULL,
  amount               INT UNSIGNED NOT NULL,
  method               ENUM('MTN_MOMO_RWA','AIRTEL_MONEY_RWA','card','manual') NOT NULL,
  payer_phone          VARCHAR(20) NULL,
  status               ENUM('pending','success','failed','cancelled') NOT NULL DEFAULT 'pending',
  provider_txn_id      VARCHAR(100) NULL UNIQUE,          -- prevents double crediting
  provider_payload     JSON NULL,
  redirect_url         VARCHAR(500) NULL,
  receipt_number       VARCHAR(40) NULL UNIQUE,
  confirmation_source  ENUM('callback','status_check','manual') NULL,
  confirmed_by         INT UNSIGNED NULL,
  confirmed_at         DATETIME NULL,
  reconciliation_note  TEXT NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (contribution_id) REFERENCES contributions(id),
  FOREIGN KEY (business_id)     REFERENCES businesses(id),
  FOREIGN KEY (user_id)         REFERENCES users(id),
  FOREIGN KEY (confirmed_by)    REFERENCES users(id),
  INDEX idx_pay_status (status),
  INDEX idx_pay_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_status_logs (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  payment_id  INT UNSIGNED NOT NULL,
  old_status  VARCHAR(20) NULL,
  new_status  VARCHAR(20) NOT NULL,
  source      VARCHAR(30) NOT NULL,   -- initiate | callback | status_check | manual
  actor_id    INT UNSIGNED NULL,
  payload     JSON NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Announcements, events, notifications
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  author_id    INT UNSIGNED NOT NULL,
  category     ENUM('meeting','training','exhibition','deadline','update','district') NOT NULL DEFAULT 'update',
  title        VARCHAR(200) NOT NULL,
  body         TEXT NOT NULL,
  i18n         JSON NULL,              -- {"rw":{"title":"","body":""},"fr":{...}}
  district_id  SMALLINT UNSIGNED NULL, -- NULL = everyone
  send_sms     TINYINT(1) NOT NULL DEFAULT 0,
  is_pinned    TINYINT(1) NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id)   REFERENCES users(id),
  FOREIGN KEY (district_id) REFERENCES districts(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  type         ENUM('meeting','exhibition') NOT NULL,
  title        VARCHAR(200) NOT NULL,
  description  TEXT NULL,
  venue        VARCHAR(200) NULL,
  district_id  SMALLINT UNSIGNED NULL,
  starts_at    DATETIME NOT NULL,
  ends_at      DATETIME NULL,
  created_by   INT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by)  REFERENCES users(id),
  FOREIGN KEY (district_id) REFERENCES districts(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_attendance (
  id         INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  event_id   INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  status     ENUM('registered','attended','absent') NOT NULL DEFAULT 'registered',
  reminder_sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_event_user (event_id, user_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)  REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  type        VARCHAR(40) NOT NULL,
  title       VARCHAR(200) NOT NULL,
  body        TEXT NULL,
  link        VARCHAR(255) NULL,
  is_read     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Discussions & advocacy
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS discussions (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  author_id    INT UNSIGNED NOT NULL,
  title        VARCHAR(200) NOT NULL,
  body         TEXT NOT NULL,
  category     ENUM('idea','challenge','suggestion','advocacy') NOT NULL DEFAULT 'idea',
  is_hidden    TINYINT(1) NOT NULL DEFAULT 0,
  is_locked    TINYINT(1) NOT NULL DEFAULT 0,
  flagged_for_advocacy TINYINT(1) NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS discussion_replies (
  id             INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  discussion_id  INT UNSIGNED NOT NULL,
  author_id      INT UNSIGNED NOT NULL,
  body           TEXT NOT NULL,
  is_official    TINYINT(1) NOT NULL DEFAULT 0,   -- reply by PSF / district official
  is_hidden      TINYINT(1) NOT NULL DEFAULT 0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (discussion_id) REFERENCES discussions(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id)     REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS discussion_reports (
  id             INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  discussion_id  INT UNSIGNED NULL,
  reply_id       INT UNSIGNED NULL,
  reporter_id    INT UNSIGNED NOT NULL,
  reason         VARCHAR(255) NOT NULL,
  resolved       TINYINT(1) NOT NULL DEFAULT 0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (discussion_id) REFERENCES discussions(id) ON DELETE CASCADE,
  FOREIGN KEY (reply_id)      REFERENCES discussion_replies(id) ON DELETE CASCADE,
  FOREIGN KEY (reporter_id)   REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Complaints
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS complaints (
  id               INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  tracking_number  VARCHAR(30) NOT NULL UNIQUE,   -- CMP-2026-000123
  user_id          INT UNSIGNED NOT NULL,
  business_id      INT UNSIGNED NULL,
  category         ENUM('service','contribution','market_access','infrastructure','policy','other') NOT NULL DEFAULT 'other',
  subject          VARCHAR(200) NOT NULL,
  description      TEXT NOT NULL,
  status           ENUM('submitted','under_review','in_progress','resolved','rejected') NOT NULL DEFAULT 'submitted',
  assigned_to      INT UNSIGNED NULL,
  resolution_note  TEXT NULL,
  referred_to      VARCHAR(160) NULL,             -- external institution when outside PSF authority
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id),
  FOREIGN KEY (business_id) REFERENCES businesses(id),
  FOREIGN KEY (assigned_to) REFERENCES users(id),
  INDEX idx_cmp_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS complaint_updates (
  id            INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  complaint_id  INT UNSIGNED NOT NULL,
  actor_id      INT UNSIGNED NOT NULL,
  status        VARCHAR(20) NOT NULL,
  note          TEXT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id)     REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Training & blockchain-secured certificates
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS trainings (
  id           INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  title        VARCHAR(200) NOT NULL,
  description  TEXT NULL,
  provider     VARCHAR(160) NOT NULL DEFAULT 'Private Sector Federation (PSF)',
  mode         ENUM('in_person','online','hybrid') NOT NULL DEFAULT 'in_person',
  venue        VARCHAR(200) NULL,
  district_id  SMALLINT UNSIGNED NULL,
  starts_at    DATETIME NOT NULL,
  ends_at      DATETIME NULL,
  capacity     INT UNSIGNED NULL,
  status       ENUM('open','closed','completed','cancelled') NOT NULL DEFAULT 'open',
  created_by   INT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by)  REFERENCES users(id),
  FOREIGN KEY (district_id) REFERENCES districts(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS training_registrations (
  id            INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  training_id   INT UNSIGNED NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  status        ENUM('registered','attended','completed','absent') NOT NULL DEFAULT 'registered',
  completed_at  DATETIME NULL,
  confirmed_by  INT UNSIGNED NULL,     -- authorised provider must confirm completion
  reminder_sent_at DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_training_user (training_id, user_id),
  FOREIGN KEY (training_id)  REFERENCES trainings(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)      REFERENCES users(id),
  FOREIGN KEY (confirmed_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS certificates (
  id                  INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  certificate_number  VARCHAR(40) NOT NULL UNIQUE,   -- PSF-CERT-2026-000001
  registration_id     INT UNSIGNED NOT NULL UNIQUE,
  user_id             INT UNSIGNED NOT NULL,
  training_id         INT UNSIGNED NOT NULL,
  recipient_name      VARCHAR(120) NOT NULL,
  training_title      VARCHAR(200) NOT NULL,
  issuer_name         VARCHAR(160) NOT NULL,
  authorized_by       VARCHAR(120) NOT NULL,
  completion_date     DATE NOT NULL,
  file_path           VARCHAR(255) NOT NULL,
  file_hash           CHAR(64) NOT NULL,            -- SHA-256 hex of the final PDF
  chain_status        ENUM('pending','anchored','failed','disabled') NOT NULL DEFAULT 'pending',
  chain_network       VARCHAR(40) NULL,
  tx_hash             VARCHAR(80) NULL,
  block_number        BIGINT UNSIGNED NULL,
  chain_error         VARCHAR(500) NULL,
  status              ENUM('valid','revoked') NOT NULL DEFAULT 'valid',
  revoked_reason      VARCHAR(255) NULL,
  revoked_at          DATETIME NULL,
  revoke_tx_hash      VARCHAR(80) NULL,
  issued_by           INT UNSIGNED NOT NULL,
  issued_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (registration_id) REFERENCES training_registrations(id),
  FOREIGN KEY (user_id)         REFERENCES users(id),
  FOREIGN KEY (training_id)     REFERENCES trainings(id),
  FOREIGN KEY (issued_by)       REFERENCES users(id),
  INDEX idx_cert_hash (file_hash)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS certificate_verifications (
  id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  certificate_id  INT UNSIGNED NULL,
  method          ENUM('upload','number') NOT NULL,
  result          ENUM('authentic','tampered','revoked','not_found','unanchored') NOT NULL,
  submitted_hash  CHAR(64) NULL,
  verifier_id     INT UNSIGNED NULL,
  ip_address      VARCHAR(45) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (certificate_id) REFERENCES certificates(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Business opportunities
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS opportunities (
  id            INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  type          ENUM('tender','partnership','investment','exhibition','market','other') NOT NULL,
  title         VARCHAR(200) NOT NULL,
  description   TEXT NOT NULL,
  requirements  TEXT NULL,
  organization  VARCHAR(160) NULL,
  deadline      DATE NULL,
  link          VARCHAR(255) NULL,
  posted_by     INT UNSIGNED NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (posted_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS opportunity_interests (
  id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  opportunity_id  INT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  message         TEXT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_interest (opportunity_id, user_id),
  FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)        REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Audit & messaging logs
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id     INT UNSIGNED NULL,
  action      VARCHAR(60) NOT NULL,
  entity      VARCHAR(40) NOT NULL,
  entity_id   VARCHAR(40) NULL,
  details     JSON NULL,
  ip_address  VARCHAR(45) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_entity (entity, entity_id),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sms_logs (
  id          BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  phone       VARCHAR(20) NOT NULL,
  message     TEXT NOT NULL,
  provider    VARCHAR(20) NOT NULL,
  purpose     VARCHAR(40) NULL,
  success     TINYINT(1) NOT NULL,
  response    TEXT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_logs (
  id          BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  recipient   VARCHAR(160) NOT NULL,
  subject     VARCHAR(200) NOT NULL,
  attachment  VARCHAR(120) NULL,
  success     TINYINT(1) NOT NULL,
  response    TEXT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- Seed reference data
-- =====================================================================
INSERT IGNORE INTO provinces (id, name) VALUES
 (1,'Kigali City'),(2,'Eastern Province'),(3,'Northern Province'),
 (4,'Southern Province'),(5,'Western Province');

INSERT IGNORE INTO districts (province_id, name) VALUES
 (1,'Gasabo'),(1,'Kicukiro'),(1,'Nyarugenge'),
 (2,'Bugesera'),(2,'Gatsibo'),(2,'Kayonza'),(2,'Kirehe'),(2,'Ngoma'),(2,'Nyagatare'),(2,'Rwamagana'),
 (3,'Burera'),(3,'Gakenke'),(3,'Gicumbi'),(3,'Musanze'),(3,'Rulindo'),
 (4,'Gisagara'),(4,'Huye'),(4,'Kamonyi'),(4,'Muhanga'),(4,'Nyamagabe'),(4,'Nyanza'),(4,'Nyaruguru'),(4,'Ruhango'),
 (5,'Karongi'),(5,'Ngororero'),(5,'Nyabihu'),(5,'Nyamasheke'),(5,'Rubavu'),(5,'Rusizi'),(5,'Rutsiro');

INSERT IGNORE INTO contribution_levels (level, amount, label) VALUES
 (1,   5000,'Level 1'),(2,  10000,'Level 2'),(3,  20000,'Level 3'),(4,  50000,'Level 4'),
 (5, 100000,'Level 5'),(6, 200000,'Level 6'),(7, 300000,'Level 7'),(8, 500000,'Level 8');

INSERT IGNORE INTO business_categories (id, name_en, name_rw, name_fr) VALUES
 (1,'Agriculture & Agro-processing','Ubuhinzi n''itunganya ry''umusaruro','Agriculture et agro-transformation'),
 (2,'Retail & Wholesale Trade','Ubucuruzi bwo kudandaza no kurangura','Commerce de détail et de gros'),
 (3,'Manufacturing','Inganda','Industrie manufacturière'),
 (4,'Construction & Real Estate','Ubwubatsi n''imitungo itimukanwa','Construction et immobilier'),
 (5,'Transport & Logistics','Ubwikorezi n''ibikoresho','Transport et logistique'),
 (6,'Hospitality & Tourism','Amahoteli n''ubukerarugendo','Hôtellerie et tourisme'),
 (7,'ICT & Digital Services','Ikoranabuhanga','TIC et services numériques'),
 (8,'Financial Services','Serivisi z''imari','Services financiers'),
 (9,'Health & Pharmacy','Ubuzima na farumasi','Santé et pharmacie'),
 (10,'Education & Training','Uburezi n''amahugurwa','Éducation et formation'),
 (11,'Crafts & Artisans','Ubukorikori','Artisanat'),
 (12,'Other Services','Izindi serivisi','Autres services');

-- ---------------------------------------------------------------------
-- Public contact form messages
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_messages (
  id          INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name        VARCHAR(120) NOT NULL,
  email       VARCHAR(160) NULL,
  phone       VARCHAR(30)  NULL,
  subject     VARCHAR(160) NOT NULL DEFAULT 'General',
  message     TEXT NOT NULL,
  handled     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
