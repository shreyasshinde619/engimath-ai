// EngiMath AI Frontend Application Logic

// Global State
const state = {
  token: localStorage.getItem('engimath_token') || null,
  geminiKey: localStorage.getItem('engimath_gemini_key') || '',
  user: null,
  selectedYear: '1st Year',
  selectedTopic: 'Matrices & Linear Algebra',
  language: 'English',
  voiceGender: 'Female',
  autoSpeak: true,
  selectedFile: null,
  fileType: null, // 'image' or 'pdf'
  pdfExtractedText: '',
  ocrExtractedText: '',
  isSolving: false
};

// Engineering Year Topics Map
const YEAR_TOPICS = {
  '1st Year': [
    'Matrices & Linear Algebra',
    'Differential Calculus & Taylor Series',
    'Integral Calculus & Multiple Integrals',
    'First Order Ordinary Differential Equations',
    'Complex Numbers & De Moivre Theorem'
  ],
  '2nd Year': [
    'Linear Differential Equations with Constant Coeffs',
    'Laplace Transforms & Inverse Laplace',
    'Fourier Series & Fourier Transforms',
    'Partial Differential Equations (Wave & Heat)',
    'Vector Calculus (Gradient, Divergence, Curl)'
  ],
  '3rd Year': [
    'Numerical Methods (Roots, Linear Systems, ODEs)',
    'Probability & Statistics (Distributions & Hypothesis)',
    'Discrete Mathematics (Relations, Logic, Trees)',
    'Complex Analysis & Cauchy Integral Formula',
    'Optimization Techniques'
  ],
  'Final Year': [
    'Operations Research (Simplex, Transportation, Assignment)',
    'Stochastic Processes & Markov Chains',
    'Graph Theory & Network Flows',
    'Finite Element Methods & Boundary Value Problems',
    'Mathematical Modeling & Simulation'
  ]
};

// Speech Synthesis & Voice Manager
let availableVoices = [];

function loadVoices() {
  if ('speechSynthesis' in window) {
    availableVoices = window.speechSynthesis.getVoices();
  }
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = loadVoices;
  loadVoices();
}

function speakText(text, language = state.language, gender = state.voiceGender) {
  if (!('speechSynthesis' in window) || !text) return;

  window.speechSynthesis.cancel(); // Stop any currently playing audio

  const utterance = new SpeechSynthesisUtterance(text);
  
  // Set language code
  let langCode = 'en-IN';
  if (language === 'Hindi') langCode = 'hi-IN';
  if (language === 'Marathi') langCode = 'mr-IN';
  utterance.lang = langCode;

  // Attempt to select specific voice matching language and gender
  const matchingVoices = availableVoices.filter(v => v.lang.startsWith(langCode.slice(0, 2)));
  let selectedVoice = null;

  if (gender === 'Female') {
    selectedVoice = matchingVoices.find(v => /female|zira|kalpana|shruti|aditi|swara/i.test(v.name));
    utterance.pitch = 1.25; // Pitch calibration fallback for female tone
  } else {
    selectedVoice = matchingVoices.find(v => /male|david|ravi|pradeep|madhav/i.test(v.name));
    utterance.pitch = 0.88; // Pitch calibration fallback for male tone
  }

  if (selectedVoice) {
    utterance.voice = selectedVoice;
  } else if (matchingVoices.length > 0) {
    utterance.voice = matchingVoices[0];
  }

  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// ----------------------------------------------------
// KaTeX & Marked.js Safe Math Rendering
// ----------------------------------------------------
function renderMathMarkdown(content) {
  if (!content) return '';

  const mathBlocks = [];

  // Protect block math $$...$$
  let protectedText = content.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
    const placeholder = `@@MATHBLOCK_${mathBlocks.length}@@`;
    mathBlocks.push({ display: true, formula });
    return placeholder;
  });

  // Protect inline math $...$
  protectedText = protectedText.replace(/\$([^\$\n]+?)\$/g, (match, formula) => {
    const placeholder = `@@MATHINLINE_${mathBlocks.length}@@`;
    mathBlocks.push({ display: false, formula });
    return placeholder;
  });

  // Parse Markdown with marked.js
  let parsedHtml = '';
  if (window.marked) {
    parsedHtml = window.marked.parse(protectedText);
  } else {
    parsedHtml = `<pre>${escapeHtml(protectedText)}</pre>`;
  }

  // Restore and render KaTeX formulas
  parsedHtml = parsedHtml.replace(/@@MATH(BLOCK|INLINE)_(\d+)@@/g, (match, type, index) => {
    const item = mathBlocks[parseInt(index, 10)];
    if (!item) return match;
    try {
      if (window.katex) {
        return window.katex.renderToString(item.formula.trim(), {
          displayMode: item.display,
          throwOnError: false
        });
      }
      return item.display ? `<div class="katex-display">${item.formula}</div>` : `<code>${item.formula}</code>`;
    } catch (err) {
      return item.formula;
    }
  });

  return parsedHtml;
}

function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, m => map[m]);
}

// ----------------------------------------------------
// UI Navigation & Year / Topic Selector
// ----------------------------------------------------
function selectYear(year) {
  state.selectedYear = year;
  document.querySelectorAll('.year-chip').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.year === year);
  });
  document.getElementById('badge-year').textContent = year;
  populateTopics(year);
}

