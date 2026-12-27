-- Migration 0002: Safe Idempotent Seed Data for Ajeesha A.
-- Uses INSERT OR IGNORE so existing client edits are never overwritten.

INSERT OR IGNORE INTO profile (
  id, full_name, professional_title, homepage_title, tagline,
  location, availability, bio_intro, career_objective,
  core_strengths_json, languages_json, email, phone, show_phone
) VALUES (
  1,
  'Ajeesha A',
  'AI & Machine Learning Enthusiast | Data Science',
  'AI & DATA SCIENCE',
  'Turning data into intelligence.',
  'Bengaluru, India',
  'Open to AI/ML, Data Science and Data Analytics internship opportunities.',
  'I am a postgraduate Artificial Intelligence student with a strong interest in Machine Learning, Data Science and AI-driven applications. I enjoy exploring real-world problems through data analysis, machine learning models and innovative technology solutions.\n\nI have practical experience in AI data annotation, prompt and response evaluation, data quality checks, research data management and Python-based data analysis.\n\nI am continuously developing my technical knowledge through academic research, hands-on projects and practical experiments.',
  'To build a career in Artificial Intelligence, Machine Learning and Data Science by applying analytical thinking and practical problem-solving skills to develop meaningful, data-driven solutions while continuously learning and growing with industry experience.',
  '["Analytical Thinking","Attention to Detail","Pattern Recognition","Quality Control","Problem-Solving","Team Coordination","Continuous Learning"]',
  '["English","Tamil","Malayalam"]',
  'ajeesha.a31t@gmail.com',
  '',
  0
);

-- Social Links
INSERT OR IGNORE INTO social_links (platform, label, url, icon_name, is_public, display_order) VALUES
  ('github', 'GitHub', 'https://github.com/Ajeesha31t', 'github', 1, 1),
  ('linkedin', 'LinkedIn', 'https://www.linkedin.com/in/ajeesha31t/', 'linkedin', 1, 2),
  ('email', 'Email', 'mailto:ajeesha.a31t@gmail.com', 'mail', 1, 3);

-- Education
INSERT OR IGNORE INTO education (id, degree, institution, location, period, status_label, description, publish_status, display_order) VALUES
  (1, 'M.Sc. Artificial Intelligence', 'Bharathiar University, Coimbatore', 'Coimbatore, India', '2025 – Present', 'Second Year', 'Postgraduate specialization in Artificial Intelligence, Machine Learning, and Data Science.', 'published', 1),
  (2, 'B.Voc. Artificial Intelligence and Machine Learning', 'Avinashilingam Institute for Home Science & Higher Education for Women, Coimbatore', 'Coimbatore, India', '2022 – 2025', 'Completed', 'Undergraduate degree focused on Artificial Intelligence, Machine Learning, and applied Python data workflows.', 'published', 2);

-- Experience
INSERT OR IGNORE INTO experience (id, role_title, organization, mode, period, start_date, end_date, status_label, responsibilities_json, publish_status, display_order) VALUES
  (1, 'AI Freelancer', 'Uber AI Solutions', 'Remote', 'June 2025 – Present', '2025-06', 'Present', 'Active', '["AI data annotation","Data labeling","Quality checks","Prompt and response evaluation","AI model training and evaluation support","Dataset validation"]', 'published', 1),
  (2, 'Research and Development Intern', 'Book My Wenue', 'Remote', 'June 2026 – Present', '2026-06', 'Present', 'Active', '["Event-tech research and development","Data collection and verification","Supervision of 20 student interns","Data quality checks","Error correction","Centralized database management","Platform data preparation"]', 'published', 2),
  (3, 'Machine Learning & Data Science Intern', 'Datheon', 'Virtual / Self-paced', '8 December 2026 – 4 weeks', '2026-12-08', '', 'Active, as last supplied', '[]', 'published', 3);

-- Skill Categories
INSERT OR IGNORE INTO skill_categories (id, name, slug, description, publish_status, display_order) VALUES
  (1, 'AI & Machine Learning', 'ai-machine-learning', 'Core machine learning modeling, evaluation, and predictive analytics.', 'published', 1),
  (2, 'AI Data & Quality', 'ai-data-quality', 'Dataset annotation, validation, prompt testing, and response quality evaluation.', 'published', 2),
  (3, 'Programming & Data Science', 'programming-data-science', 'Python-based data preprocessing, exploratory analysis, and visualization.', 'published', 3),
  (4, 'Frameworks', 'frameworks', 'Machine learning and deep learning libraries.', 'published', 4),
  (5, 'Web', 'web', 'Web interfaces, Flask applications, and API integrations.', 'published', 5),
  (6, 'Developer Tools', 'developer-tools', 'Development, geospatial, spreadsheet, and interactive app tooling.', 'published', 6);

