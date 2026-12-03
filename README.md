# FreshInk - Data Management Project

FreshInk is a data-driven online reading platform (Wattpad/Medium-style) engineered with a **MERN Stack** (MongoDB, Express, React, Node.js) featuring:
1. **Personalized Recommendations** via **K-Means Clustering** of user interaction profiles rather than global popularity.
2. **Fair Ranking** via a **Time-Normalized Engagement Score** allowing rising stories to compete transparently with older titles.
3. **Writer Analytics Dashboard** powered by **Apriori Association Rule Mining** to uncover reader behavioral patterns and actionable insights.

---

## 📸 UI Views (Faithfully Implemented from Design Mockups)
1. **Reader Homepage (`/`)**:
   - Cosmic banner *"Personalized For You (Based on Reading Patterns)"*
   - Carousel of recommended stories tagged with K-Means cluster affinity (*"Cluster 1: Fantasy High-Engagement"*, *"Cluster 2: Sci-Fi & Character Loyalty"*)
   - *"Fair Spotlight: Rising Stories"* featuring time-normalized scores (`Score: 0.078`) and book age badges (`60 days ago`, `120 days ago`).
2. **Book Reading & Detail Page (`/read`)**:
   - Hero header card with *"Fair Engagement Score: 0.078 ⓘ"* glowing badge
   - "Read Now", interactive "Like", and "Rate this Book" (1–10 stars)
   - Distraction-free serif reading typography with generous line-height
   - Right sidebar: *"Readers also enjoyed (Based on Cluster Recommendations)"*
   - Threaded comment hierarchy with avatars and reply indentation.
3. **Writer Analytics Dashboard (`/analytics`)**:
   - Top metrics: Total Reads (`14,280`), Likes (`4,912`), Views (`45,618`), and highlighted glowing **Normalized Engagement Score (`0.078`)**
   - Reader Behavior Patterns with Apriori confidence percentages (*"84% of Romance readers vote after finishing full chapters"*, *"78% Fantasy loyalty"*)
   - Dual-wave smooth SVG area chart for Engagement Trends Over Time (Views vs Reads)
   - Actionable Insights cards
   - Chapter Drop-Off Rates horizontal gradient bars (Chapters 1–10).
4. **Data Manager Modal**:
   - Openable anytime via the top navigation bar.
   - Allows importing real Kaggle/Synthetic CSV/JSON datasets (Users, Books, Interactions) whenever ready.
   - Run K-Means and Fair Ranking re-calculation on demand.

---

## 🧮 Mathematical Formulations

### 1. Time-Normalized Engagement Score
$$\text{Score} = \frac{w_r \cdot R + w_l \cdot L + w_v \cdot V}{\text{days since published}}$$
- $w_v = 0.2$ (Views)
- $w_r = 1.0$ (Reads)
- $w_l = 2.0$ (Likes / Votes)
- Book age normalization prevents older titles from monopolizing recommendations simply because they had more time to accumulate views.

### 2. Interaction Priority Hierarchy
$$\text{Like} > \text{Read} > \text{View}$$
When reader interactions are logged, updates preserve the highest state achieved in the reader lifecycle.

### 3. Apriori Association Rule Mining
Generates frequent itemsets from reader session transactions (e.g. `['Romance', 'Read', 'Like']`):
- $\text{Support}(X) = \frac{\text{Frequency}(X)}{N}$
- $\text{Confidence}(X \to Y) = \frac{\text{Support}(X \cup Y)}{\text{Support}(X)}$
- $\text{Lift}(X \to Y) = \frac{\text{Confidence}(X \to Y)}{\text{Support}(Y)}$

---

## 🚀 Getting Started

### 1. Start the Backend API
```bash
cd backend
npm install
npm start
```
- Server runs on: `http://localhost:5000`
- MongoDB URI: configured in `backend/.env` (defaults to `mongodb://127.0.0.1:27017/freshink` or your MongoDB Atlas URI).

### 2. Start the Frontend Application
```bash
cd frontend
npm install
npm run dev
```
- App runs on: `http://localhost:3000`

---

## 📂 Project Structure
```
freshink/
├── backend/
│   ├── algorithms/
│   │   ├── kmeans.js           # K-Means clustering algorithm
│   │   ├── apriori.js          # Apriori association rule mining
│   │   └── scoring.js          # Time-normalized engagement score
│   ├── config/
│   │   └── db.js               # MongoDB connection
│   ├── controllers/
│   │   ├── bookController.js
│   │   ├── recommendationController.js
│   │   ├── analyticsController.js
│   │   ├── interactionController.js
│   │   └── dataController.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Book.js
│   │   ├── Interaction.js
│   │   └── Analytics.js
│   ├── routes/
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── DataImporterModal.jsx
│   │   ├── pages/
│   │   │   ├── ReaderHome.jsx      (Matches Image 3)
│   │   │   ├── BookReader.jsx      (Matches Image 2)
│   │   │   └── WriterDashboard.jsx (Matches Image 1)
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── vite.config.js
│   └── tailwind.config.js
└── README.md
```