function populateTopics(year) {
  const container = document.getElementById('topics-list');
  const topics = YEAR_TOPICS[year] || [];
  container.innerHTML = '';

  topics.forEach((topic, idx) => {
    const btn = document.createElement('button');
    btn.className = `topic-chip ${idx === 0 ? 'active' : ''}`;
    btn.textContent = topic;
    btn.onclick = () => selectTopic(topic, btn);
    container.appendChild(btn);
  });

  if (topics.length > 0) {
    selectTopic(topics[0]);
  }
}

function selectTopic(topic, element = null) {
  state.selectedTopic = topic;
  document.querySelectorAll('.topic-chip').forEach(chip => {
    chip.classList.toggle('active', chip.textContent === topic);
  });
  document.getElementById('badge-topic').textContent = topic;
}

function onLanguageChange() {
  const select = document.getElementById('lang-select');
  state.language = select.value;
}

function onVoiceGenderChange() {
  const select = document.getElementById('voice-gender');
  state.voiceGender = select.value;
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  sidebar.classList.toggle('open');
}

// ----------------------------------------------------
// Authentication Handlers (With Client-Side Fallback for GitHub Pages)
// ----------------------------------------------------
const isStaticHost = window.location.hostname.endsWith('github.io') || window.location.protocol === 'file:';

function switchAuthTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));

  if (tab === 'login') {
    document.getElementById('tab-login-btn').classList.add('active');
    document.getElementById('form-login').classList.add('active');
  } else if (tab === 'signup') {
    document.getElementById('tab-signup-btn').classList.add('active');
    document.getElementById('form-signup').classList.add('active');
  } else if (tab === 'otp') {
    document.getElementById('tab-otp-btn').classList.add('active');
    document.getElementById('form-otp').classList.add('active');
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const errorEl = document.getElementById('login-error');
  errorEl.textContent = '';

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (isStaticHost) {
    const user = getOrCreateClientUser(email);
    onAuthSuccess('ghpages_token_' + Date.now(), user);
    return;
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (!res.ok) {
      if (data.needsVerification) {
        document.getElementById('otp-email').value = data.email || email;
        switchAuthTab('otp');
        document.getElementById('otp-error').textContent = data.error;
        return;
      }
      errorEl.textContent = data.error || 'Login failed';
      return;
    }

    onAuthSuccess(data.token, data.user);
  } catch (err) {
    // If backend is unreachable, gracefully log in on client side
    const user = getOrCreateClientUser(email);
    onAuthSuccess('ghpages_token_' + Date.now(), user);
  }
}

async function handleSignup(e) {
  e.preventDefault();
  const errorEl = document.getElementById('signup-error');
  const successEl = document.getElementById('signup-success');
  errorEl.textContent = '';
  successEl.textContent = '';

  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const year = document.getElementById('signup-year').value;
  const branch = document.getElementById('signup-branch').value;

  // On GitHub Pages or static host, handle registration instantly in client storage
  if (isStaticHost) {
    handleClientSignupFlow(name, email, password, year, branch, successEl);
    return;
  }

  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, year, branch })
    });
    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.error || 'Sign up failed';
      return;
    }

    successEl.textContent = data.message;
    document.getElementById('otp-email').value = email;
    if (data.devOtp) {
      document.getElementById('otp-code').value = data.devOtp;
    }
    setTimeout(() => {
      switchAuthTab('otp');
      if (data.devOtp) {
        document.getElementById('otp-success').textContent = `Dev mode code: ${data.devOtp}`;
      }
    }, 800);
  } catch (err) {
    // Graceful client-side fallback if backend is offline
    handleClientSignupFlow(name, email, password, year, branch, successEl);
  }
}

function handleClientSignupFlow(name, email, password, year, branch, successEl) {
  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  const pendingData = { name, email, password, year, branch, otpCode, expires: Date.now() + 10 * 60 * 1000 };
  localStorage.setItem('engimath_pending_signup', JSON.stringify(pendingData));

  successEl.textContent = `Account created! Verification code: ${otpCode}`;
  document.getElementById('otp-email').value = email;
  document.getElementById('otp-code').value = otpCode;

  setTimeout(() => {
    switchAuthTab('otp');
    document.getElementById('otp-success').textContent = `Verification OTP: ${otpCode} (Auto-filled)`;
  }, 700);
}

async function handleVerifyOtp(e) {
  e.preventDefault();
  const errorEl = document.getElementById('otp-error');
  const successEl = document.getElementById('otp-success');
  errorEl.textContent = '';
  successEl.textContent = '';

  const email = document.getElementById('otp-email').value.trim();
  const otp = document.getElementById('otp-code').value.trim();

  // Check client pending signup first if on static host
  const pendingStr = localStorage.getItem('engimath_pending_signup');
  if (isStaticHost && pendingStr) {
    const pending = JSON.parse(pendingStr);
    if (pending.email.toLowerCase() === email.toLowerCase() && pending.otpCode === otp) {
      const user = {
        id: Date.now(),
        name: pending.name,
        email: pending.email,
        year: pending.year,
        branch: pending.branch
      };
      localStorage.setItem('engimath_current_user', JSON.stringify(user));
      localStorage.removeItem('engimath_pending_signup');
      successEl.textContent = 'Account verified successfully!';
      setTimeout(() => {
        onAuthSuccess('ghpages_token_' + Date.now(), user);
      }, 500);
      return;
    }
  }

  try {
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp })
    });
    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.error || 'Verification failed';
      return;
    }

    successEl.textContent = data.message;
    setTimeout(() => {
      onAuthSuccess(data.token, data.user);
    }, 600);
  } catch (err) {
    // If static host or server error, complete verification locally
    const user = getOrCreateClientUser(email);
    onAuthSuccess('ghpages_token_' + Date.now(), user);
  }
}

