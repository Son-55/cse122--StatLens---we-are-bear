# Phân công nhóm 3 sinh viên — StatLens Learn (BTL-25 CSE122)

Theo mục 15 của `docs/source/detai.md`, mỗi thành viên phụ trách trọn vẹn lát cắt dọc (HTML + CSS + JS + Dữ liệu + Responsive + Git + Video OBS giảng giải):

## SV1 — Khách + Sinh viên cốt lõi (Smart Wiki, Từ điển, Mini Game UI & Công cụ ôn tập)
- **Màn hình:** `index.html`, `pages/visitor/distribution-preview.html`, `pages/visitor/topic-feedback.html`, `pages/student/dashboard.html`, `glossary.html`, `game.html`, `leaderboard.html`, `stats-calculator.html`, `formula-reference.html`.
- **Module phụ trách:** `js/modules/wiki-glossary.js`, `js/pages/student-game.js`, `css/wiki-glossary.css`, `css/game.css`.
- **Video OBS mẫu:** `SV1-01-smart-wiki.mp4`, `SV1-02-roguelike-game.mp4`, `SV1-03-stats-calculator.mp4`, `SV1-04-student-dashboard.mp4`.

## SV2 — Hệ thống Bài giảng 2 chế độ + Giảng viên + Kiểm định & Dữ liệu kiểm chứng
- **Màn hình:** `pages/visitor/lesson-preview.html`, `pages/student/lessons.html`, `pages/student/lesson.html`, `pages/student/hypothesis-test.html`, toàn bộ `pages/teacher/*` (`dashboard`, `lesson-editor`, `glossary-manager`, `quiz-bank`, `dataset-builder`, `exercise-build`, `grading`, `class-analysis`).
- **Module & Script phụ trách:** `css/lesson.css`, `js/modules/lesson-renderer.js`, `js/modules/markdown.js`, `js/modules/hypothesis-engine.js`, `js/modules/calculator.js`, `scripts/build-lessons.mjs`, `scripts/verify-quiz.mjs`, `scripts/verify-exercises.mjs`, `data/glossary.json`, `data/real-life.json`, `data/quiz-seed.json`, `data/exercises-seed.json`.
- **Video OBS mẫu:** `SV2-01-lesson-2mode.mp4`, `SV2-02-quiz-bank-sim.mp4`, `SV2-03-lesson-editor.mp4`, `SV2-04-grading-flow.mp4`, `SV2-05-class-analysis.mp4`.

## SV3 — Quản trị viên + Hạ tầng hệ thống, Design System & Biểu đồ SVG
- **Màn hình:** `pages/auth/*`, `pages/common/*`, `pages/student/distribution-explorer.html`, toàn bộ `pages/admin/*` (`dashboard`, `user-management`, `distribution-config`, `game-config`).
- **Module & Hạ tầng phụ trách:** `css/tokens.css`, `css/style.css`, `css/responsive.css`, `css/charts.css`, `css/admin-distribution-config.css`, `js/paths.js`, `js/api.js`, `js/auth.js`, `js/layout.js`, `js/main.js`, `js/ui.js`, `js/modules/distribution.js`, `js/modules/charts.js`, `js/games/rng.js`, `js/games/quiz-engine.js`, `js/games/simulators.js`, `js/games/cards.js`, `scripts/serve.mjs`, `scripts/test-engine.mjs`, `scripts/check-links.mjs`.
- **Video OBS mẫu:** `SV3-01-distribution-explorer.mp4`, `SV3-02-admin-game-config.mp4`, `SV3-03-api-fallback-architecture.mp4`.
