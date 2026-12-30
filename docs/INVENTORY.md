# Application Inventory — Guntur Mirchi Yard (`SIH_2024_website`)

## 1. Entry Points & Runtime
- **Primary Full-Stack Server (`package.json` `main` / `npm start`)**: `src/app.js`
  - Serves root `index.html` on `/` and `/index.html`, and serves organized frontend assets/pages from `public/` on both `/public` and `/`.
  - Mounts REST API under `/api/users` (`src/route/userRoutes.js`) and `/api` (`src/route/mirchiRoutes.js`).
  - `ngrok` tunnel is strictly opt-in (`ENABLE_NGROK=true`).
- **Static-Only Server (`npm run start:static`)**: `server.js` (serves root `index.html` and `public/` on port `3001`).
- **Test Runner (`npm test`)**: `tests/run-tests.js` (non-destructive local & mock verification suite).

---

## 2. Frontend Pages (`index.html` & `public/*.html`)
| Page | Purpose | Stylesheet | Scripts | Links / Flow |
|---|---|---|---|---|
| `index.html` *(project root)* | Primary Login page | `public/styles/style.css` | `public/scripts/login.js` | Links to `public/Forgot password.html`, `public/Register Form.html`, `public/Main Page.html`, `public/about us.html`, `public/Contact.html`; posts to `/api/users/login` |
| `public/Main Page.html` | Main Yard Portal (Weather, Govt Mirchi Prices, Profile menu, Chatbot, Ads, Yard Video) | `styles/Style-1.css` | `scripts/script.js` *(unaltered)* | Sidebar links to `Dashboard.html`, `Profile.html`, `Farmer.html`, `Buyer.html`, `Company.html`, `GOVT.html`, `History.html`, `Settings.html`; navbar links |
| `public/Register Form.html` | User Registration (Farmer/Buyer/Company/Govt + OTP UI + Profile picture) | `styles/reg style.css` | `scripts/reg script.js` + inline script | Posts to `/api/users/register`; links/redirects to `../index.html`, sidebar & navbar pages |
| `public/Forgot password.html` | 3-step Password Reset | `styles/FP.css` | `scripts/FP.js` | Calls `/api/users/check-user` and `/api/users/reset-password`; redirects to `../index.html` |
| `public/Farmer.html` | Farmer verification & crop selection | `styles/com style.css` | `scripts/Farm script.js` | Calls `/api/users/check-user`; saves `currentFarmerID` & `mirchiType_<userid>` to `localStorage`; redirects to `link fam to buy.html` |
| `public/link fam to buy.html` | Buyer/Shop selector table for Farmer | `styles/fam buy link style.css` | inline script | Saves `selectedShop` to `localStorage`; redirects to `read weight.html` |
| `public/read weight.html` | Weighing & pricing readout | `styles/Weight farmer1.css` | inline script | Reads `selectedShop`, `mirchiType_<userid>`, `currentWeight`, `currentTotalPrice`; links to `Weight farmer.html` & `link fam to buy.html` |
| `public/Weight farmer.html` | Weighing Machine (Web Serial API + Mock Mode) | `styles/Weight farmer.css` | inline script | Uses `navigator.serial.requestPort({ baudRate: 9600 })` + mock fallback (`/api/scale/mock`); updates `localStorage` |
| `public/Buyer.html` | Buyer details form | `styles/com style.css` | `scripts/script.js` *(unaltered)* | Sidebar & navbar links |
| `public/Company.html` | Company / Daily Sheets form | `styles/com style.css` | `scripts/script.js` *(unaltered)* | Sidebar & navbar links |
| `public/GOVT.html` | Government officer form | `styles/govt.css` | `scripts/govt.js` | Links to `price update.html` + sidebar/navbar |
| `public/price update.html` | Admin Mirchi Price Update | `styles/price update.css` | `scripts/price script.js` | Updates `localStorage.prices` for varieties |
| `public/Price Main.html` | Live Price Machine Display | inline CSS | inline script | Polls `GET /api/price` |
| `public/crop predication.html` | Weather-based Mirchi crop yield prediction | `styles/Crop.css` | inline script | Reads `sessionStorage.weatherData` |
| `public/Dashboard.html` | User Dashboard | `styles/Dashboard style.css` | `scripts/Dashboard script.js` | Links to `Profile.html`, `Settings.html`, `../index.html` |
| `public/Profile.html` | User Profile form & viewer | `styles/Profile style.css` | `scripts/Profile script.js` | Stores/displays `localStorage.userProfile` |
| `public/Settings.html` | Account, Security, Notification, Theme Settings | `styles/settings.css` | `scripts/settings.js` | Theme/font/preferences controller |
| `public/History.html` | Transaction History (with search & filters) | `styles/History.css` | inline script | Filterable transaction table |
| `public/Histroy.html` | Earlier compact transaction history page | `styles/History.css` | — | Preserved static table |
| `public/about us.html` | About Guntur Mirchi Yard | `styles/about us.css` | — | Informational page |
| `public/Contact.html` | Contact page *(preserved unaltered)* | `styles/Contact.css` (served via `/Contact.css`) | — | Static contact info |
| `public/Guntur Mirchi.html`, `public/Login Here.html`, `public/Welcome to Guntur Mirchi Yard.html`, `public/per.html` | Earlier prototype pages | inline CSS | — | Preserved working HTML pages |