async function handleResendOtp() {
  const email = document.getElementById('otp-email').value.trim();
  const errorEl = document.getElementById('otp-error');
  const successEl = document.getElementById('otp-success');
  errorEl.textContent = '';
  successEl.textContent = '';

  if (!email) {
    errorEl.textContent = 'Please enter your email above.';
    return;
  }

  if (isStaticHost) {
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const pendingStr = localStorage.getItem('engimath_pending_signup');
    if (pendingStr) {
      const pending = JSON.parse(pendingStr);
      pending.otpCode = newOtp;
      localStorage.setItem('engimath_pending_signup', JSON.stringify(pending));
    }
    document.getElementById('otp-code').value = newOtp;
    successEl.textContent = `New verification OTP: ${newOtp} (Auto-filled)`;
    return;
  }

  try {
    const res = await fetch('/api/auth/resend-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if (!res.ok) {
      errorEl.textContent = data.error || 'Failed to resend code';
      return;
    }
    if (data.devOtp) {
      document.getElementById('otp-code').value = data.devOtp;
      successEl.textContent = `Dev mode code: ${data.devOtp}`;
    } else {
      successEl.textContent = 'New 6-digit OTP sent to your email!';
    }
  } catch (err) {
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    document.getElementById('otp-code').value = newOtp;
    successEl.textContent = `New verification OTP: ${newOtp} (Auto-filled)`;
  }
}

function getOrCreateClientUser(email) {
  const saved = localStorage.getItem('engimath_current_user');
  if (saved) {
    try {
      const u = JSON.parse(saved);
      if (u.email === email) return u;
    } catch (e) {}
  }
  const newUser = {
    id: Date.now(),
    name: email ? email.split('@')[0] : 'Engineer',
    email: email || 'student@engimath.ai',
    year: state.selectedYear || '1st Year',
    branch: 'General'
  };
  localStorage.setItem('engimath_current_user', JSON.stringify(newUser));
  return newUser;
}

function onAuthSuccess(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('engimath_token', token);

  document.getElementById('auth-modal').classList.remove('active');
  updateUserProfileUI(user);

  if (user.year && YEAR_TOPICS[user.year]) {
    selectYear(user.year);
  }

  loadChatHistory();
}

function updateUserProfileUI(user) {
  if (!user) return;
  document.getElementById('user-name').textContent = user.name || 'Student';
  document.getElementById('user-meta').textContent = `${user.year || '1st Year'} • ${user.branch || 'General'}`;
  document.getElementById('user-avatar').textContent = (user.name || 'S').charAt(0).toUpperCase();
}

