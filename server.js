import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import db from './db.js';
import { sendOtpEmail } from './mailer.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'engimath_jwt_secret_dev_key';

// Multer memory storage for image and PDF math uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 } // 20MB limit
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Google Gen AI client if API key is provided
let aiClient = null;
if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  try {
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  } catch (err) {
    console.warn('[GEMINI] Failed to initialize GoogleGenAI client:', err.message);
  }
}

// JWT Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required. Please sign in.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired session. Please sign in again.' });
    }
    req.user = decoded;
    next();
  });
}

// ----------------------------------------------------
// AUTH ENDPOINTS
// ----------------------------------------------------

// POST /api/auth/signup
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password, year = '1st Year', branch = 'General' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

    if (existing && existing.is_verified) {
      return res.status(400).json({ error: 'An account with this email already exists. Please log in.' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    const otp_code = Math.floor(100000 + Math.random() * 900000).toString();
    const otp_expires_at = Date.now() + 10 * 60 * 1000; // 10 minutes

    if (existing && !existing.is_verified) {
      db.prepare(`
        UPDATE users 
        SET name = ?, password_hash = ?, year = ?, branch = ?, otp_code = ?, otp_expires_at = ?
        WHERE id = ?
      `).run(name.trim(), password_hash, year, branch, otp_code, otp_expires_at, existing.id);
    } else {
      db.prepare(`
        INSERT INTO users (name, email, password_hash, year, branch, is_verified, otp_code, otp_expires_at)
        VALUES (?, ?, ?, ?, ?, 0, ?, ?)
      `).run(name.trim(), normalizedEmail, password_hash, year, branch, otp_code, otp_expires_at);
    }

    const mailResult = await sendOtpEmail(normalizedEmail, otp_code, name.trim());

    res.json({
      success: true,
      message: mailResult.simulated
        ? 'Verification OTP generated! (SMTP not configured in .env: code auto-filled)'
        : 'Verification OTP has been sent to your email.',
      email: normalizedEmail,
      devOtp: mailResult.simulated || mailResult.fallback ? otp_code : undefined
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error during sign up. Please try again.' });
  }
});

// POST /api/auth/verify-email
app.post('/api/auth/verify-email', (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and 6-digit OTP code are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

    if (!user) {
      return res.status(404).json({ error: 'User not found. Please register first.' });
    }

    if (user.is_verified) {
      const token = jwt.sign(
        { id: user.id, email: user.email, name: user.name, year: user.year, branch: user.branch },
        JWT_SECRET,
        { expiresIn: '7d' }
      );
      return res.json({
        success: true,
        message: 'Email already verified.',
        token,
        user: { id: user.id, name: user.name, email: user.email, year: user.year, branch: user.branch }
      });
    }

    if (!user.otp_code || user.otp_code !== otp.trim()) {
      return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
    }

    if (Date.now() > user.otp_expires_at) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
    }

    db.prepare(`
      UPDATE users 
      SET is_verified = 1, otp_code = NULL, otp_expires_at = NULL 
      WHERE id = ?
    `).run(user.id);

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, year: user.year, branch: user.branch },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Email successfully verified!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        year: user.year,
        branch: user.branch
      }
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ error: 'Server error during verification.' });
  }
});