-- Skills
INSERT OR IGNORE INTO skills (id, category_id, name, publish_status, display_order) VALUES
  (1, 1, 'Machine Learning', 'published', 1),
  (2, 1, 'Supervised Learning', 'published', 2),
  (3, 1, 'Unsupervised Learning', 'published', 3),
  (4, 1, 'Regression', 'published', 4),
  (5, 1, 'Classification', 'published', 5),
  (6, 1, 'Clustering', 'published', 6),
  (7, 1, 'Model Evaluation', 'published', 7),
  (8, 1, 'Predictive Analytics', 'published', 8),

  (9, 2, 'Data Annotation', 'published', 1),
  (10, 2, 'Data Labeling', 'published', 2),
  (11, 2, 'Quality Verification', 'published', 3),
  (12, 2, 'Data Validation', 'published', 4),
  (13, 2, 'Prompt Testing', 'published', 5),
  (14, 2, 'Response Evaluation', 'published', 6),

  (15, 3, 'Python', 'published', 1),
  (16, 3, 'NumPy', 'published', 2),
  (17, 3, 'Pandas', 'published', 3),
  (18, 3, 'Data Preprocessing', 'published', 4),
  (19, 3, 'Exploratory Data Analysis', 'published', 5),
  (20, 3, 'Statistical Analysis', 'published', 6),
  (21, 3, 'Data Visualization', 'published', 7),

  (22, 4, 'Scikit-learn', 'published', 1),
  (23, 4, 'XGBoost', 'published', 2),
  (24, 4, 'TensorFlow', 'published', 3),
  (25, 4, 'Keras', 'published', 4),

  (26, 5, 'HTML', 'published', 1),
  (27, 5, 'CSS', 'published', 2),
  (28, 5, 'Flask', 'published', 3),
  (29, 5, 'API Integration', 'published', 4),

  (30, 6, 'VS Code', 'published', 1),
  (31, 6, 'GitHub', 'published', 2),
  (32, 6, 'Google Colab', 'published', 3),
  (33, 6, 'QGIS', 'published', 4),
  (34, 6, 'Streamlit', 'published', 5),
  (35, 6, 'Microsoft Excel', 'published', 6),
  (36, 6, 'Google Sheets', 'published', 7);

-- Projects
INSERT OR IGNORE INTO projects (
  id, slug, title, category, short_summary, overview, problem_statement, proposed_solution,
  dataset, features_json, github_url, live_demo_url, hackathon_name, collaboration_note,
  sample_prediction, project_status, publish_status, is_featured, display_order
) VALUES
  (
    1,
    'climate-change-impact-on-humidity-and-vpd',
    'Climate Change Impact on Humidity and VPD',
    'Machine Learning / Climate Data Science',
    'Machine learning-based analysis and prediction of humidity and Vapour Pressure Deficit.',
    'Machine learning-based analysis and prediction of humidity and Vapour Pressure Deficit (VPD) using climate datasets and an interactive Streamlit web application.',
    'Understanding and forecasting atmospheric moisture indicators such as relative humidity and Vapour Pressure Deficit is critical for climate impact analysis.',
    'Trained and compared ensemble regression models (Random Forest, XGBoost, ExtraTrees) on climate variables and deployed an interactive Streamlit prediction interface.',
    '',
    '["Humidity and VPD pattern analysis","Ensemble regression modeling","Interactive Streamlit prediction and visualization app"]',
    'https://github.com/Ajeesha31t/VPD_HUMIDITY-PROJECT',
    'https://vpd-pred.streamlit.app/',
    '',
    '',
    '',
    'Developed',
    'published',
    1,
    1
  ),
  (
    2,
    'climate-driven-atmospheric-pollution-connectivity-india',
    'Climate-Driven Atmospheric Pollution Connectivity and Synchronisation Regimes Across India',
    'AI / Climate Data Science / Research',
    'Discovering meteorological regimes and spatial atmospheric relationships across India using climate datasets and machine learning clustering.',
    'Ongoing academic research investigating meteorological regimes and spatial atmospheric connectivity across India using multi-decade NASA POWER climate data and unsupervised clustering.',
    'Identifying coherent spatial and temporal atmospheric regimes across diverse Indian climate zones requires scalable grid-level clustering and geospatial analysis.',
    'Applied K-Means clustering and spatial grid analysis on NASA POWER meteorological records (1986–2025) with QGIS geographical visualization.',
    'NASA POWER (1986–2025)',
    '["Meteorological data processing","Spatial grid analysis","Atmospheric regime discovery","Geographical visualization"]',
    '',
    '',
    '',
    'Ongoing academic research; no publication claimed.',
    '',
    'Ongoing Research',
    'published',
    1,
    2
  ),
  (
    3,
    'kuralmozhi-voice-first-ai-shop-assistant',
    'KURALMOZHI — Voice-First AI Shop Assistant',
    'AI Application / Hackathon Prototype',
    'A conversational shop assistant concept supporting Tamil, Tanglish and English interactions.',
    'A collaborative hackathon prototype for a voice-first conversational shop assistant supporting Tamil, Tanglish, and English retail workflows.',
    'Local retail shopkeepers often face language and usability barriers when adopting conventional billing and inventory software.',
    'Designed a multilingual conversational assistant concept paired with a Flask-based shop dashboard for products, billing, orders, and sales summaries.',
    '',
    '["Shop dashboard","Product management","Bill creation","Order management","Sales summary","Multilingual voice interaction concept (Tamil, Tanglish, English)"]',
    '',
    '',
    'Scaler × Flow Ideathon',
    'Collaborative hackathon prototype developed for Scaler × Flow Ideathon.',
    '',
    'Prototype',
    'published',
    1,
    3
  ),
  (
    4,
    'house-price-prediction',
    'House Price Prediction',
    'Machine Learning',
    'Linear Regression learning experiment predicting house prices using property size.',
    'A foundational supervised learning experiment applying Linear Regression to model the relationship between property area and price.',
    'Exploring linear regression modeling, train-test workflows, and prediction interpretation on housing data.',
    'Implemented a Linear Regression pipeline using Python, Pandas, and Scikit-learn.',
    '',
    '["Data preprocessing","Linear Regression modeling","Illustrative price prediction"]',
    '',
    '',
    '',
    '',
    '1,100 sq.ft → ₹33,00,000 (Illustrative model prediction only — not a real property valuation)',
    'Learning Experiment',
    'published',
    0,
    4
  ),
  (
    5,
    'ai-vs-ai-cybersecurity-phishing-deepfake-detection',
    'AI vs. AI: Cybersecurity for Phishing and Deepfake Detection',
    'AI / Cybersecurity',
    'Academic project involving data preprocessing, model training and evaluation using machine learning and deep learning approaches.',
    'Academic project exploring machine learning and deep learning workflows for cybersecurity detection tasks covering phishing and deepfake analysis.',
    'Investigating automated detection workflows for AI-enabled cybersecurity threats.',
    'Performed data preprocessing, model training, and evaluation using machine learning and deep learning approaches.',
    '',
    '["Data preprocessing","Model training","Model evaluation"]',
    '',
    '',
    '',
    '',
    '',
    'Academic Project',
    'published',
    0,
    5
  );