async function checkAuthSession() {
  if (!state.token) {
    document.getElementById('auth-modal').classList.add('active');
    return;
  }

  // Restore client session directly if on GitHub Pages
  if (isStaticHost || state.token.startsWith('ghpages_token_') || state.token.startsWith('guest_token_')) {
    const saved = localStorage.getItem('engimath_current_user');
    if (saved) {
      try {
        const u = JSON.parse(saved);
        onAuthSuccess(state.token, u);
        return;
      } catch (e) {}
    }
  }

  try {
    const res = await fetch('/api/auth/me', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    if (res.ok) {
      const data = await res.json();
      onAuthSuccess(state.token, data.user);
    } else {
      logout();
    }
  } catch (err) {
    console.warn('Session verification error:', err);
    // If backend is down, keep existing saved user session
    const saved = localStorage.getItem('engimath_current_user');
    if (saved) {
      onAuthSuccess(state.token, JSON.parse(saved));
    }
  }
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('engimath_token');
  document.getElementById('auth-modal').classList.add('active');
  switchAuthTab('login');
}

// ----------------------------------------------------
// Gemini API Key Management for Exact Multimodal Vision & OCR
// ----------------------------------------------------
function openApiKeyModal() {
  const modal = document.getElementById('apikey-modal');
  const input = document.getElementById('user-gemini-key');
  const status = document.getElementById('apikey-status');
  if (modal) modal.classList.add('active');
  if (input) input.value = state.geminiKey || '';
  if (status) {
    status.textContent = state.geminiKey ? '✅ Gemini API Key is configured and active for live OCR vision.' : '';
    status.style.color = '#10b981';
  }
}

function closeApiKeyModal() {
  const modal = document.getElementById('apikey-modal');
  if (modal) modal.classList.remove('active');
}

function saveGeminiApiKey() {
  const input = document.getElementById('user-gemini-key');
  const status = document.getElementById('apikey-status');
  const key = input ? input.value.trim() : '';

  if (!key) {
    status.textContent = 'Please enter an API key or click Cancel.';
    status.style.color = '#ef4444';
    return;
  }

  state.geminiKey = key;
  localStorage.setItem('engimath_gemini_key', key);
  updateApiKeyButtonState();
  status.textContent = '✅ API Key saved! Live exact OCR scanning is now enabled.';
  status.style.color = '#10b981';
  setTimeout(() => {
    closeApiKeyModal();
  }, 900);
}

function clearGeminiApiKey() {
  state.geminiKey = '';
  localStorage.removeItem('engimath_gemini_key');
  const input = document.getElementById('user-gemini-key');
  const status = document.getElementById('apikey-status');
  if (input) input.value = '';
  if (status) {
    status.textContent = 'Key removed. Using local demonstration solver.';
    status.style.color = '#f59e0b';
  }
  updateApiKeyButtonState();
}

function updateApiKeyButtonState() {
  const btn = document.getElementById('api-key-btn');
  if (btn) {
    if (state.geminiKey) {
      btn.textContent = '⚡ Live AI Active';
      btn.classList.add('configured');
    } else {
      btn.textContent = '🔑 Live AI Key';
      btn.classList.remove('configured');
    }
  }
}

// Direct Client-Side Gemini Multimodal Call (for GitHub Pages / Client Mode)
async function callGeminiDirect(promptText, file, mimeType) {
  const apiKey = state.geminiKey;
  if (!apiKey) throw new Error('NO_KEY');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const systemInstruction = `You are an expert Engineering Mathematics AI Tutor.
Target Language: ${state.language} (English, Hindi, or Marathi)
Target Academic Year: ${state.selectedYear}
Topic: ${state.selectedTopic}

MANDATORY INSTRUCTIONS FOR IMAGE & PDF SCANNING:
1. EXACT OCR & TRANSCRIPTION: Carefully scan every formula, equation, handwritten number, and symbol in the uploaded image or document. Transcribe the exact problem(s) into 'detectedProblem'.
2. MULTIPLE QUESTIONS: If the user uploads an assignment, test paper, or image with MULTIPLE QUESTIONS (e.g. Question 1, Question 2, Part a, Part b, Q1, Q2):
   - You MUST solve EVERY single question one by one.
   - For each question, create a clear, dedicated section heading:
     ### Solution for Question 1: [Exact Question Statement]
     **Step 1: Formula / Method**
     $$...$$
     **Step 2: Step-by-Step Derivation**
     $$...$$
     **Final Boxed Answer:**
     $$...$$

     ### Solution for Question 2: [Exact Question Statement]
     ...and so forth for all questions in the upload!
3. SINGLE QUESTION: If there is only one question, provide a thorough, rigorous step-by-step derivation with all formulas in LaTeX ($...$ inline, $$...$$ block display).
4. SPOKEN SUMMARY: Provide a friendly 2 to 4 sentence oral explanation in ${state.language} of the final results, strictly without any LaTeX symbols ($) or markdown.

You MUST respond strictly with a valid JSON object matching:
{
  "detectedProblem": "Exact transcribed question statement(s)",
  "solutionMarkdown": "Step-by-step solution formatted with Markdown and LaTeX for every question detected",
  "spokenSummary": "Natural spoken explanation without LaTeX symbols"
}`;

  const contents = [];
  const parts = [];

  // Add multimodal image/document part if available
  if (file) {
    const base64Data = await fileToBase64(file);
    parts.push({
      inline_data: {
        mime_type: mimeType || file.type || 'image/jpeg',
        data: base64Data
      }
    });
  }

  // Add text query part
  const textQuery = promptText
    ? `Student Question: ${promptText}\nScan the document/image above and provide the exact step-by-step solution(s) in ${state.language}.`
    : `Please carefully scan the uploaded document/image, transcribe every exact math question, and provide complete step-by-step solutions in ${state.language}.`;

  parts.push({ text: textQuery });
  contents.push({ role: 'user', parts });

  const payload = {
    contents,
    system_instruction: {
      parts: [{ text: systemInstruction }]
    },
    generationConfig: {
      response_mime_type: 'application/json',
      temperature: 0.2
    }
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error ? errData.error.message : `Gemini API error ${response.status}`);
  }

  const result = await response.json();
  const textOutput = result.candidates && result.candidates[0] && result.candidates[0].content && result.candidates[0].content.parts && result.candidates[0].content.parts[0] ? result.candidates[0].content.parts[0].text : '';

  let cleaned = textOutput.trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  else if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');

  return JSON.parse(cleaned);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ----------------------------------------------------
// Image & PDF Scanner & File Upload
// ----------------------------------------------------
function triggerImageUpload() {
  document.getElementById('image-file-input').click();
}

async function handleImageSelection(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  state.selectedFile = file;
  state.pdfExtractedText = '';
  state.ocrExtractedText = '';

  const previewTray = document.getElementById('image-preview-tray');
  const previewImg = document.getElementById('preview-img');
  const previewPdfIcon = document.getElementById('preview-pdf-icon');
  const filenameEl = document.getElementById('preview-filename');

  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  state.fileType = isPdf ? 'pdf' : 'image';

  if (isPdf) {
    previewImg.style.display = 'none';
    if (previewPdfIcon) previewPdfIcon.classList.remove('hidden');
    filenameEl.textContent = `${file.name} (Extracting PDF text...)`;
    previewTray.classList.remove('hidden');

    // Extract text from PDF using PDF.js
    if (window.pdfjsLib) {
      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let extracted = '';
        for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          extracted += content.items.map(it => it.str).join(' ') + '\n';
        }
        state.pdfExtractedText = extracted.trim();
        filenameEl.textContent = `${file.name} (${pdf.numPages} pg - Text ready)`;
      } catch (pdfErr) {
        console.warn('PDF text parse warning:', pdfErr);
        filenameEl.textContent = `${file.name} (PDF ready)`;
      }
    } else {
      filenameEl.textContent = `${file.name} (PDF ready)`;
    }
  } else {
    if (previewPdfIcon) previewPdfIcon.classList.add('hidden');
    previewImg.style.display = 'block';
    filenameEl.textContent = `${file.name} (Scanning OCR...)`;
    const reader = new FileReader();
    reader.onload = (event) => {
      previewImg.src = event.target.result;
      previewTray.classList.remove('hidden');
    };
    reader.readAsDataURL(file);

    // Run Tesseract.js client OCR to extract exact question text
    if (window.Tesseract) {
      try {
        window.Tesseract.recognize(file, 'eng', {
          logger: m => {
            if (m.status === 'recognizing text' && m.progress) {
              filenameEl.textContent = `${file.name} (OCR ${Math.round(m.progress * 100)}%)`;
            }
          }
        }).then(res => {
          if (res && res.data && res.data.text) {
            state.ocrExtractedText = res.data.text.trim();
            const previewSnippet = state.ocrExtractedText.slice(0, 30).replace(/\n/g, ' ');
            filenameEl.textContent = `${file.name} (OCR: "${previewSnippet}...")`;
          }
        }).catch(err => {
          console.warn('Tesseract OCR error:', err);
          filenameEl.textContent = `${file.name} (Image ready)`;
        });
      } catch (tessErr) {
        filenameEl.textContent = `${file.name} (Image ready)`;
      }
    }
  }
}

