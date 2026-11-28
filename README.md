# EngiMath AI - Engineering Mathematics AI Tutor

A full-stack Progressive Web App (PWA) AI Mathematics Tutor designed for Indian engineering students (Years 1 to 4: FE, SE, TE, BE).

## 🚀 Key Features

- **Multilingual AI Solutions**: Solves complex engineering mathematics problems with step-by-step proofs and explanations in **English**, **हिंदी (Hindi)**, and **मराठी (Marathi)**.
- **LaTeX Math Rendering**: Displays clean inline ($...$) and block ($$...$$) mathematical expressions using KaTeX.
- **OCR & Image Scanner**: Upload photos of textbook problems or handwritten formulas directly from your camera or files.
- **Text-to-Speech (TTS) Voice Synthesis**: Explains the intuition and final result aloud in English, Hindi, or Marathi with female/male voice controls and auto-speak toggle.
- **Syllabus Coverage by Engineering Year**:
  - **1st Year (FE)**: Matrices, Differential Calculus, Integral Calculus, ODEs, Complex Numbers.
  - **2nd Year (SE)**: Linear Differential Equations, Laplace Transforms, Fourier Transforms, PDEs, Vector Calculus.
  - **3rd Year (TE)**: Numerical Methods, Probability & Statistics, Discrete Mathematics, Complex Analysis.
  - **Final Year (BE)**: Operations Research, Optimization, Stochastic Processes, Graph Theory.
- **Student Authentication & History**: Secure sign-up with email OTP verification, JWT session tokens, and persistent session history stored in SQLite.
- **Installable PWA**: Installable as a standalone app on Android and desktop devices.

## 🛠️ Tech Stack

- **Backend**: Node.js (>=22.0.0), Express, `node:sqlite` (DatabaseSync), JWT, bcryptjs, Multer, Nodemailer
- **AI Engine**: `@google/genai` (Gemini Multimodal)
- **Frontend**: Vanilla JS, KaTeX, Marked.js, Web Speech API, Service Worker, Manifest

## 🏁 Quickstart

1. **Clone the repository**:
   ```bash
   git clone https://github.com/shreyasshinde619/engimath-ai.git
   cd engimath-ai
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and add your Gemini API key:
   ```env
   PORT=3000
   JWT_SECRET=your_jwt_secret
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

4. **Start the application**:
   ```bash
   npm start
   ```
   Open `http://localhost:3000` in your browser.