-- Project Technologies
INSERT OR IGNORE INTO project_technologies (id, project_id, technology_name, display_order) VALUES
  (1, 1, 'Python', 1), (2, 1, 'Pandas', 2), (3, 1, 'NumPy', 3), (4, 1, 'Scikit-learn', 4), (5, 1, 'Random Forest', 5), (6, 1, 'XGBoost', 6), (7, 1, 'Streamlit', 7),
  (8, 2, 'Python', 1), (9, 2, 'Pandas', 2), (10, 2, 'NumPy', 3), (11, 2, 'Scikit-learn', 4), (12, 2, 'NASA POWER', 5), (13, 2, 'QGIS', 6), (14, 2, 'K-Means', 7),
  (15, 3, 'Python', 1), (16, 3, 'Flask', 2), (17, 3, 'HTML', 3), (18, 3, 'CSS', 4),
  (19, 4, 'Python', 1), (20, 4, 'Pandas', 2), (21, 4, 'Scikit-learn', 3), (22, 4, 'Linear Regression', 4),
  (23, 5, 'Machine Learning', 1), (24, 5, 'Deep Learning', 2), (25, 5, 'Data Preprocessing', 3);

-- Project Metrics
INSERT OR IGNORE INTO project_metrics (id, project_id, metric_label, metric_value, metric_note, display_order) VALUES
  (1, 1, 'Random Forest VPD R²', '0.92609', 'Evaluated on climate test split', 1),
  (2, 1, 'XGBoost VPD R²', '0.93019', 'Highest VPD R² score', 2),
  (3, 1, 'ExtraTrees Humidity R²', '0.90841', 'Humidity prediction R²', 3);

-- Research
INSERT OR IGNORE INTO research (id, slug, title, category, summary, methodology, dataset, status_label, is_published_paper, publish_status, display_order) VALUES
  (
    1,
    'atmospheric-pollution-connectivity-india',
    'Climate-Driven Atmospheric Pollution Connectivity and Synchronisation Regimes Across India',
    'Climate Data Science / Unsupervised Learning',
    'Discovering meteorological regimes and spatial atmospheric relationships across India using climate datasets and machine learning clustering.',
    'Meteorological data processing, spatial grid analysis, K-Means clustering, and geographical visualization in QGIS.',
    'NASA POWER (1986–2025)',
    'Ongoing Research',
    0,
    'published',
    1
  );

-- Achievements / Hackathons
INSERT OR IGNORE INTO achievements (id, title, category, organizer, description, publish_status, display_order) VALUES
  (1, 'KURALMOZHI — Voice-First AI Shop Assistant', 'hackathon', 'Scaler × Flow Ideathon', 'Collaborative hackathon prototype for a multilingual (Tamil, Tanglish, English) voice-first AI shop assistant.', 'published', 1);

-- Site Settings
INSERT OR IGNORE INTO site_settings (key, value) VALUES
  ('site_title', 'Ajeesha A. — AI & Data Science Portfolio'),
  ('site_description', 'Portfolio of Ajeesha A., postgraduate Artificial Intelligence student specializing in Machine Learning, Data Science, and AI Data Quality.'),
  ('opening_animation_enabled', 'true'),
  ('show_resume_public', 'false'),
  ('contact_form_enabled', 'true');
