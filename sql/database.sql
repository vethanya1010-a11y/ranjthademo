CREATE DATABASE IF NOT EXISTS jobportal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE jobportal;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(20) DEFAULT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE profiles (
  user_id INT PRIMARY KEY,
  headline VARCHAR(160) DEFAULT NULL,
  location VARCHAR(100) DEFAULT NULL,
  college VARCHAR(160) DEFAULT NULL,
  education VARCHAR(160) DEFAULT NULL,
  grad_year SMALLINT DEFAULT NULL,
  experience VARCHAR(30) DEFAULT 'Fresher',
  skills VARCHAR(500) DEFAULT NULL,
  about TEXT DEFAULT NULL,
  resume VARCHAR(255) DEFAULT NULL,
  resume_name VARCHAR(255) DEFAULT NULL,
  resume_text MEDIUMTEXT DEFAULT NULL,   -- plain text of the resume, used for ATS matching
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  company VARCHAR(160) NOT NULL,
  location VARCHAR(100) NOT NULL,
  job_type ENUM('Full-time','Internship','Part-time','Contract') NOT NULL DEFAULT 'Full-time',
  category VARCHAR(60) NOT NULL,
  experience VARCHAR(30) NOT NULL DEFAULT 'Fresher',
  salary VARCHAR(80) DEFAULT NULL,
  skills VARCHAR(500) DEFAULT NULL,
  description TEXT NOT NULL,
  openings SMALLINT DEFAULT 1,
  status ENUM('open','closed') NOT NULL DEFAULT 'open',
  posted_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (posted_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX (status, created_at),
  INDEX (category)
) ENGINE=InnoDB;

CREATE TABLE applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT NOT NULL,
  user_id INT NOT NULL,
  cover_note TEXT DEFAULT NULL,
  match_score TINYINT UNSIGNED DEFAULT NULL,   -- ATS match % at the time of applying
  status ENUM('applied','shortlisted','rejected','hired') NOT NULL DEFAULT 'applied',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_per_job (job_id, user_id),
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Default admin  ->  admin@jobportal.com / Admin@123  (change after first login)
INSERT INTO users (name,email,password,role) VALUES ('Admin','admin@jobportal.com','$2y$10$bMqN7QJ8kEBH91OfrwPns.IhK1OpeDUzv8m/0L9/7uYMDw2wziWOy','admin');

-- Sample jobs
INSERT INTO jobs (title,company,location,job_type,category,experience,salary,skills,description,openings,posted_by) VALUES
('Junior PHP Developer','Zoho Labs','Chennai','Full-time','IT & Software','Fresher','3 - 4.5 LPA','PHP, MySQL, JavaScript, HTML, CSS','Build and maintain web modules using PHP and MySQL.\nWork with senior developers on code reviews.\nFix bugs and write clean, documented code.\n\nWho can apply: 2025 / 2026 graduates in CS, IT or related fields.',5,1),
('Web Design Intern','Pixel Studio','Coimbatore','Internship','Design','Fresher','10,000 / month','Figma, HTML, CSS','Design landing pages and convert them to responsive HTML/CSS.\nLearn real client workflow for 3 months with a chance of a full-time offer.',3,1),
('Data Analyst Trainee','Finlytics','Bengaluru','Full-time','Data & Analytics','Fresher','4 - 5 LPA','Excel, SQL, Python','Clean and analyse sales data, create dashboards and weekly reports for the business team.',4,1),
('Customer Support Associate','Helpdesk India','Remote','Full-time','Customer Support','0-1 years','2.4 - 3 LPA','Communication, English, Typing','Answer customer chats and emails, resolve queries and log tickets. Rotational shifts.',10,1),
('Digital Marketing Executive','BrandNest','Madurai','Full-time','Marketing','0-1 years','2.5 - 3.5 LPA','SEO, Social Media, Canva','Plan and run social media campaigns, write posts and report weekly performance.',2,1),
('Software Testing Intern','QABridge','Hyderabad','Internship','IT & Software','Fresher','12,000 / month','Manual Testing, SQL, Selenium','Write test cases, execute them and report bugs to the dev team.',6,1);
