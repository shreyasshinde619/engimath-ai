const API = "";
let authToken = localStorage.getItem("engimath_token");
let currentUser = JSON.parse(localStorage.getItem("engimath_user") || "null");
let selectedImageFile = null;
let availableVoices = [];

// Register Service Worker for PWA / Web APK
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(console.error);
}

// PWA Install Prompt
let deferredPrompt;
const installBtn = document.getElementById("install-pwa-btn");
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove("hidden");
});
installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  installBtn.classList.add("hidden");
});

// Load System TTS Voices
function loadVoices() {
  availableVoices = window.speechSynthesis.getVoices();
}
loadVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
  speechSynthesis.onvoiceschanged = loadVoices;
}

// ---------------- AUTH LOGIC ----------------
const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const authMsg = document.getElementById("auth-message");
const resendBtn = document.getElementById("resend-btn");

tabLogin.onclick = () => {
  tabLogin.classList.add("active");
  tabSignup.classList.remove("active");
  loginForm.classList.remove("hidden");
  signupForm.classList.add("hidden");
  authMsg.textContent = "";
};

tabSignup.onclick = () => {
  tabSignup.classList.add("active");
  tabLogin.classList.remove("active");
  signupForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
  authMsg.textContent = "";
};

signupForm.onsubmit = async (e) => {
  e.preventDefault();
  authMsg.textContent = "Creating account & sending verification email...";
  const body = {
    name: document.getElementById("signup-name").value,
    email: document.getElementById("signup-email").value,
    year: document.getElementById("signup-year").value,
    branch: document.getElementById("signup-branch").value,
    password: document.getElementById("signup-password").value,
  };

  const res = await fetch(`${API}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  authMsg.textContent = data.message || data.error;
  if (res.ok) signupForm.reset();
};

loginForm.onsubmit = async (e) => {
  e.preventDefault();
  authMsg.textContent = "Logging in...";
  resendBtn.classList.add("hidden");

  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  const res = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();

  if (!res.ok) {
    authMsg.textContent = data.error;
    if (data.needsVerification) resendBtn.classList.remove("hidden");
    return;
  }

  authToken = data.token;
  currentUser = data.user;
  localStorage.setItem("engimath_token", authToken);
  localStorage.setItem("engimath_user", JSON.stringify(currentUser));
  enterApp();
};

resendBtn.onclick = async () => {
  const email = document.getElementById("login-email").value;
  const res = await fetch(`${API}/api/auth/resend-verification`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  authMsg.textContent = data.message || data.error;
};

document.getElementById("logout-btn").onclick = () => {
  window.speechSynthesis.cancel();
  localStorage.clear();
  authToken = null;
  currentUser = null;
  appScreen.classList.add("hidden");
  authScreen.classList.remove("hidden");
};

function enterApp() {
  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");
  document.getElementById("user-badge").textContent = `${currentUser.name} • ${currentUser.year}`;
}

if (authToken && currentUser) enterApp();

// ---------------- MULTILINGUAL MALE / FEMALE VOICE TTS ----------------
function speakText(text, langLabel) {
  window.speechSynthesis.cancel();
  if (!text) return;

  const langMap = { English: "en-IN", Hindi: "hi-IN", Marathi: "mr-IN" };
  const targetLang = langMap[langLabel] || "en-IN";
  const gender = document.getElementById("voice-gender").value; // "female" or "male"

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = targetLang;

  // Match voice by language & gender keywords
  const langPrefix = targetLang.split("-")[0];
  const langVoices = availableVoices.filter((v) =>
    v.lang.toLowerCase().startsWith(langPrefix)
  );

  const femaleHints = ["female", "swara", "aarohi", "lekha", "heera", "kalpana", "neerja", "aria", "samantha", "zira"];
  const maleHints = ["male", "madhur", "hemant", "rishi", "prabhat", "manohar", "ravi", "david", "daniel"];
  const hints = gender === "female" ? femaleHints : maleHints;

  let chosenVoice = langVoices.find((v) =>
    hints.some((h) => v.name.toLowerCase().includes(h))
  );
  if (!chosenVoice && langVoices.length > 0) {
    chosenVoice = langVoices[0];
  }
  if (chosenVoice) utterance.voice = chosenVoice;

  // Pitch adjustment ensures clear Female/Male distinction even on devices with 1 voice
  utterance.pitch = gender === "female" ? 1.15 : 0.8;
  utterance.rate = 0.96;

  const stopBtn = document.getElementById("stop-speech-btn");
  stopBtn.classList.remove("hidden");
  utterance.onend = () => stopBtn.classList.add("hidden");
  utterance.onerror = () => stopBtn.classList.add("hidden");

  window.speechSynthesis.speak(utterance);
}

document.getElementById("stop-speech-btn").onclick = () => {
  window.speechSynthesis.cancel();
  document.getElementById("stop-speech-btn").classList.add("hidden");
};

// ---------------- SPEECH-TO-TEXT (MICROPHONE) ----------------
const micBtn = document.getElementById("mic-btn");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  micBtn.onclick = () => {
    const langLabel = document.getElementById("lang-select").value;
    recognition.lang = langLabel === "Marathi" ? "mr-IN" : langLabel === "Hindi" ? "hi-IN" : "en-IN";
    micBtn.classList.add("listening");
    recognition.start();
  };
  recognition.onresult = (e) => {
    document.getElementById("question-input").value += " " + e.results[0][0].transcript;
    micBtn.classList.remove("listening");
  };
  recognition.onerror = () => micBtn.classList.remove("listening");
  recognition.onend = () => micBtn.classList.remove("listening");
} else {
  micBtn.classList.add("hidden");
}

// ---------------- IMAGE UPLOAD PREVIEW ----------------
const imageInput = document.getElementById("image-input");
const previewBar = document.getElementById("image-preview-bar");
const previewImg = document.getElementById("preview-img");
const previewName = document.getElementById("preview-name");

imageInput.onchange = () => {
  const file = imageInput.files[0];
  if (!file) return;
  selectedImageFile = file;
  previewImg.src = URL.createObjectURL(file);
  previewName.textContent = file.name;
  previewBar.classList.remove("hidden");
};

document.getElementById("clear-img-btn").onclick = () => {
  selectedImageFile = null;
  imageInput.value = "";
  previewBar.classList.add("hidden");
};

// ---------------- CHAT RENDERING & SOLVE ----------------
const chatBox = document.getElementById("chat-box");
const chatForm = document.getElementById("chat-form");

function appendMessage(role, htmlContent, spokenText = "", lang = "English", imgSrc = null) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;

  if (imgSrc) {
    const img = document.createElement("img");
    img.src = imgSrc;
    img.className = "chat-thumb";
    div.appendChild(img);
  }

  const contentDiv = document.createElement("div");
  contentDiv.className = "msg-content";
  contentDiv.innerHTML = htmlContent;
  div.appendChild(contentDiv);

  if (role === "bot" && spokenText) {
    const actions = document.createElement("div");
    actions.className = "msg-actions";
    const speakBtn = document.createElement("button");
    speakBtn.className = "speak-btn";
    speakBtn.textContent = `🔊 Listen (${lang})`;
    speakBtn.onclick = () => speakText(spokenText, lang);
    actions.appendChild(speakBtn);
    div.appendChild(actions);
  }

  chatBox.appendChild(div);

  // Render LaTeX Math Equations using KaTeX
  if (window.renderMathInElement) {
    renderMathInElement(contentDiv, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
      ],
      throwOnError: false,
    });
  }

  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

chatForm.onsubmit = async (e) => {
  e.preventDefault();
  const input = document.getElementById("question-input");
  const question = input.value.trim();
  const language = document.getElementById("lang-select").value;
  const year = document.getElementById("year-select").value;
  const topic = document.getElementById("topic-select").value;

  if (!question && !selectedImageFile) return;

  const userThumb = selectedImageFile ? URL.createObjectURL(selectedImageFile) : null;
  appendMessage("user", question || "📷 Uploaded a math problem image", "", language, userThumb);

  const formData = new FormData();
  formData.append("question", question);
  formData.append("language", language);
  formData.append("year", year);
  formData.append("topic", topic);
  if (selectedImageFile) formData.append("questionImage", selectedImageFile);

  input.value = "";
  document.getElementById("clear-img-btn").click();

  const loadingMsg = appendMessage("bot", "⏳ Scanning & solving step-by-step...");

  try {
    const res = await fetch(`${API}/api/chat/solve`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}` },
      body: formData,
    });

    const data = await res.json();
    loadingMsg.remove();

    if (!res.ok) {
      appendMessage("bot", `❌ ${data.error || "Something went wrong."}`);
      return;
    }

    const safeHTML = DOMPurify.sanitize(
      marked.parse(
        `**Problem:** ${data.transcribedProblem}\n\n${data.solutionMarkdown}`
      )
    );
    appendMessage("bot", safeHTML, data.spokenExplanation, language);

    if (document.getElementById("auto-speak").checked) {
      speakText(data.spokenExplanation, language);
    }
  } catch (err) {
    loadingMsg.remove();
    appendMessage("bot", "❌ Network error. Please check your connection.");
  }
};
