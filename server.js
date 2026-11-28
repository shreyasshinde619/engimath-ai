import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "node:path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import nodemailer from "nodemailer";
import { v4 as uuidv4 } from "uuid";
import { GoogleGenAI } from "@google/genai";
import { readDB, writeDB } from "./db.js";

const app = express();
const PORT = process.env.PORT || 5000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.resolve("./public")));

// Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

// Multer for Question Image Upload (in-memory, max 5MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files (JPG, PNG, WEBP) are allowed."));
  },
});

// Email Helper
async function sendVerificationEmail(toEmail, name, token) {
  const verifyLink = `${BASE_URL}/api/auth/verify-email?token=${token}`;

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log("\n================ EMAIL VERIFICATION (DEV MODE) ================");
    console.log(`To: ${toEmail}`);
    console.log(`Verify Link: ${verifyLink}`);
    console.log("===============================================================\n");
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: toEmail,
    subject: "Verify your EngiMath AI Account",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 10px;">
        <h2 style="color: #2563eb;">Welcome to EngiMath AI, ${name}!</h2>
        <p>Please verify your email address to unlock your Engineering Mathematics AI Tutor.</p>
        <a href="${verifyLink}" style="display:inline-block; margin: 16px 0; padding: 12px 24px; background:#2563eb; color:#fff; text-decoration:none; border-radius:8px; font-weight:bold;">
          Verify Email
        </a>
        <p style="font-size:12px; color:#6b7280;">If the button doesn't work, paste this link in your browser:<br>${verifyLink}</p>
      </div>
    `,
  });
}

// JWT Auth Middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized. Please log in." });
  }
  try {
    const token = authHeader.split(" ")[1];
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }
}

// ---------------- AUTH ROUTES ----------------

// 1. Signup
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, password, year, branch } = req.body;
    if (!name || !email || !password || !year) {
      return res.status(400).json({ error: "All required fields must be filled." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const db = await readDB();
    const cleanEmail = email.trim().toLowerCase();
    const existing = db.users.find((u) => u.email === cleanEmail);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = uuidv4();

    const newUser = {
      id: uuidv4(),
      name: name.trim(),
      email: cleanEmail,
      passwordHash,
      year,
      branch: branch || "Engineering",
      verified: false,
      verificationToken,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    await writeDB(db);

    await sendVerificationEmail(cleanEmail, newUser.name, verificationToken);

    res.status(201).json({
      message:
        "Signup successful! Please check your email (or server console in dev mode) to verify your account before logging in.",
    });
  } catch (err) {
    console.error("Signup Error:", err);
    res.status(500).json({ error: "Server error during signup." });
  }
});

// 2. Verify Email
app.get("/api/auth/verify-email", async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).send("Invalid verification link.");

    const db = await readDB();
    const user = db.users.find((u) => u.verificationToken === token);
    if (!user) {
      return res.status(400).send("<h2>Verification link is invalid or already used.</h2>");
    }

    user.verified = true;
    user.verificationToken = null;
    await writeDB(db);

    res.send(`
      <div style="font-family: Arial, sans-serif; text-align:center; padding: 60px 20px;">
        <h1 style="color:#16a34a;">Email Verified Successfully!</h1>
        <p>Your EngiMath AI account is now active.</p>
        <a href="/" style="display:inline-block; margin-top:20px; padding:12px 24px; background:#2563eb; color:#fff; text-decoration:none; border-radius:8px;">
          Go to Login
        </a>
      </div>
    `);
  } catch (err) {
    console.error("Verify Error:", err);
    res.status(500).send("Verification failed.");
  }
});

// 3. Resend Verification Email
app.post("/api/auth/resend-verification", async (req, res) => {
  try {
    const { email } = req.body;
    const db = await readDB();
    const user = db.users.find((u) => u.email === email?.trim().toLowerCase());
    if (!user) return res.status(404).json({ error: "Account not found." });
    if (user.verified) return res.json({ message: "Email is already verified." });

    user.verificationToken = uuidv4();
    await writeDB(db);
    await sendVerificationEmail(user.email, user.name, user.verificationToken);

    res.json({ message: "Verification email resent! Check your inbox." });
  } catch (err) {
    res.status(500).json({ error: "Could not resend verification email." });
  }
});

// 4. Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const db = await readDB();
    const user = db.users.find((u) => u.email === email?.trim().toLowerCase());

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (!user.verified) {
      return res.status(403).json({
        error: "Email not verified yet. Please verify your email first.",
        needsVerification: true,
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, year: user.year },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        year: user.year,
        branch: user.branch,
      },
    });
  } catch (err) {
    console.error("Login Error:", err);
    res.status(500).json({ error: "Login failed." });
  }
});

// ---------------- AI MATH TUTOR ROUTE ----------------

app.post(
  "/api/chat/solve",
  authMiddleware,
  upload.single("questionImage"),
  async (req, res) => {
    try {
      const { question = "", language = "English", year = "1st Year", topic = "General" } =
        req.body;
      const imageFile = req.file;

      if (!question.trim() && !imageFile) {
        return res
          .status(400)
          .json({ error: "Please type a math question or upload an image." });
      }

      const languageInstructions = {
        English:
          "Write all explanations in clear, student-friendly English.",
        Hindi:
          "Write all explanations in natural Hindi (Devanagari script, e.g., हिंदी में सरल शब्दों में समझाएं), while keeping standard mathematical variables and LaTeX formulas intact.",
        Marathi:
          "Write all explanations in natural Marathi (Devanagari script, e.g., मराठीत सोप्या भाषेत समजावून सांगा), while keeping standard mathematical variables and LaTeX formulas intact.",
      };

      const systemPrompt = `
You are an expert Engineering Mathematics Professor and friendly AI Tutor for Indian engineering students (1st Year to Final Year).
Student Level: ${year} | Subject/Topic: ${topic}.
Target Language: ${language}.
${languageInstructions[language] || languageInstructions.English}

When given a text question and/or an uploaded image of a math problem:
1. If an image is provided, carefully transcribe the exact problem first.
2. Solve the problem completely STEP-BY-STEP, showing every formula, theorem, substitution, and final answer clearly.
3. Use proper LaTeX math delimiters ($...$ for inline math and $$...$$ for block equations) inside "solutionMarkdown".
4. Also generate "spokenExplanation": a natural, conversational audio script in ${language} summarizing the key steps and final answer WITHOUT any LaTeX backslashes, dollar signs, or raw markdown symbols so a Text-to-Speech engine can read it aloud smoothly (e.g., say "x squared" / "x चा वर्ग" / "x का वर्ग").

Return STRICT JSON only in this exact schema:
{
  "transcribedProblem": "string (problem statement)",
  "solutionMarkdown": "string (full step-by-step markdown + LaTeX solution)",
  "spokenExplanation": "string (clean TTS-friendly explanation in the selected language)"
}
`;

      const contents = [];
      if (imageFile) {
        contents.push({
          inlineData: {
            mimeType: imageFile.mimetype,
            data: imageFile.buffer.toString("base64"),
          },
        });
      }

      contents.push({
        text: question.trim()
          ? `Student question: ${question}`
          : "Please scan the uploaded math question image and explain the step-by-step solution.",
      });

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
        },
      });

      let parsed;
      try {
        parsed = JSON.parse(response.text);
      } catch {
        parsed = {
          transcribedProblem: question || "Uploaded Problem",
          solutionMarkdown: response.text,
          spokenExplanation: response.text.replace(/[$#*`\\]/g, " "),
        };
      }

      // Save to user's chat history
      const db = await readDB();
      db.chats.push({
        id: uuidv4(),
        userId: req.user.id,
        year,
        topic,
        language,
        question: question || "[Image Question]",
        answer: parsed,
        createdAt: new Date().toISOString(),
      });
      await writeDB(db);

      res.json(parsed);
    } catch (err) {
      console.error("AI Solve Error:", err);
      res.status(500).json({
        error: "Failed to solve problem. Check your GEMINI_API_KEY and try again.",
      });
    }
  }
);

// Fetch Chat History
app.get("/api/chat/history", authMiddleware, async (req, res) => {
  const db = await readDB();
  const userChats = db.chats
    .filter((c) => c.userId === req.user.id)
    .slice(-20)
    .reverse();
  res.json(userChats);
});

app.listen(PORT, () => {
  console.log(`EngiMath AI running at ${BASE_URL}`);
});