---

## 3. Stylesheets & Assets
- **Stylesheets (`public/styles/*.css`)**: 20 stylesheets (`style.css`, `Style-1.css`, `about us.css`, `buy style.css`, `com style.css`, `Contact.css`, `Crop.css`, `Dashboard style.css`, `fam buy link style.css`, `fam style.css`, `FP.css`, `govt.css`, `History.css`, `Histroy.css`, `price update.css`, `Profile style.css`, `reg style.css`, `settings.css`, `Weight farmer.css`, `Weight farmer1.css`).
- **Assets (`public/assets/`)**: `Amrita.jpg`, `chatbot.png`, `growth.png`, `h-7.jpg`, `iht.jpg`, `mirchi.ico`, `mirchi.png`, `mirchi .png`, `mirchiyard.mp4`.

---

## 4. Backend Modules (`src/`) & Database Interactions
- `src/app.js`: Express app setup, CORS, static serving, legacy compatibility routes, `/api/users` & `/api` mounting.
- `src/config/supabase.js`: Safe placeholder inspection and Supabase PostgreSQL readiness (`DB_MODE=mock|supabase`).
- `src/config/db.js`: Sequelize PostgreSQL connector (`dialect: 'postgres'`, SSL enabled by default) returning `null` in `mock` mode.
- `src/config/Database.js`: **Legacy file containing hardcoded credentials — excluded from imports and left untouched.**
- `src/models/UserModel.js`: Sequelize `users` table model (`id`, `userid`, `username`, `password`, `email`, `phone`, `phone_code`, `user_type`, `profile_pic`) with mock descriptor when `DB_MODE=mock`.
- `src/repositories/UserRepository.js`: User persistence layer supporting Sequelize/Supabase AND non-destructive in-memory mock store.
- `src/services/UserService.js`: Registration, bcrypt password hashing, JWT auth, user verification (`checkUser`), password reset, profile pic update.
- `src/services/ScaleService.js`: Mirchi variety rate lookup, weight-to-price calculation, safe mock scale reading, hardware requirements.
- `src/controllers/loginController.js`: HTTP handlers for user auth, lookup, reset, and Cloudinary upload.
- `src/route/userRoutes.js`: `/api/users/register`, `/login`, `/check-user`, `/reset-password`, `/send-otp`, `/profile-pic`, `/:id`.
- `src/route/mirchiRoutes.js`: `/api/health`, `/api/supabase/status`, `/api/price`, `/api/prices`, `/api/scale/calculate`, `/api/scale/mock`, `/api/scale/hardware-info`.
- `src/middlewares/upload.js`: Multer disk storage targeting `uploads/`.
- `src/schema/userSchema.js`: Zero-dependency user registration payload validator (`joi` was referenced previously but not installed in `node_modules`).
- `src/cloudinary.js`: Cloudinary SDK config from `process.env.CLOUDINARY_*`.

---

## 5. Dependencies (`package.json` / `node_modules`)
- Installed in `node_modules`: `bcrypt`, `body-parser` (transitive/present), `cloudinary`, `cors`, `dotenv`, `express`, `jsonwebtoken`, `morgan`, `multer`, `ngrok`, `pg`, `pg-hstore`, `sequelize`, `twilio`, `uuid`.
- Referenced in old `src/schema/userSchema.js` but **not installed**: `joi` (replaced with zero-dependency validation).
- Not installed (not required due to `pg`+`sequelize` & Web Serial API + safe mocks): `@supabase/supabase-js`, `serialport`.

---

## 6. Archive (`archive/`)
- `archive/legacy-public/`: Older diverged snapshot previously in `public/` (including `public/node_modules`, `public/src`, `public/files`, `Link Shop.html`, `manifest.json`, `apple-touch-icon.png`).
- `archive/reference-snippets/`: Unreferenced snippet `.txt` files (`files/*.txt`, `usercontroller.txt`, `Untitled-1.txt`), `Price read.jsx`, `index.js`, `index script.js`, `html`, `py-1.py`, `react.html`.
- `archive/bundles/`: `pic1.zip`, `RegisterLogin1.zip`, `folder_structure.zip`, `folder_structure.txt`.

---

## 7. Files Flagged as Containing Secrets / Credentials / Keys / Private Contact Data (Paths Only)
These files were **not** printed or exposed; files left untouched/excluded from active loading where containing secrets:
- `.env` *(tracked in Git — should be rotated & untracked locally by the user later)*
- `src/config/Database.js` *(hardcoded local PostgreSQL password)*
- `public/scripts/script.js` *(hardcoded Weatherstack API key)*
- `public/scripts/Main page weather script.js` *(hardcoded weather/geo API key)*
- `public/Contact.html` *(personal phone numbers and email address)*
- `archive/legacy-public/src/config/Database.js`
- `archive/legacy-public/files/Database code.txt`
- `archive/legacy-public/script.js`
- `archive/legacy-public/Main page weather script.js`
- `archive/legacy-public/index.js`, `archive/legacy-public/index script.js`
- `archive/legacy-public/Contact.html`
- `archive/reference-snippets/files/Database code.txt`
- `archive/reference-snippets/index.js`, `archive/reference-snippets/index script.js`
- `archive/reference-snippets/Untitled-1.txt`