// POST /api/auth/resend-otp
app.post('/api/auth/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (user.is_verified) {
      return res.status(400).json({ error: 'Account is already verified. Please sign in.' });
    }

    const otp_code = Math.floor(100000 + Math.random() * 900000).toString();
    const otp_expires_at = Date.now() + 10 * 60 * 1000;

    db.prepare('UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?').run(
      otp_code,
      otp_expires_at,
      user.id
    );

    const mailResult = await sendOtpEmail(normalizedEmail, otp_code, user.name);

    res.json({
      success: true,
      message: mailResult.simulated
        ? 'New verification OTP generated! (SMTP not configured in .env: code auto-filled)'
        : 'New verification OTP sent to your email.',
      devOtp: mailResult.simulated || mailResult.fallback ? otp_code : undefined
    });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({ error: 'Server error while resending OTP.' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.is_verified) {
      // Re-send fresh OTP so they can easily finish verification
      const otp_code = Math.floor(100000 + Math.random() * 900000).toString();
      const otp_expires_at = Date.now() + 10 * 60 * 1000;
      db.prepare('UPDATE users SET otp_code = ?, otp_expires_at = ? WHERE id = ?').run(
        otp_code,
        otp_expires_at,
        user.id
      );
      await sendOtpEmail(normalizedEmail, otp_code, user.name);

      return res.status(403).json({
        error: 'Email is not verified yet. A new verification OTP was sent to your email.',
        needsVerification: true,
        email: user.email
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, year: user.year, branch: user.branch },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        year: user.year,
        branch: user.branch
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authenticateToken, (req, res) => {
  try {
    const user = db.prepare('SELECT id, name, email, year, branch, is_verified, created_at FROM users WHERE id = ?').get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user profile.' });
  }
});

// ----------------------------------------------------
// AI MATH SOLVER & IMAGE SCANNER
// ----------------------------------------------------

// POST /api/chat/solve
app.post('/api/chat/solve', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const prompt = req.body.prompt ? req.body.prompt.trim() : '';
    const year = req.body.year || req.user.year || '1st Year';
    const language = req.body.language || 'English'; // English, Hindi, or Marathi
    const topic = req.body.topic || 'Engineering Mathematics';
    const hasFile = !!req.file;

    if (!prompt && !hasFile) {
      return res.status(400).json({ error: 'Please enter a math question or upload an image / PDF assignment.' });
    }

    // Fallback if GEMINI_API_KEY is not configured
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      const isPdf = req.file && req.file.mimetype === 'application/pdf';
      const mockResult = {
        detectedProblem: prompt || (isPdf ? '[PDF Assignment Upload: Engineering Mathematics Questions]' : (hasFile ? '[Image Problem detected: Engineering Mathematics Question]' : 'Engineering Mathematics Problem')),
        solutionMarkdown: `### ⚠️ Gemini API Key Not Configured\n\nTo solve uploaded image or PDF assignments with live AI, please add your Google Gemini API key to the \`.env\` file:\n\`\`\`bash\nGEMINI_API_KEY=AIzaSy...\n\`\`\`\n\n#### Sample Demonstration for ${topic} (${year}):\nLet's consider the standard differential equation:\n$$\\frac{d^2 y}{dx^2} + 4y = 0$$\n\n**Step 1:** Form the auxiliary characteristic equation:\n$$m^2 + 4 = 0 \\implies m = \\pm 2i$$\n\n**Step 2:** The roots are purely imaginary with $\\alpha = 0, \\beta = 2$.\n\n**Step 3:** The general solution is given by:\n$$y(x) = C_1 \\cos(2x) + C_2 \\sin(2x)$$\n\nWhere $C_1$ and $C_2$ are arbitrary constants determined by boundary conditions.`,
        spokenSummary: `Please configure your Gemini API Key in the environment file to enable live AI solutions. In this demonstration, the differential equation yields harmonic cosine and sine waves.`
      };

      db.prepare(`
        INSERT INTO chat_history (user_id, year, language, user_prompt, has_image, ai_solution, spoken_summary)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(req.user.id, year, language, prompt || (isPdf ? '[PDF Assignment]' : '[Image Upload]'), hasFile ? 1 : 0, mockResult.solutionMarkdown, mockResult.spokenSummary);

      return res.json({ success: true, ...mockResult });
    }

    // Refresh client instance if needed
    if (!aiClient) {
      aiClient = new GoogleGenAI({ apiKey });
    }

    // Define System Instructions & Prompt
    const systemInstruction = `You are an elite, pedagogical Engineering Mathematics AI Tutor specifically tailored for Indian engineering students (Years: FE 1st Year, SE 2nd Year, TE 3rd Year, BE Final Year).
Target Year: ${year}
Topic: ${topic}
Target Language: ${language} (English, Hindi, or Marathi)

CRITICAL INSTRUCTIONS:
1. Multimodal & OCR: If an image or PDF assignment is provided, carefully examine handwritten formulas, textbook problems, or question papers, transcribing the exact math problem into 'detectedProblem'.
2. Language Guidelines:
   - If language is 'Hindi', explain concepts, steps, and reasoning in Hindi (Devanagari script: उदा. "समीकरण सोडवण्यासाठी..."), keeping core standard mathematical symbols/names and LaTeX intact.
   - If language is 'Marathi', explain concepts, steps, and reasoning in Marathi (Devanagari script: उदा. "पायरी १: दिलेले समीकरण..."), keeping core mathematical formulas in LaTeX.
   - If language is 'English', provide crisp, elegant academic English suitable for university engineering exams (GATE, SPPU, Mumbai University, VTU, Anna Univ, etc.).
3. LaTeX Math Formatting:
   - Use standard LaTeX math notation: inline math enclosed in single dollar signs ($...$), and display/block equations in double dollar signs ($$...$$).
   - Write complete, rigorous step-by-step mathematical proofs or calculations with clear headings (Step 1, Step 2, Final Answer).
4. Spoken Summary:
   - Provide 'spokenSummary' specifically crafted for Text-To-Speech (TTS) reading aloud.
   - It MUST NOT contain any LaTeX notation, backslashes, math symbols, dollar signs ($), asterisks, or markdown code.
   - It must be a natural, conversational, encouraging summary of 2 to 4 sentences in the chosen language explaining what problem was analyzed and the key solution or final answer.
5. Response Schema:
   You MUST return a clean JSON object with EXACTLY these three keys:
   {
     "detectedProblem": "Full text of the transcribed question or problem statement",
     "solutionMarkdown": "Step-by-step solution formatted with Markdown and LaTeX ($...$ and $$...$$)",
     "spokenSummary": "Conversational speech summary without any LaTeX or special symbols"
   }
   Do not wrap the JSON in backticks or markdown code blocks like \`\`\`json. Output raw valid JSON only.`;

    const contents = [];

    // Multimodal file part (Image or PDF)
    if (hasFile) {
      contents.push({
        inlineData: {
          mimeType: req.file.mimetype || 'application/pdf',
          data: req.file.buffer.toString('base64')
        }
      });
    }

    // User textual prompt
    const userText = prompt
      ? `Student Query: ${prompt}\nEngineering Year: ${year}\nTopic: ${topic}\nPlease provide the solution according to the required JSON schema.`
      : `Please inspect the uploaded document/image, transcribe the engineering mathematics problem, and provide a full step-by-step solution in ${language} according to the JSON schema.`;

    contents.push({ text: userText });

    const response = await aiClient.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: 'application/json'
      }
    });

    let rawText = response.text || '';
    rawText = rawText.trim();

    // In case model wraps in markdown json blocks despite responseMimeType
    if (rawText.startsWith('```json')) {
      rawText = rawText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (rawText.startsWith('```')) {
      rawText = rawText.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    let parsedResult;
    try {
      parsedResult = JSON.parse(rawText);
    } catch (parseErr) {
      console.warn('Failed to parse model output as JSON, creating fallback:', parseErr.message);
      parsedResult = {
        detectedProblem: prompt || 'Engineering Math Problem',
        solutionMarkdown: rawText,
        spokenSummary: 'I have analyzed and solved your engineering mathematics problem. Please review the step-by-step calculations above.'
      };
    }

    const detectedProblem = parsedResult.detectedProblem || prompt || 'Engineering Math Question';
    const solutionMarkdown = parsedResult.solutionMarkdown || rawText;
    const spokenSummary = parsedResult.spokenSummary || 'Here is the step-by-step solution to your problem.';

    // Save to chat_history
    const insertStmt = db.prepare(`
      INSERT INTO chat_history (user_id, year, language, user_prompt, has_image, ai_solution, spoken_summary)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const info = insertStmt.run(
      req.user.id,
      year,
      language,
      prompt || '[Image Question]',
      hasImage ? 1 : 0,
      solutionMarkdown,
      spokenSummary
    );

    res.json({
      success: true,
      id: info.lastInsertRowid,
      detectedProblem,
      solutionMarkdown,
      spokenSummary,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('AI Solver error:', error);
    res.status(500).json({
      error: 'An error occurred while communicating with the AI math tutor. Please check your API key or network.'
    });
  }
});

// ----------------------------------------------------
// CHAT HISTORY ENDPOINTS
// ----------------------------------------------------

// GET /api/chat/history
app.get('/api/chat/history', authenticateToken, (req, res) => {
  try {
    const history = db.prepare(`
      SELECT id, year, language, user_prompt, has_image, ai_solution, spoken_summary, created_at 
      FROM chat_history 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT 100
    `).all(req.user.id);

    res.json({ success: true, history });
  } catch (error) {
    console.error('Fetch history error:', error);
    res.status(500).json({ error: 'Failed to retrieve chat history.' });
  }
});

// DELETE /api/chat/history
app.delete('/api/chat/history', authenticateToken, (req, res) => {
  try {
    db.prepare('DELETE FROM chat_history WHERE user_id = ?').run(req.user.id);
    res.json({ success: true, message: 'Chat history cleared successfully.' });
  } catch (error) {
    console.error('Delete history error:', error);
    res.status(500).json({ error: 'Failed to clear chat history.' });
  }
});

// Start Express Server
app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🚀 EngiMath AI Tutor Server running at http://localhost:${PORT}`);
  console.log(`📡 Static files served from ./public`);
  console.log(`🔑 Gemini API Key configured: ${process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here' ? 'YES (Live AI active)' : 'NO (Demo/Fallback mode)'}`);
  console.log(`📧 SMTP configured: ${process.env.SMTP_USER && process.env.SMTP_PASS ? 'YES' : 'NO (Console logging active)'}`);
  console.log(`======================================================\n`);
});