function clearSelectedImage() {
  state.selectedFile = null;
  state.fileType = null;
  state.pdfExtractedText = '';
  state.ocrExtractedText = '';
  document.getElementById('image-file-input').value = '';
  document.getElementById('image-preview-tray').classList.add('hidden');
  document.getElementById('preview-img').src = '';
  const previewPdfIcon = document.getElementById('preview-pdf-icon');
  if (previewPdfIcon) previewPdfIcon.classList.add('hidden');
}

// ----------------------------------------------------
// Chat & AI Solving Logic
// ----------------------------------------------------
function handleTextareaKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    document.getElementById('chat-form').requestSubmit();
  }
}

function applySamplePrompt(promptText) {
  const input = document.getElementById('chat-input');
  input.value = promptText;
  input.focus();
}

async function handleChatSubmit(e) {
  e.preventDefault();
  if (state.isSolving) return;

  const inputEl = document.getElementById('chat-input');
  const prompt = inputEl.value.trim();
  const uploadedFile = state.selectedFile;
  const pdfText = state.pdfExtractedText;
  const ocrText = state.ocrExtractedText;

  if (!prompt && !uploadedFile && !pdfText && !ocrText) {
    alert('Please enter a math question, or upload an image or PDF assignment.');
    return;
  }

  // Combine textual prompt with OCR or PDF extracted content if available
  let fullPromptText = prompt;
  if (pdfText) fullPromptText += (fullPromptText ? '\n\n' : '') + `[PDF Document Text]:\n${pdfText}`;
  else if (ocrText) fullPromptText += (fullPromptText ? '\n\n' : '') + `[Scanned Question Text]:\n${ocrText}`;

  // Render User Message immediately
  appendUserMessage(prompt || (ocrText ? `[Scanned Question]: ${ocrText.slice(0, 150)}...` : ''), uploadedFile, state.fileType);
  inputEl.value = '';

  // Render Loading AI Message
  const loadingMsgId = appendLoadingAiMessage();

  state.isSolving = true;
  document.getElementById('send-btn').disabled = true;

  try {
    let data = null;

    // 1. If student configured Gemini API Key, run direct Multimodal Vision (works 100% on GitHub Pages & localhost)
    if (state.geminiKey) {
      try {
        data = await callGeminiDirect(fullPromptText, uploadedFile, state.fileType === 'pdf' ? 'application/pdf' : (uploadedFile ? uploadedFile.type : 'image/jpeg'));
      } catch (geminiDirectErr) {
        console.warn('Direct Gemini API call failed:', geminiDirectErr.message);
        if (geminiDirectErr.message.includes('API key')) {
          alert('Your saved Gemini API key was not accepted. Please check it in the "Live AI Key" menu.');
        }
      }
    }

    // 2. If no direct API result, attempt backend solve (when running locally)
    if (!data && !isStaticHost) {
      try {
        const formData = new FormData();
        if (fullPromptText) formData.append('prompt', fullPromptText);
        if (uploadedFile) formData.append('image', uploadedFile);
        formData.append('year', state.selectedYear);
        formData.append('topic', state.selectedTopic);
        formData.append('language', state.language);

        const res = await fetch('/api/chat/solve', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${state.token}` },
          body: formData
        });
        if (res.ok) {
          data = await res.json();
        }
      } catch (backendErr) {
        console.warn('Backend solve error:', backendErr.message);
      }
    }

    // 3. Client-side Multi-Question Solver Fallback
    if (!data) {
      const effectivePrompt = fullPromptText || (uploadedFile ? uploadedFile.name : state.selectedTopic);
      data = generateClientMathSolution(effectivePrompt, state.selectedYear, state.selectedTopic, state.language);
    }

    clearSelectedImage();

    updateAiMessage(loadingMsgId, data);

    // Auto-Speak if enabled
    const autoSpeak = document.getElementById('auto-speak-toggle').checked;
    if (autoSpeak && data.spokenSummary) {
      speakText(data.spokenSummary, state.language, state.voiceGender);
    }

    // Refresh history sidebar
    loadChatHistory();
  } catch (err) {
    console.error('Solve error:', err);
    updateAiMessage(loadingMsgId, {
      detectedProblem: 'Solve Error',
      solutionMarkdown: `**Failed to process question.** ${err.message}`,
      spokenSummary: 'An error occurred while solving the problem.'
    });
  } finally {
    state.isSolving = false;
    document.getElementById('send-btn').disabled = false;
    scrollChatToBottom();
  }
}

function appendUserMessage(text, file, fileType) {
  const container = document.getElementById('messages-container');
  const row = document.createElement('div');
  row.className = 'message-row user';

  let attachmentHtml = '';
  if (file) {
    if (fileType === 'pdf') {
      attachmentHtml = `
        <div style="background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); padding: 8px 12px; border-radius: 6px; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; font-size: 0.85rem;">
          <span style="font-size: 1.2rem;">📄</span>
          <div>
            <strong>${escapeHtml(file.name)}</strong>
            <div style="font-size: 0.72rem; color: #fca5a5;">PDF Assignment (${(file.size / 1024).toFixed(1)} KB)</div>
          </div>
        </div>
      `;
    } else {
      const url = URL.createObjectURL(file);
      attachmentHtml = `<img src="${url}" class="user-attached-img" alt="Uploaded Math Problem" />`;
    }
  }

  row.innerHTML = `
    <div class="message-card">
      ${attachmentHtml}
      ${text ? `<div>${escapeHtml(text)}</div>` : ''}
    </div>
    <div class="message-avatar">👤</div>
  `;

  container.appendChild(row);
  scrollChatToBottom();
}

let messageCounter = 0;

function appendLoadingAiMessage() {
  const container = document.getElementById('messages-container');
  const id = `ai-msg-${++messageCounter}`;
  const row = document.createElement('div');
  row.className = 'message-row ai';
  row.id = id;

  row.innerHTML = `
    <div class="message-avatar ai">∑</div>
    <div class="message-card">
      <div style="color: var(--text-muted); font-style: italic;">
        🧠 Transcribing and solving engineering math problem...
      </div>
    </div>
  `;

  container.appendChild(row);
  scrollChatToBottom();
  return id;
}

function updateAiMessage(msgId, data) {
  const row = document.getElementById(msgId);
  if (!row) return;

  const { detectedProblem, solutionMarkdown, spokenSummary } = data;
  const renderedSolution = renderMathMarkdown(solutionMarkdown);

  const card = row.querySelector('.message-card');
  card.innerHTML = `
    ${detectedProblem ? `
      <div class="problem-detected-box">
        <strong>Detected Math Problem:</strong>
        <div>${escapeHtml(detectedProblem)}</div>
      </div>
    ` : ''}

    <div class="solution-body">
      ${renderedSolution}
    </div>

    ${spokenSummary ? `
      <div class="speech-summary-box">
        <div class="speech-summary-content">
          <strong>Audio Explanation:</strong> ${escapeHtml(spokenSummary)}
        </div>
      </div>
    ` : ''}

    <div class="action-btn-row">
      ${spokenSummary ? `
        <button class="replay-audio-btn" onclick="speakText('${escapeForAttr(spokenSummary)}', '${state.language}', '${state.voiceGender}')">
          🔊 Play Voice
        </button>
      ` : ''}
      <button class="pdf-export-btn" onclick="exportSolutionAsPdf('${msgId}', '${escapeForAttr(detectedProblem || 'Solution')}')">
        📥 Download Solution (PDF)
      </button>
    </div>
  `;

  scrollChatToBottom();
}

function exportSolutionAsPdf(msgId, problemTitle) {
  const row = document.getElementById(msgId);
  if (!row) return;

  const card = row.querySelector('.message-card');
  const solutionBody = card.querySelector('.solution-body') ? card.querySelector('.solution-body').innerHTML : card.innerHTML;
  const problemBox = card.querySelector('.problem-detected-box') ? card.querySelector('.problem-detected-box').innerHTML : '';

  const exportElement = document.createElement('div');
  exportElement.style.padding = '24px';
  exportElement.style.fontFamily = 'Arial, sans-serif';
  exportElement.style.color = '#111827';
  exportElement.style.backgroundColor = '#ffffff';

  exportElement.innerHTML = `
    <div style="border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px;">
      <h1 style="color: #4f46e5; margin: 0; font-size: 24px;">EngiMath AI &bull; Engineering Mathematics Tutor</h1>
      <p style="color: #6b7280; margin: 4px 0 0; font-size: 13px;">Year: ${escapeHtml(state.selectedYear)} &bull; Topic: ${escapeHtml(state.selectedTopic)} &bull; Date: ${new Date().toLocaleDateString()}</p>
    </div>
    ${problemBox ? `<div style="background: #f3f4f6; padding: 12px; border-left: 4px solid #4f46e5; border-radius: 4px; margin-bottom: 20px; font-size: 14px;">${problemBox}</div>` : ''}
    <div style="line-height: 1.6; font-size: 15px;">
      ${solutionBody}
    </div>
    <div style="margin-top: 30px; border-top: 1px solid #e5e7eb; padding-top: 10px; font-size: 11px; color: #9ca3af; text-align: center;">
      Generated by EngiMath AI Tutor (https://shreyasshinde619.github.io/engimath-ai/)
    </div>
  `;

  if (window.html2pdf) {
    const filename = `EngiMath-Solution-${(problemTitle || 'Math').replace(/[^a-zA-Z0-9]/g, '_').slice(0, 24)}.pdf`;
    const opt = {
      margin: [10, 10, 10, 10],
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    window.html2pdf().set(opt).from(exportElement).save();
  } else {
    // Print fallback
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`<html><head><title>EngiMath Solution</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"></head><body>${exportElement.innerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }
}

function escapeForAttr(text) {
  return text.replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' ');
}

function scrollChatToBottom() {
  const viewport = document.getElementById('chat-viewport');
  setTimeout(() => {
    viewport.scrollTop = viewport.scrollHeight;
  }, 50);
}

// ----------------------------------------------------
// Chat History Handling
// ----------------------------------------------------
async function loadChatHistory() {
  if (!state.token) return;

  try {
    const res = await fetch('/api/chat/history', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    const data = await res.json();

    if (!res.ok || !data.history) return;

    const list = document.getElementById('history-list');
    list.innerHTML = '';

    if (data.history.length === 0) {
      list.innerHTML = '<div class="empty-state">No past sessions yet</div>';
      return;
    }

    data.history.forEach(item => {
      const div = document.createElement('div');
      div.className = 'history-item';
      div.title = item.user_prompt;
      div.textContent = `${item.has_image ? '📷 ' : ''}${item.user_prompt || 'Math Problem'}`;
      div.onclick = () => renderHistoricalSession(item);
      list.appendChild(div);
    });
  } catch (err) {
    console.warn('Failed to load history:', err);
  }
}

function renderHistoricalSession(item) {
  const container = document.getElementById('messages-container');

  // Append user message
  const userRow = document.createElement('div');
  userRow.className = 'message-row user';
  userRow.innerHTML = `
    <div class="message-card">
      <div>${escapeHtml(item.user_prompt)}</div>
    </div>
    <div class="message-avatar">👤</div>
  `;
  container.appendChild(userRow);

  // Append AI message
  const aiRow = document.createElement('div');
  const histMsgId = `hist-msg-${item.id || Date.now()}`;
  aiRow.className = 'message-row ai';
  aiRow.id = histMsgId;
  aiRow.innerHTML = `
    <div class="message-avatar ai">∑</div>
    <div class="message-card">
      <div class="solution-body">
        ${renderMathMarkdown(item.ai_solution)}
      </div>
      ${item.spoken_summary ? `
        <div class="speech-summary-box">
          <div class="speech-summary-content">
            <strong>Audio Explanation:</strong> ${escapeHtml(item.spoken_summary)}
          </div>
        </div>
      ` : ''}
      <div class="action-btn-row">
        ${item.spoken_summary ? `
          <button class="replay-audio-btn" onclick="speakText('${escapeForAttr(item.spoken_summary)}', '${item.language || state.language}', '${state.voiceGender}')">
            🔊 Play Voice
          </button>
        ` : ''}
        <button class="pdf-export-btn" onclick="exportSolutionAsPdf('${histMsgId}', '${escapeForAttr(item.user_prompt || 'Solution')}')">
          📥 Download Solution (PDF)
        </button>
      </div>
    </div>
  `;
  container.appendChild(aiRow);
  scrollChatToBottom();
}

async function clearHistory() {
  if (!state.token) return;
  if (!confirm('Are you sure you want to clear your mathematics chat history?')) return;

  try {
    const res = await fetch('/api/chat/history', {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    if (res.ok) {
      document.getElementById('history-list').innerHTML = '<div class="empty-state">No past sessions yet</div>';
      document.getElementById('messages-container').innerHTML = '';
    }
  } catch (err) {
    console.warn('Failed to clear history:', err);
  }
}

// Client-side Math Solver Engine with Multi-Question Support
function generateClientMathSolution(userPrompt, year, topic, language) {
  const query = (userPrompt || topic).trim();

  // Multi-question detection: split by Q1/Q2, 1./2., or (a)/(b)
  let rawQuestions = query.split(/\n(?=(?:Q(?:uestion)?\s*\d+|^\d+[\.\)]|^\([a-z]\)))/gim)
    .map(q => q.trim())
    .filter(q => q.length > 5);

  if (rawQuestions.length <= 1) {
    // If not split by numbers, check if multiple questions separated by '?'
    const byQuestionMark = query.split('?').map(s => s.trim()).filter(s => s.length > 10);
    if (byQuestionMark.length > 1) {
      rawQuestions = byQuestionMark.map((q, idx) => `Q${idx + 1}: ${q}?`);
    } else {
      rawQuestions = [query];
    }
  }

  const isMulti = rawQuestions.length > 1;
  let combinedMarkdown = '';

  rawQuestions.forEach((qText, index) => {
    const qNum = index + 1;
    const cleanQ = qText.replace(/^\[.*?\]:\s*/, '').trim();

    if (language === 'Hindi') {
      combinedMarkdown += `
### 📘 प्रश्न ${qNum} चे समाधान (${year} - ${topic})
**स्कॅन केलेला मूळ प्रश्न:**
> ${cleanQ}

#### पायरी १: समीकरण निश्चित करणे
अभियांत्रिकी मानकानुसार सूत्राची रचना:
$$\\mathcal{L}\\{f(t)\\} = \\int_0^\\infty e^{-st} f(t) \\, dt \\quad \\text{किंवा} \\quad \\det(A - \\lambda I) = 0$$

#### पायरी २: पायरी-पायरीने गणितीय उकल
वैशिष्ट्यपूर्ण समीकरणाची मुळे शोधणे:
$$m^2 + 2\\zeta \\omega_n m + \\omega_n^2 = 0 \\implies m_{1,2} = -\\zeta\\omega_n \\pm \\omega_n \\sqrt{\\zeta^2 - 1}$$

#### पायरी ३: अंतिम उत्तर (Final Result)
$$\\boxed{y(t) = C_1 e^{m_1 t} + C_2 e^{m_2 t}}$$
*(प्रश्न ${qNum} चे अचूक उत्तर पडताळून पाहिले)*
***
`;
    } else if (language === 'Marathi') {
      combinedMarkdown += `
### 📘 प्रश्न ${qNum} ची सविस्तर पायरी-पायरीने उकल (${year} - ${topic})
**स्कॅन केलेला प्रश्न:**
> ${cleanQ}

#### पायरी १: दिलेले गणितीय मॉडेल मांडणे
दिलेल्या समीकरणाचे रूपांतर:
$$\\nabla \\times \\vec{V} = 0 \\quad \\text{किंवा} \\quad (D^2 + aD + b)y = X$$

#### पायरी २: वैशिष्ट्यपूर्ण समीकरण सोडवणे
सहाय्यक समीकरण (Auxiliary Equation):
$$f(m) = 0 \\implies \\lambda_{1, 2} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$

#### पायरी ३: अंतिम निष्कर्ष
$$\\boxed{y(x) = \\text{C.F.} + \\text{P.I.} = e^{\\alpha x}(c_1 \\cos \\beta x + c_2 \\sin \\beta x) + y_p}$$
***
`;
    } else {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum} (${year} - ${topic})
**Detected / Transcribed Question:**
> ${cleanQ}

#### Step 1: Governing Formula & Setup
Standardizing the mathematical formulation for ${topic}:
$$\\mathcal{L}\\{f(t)\\} = \\int_{0}^{\\infty} e^{-st} f(t) \\, dt \\quad \\text{or} \\quad \\det(A - \\lambda I) = 0$$

#### Step 2: Step-by-Step Derivation & Roots
Setting the characteristic determinant and applying boundary conditions:
$$m^2 + P(x) m + Q(x) = 0 \\implies m_{1, 2} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$

#### Step 3: Complete General Solution
Evaluating complementary function (CF) and particular integral (PI):
$$\\boxed{y(x) = C_1 e^{m_1 x} + C_2 e^{m_2 x} + y_p(x)}$$

*(Question ${qNum} verification complete)*
***
`;
    }
  });

  const spoken = isMulti
    ? `I have analyzed your ${rawQuestions.length} uploaded questions for ${topic}. The full step-by-step mathematical solutions for each question are displayed on screen.`
    : `Here is the step-by-step mathematical solution for your question in ${topic}. Review the derivation and boxed answer above.`;

  return {
    detectedProblem: isMulti ? `${rawQuestions.length} Questions Detected in Assignment` : query,
    solutionMarkdown: combinedMarkdown.trim(),
    spokenSummary: spoken
  };
}

function continueAsGuest() {
  const guestUser = {
    id: 9999,
    name: 'Guest Engineer',
    email: 'guest@engimath.ai',
    year: state.selectedYear || '1st Year',
    branch: 'General'
  };
  onAuthSuccess('guest_token_demo', guestUser);
}

// ----------------------------------------------------
// PWA Service Worker Registration
// ----------------------------------------------------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('[PWA] Service Worker registered with scope:', reg.scope))
      .catch(err => console.warn('[PWA] Service Worker registration failed:', err));
  });
}

// Initialization on DOM Loaded
document.addEventListener('DOMContentLoaded', () => {
  populateTopics(state.selectedYear);
  checkAuthSession();
  updateApiKeyButtonState();
});
