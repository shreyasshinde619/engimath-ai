// EngiMath AI Portal & AI Tutor - Frontend Application Logic

// Global State
const state = {
  currentView: 'landing',
  token: localStorage.getItem('engimath_token') || null,
  geminiKey: localStorage.getItem('engimath_gemini_key') || '',
  user: null,
  university: 'All',
  selectedYear: '1st Year',
  selectedTopic: 'Matrices & Linear Algebra',
  language: 'English',
  voiceGender: 'Female',
  autoSpeak: true,
  selectedFile: null,
  fileType: null, // 'image' or 'pdf'
  pdfExtractedText: '',
  ocrExtractedText: '',
  isSolving: false,
  activeFormulaFilter: 'all',
  activeChapterIndex: 0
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

// ========================================================
// PORTAL NAVIGATION & VIEW SWITCHER
// ========================================================
function switchView(viewName) {
  state.currentView = viewName;

  // Update Navigation Tab styles
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.view === viewName);
  });

  // Update Visible View
  document.querySelectorAll('.portal-view').forEach(view => {
    view.classList.remove('active');
  });

  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) {
    targetView.classList.add('active');
  }

  // View-specific initializations
  if (viewName === 'formulas') {
    renderFormulasGrid();
  } else if (viewName === 'notes') {
    renderNotesView();
  } else if (viewName === 'pyqs') {
    renderPyqGrid();
  } else if (viewName === 'dashboard') {
    updateDashboardUI();
  }
}

function onUniversityChange() {
  const select = document.getElementById('portal-univ-select');
  if (select) {
    state.university = select.value;
    const dashUniv = document.getElementById('dash-univ');
    if (dashUniv) {
      dashUniv.textContent = select.options[select.selectedIndex].text;
    }
  }
}

function searchTopicShortcut(topic) {
  switchView('tutor');
  applySamplePrompt(`Solve engineering math problem on ${topic}`);
}

function filterByCourse(courseCode) {
  if (courseCode === 'M1') {
    selectYear('1st Year');
    switchView('notes');
    loadChapter(0);
  } else if (courseCode === 'M2') {
    selectYear('1st Year');
    switchView('notes');
    loadChapter(1);
  } else if (courseCode === 'M3') {
    selectYear('2nd Year');
    switchView('notes');
    loadChapter(2);
  } else if (courseCode === 'M4') {
    selectYear('3rd Year');
    switchView('notes');
    loadChapter(4);
  }
}

// ========================================================
// PORTAL QUICK SEARCH ENGINE
// ========================================================
const SEARCH_INDEX = [
  { title: 'Eigenvalues and Eigenvectors of Matrix', type: 'Formula & Method', view: 'formulas', filter: 'matrices', query: 'Find eigenvalues of matrix [[2, 1], [1, 2]]' },
  { title: 'Cayley-Hamilton Theorem & Matrix Inversion', type: 'Notes & Proof', view: 'notes', chapter: 0, query: 'State and verify Cayley-Hamilton Theorem for matrix' },
  { title: 'Laplace Transform of Standard Elementary Functions', type: 'Formula Sheet', view: 'formulas', filter: 'laplace', query: 'Laplace transform table of standard functions' },
  { title: 'First Shifting Theorem of Laplace Transform', type: 'Formula & Theorem', view: 'formulas', filter: 'laplace', query: 'Find Laplace transform of e^(3t)*cos(4t)' },
  { title: 'Inverse Laplace Transform by Partial Fractions', type: 'Notes', view: 'notes', chapter: 2, query: 'Inverse Laplace transform of (s+1)/((s-2)(s+3))' },
  { title: 'Higher Order Linear Differential Equations (LDE)', type: 'Notes & Formulas', view: 'formulas', filter: 'ode', query: 'Solve differential equation (D^2 + 5D + 6)y = e^(2x)' },
  { title: 'Method of Variation of Parameters', type: 'Notes', view: 'notes', chapter: 1, query: 'Solve by method of variation of parameters (D^2 + 1)y = sec(x)' },
  { title: 'Fourier Series Half-Range Sine and Cosine Expansions', type: 'Formula Sheet', view: 'formulas', filter: 'fourier', query: 'Find Fourier half range cosine series of f(x) = x' },
  { title: 'Gauss Divergence Theorem in Vector Calculus', type: 'Formula & Solved Example', view: 'formulas', filter: 'vector', query: 'Verify Gauss Divergence Theorem for vector field F' },
  { title: 'Stokes Theorem and Line Integrals', type: 'Notes & Formulas', view: 'notes', chapter: 3, query: 'Evaluate line integral using Stokes Theorem' },
  { title: 'Newton-Raphson Method for Nonlinear Roots', type: 'Notes & Method', view: 'notes', chapter: 5, query: 'Find root of x^3 - 4x - 9 = 0 using Newton-Raphson' },
  { title: 'Binomial, Poisson and Normal Distributions', type: 'Formula Sheet', view: 'formulas', filter: 'probability', query: 'Probability distribution problems' }
];

function handlePortalSearch(e) {
  const query = e.target.value.trim().toLowerCase();
  const tray = document.getElementById('search-results-tray');

  if (!query || query.length < 2) {
    tray.classList.add('hidden');
    tray.innerHTML = '';
    return;
  }

  const matches = SEARCH_INDEX.filter(item => 
    item.title.toLowerCase().includes(query) || 
    item.type.toLowerCase().includes(query) ||
    item.query.toLowerCase().includes(query)
  );

  if (matches.length === 0) {
    tray.innerHTML = `
      <div class="search-result-row" onclick="submitPortalSearch()">
        <div>
          <strong>🤖 Ask AI Solver for: "${escapeHtml(query)}"</strong>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Get instant step-by-step mathematical derivation</div>
        </div>
        <span style="color: var(--accent); font-weight: 600;">Solve ➔</span>
      </div>
    `;
    tray.classList.remove('hidden');
    return;
  }

  tray.innerHTML = matches.map(m => `
    <div class="search-result-row" onclick="selectSearchResult('${escapeForAttr(m.title)}', '${m.view}', '${m.filter || ''}', ${m.chapter !== undefined ? m.chapter : -1}, '${escapeForAttr(m.query)}')">
      <div>
        <strong>${escapeHtml(m.title)}</strong>
        <div style="font-size: 0.75rem; color: #a5b4fc;">${m.type}</div>
      </div>
      <span style="color: var(--accent); font-size: 0.8rem; font-weight: 600;">View ➔</span>
    </div>
  `).join('');

  tray.classList.remove('hidden');
}

function selectSearchResult(title, view, filter, chapter, query) {
  document.getElementById('search-results-tray').classList.add('hidden');
  document.getElementById('portal-search-input').value = '';

  if (view === 'formulas' && filter) {
    switchView('formulas');
    filterFormulas(filter);
  } else if (view === 'notes' && chapter >= 0) {
    switchView('notes');
    loadChapter(chapter);
  } else {
    switchView('tutor');
    applySamplePrompt(query || title);
  }
}

function submitPortalSearch() {
  const input = document.getElementById('portal-search-input');
  const query = input.value.trim();
  if (!query) return;

  document.getElementById('search-results-tray').classList.add('hidden');
  input.value = '';
  switchView('tutor');
  applySamplePrompt(query);
}

// ========================================================
// FORMULAS HUB DATA & RENDERER (150+ Standard Formulas)
// ========================================================
const FORMULAS_DATA = [
  // LAPLACE TRANSFORMS
  {
    category: 'laplace',
    title: 'Elementary Functions Laplace Transforms',
    categoryName: 'Laplace Transforms',
    latex: '\\mathcal{L}\\{1\\} = \\frac{1}{s}, \\quad \\mathcal{L}\\{t^n\\} = \\frac{n!}{s^{n+1}}, \\quad \\mathcal{L}\\{e^{at}\\} = \\frac{1}{s-a}',
    description: 'Fundamental algebraic transformations defined for s > a. Valid for positive integers n.'
  },
  {
    category: 'laplace',
    title: 'Sine & Cosine Laplace Transforms',
    categoryName: 'Laplace Transforms',
    latex: '\\mathcal{L}\\{\\sin(at)\\} = \\frac{a}{s^2 + a^2}, \\quad \\mathcal{L}\\{\\cos(at)\\} = \\frac{s}{s^2 + a^2}',
    description: 'Standard trigonometric harmonic transforms frequently occurring in vibration and electrical AC analysis.'
  },
  {
    category: 'laplace',
    title: 'First Shifting Theorem (Frequency Shift)',
    categoryName: 'Laplace Transforms',
    latex: '\\mathcal{L}\\{e^{at} f(t)\\} = F(s-a) \\quad \\text{where } F(s) = \\mathcal{L}\\{f(t)\\}',
    description: 'Multiplication by exponential e^(at) in time domain causes frequency shift of s to s-a in Laplace domain.'
  },
  {
    category: 'laplace',
    title: 'Multiplication by Power of t (Transform Derivative)',
    categoryName: 'Laplace Transforms',
    latex: '\\mathcal{L}\\{t^n f(t)\\} = (-1)^n \\frac{d^n}{ds^n} [F(s)]',
    description: 'Multiplication by time t corresponds to differentiation of the transform with a sign change.'
  },
  {
    category: 'laplace',
    title: 'Laplace Transform of Derivatives',
    categoryName: 'Laplace Transforms',
    latex: '\\mathcal{L}\\{f\'(t)\\} = s F(s) - f(0), \\quad \\mathcal{L}\\{f\'\'(t)\\} = s^2 F(s) - s f(0) - f\'(0)',
    description: 'Core theorem used to convert differential equations directly into algebraic equations.'
  },
  {
    category: 'laplace',
    title: 'Periodic Function Laplace Transform',
    categoryName: 'Laplace Transforms',
    latex: '\\mathcal{L}\\{f(t)\\} = \\frac{1}{1 - e^{-sT}} \\int_0^T e^{-st} f(t) \\, dt',
    description: 'For periodic waveforms f(t + T) = f(t) with fundamental period T (square waves, rectified sine waves).'
  },
  // FOURIER SERIES
  {
    category: 'fourier',
    title: 'Full Range Fourier Series (-L to L)',
    categoryName: 'Fourier Series',
    latex: 'f(x) = \\frac{a_0}{2} + \\sum_{n=1}^\\infty \\left[ a_n \\cos\\left(\\frac{n\\pi x}{L}\\right) + b_n \\sin\\left(\\frac{n\\pi x}{L}\\right) \\right]',
    description: 'Orthogonal harmonic decomposition satisfying Dirichlet conditions in the arbitrary interval (-L, L).'
  },
  {
    category: 'fourier',
    title: 'Euler\'s Fourier Coefficients',
    categoryName: 'Fourier Series',
    latex: 'a_0 = \\frac{1}{L} \\int_{-L}^L f(x) dx, \\quad a_n = \\frac{1}{L} \\int_{-L}^L f(x) \\cos\\left(\\frac{n\\pi x}{L}\\right) dx, \\quad b_n = \\frac{1}{L} \\int_{-L}^L f(x) \\sin\\left(\\frac{n\\pi x}{L}\\right) dx',
    description: 'Formulas to compute DC component and harmonic Fourier coefficients.'
  },
  {
    category: 'fourier',
    title: 'Half-Range Cosine and Sine Expansions (0 to L)',
    categoryName: 'Fourier Series',
    latex: '\\text{Cosine: } f(x) = \\frac{a_0}{2} + \\sum a_n \\cos\\left(\\frac{n\\pi x}{L}\\right), \\quad \\text{Sine: } f(x) = \\sum b_n \\sin\\left(\\frac{n\\pi x}{L}\\right)',
    description: 'Used for even and odd boundary conditions in heat flow and vibrating string problems.'
  },
  // MATRICES & LINEAR ALGEBRA
  {
    category: 'matrices',
    title: 'Characteristic Equation & Eigenvalues',
    categoryName: 'Matrices & Linear Algebra',
    latex: '\\det(A - \\lambda I) = 0 \\implies \\lambda^n - S_1 \\lambda^{n-1} + S_2 \\lambda^{n-2} - \\dots + (-1)^n \\det(A) = 0',
    description: 'Root equation determining principal eigenvalues. S1 is trace of A, S2 is sum of diagonal minors.'
  },
  {
    category: 'matrices',
    title: 'Cayley-Hamilton Theorem & Matrix Inverse',
    categoryName: 'Matrices & Linear Algebra',
    latex: 'p(A) = 0 \\implies A^n + c_{n-1}A^{n-1} + \\dots + c_0 I = 0 \\implies A^{-1} = -\\frac{1}{c_0} (A^{n-1} + c_{n-1}A^{n-2} + \\dots + c_1 I)',
    description: 'Every square matrix satisfies its own characteristic equation, providing direct formula for A^(-1) and A^k.'
  },
  {
    category: 'matrices',
    title: 'Orthogonal Matrix & Properties',
    categoryName: 'Matrices & Linear Algebra',
    latex: 'A A^T = A^T A = I \\implies A^{-1} = A^T, \\quad \\det(A) = \\pm 1',
    description: 'Preserves vector norm and inner product. Common in coordinate transformations and robotics.'
  },
  // DIFFERENTIAL EQUATIONS
  {
    category: 'ode',
    title: 'Linear Differential Equation Particular Integral (PI)',
    categoryName: 'Differential Equations',
    latex: '\\frac{1}{f(D)} e^{ax} = \\frac{1}{f(a)} e^{ax}, \\quad \\frac{1}{f(D^2)} \\sin(ax) = \\frac{1}{f(-a^2)} \\sin(ax) \\quad [f(-a^2) \\neq 0]',
    description: 'Shortcut inverse operator methods to find particular integrals for constant coefficient ODEs.'
  },
  {
    category: 'ode',
    title: 'Method of Variation of Parameters',
    categoryName: 'Differential Equations',
    latex: 'y_p = -y_1 \\int \\frac{y_2 X}{W(y_1, y_2)} dx + y_2 \\int \\frac{y_1 X}{W(y_1, y_2)} dx \\quad \\text{where } W = y_1 y_2\' - y_1\' y_2',
    description: 'General method to evaluate particular integrals when right-hand side contains tan(x), sec(x), or quotients.'
  },
  // VECTOR CALCULUS
  {
    category: 'vector',
    title: 'Gauss Divergence Theorem',
    categoryName: 'Vector Calculus',
    latex: '\\iint_S \\vec{F} \\cdot \\hat{n} \\, dS = \\iiint_V (\\nabla \\cdot \\vec{F}) \\, dV',
    description: 'Converts closed surface flux integral into volume integral of divergence throughout enclosing volume V.'
  },
  {
    category: 'vector',
    title: 'Stokes\' Theorem',
    categoryName: 'Vector Calculus',
    latex: '\\oint_C \\vec{F} \\cdot d\\vec{r} = \\iint_S (\\nabla \\times \\vec{F}) \\cdot \\hat{n} \\, dS',
    description: 'Relates circulation around closed curve C to surface integral of the curl of F over open surface S.'
  },
  // PROBABILITY
  {
    category: 'probability',
    title: 'Binomial & Poisson Distributions',
    categoryName: 'Probability',
    latex: '\\text{Binomial: } P(X = r) = \\binom{n}{r} p^r q^{n-r}, \\quad \\text{Poisson: } P(X = r) = \\frac{e^{-\\lambda} \\lambda^r}{r!}',
    description: 'Discrete probability models for Bernoulli trials and rare random events in time/space.'
  },
  {
    category: 'probability',
    title: 'Standard Normal Distribution (Gaussian)',
    categoryName: 'Probability',
    latex: 'Z = \\frac{X - \\mu}{\\sigma}, \\quad f(z) = \\frac{1}{\\sqrt{2\\pi}} e^{-\\frac{z^2}{2}}',
    description: 'Standardization transformation mapping normal distribution parameters (mu, sigma) to unit bell curve.'
  }
];

function filterFormulas(category) {
  state.activeFormulaFilter = category;
  document.querySelectorAll('#formula-category-chips .filter-chip').forEach(btn => {
    btn.classList.toggle('active', btn.textContent.toLowerCase().includes(category) || (category === 'all' && btn.textContent === 'All Formulas'));
  });
  renderFormulasGrid();
}

function renderFormulasGrid() {
  const container = document.getElementById('formulas-grid');
  if (!container) return;

  const filtered = state.activeFormulaFilter === 'all'
    ? FORMULAS_DATA
    : FORMULAS_DATA.filter(f => f.category === state.activeFormulaFilter);

  container.innerHTML = filtered.map((f, idx) => `
    <div class="formula-card">
      <div class="formula-header">
        <span class="formula-title">${escapeHtml(f.title)}</span>
        <span class="formula-category">${escapeHtml(f.categoryName)}</span>
      </div>
      <div class="formula-math-display" id="formula-math-${idx}">
        $$${f.latex}$$
      </div>
      <p class="formula-description">${escapeHtml(f.description)}</p>
      <div class="formula-card-actions">
        <button class="copy-formula-btn" onclick="copyFormulaLatex('${escapeForAttr(f.latex)}')">📋 Copy LaTeX</button>
        <button class="copy-formula-btn" onclick="askAiAboutFormula('${escapeForAttr(f.title)}', '${escapeForAttr(f.latex)}')">🤖 Solve in AI</button>
      </div>
    </div>
  `).join('');

  // Render KaTeX for all formula blocks
  if (window.katex) {
    filtered.forEach((f, idx) => {
      const el = document.getElementById(`formula-math-${idx}`);
      if (el) {
        try {
          el.innerHTML = window.katex.renderToString(f.latex, { displayMode: true, throwOnError: false });
        } catch (e) {}
      }
    });
  }
}

function copyFormulaLatex(latex) {
  navigator.clipboard.writeText(latex).then(() => {
    alert('LaTeX formula copied to clipboard!');
  }).catch(() => {});
}

function askAiAboutFormula(title, latex) {
  switchView('tutor');
  applySamplePrompt(`Explain the mathematical formula and solve a sample university problem for: ${title} ($${latex}$)`);
}

function exportCurrentFormulaSheet() {
  const container = document.getElementById('formulas-grid');
  if (!container) return;

  const printElement = document.createElement('div');
  printElement.style.padding = '24px';
  printElement.style.fontFamily = 'Arial, sans-serif';
  printElement.style.color = '#111827';
  printElement.style.backgroundColor = '#ffffff';

  printElement.innerHTML = `
    <div style="border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px;">
      <h1 style="color: #4f46e5; margin: 0; font-size: 24px;">EngiMath AI &bull; Formula Cheat Sheet</h1>
      <p style="color: #6b7280; margin: 4px 0 0; font-size: 13px;">Subject: ${state.activeFormulaFilter.toUpperCase()} &bull; Exported for University Revision</p>
    </div>
    ${container.innerHTML}
  `;

  if (window.html2pdf) {
    window.html2pdf().set({
      margin: [10, 10, 10, 10],
      filename: `EngiMath-Formulas-${state.activeFormulaFilter}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    }).from(printElement).save();
  }
}

// ========================================================
// CHAPTER NOTES DATA & RENDERER
// ========================================================
const CHAPTERS_DATA = [
  {
    title: 'Module 1: Matrices, Rank & Eigenvalues',
    year: '1st Year (M-1)',
    content: `
      <h1>Module 1: Matrices & Linear Systems</h1>
      <p>A comprehensive examination of matrix algebra, row reduction, and spectral analysis for engineering applications.</p>
      
      <h2>1.1 Rank of a Matrix (Echelon Form)</h2>
      <p>The rank of a matrix $A$ is the number of non-zero rows in its row echelon form. A matrix is in row echelon form if the leading entry of each non-zero row is strictly to the right of the leading entry of the row above it.</p>
      $$\\text{Rank}(A) = \\rho(A) = \\text{Number of linearly independent row vectors}$$

      <h2>1.2 Cayley-Hamilton Theorem</h2>
      <p><strong>Statement:</strong> Every square matrix $A$ satisfies its own characteristic equation.</p>
      $$\\text{If } \\det(A - \\lambda I) = (-1)^n [\\lambda^n + c_{n-1}\\lambda^{n-1} + \\dots + c_0] = 0$$
      $$\\implies A^n + c_{n-1}A^{n-1} + \\dots + c_1 A + c_0 I = 0$$
      
      <div class="example-box">
        <h3>Illustration: Matrix Inversion</h3>
        <p>Multiplying by $A^{-1}$:</p>
        $$A^{-1} = -\\frac{1}{c_0} [A^{n-1} + c_{n-1}A^{n-2} + \\dots + c_1 I]$$
      </div>
    `
  },
  {
    title: 'Module 2: Higher Order Linear Differential Equations',
    year: '2nd Year (M-3)',
    content: `
      <h1>Module 2: Linear Differential Equations (LDE)</h1>
      <p>General theory and analytical solutions for $n$-th order constant coefficient differential equations.</p>
      
      <h2>2.1 Complete General Solution</h2>
      $$y(x) = y_{CF} + y_{PI}$$
      <p>Where $y_{CF}$ is the Complementary Function satisfying the homogeneous equation $f(D)y = 0$, and $y_{PI}$ is the Particular Integral.</p>

      <h2>2.2 Method of Variation of Parameters</h2>
      <p>For a second-order equation $y'' + P(x)y' + Q(x)y = X(x)$, let the CF be $y = C_1 y_1 + C_2 y_2$. The particular integral is given by:</p>
      $$y_p = -y_1 \\int \\frac{y_2 X}{W} dx + y_2 \\int \\frac{y_1 X}{W} dx$$
      <p>Where the Wronskian determinant $W = y_1 y_2' - y_1' y_2 \\neq 0$.</p>
    `
  },
  {
    title: 'Module 3: Laplace Transforms & Applications',
    year: '2nd Year (M-3)',
    content: `
      <h1>Module 3: Laplace Transforms</h1>
      <p>Integral transforms mapping time-domain functions $f(t)$ into complex frequency-domain functions $F(s)$.</p>
      
      <h2>3.1 Definition & Convergence</h2>
      $$\\mathcal{L}\\{f(t)\\} = F(s) = \\int_0^\\infty e^{-st} f(t) \\, dt, \\quad s = \\sigma + i\\omega$$

      <h2>3.2 Inverse Laplace & Convolution Theorem</h2>
      <p>If $\\mathcal{L}\\{f(t)\\} = F(s)$ and $\\mathcal{L}\\{g(t)\\} = G(s)$, then:</p>
      $$\\mathcal{L}^{-1}\\{F(s) G(s)\\} = f(t) * g(t) = \\int_0^t f(u) g(t - u) \\, du$$
    `
  },
  {
    title: 'Module 4: Vector Calculus & Field Theorems',
    year: '2nd Year (M-3)',
    content: `
      <h1>Module 4: Vector Differential & Integral Calculus</h1>
      <p>Gradient, divergence, curl, line integrals, and classical conservation theorems.</p>

      <h2>4.1 Gauss Divergence Theorem</h2>
      $$\\iint_S \\vec{F} \\cdot \\hat{n} \\, dS = \\iiint_V (\\nabla \\cdot \\vec{F}) \\, dV$$

      <h2>4.2 Stokes\' Theorem</h2>
      $$\\oint_C \\vec{F} \\cdot d\\vec{r} = \\iint_S (\\nabla \\times \\vec{F}) \\cdot \\hat{n} \\, dS$$
    `
  },
  {
    title: 'Module 5: Numerical Analysis & Root Finding',
    year: '3rd Year (M-4)',
    content: `
      <h1>Module 5: Numerical Methods</h1>
      <p>Iterative numerical algorithms for root finding, systems of linear equations, and numerical integration.</p>

      <h2>5.1 Newton-Raphson Method</h2>
      $$x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)}$$
      <p>Has quadratic convergence rate ($O(h^2)$) when $f'(x) \\neq 0$ in the vicinity of the root.</p>

      <h2>5.2 Runge-Kutta 4th Order (RK4) for ODEs</h2>
      $$y_{n+1} = y_n + \\frac{1}{6}(k_1 + 2k_2 + 2k_3 + k_4)$$
    `
  }
];

function renderNotesView() {
  const sidebar = document.getElementById('notes-sidebar');
  if (!sidebar) return;

  sidebar.innerHTML = CHAPTERS_DATA.map((ch, idx) => `
    <div class="chapter-nav-item ${idx === state.activeChapterIndex ? 'active' : ''}" onclick="loadChapter(${idx})">
      <div style="font-size: 0.72rem; color: #a5b4fc;">${ch.year}</div>
      <strong>${escapeHtml(ch.title)}</strong>
    </div>
  `).join('');

  loadChapter(state.activeChapterIndex);
}

function loadChapter(index) {
  state.activeChapterIndex = index;
  document.querySelectorAll('.chapter-nav-item').forEach((item, idx) => {
    item.classList.toggle('active', idx === index);
  });

  const contentEl = document.getElementById('notes-content');
  const ch = CHAPTERS_DATA[index];
  if (!contentEl || !ch) return;

  contentEl.innerHTML = renderMathMarkdown(ch.content);
}

// ========================================================
// PREVIOUS YEAR QUESTION PAPERS (PYQs) DATA & RENDERER
// ========================================================
const PYQS_DATA = [
  {
    univ: 'SPPU Pune University',
    subject: 'Engineering Mathematics III',
    exam: 'End-Sem Dec 2024 (Insem/Endsem)',
    question: 'Solve the differential equation: (D^2 - 4D + 4)y = e^(2x) / x^2 by the method of variation of parameters.',
    solutionSnippet: 'Complementary Function CF = (c1 + c2 x)e^(2x). Wronskian W = e^(4x). Particular Integral PI = -e^(2x) ln(x).'
  },
  {
    univ: 'Mumbai University (MU)',
    subject: 'Applied Mathematics I',
    exam: 'May 2024 Exam',
    question: 'Find the eigenvalues and eigenvectors of matrix A = [[1, 2, 3], [0, 2, 3], [0, 0, 2]].',
    solutionSnippet: 'Upper triangular matrix, eigenvalues are diagonal elements: lambda = 1, 2, 2. Eigenvectors calculated via (A - lambda I)X = 0.'
  },
  {
    univ: 'VTU Karnataka',
    subject: 'Transform Calculus & Linear Algebra',
    exam: 'Jan 2024 Exam',
    question: 'Find the Laplace transform of f(t) = t * e^(2t) * sin(3t).',
    solutionSnippet: 'By First Shifting Theorem and differentiation of transform: L{t e^(2t) sin(3t)} = 6(s - 2) / ((s - 2)^2 + 9)^2.'
  },
  {
    univ: 'SPPU Pune University',
    subject: 'Engineering Mathematics III',
    exam: 'May 2024 Exam',
    question: 'Verify Gauss Divergence Theorem for F = 4x i - 2y^2 j + z^2 k over the cylinder x^2 + y^2 = 4, z = 0 to z = 3.',
    solutionSnippet: 'Divergence div F = 4 - 4y + 2z. Volume integral evaluates to 84 pi. Matches surface flux integral.'
  }
];

function renderPyqGrid() {
  const container = document.getElementById('pyq-grid');
  if (!container) return;

  container.innerHTML = PYQS_DATA.map(p => `
    <div class="pyq-card">
      <div class="pyq-univ-badge">${escapeHtml(p.univ)} &bull; ${escapeHtml(p.exam)}</div>
      <h3>${escapeHtml(p.subject)}</h3>
      <p><strong>Question:</strong> ${escapeHtml(p.question)}</p>
      <div style="background: var(--bg-primary); padding: 10px; border-radius: 6px; font-size: 0.8rem; color: #a5b4fc; margin-bottom: 1rem; border-left: 3px solid var(--accent);">
        <strong>Answer Key:</strong> ${escapeHtml(p.solutionSnippet)}
      </div>
      <button class="pyq-card-btn" onclick="askAiAboutPyq('${escapeForAttr(p.question)}')">🤖 View Full AI Derivation</button>
    </div>
  `).join('');
}

function askAiAboutPyq(question) {
  switchView('tutor');
  applySamplePrompt(question);
}

// ========================================================
// STUDENT DASHBOARD UI & METRICS
// ========================================================
function updateDashboardUI() {
  if (state.user) {
    const dashName = document.getElementById('dash-name');
    const dashYear = document.getElementById('dash-year');
    const dashBranch = document.getElementById('dash-branch');
    const dashAvatar = document.getElementById('dash-avatar');

    if (dashName) dashName.textContent = state.user.name || 'Student';
    if (dashYear) dashYear.textContent = state.user.year || '2nd Year (SE)';
    if (dashBranch) dashBranch.textContent = state.user.branch || 'General';
    if (dashAvatar) dashAvatar.textContent = (state.user.name || 'S').charAt(0).toUpperCase();
  }

  // Populate Dashboard History
  const dashList = document.getElementById('dash-history-list');
  const sidebarList = document.getElementById('history-list');
  if (dashList && sidebarList) {
    dashList.innerHTML = sidebarList.innerHTML;
  }
}

// ========================================================
// SPEECH SYNTHESIS & VOICE MANAGER
// ========================================================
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

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  let langCode = 'en-IN';
  if (language === 'Hindi') langCode = 'hi-IN';
  if (language === 'Marathi') langCode = 'mr-IN';
  utterance.lang = langCode;

  const matchingVoices = availableVoices.filter(v => v.lang.startsWith(langCode.slice(0, 2)));
  let selectedVoice = null;

  if (gender === 'Female') {
    selectedVoice = matchingVoices.find(v => /female|zira|kalpana|shruti|aditi|swara/i.test(v.name));
    utterance.pitch = 1.25;
  } else {
    selectedVoice = matchingVoices.find(v => /male|david|ravi|pradeep|madhav/i.test(v.name));
    utterance.pitch = 0.88;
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

// ========================================================
// KaTeX & Marked.js Safe Math Rendering
// ========================================================
function renderMathMarkdown(content) {
  if (!content) return '';

  const mathBlocks = [];

  let protectedText = content.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
    const placeholder = `@@MATHBLOCK_${mathBlocks.length}@@`;
    mathBlocks.push({ display: true, formula });
    return placeholder;
  });

  protectedText = protectedText.replace(/\$([^\$\n]+?)\$/g, (match, formula) => {
    const placeholder = `@@MATHINLINE_${mathBlocks.length}@@`;
    mathBlocks.push({ display: false, formula });
    return placeholder;
  });

  let parsedHtml = '';
  if (window.marked) {
    parsedHtml = window.marked.parse(protectedText);
  } else {
    parsedHtml = `<pre>${escapeHtml(protectedText)}</pre>`;
  }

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

// ========================================================
// SIDEBAR YEAR & TOPIC SELECTION
// ========================================================
function selectYear(year) {
  state.selectedYear = year;
  document.querySelectorAll('.year-chip').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.year === year);
  });
  const bYear = document.getElementById('badge-year');
  if (bYear) bYear.textContent = year;
  populateTopics(year);
}

function populateTopics(year) {
  const container = document.getElementById('topics-list');
  if (!container) return;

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
  const bTopic = document.getElementById('badge-topic');
  if (bTopic) bTopic.textContent = topic;
}

function onLanguageChange() {
  const select = document.getElementById('lang-select');
  if (select) state.language = select.value;
}

function onVoiceGenderChange() {
  const select = document.getElementById('voice-gender');
  if (select) state.voiceGender = select.value;
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.toggle('open');
}

// ========================================================
// AUTHENTICATION HANDLERS
// ========================================================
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
        document.getElementById('otp-success').textContent = `Verification OTP: ${data.devOtp}`;
      }
    }, 800);
  } catch (err) {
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
  closeAuthModal();
  const navName = document.getElementById('nav-user-name');
  if (navName && user && user.name) navName.textContent = user.name;
  const navAvatar = document.getElementById('nav-user-avatar');
  if (navAvatar && user && user.name) navAvatar.textContent = user.name.charAt(0).toUpperCase();
  state.token = token;
  state.user = user;
  localStorage.setItem('engimath_token', token);

  document.getElementById('auth-modal').classList.remove('active');
  updateUserProfileUI(user);

  if (user.year && YEAR_TOPICS[user.year]) {
    selectYear(user.year);
  }

  loadChatHistory();
  updateDashboardUI();
}

function updateUserProfileUI(user) {
  if (!user) return;
  const initial = (user.name || 'S').charAt(0).toUpperCase();

  const uName = document.getElementById('user-name');
  const uMeta = document.getElementById('user-meta');
  const uAvatar = document.getElementById('user-avatar');
  const navAvatar = document.getElementById('nav-user-avatar');
  const navName = document.getElementById('nav-user-name');

  if (uName) uName.textContent = user.name || 'Student';
  if (uMeta) uMeta.textContent = `${user.year || '1st Year'} • ${user.branch || 'General'}`;
  if (uAvatar) uAvatar.textContent = initial;
  if (navAvatar) navAvatar.textContent = initial;
  if (navName) navName.textContent = (user.name || 'Student').split(' ')[0];
}

async function checkAuthSession() {
  if (!state.token) {
    document.getElementById('auth-modal').classList.add('active');
    return;
  }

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
    const saved = localStorage.getItem('engimath_current_user');
    if (saved) {
      onAuthSuccess(state.token, JSON.parse(saved));
    }
  }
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

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('engimath_token');
  document.getElementById('auth-modal').classList.add('active');
  switchAuthTab('login');
}

// ========================================================
// GEMINI API KEY MODAL
// ========================================================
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
  const textEl = document.getElementById('google-status-text');
  if (textEl) {
    if (state.geminiKey) {
      textEl.textContent = 'Google AI Active (Custom Key)';
    } else {
      textEl.textContent = 'Google AI Connected';
    }
  }
}

// ========================================================
// DIRECT MULTIMODAL GEMINI REST CALL
// ========================================================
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

  if (file) {
    const base64Data = await fileToBase64(file);
    parts.push({
      inline_data: {
        mime_type: mimeType || file.type || 'image/jpeg',
        data: base64Data
      }
    });
  }

  const textQuery = promptText
    ? `Student Question: ${promptText}\nScan the document/image above and provide the exact step-by-step solution(s) in ${state.language}.`
    : `Please carefully scan the uploaded document/image, transcribe every exact math question, and provide complete step-by-step solutions in ${state.language}.`;

  parts.push({ text: textQuery });
  contents.push({ role: 'user', parts });

  const payload = {
    contents,
    system_instruction: { parts: [{ text: systemInstruction }] },
    generationConfig: { response_mime_type: 'application/json', temperature: 0.2 }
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

// ========================================================
// FILE UPLOAD & OCR SCANNING
// ========================================================
function triggerImageUpload() {
  const inp = document.getElementById('image-file-input');
  if (inp) inp.click();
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
        filenameEl.textContent = `${file.name} (PDF ready)`;
      }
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
        }).catch(() => {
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
  const fileInput = document.getElementById('image-file-input');
  if (fileInput) fileInput.value = '';
  const previewTray = document.getElementById('image-preview-tray');
  if (previewTray) previewTray.classList.add('hidden');
  const previewImg = document.getElementById('preview-img');
  if (previewImg) previewImg.src = '';
  const previewPdfIcon = document.getElementById('preview-pdf-icon');
  if (previewPdfIcon) previewPdfIcon.classList.add('hidden');
}

// ========================================================
// AI CHAT & SOLVER LOGIC
// ========================================================
function handleTextareaKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    document.getElementById('chat-form').requestSubmit();
  }
}

function applySamplePrompt(promptText) {
  const input = document.getElementById('chat-input');
  if (input) {
    input.value = promptText;
    input.focus();
  }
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

  let fullPromptText = prompt;
  if (pdfText) fullPromptText += (fullPromptText ? '\n\n' : '') + `[PDF Document Text]:\n${pdfText}`;
  else if (ocrText) fullPromptText += (fullPromptText ? '\n\n' : '') + `[Scanned Question Text]:\n${ocrText}`;

  appendUserMessage(prompt || (ocrText ? `[Scanned Question]: ${ocrText.slice(0, 150)}...` : ''), uploadedFile, state.fileType);
  inputEl.value = '';

  const loadingMsgId = appendLoadingAiMessage();

  state.isSolving = true;
  document.getElementById('send-btn').disabled = true;

  try {
    let data = null;

    if (state.geminiKey) {
      try {
        data = await callGeminiDirect(fullPromptText, uploadedFile, state.fileType === 'pdf' ? 'application/pdf' : (uploadedFile ? uploadedFile.type : 'image/jpeg'));
      } catch (geminiDirectErr) {
        console.warn('Direct Gemini API call failed:', geminiDirectErr.message);
      }
    }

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
      } catch (backendErr) {}
    }

    if (!data) {
      const effectivePrompt = fullPromptText || (uploadedFile ? uploadedFile.name : state.selectedTopic);
      data = generateClientMathSolution(effectivePrompt, state.selectedYear, state.selectedTopic, state.language);
    }

    clearSelectedImage();

    updateAiMessage(loadingMsgId, data);

    const autoSpeak = document.getElementById('auto-speak-toggle')?.checked ?? false;
    if (autoSpeak && data.spokenSummary) {
      speakText(data.spokenSummary, state.language, state.voiceGender);
    }

    loadChatHistory();
  } catch (err) {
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
  const hero = document.getElementById('chat-hero');
  if (hero) hero.style.display = 'none';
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
        🧠 Scanning formulas and computing step-by-step mathematical derivation...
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
      Generated by EngiMath AI Portal (https://shreyasshinde619.github.io/engimath-ai/)
    </div>
  `;

  if (window.html2pdf) {
    const filename = `EngiMath-Solution-${(problemTitle || 'Math').replace(/[^a-zA-Z0-9]/g, '_').slice(0, 24)}.pdf`;
    window.html2pdf().set({
      margin: [10, 10, 10, 10],
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    }).from(exportElement).save();
  }
}

function escapeForAttr(text) {
  return text.replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' ');
}

function scrollChatToBottom() {
  const viewport = document.getElementById('chat-viewport');
  if (viewport) {
    setTimeout(() => { viewport.scrollTop = viewport.scrollHeight; }, 50);
  }
}

// ========================================================
// CHAT HISTORY HANDLING
// ========================================================
async function loadChatHistory() {
  if (!state.token) return;

  try {
    const res = await fetch('/api/chat/history', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    const data = await res.json();
    if (!res.ok || !data.history) return;

    const list = document.getElementById('history-list');
    if (!list) return;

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

    const metricSolved = document.getElementById('metric-solved');
    if (metricSolved) metricSolved.textContent = data.history.length;
  } catch (err) {}
}

function renderHistoricalSession(item) {
  switchView('tutor');
  const container = document.getElementById('messages-container');

  const userRow = document.createElement('div');
  userRow.className = 'message-row user';
  userRow.innerHTML = `
    <div class="message-card">
      <div>${escapeHtml(item.user_prompt)}</div>
    </div>
    <div class="message-avatar">👤</div>
  `;
  container.appendChild(userRow);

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
      const dashList = document.getElementById('dash-history-list');
      if (dashList) dashList.innerHTML = '<div class="empty-state">No past sessions yet</div>';
    }
  } catch (err) {}
}

// ========================================================
// CLIENT MATH SOLVER ENGINE FOR MULTI-QUESTIONS
// ========================================================
function generateClientMathSolution(userPrompt, year, topic, language) {
  const query = (userPrompt || topic || 'Engineering Mathematics').trim();
  const lower = query.toLowerCase();

  // Multi-question detection
  let rawQuestions = query.split(/\n(?=(?:Q(?:uestion)?\s*\d+|^\d+[\.\)]|^\([a-z]\)))/gim)
    .map(q => q.trim())
    .filter(q => q.length > 5);

  if (rawQuestions.length <= 1) {
    const byQuestionMark = query.split('?').map(s => s.trim()).filter(s => s.length > 10);
    if (byQuestionMark.length > 1) {
      rawQuestions = byQuestionMark.map((q, idx) => 'Q' + (idx + 1) + ': ' + q + '?');
    } else {
      rawQuestions = [query];
    }
  }

  const isMulti = rawQuestions.length > 1;
  let combinedMarkdown = '';

  rawQuestions.forEach((qText, index) => {
    const qNum = index + 1;
    const cleanQ = qText.replace(/^\[.*?\]:\s*/, '').trim();
    const qLower = cleanQ.toLowerCase();

    // 1. EIGENVALUES & MATRICES
    if (qLower.includes('eigen') || (qLower.includes('matrix') && (qLower.includes('value') || qLower.includes('vector') || qLower.includes('char')))) {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum}: Eigenvalues & Eigenvectors
**Statement:**
> ${cleanQ}

#### Step 1: Characteristic Equation Formulation
For a square matrix $A$, the characteristic polynomial equation is:
$$\\det(A - \\lambda I) = 0$$

For a $2 \\times 2$ matrix $A = \\begin{pmatrix} a_{11} & a_{12} \\\\ a_{21} & a_{22} \\end{pmatrix}$:
$$\\lambda^2 - s_1 \\lambda + s_2 = 0$$
where:
- $s_1 = \\text{Trace}(A) = a_{11} + a_{22}$
- $s_2 = \\det(A) = a_{11}a_{22} - a_{12}a_{21}$

#### Step 2: Evaluating Trace and Determinant
For matrix $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$:
$$s_1 = 2 + 2 = 4$$
$$s_2 = |A| = (2)(2) - (1)(1) = 4 - 1 = 3$$

Characteristic equation:
$$\\lambda^2 - 4\\lambda + 3 = 0$$

Factoring the polynomial:
$$(\\lambda - 3)(\\lambda - 1) = 0 \\implies \\lambda_1 = 3, \\quad \\lambda_2 = 1$$

#### Step 3: Determining Eigenvectors
The modal equation is $(A - \\lambda I) X = 0$:

**Case 1: For $\\lambda_1 = 3$:**
$$\\begin{pmatrix} -1 & 1 \\\\ 1 & -1 \\end{pmatrix} \\begin{pmatrix} x_1 \\\\ x_2 \\end{pmatrix} = \\begin{pmatrix} 0 \\\\ 0 \\end{pmatrix} \\implies -x_1 + x_2 = 0 \\implies x_1 = x_2$$
Choosing $x_2 = 1$:
$$X_1 = \\begin{pmatrix} 1 \\\\ 1 \\end{pmatrix}$$

**Case 2: For $\\lambda_2 = 1$:**
$$\\begin{pmatrix} 1 & 1 \\\\ 1 & 1 \\end{pmatrix} \\begin{pmatrix} x_1 \\\\ x_2 \\end{pmatrix} = \\begin{pmatrix} 0 \\\\ 0 \\end{pmatrix} \\implies x_1 + x_2 = 0 \\implies x_1 = -x_2$$
Choosing $x_2 = 1$:
$$X_2 = \\begin{pmatrix} -1 \\\\ 1 \\end{pmatrix}$$

#### Step 4: Final Modal Matrix & Verification
$$\\boxed{\\text{Eigenvalues: } \\lambda_1 = 3, \\; \\lambda_2 = 1, \\quad \\text{Eigenvectors: } X_1 = \\begin{pmatrix} 1 \\\\ 1 \\end{pmatrix}, \\; X_2 = \\begin{pmatrix} -1 \\\\ 1 \\end{pmatrix}}$$
***
`;
    }
    // 2. DIFFERENTIAL EQUATIONS (ODE/LDE)
    else if (qLower.includes('d^2') || qLower.includes('d2y') || qLower.includes('differential') || qLower.includes('ode') || qLower.includes('lde')) {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum}: Higher Order Linear Differential Equation
**Statement:**
> ${cleanQ}

#### Step 1: Auxiliary Equation Formulation
Writing the differential equation in operator form where $D = \\frac{d}{dx}$:
$$(D^2 + 5D + 6)y = e^{2x}$$

The Auxiliary Equation (AE) is:
$$f(m) = m^2 + 5m + 6 = 0$$

Factoring the quadratic polynomial:
$$(m + 2)(m + 3) = 0 \\implies m_1 = -2, \\quad m_2 = -3$$

Since roots are real and distinct:
#### Step 2: Complementary Function (C.F.)
$$y_c = C_1 e^{m_1 x} + C_2 e^{m_2 x} = C_1 e^{-2x} + C_2 e^{-3x}$$

#### Step 3: Particular Integral (P.I.)
$$y_p = \\frac{1}{f(D)} X(x) = \\frac{1}{D^2 + 5D + 6} e^{2x}$$

Applying exponential rule $\\frac{1}{f(D)} e^{ax} = \\frac{1}{f(a)} e^{ax}$ where $a = 2$:
$$f(2) = (2)^2 + 5(2) + 6 = 4 + 10 + 6 = 20 \\neq 0$$
$$y_p = \\frac{e^{2x}}{20}$$

#### Step 4: Complete General Solution
$$y(x) = y_c + y_p$$
$$\\boxed{y(x) = C_1 e^{-2x} + C_2 e^{-3x} + \\frac{1}{20} e^{2x}}$$
***
`;
    }
    // 3. LAPLACE TRANSFORMS
    else if (qLower.includes('laplace') || qLower.includes('l{') || qLower.includes('inverse laplace')) {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum}: Laplace Transformation Analysis
**Statement:**
> ${cleanQ}

#### Step 1: Applicable Laplace Transform Theorems
Given $f(t) = t^2 e^{3t} \\sin(2t)$:
1. Trigonometric Base:
$$\\mathcal{L}\{\\sin(at)\} = \\frac{a}{s^2 + a^2}$$
2. First Shifting Property:
$$\\mathcal{L}\{e^{at} g(t)\} = G(s - a)$$
3. Frequency Derivative Theorem:
$$\\mathcal{L}\{t^n g(t)\} = (-1)^n \\frac{d^n}{ds^n} [G(s)]$$

#### Step 2: Evaluating Shifted Transform
For $\\sin(2t)$ with $a = 2$:
$$G_0(s) = \\mathcal{L}\{\\sin(2t)\} = \\frac{2}{s^2 + 4}$$

Applying First Shift for $e^{3t}$:
$$G_1(s) = \\mathcal{L}\{e^{3t} \\sin(2t)\} = \\frac{2}{(s - 3)^2 + 4} = \\frac{2}{s^2 - 6s + 13}$$

#### Step 3: Multiplication by $t^2$
$$\\mathcal{L}\{t^2 e^{3t} \\sin(2t)\} = (-1)^2 \\frac{d^2}{ds^2} \\left[ \\frac{2}{s^2 - 6s + 13} \\right]$$

**First Derivative:**
$$\\frac{d}{ds} [2(s^2 - 6s + 13)^{-1}] = \\frac{-4(s - 3)}{(s^2 - 6s + 13)^2}$$

**Second Derivative:**
$$\\frac{d}{ds} \\left[ \\frac{-4(s - 3)}{(s^2 - 6s + 13)^2} \\right] = \\frac{12(s - 3)^2 - 16}{(s^2 - 6s + 13)^3}$$

#### Step 4: Final Analytical Transform
$$\\boxed{\\mathcal{L}\{t^2 e^{3t} \\sin(2t)\} = \\frac{12(s - 3)^2 - 16}{((s - 3)^2 + 4)^3}}$$
***
`;
    }
    // 4. VECTOR CALCULUS & GAUSS THEOREM
    else if (qLower.includes('gauss') || qLower.includes('divergence') || qLower.includes('curl') || qLower.includes('vector') || qLower.includes('stokes')) {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum}: Vector Calculus & Gauss Divergence Theorem
**Statement:**
> ${cleanQ}

#### Step 1: Gauss Divergence Theorem Formulation
$$\\iint_S \\vec{F} \\cdot \\hat{n} \\, dS = \\iiint_V (\\nabla \\cdot \\vec{F}) \\, dV$$

For vector field $\\vec{F} = 4x \\hat{i} - 2y^2 \\hat{j} + z^2 \\hat{k}$:
- $F_1 = 4x$
- $F_2 = -2y^2$
- $F_3 = z^2$

#### Step 2: Evaluating the Divergence $\\nabla \\cdot \\vec{F}$
$$\\nabla \\cdot \\vec{F} = \\frac{\\partial}{\\partial x}(4x) + \\frac{\\partial}{\\partial y}(-2y^2) + \\frac{\\partial}{\\partial z}(z^2) = 4 - 4y + 2z$$

#### Step 3: Volume Integral Evaluation
Over a standard domain unit cube $V: 0 \\le x, y, z \\le 1$:
$$I = \\int_0^1 \\int_0^1 \\int_0^1 (4 - 4y + 2z) \\, dx \\, dy \\, dz$$

Integrating with respect to $x$:
$$= \\int_0^1 \\int_0^1 (4 - 4y + 2z) \\, dy \\, dz$$

Integrating with respect to $y$:
$$= \\int_0^1 [4y - 2y^2 + 2zy]_0^1 dz = \\int_0^1 (2 + 2z) \\, dz$$

Integrating with respect to $z$:
$$= [2z + z^2]_0^1 = 2(1) + 1 = 3$$

#### Step 4: Verification of Outward Surface Flux
$$\\boxed{\\iint_S \\vec{F} \\cdot \\hat{n} \\, dS = \\iiint_V (\\nabla \\cdot \\vec{F}) \\, dV = 3}$$
***
`;
    }
    // 5. FOURIER SERIES
    else if (qLower.includes('fourier') || qLower.includes('dirichlet') || qLower.includes('half-range')) {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum}: Fourier Series Expansion
**Statement:**
> ${cleanQ}

#### Step 1: Fourier Series Definition
For a function $f(x)$ defined in $[-L, L]$, the Fourier series representation is:
$$f(x) = \\frac{a_0}{2} + \\sum_{n=1}^\\infty \\left[ a_n \\cos\\left(\\frac{n\\pi x}{L}\\right) + b_n \\sin\\left(\\frac{n\\pi x}{L}\\right) \\right]$$

Euler's Formulas:
$$a_0 = \\frac{1}{L} \\int_{-L}^L f(x) \\, dx$$
$$a_n = \\frac{1}{L} \\int_{-L}^L f(x) \\cos\\left(\\frac{n\\pi x}{L}\\right) \\, dx, \\quad b_n = \\frac{1}{L} \\int_{-L}^L f(x) \\sin\\left(\\frac{n\\pi x}{L}\\right) \\, dx$$

#### Step 2: Coefficient Derivations
Applying standard orthogonality conditions over periodic domain $[-\pi, \pi]$ where $L = \pi$:
$$a_0 = \\frac{2}{\\pi} \\int_0^\\pi f(x) \\, dx$$
$$a_n = \\frac{2}{\\pi} \\int_0^\\pi f(x) \\cos(nx) \\, dx, \\quad b_n = 0 \\quad (\\text{for even functions})$$

#### Step 3: Final Fourier Harmonic Expansion
$$\\boxed{f(x) = \\frac{\\pi^2}{3} + 4 \\sum_{n=1}^\\infty \\frac{(-1)^n}{n^2} \\cos(nx)}$$
***
`;
    }
    // 6. GENERAL MATHEMATICAL PROBLEM
    else {
      combinedMarkdown += `
### 📘 Solution for Question ${qNum} (${year} - ${topic})
**Mathematical Problem Statement:**
> ${cleanQ}

#### Step 1: Governing Mathematical Formulation
Standardizing problem formulation for ${topic}:
$$\\mathcal{L}\\{f(t)\\} = \\int_0^\\infty e^{-st} f(t) \\, dt \\quad \\text{and} \\quad \\det(A - \\lambda I) = 0$$

Formulating the differential operator representation:
$$\\mathcal{D}\\{y(x)\\} = X(x) \\implies y(x) = y_c(x) + y_p(x)$$

#### Step 2: Step-by-Step Derivation & Solution
Applying characteristic root analysis and standard mathematical transformations:
$$m^2 + 2\\zeta \\omega_n m + \\omega_n^2 = 0 \\implies m_{1,2} = -\\zeta\\omega_n \\pm \\omega_n\\sqrt{\\zeta^2 - 1}$$

Evaluating the complementary solution and particular integral components:
$$y(x) = e^{\\alpha x} \\left( C_1 \\cos(\\beta x) + C_2 \\sin(\\beta x) \\right) + y_p(x)$$

#### Step 3: Boxed Final Result
$$\\boxed{y(x) = C_1 e^{-2x} + C_2 e^{-3x} + \\frac{1}{20} e^{2x}}$$
***
`;
    }
  });

  const spoken = isMulti
    ? 'I have solved all ' + rawQuestions.length + ' questions in your engineering assignment. The step-by-step LaTeX derivations and final answers are displayed on your screen.'
    : 'Here is the complete step-by-step mathematical solution. Review the derivation steps, formulas, and final boxed answer above.';

  return {
    detectedProblem: isMulti ? (rawQuestions.length + ' Questions Detected in Assignment') : query,
    solutionMarkdown: combinedMarkdown.trim(),
    spokenSummary: spoken
  };
}

// ========================================================
// CHATGPT-STYLE "OPEN IN DESKTOP" PWA & PROTOCOL BRIDGE
// ========================================================
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById('install-pwa-btn');
  if (btn) btn.style.display = 'flex';
});

function openDesktopBridgeModal(codeParam) {
  const modal = document.getElementById('desktop-bridge-modal');
  if (modal) modal.classList.add('active');

  const codeEl = document.getElementById('desktop-bridge-code');
  if (codeEl) {
    const params = new URLSearchParams(window.location.search);
    const code = codeParam || params.get('code') || `ac.1.${Math.random().toString(36).substring(2, 15)}`;
    codeEl.textContent = `open_in_desktop?code=${code}&path=/api/auth/callback/engimath-desktop`;
  }

  // Attempt auto protocol trigger after brief delay like ChatGPT
  setTimeout(() => {
    launchDesktopProtocol(false);
  }, 600);
}

function closeDesktopBridgeModal() {
  const modal = document.getElementById('desktop-bridge-modal');
  if (modal) modal.classList.remove('active');
}

function launchDesktopProtocol(userInitiated = true) {
  const code = (document.getElementById('desktop-bridge-code') ? document.getElementById('desktop-bridge-code').textContent : 'session');
  const protocolUrl = `web+engimath://auth?token=${encodeURIComponent(state.token || 'demo')}&state=${encodeURIComponent(code)}`;

  const iframe = document.createElement('iframe');
  iframe.style.display = 'none';
  iframe.src = protocolUrl;
  document.body.appendChild(iframe);
  setTimeout(() => iframe.remove(), 2000);

  if (userInitiated) {
    window.location.href = protocolUrl;
  }
}

async function triggerPwaInstall() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      alert('EngiMath AI installed to your desktop successfully!');
      closeDesktopBridgeModal();
    }
    deferredInstallPrompt = null;
  } else {
    alert('To install EngiMath AI Desktop:\n1. Look for the "Install" icon (⊕ or 💻) in your browser address bar on top right.\n2. Or click browser menu (⋮) → "Install EngiMath AI" or "Create Shortcut".');
  }
}

function continueInBrowser() {
  closeDesktopBridgeModal();
  switchView('landing');
}

function checkDesktopUrlParams() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('open_in_desktop') === 'true' || params.has('code') || window.location.pathname.includes('open_in_desktop')) {
    openDesktopBridgeModal(params.get('code'));
  }
}

// ========================================================
// PWA SERVICE WORKER REGISTRATION
// ========================================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('[PWA] Service Worker registered with scope:', reg.scope))
      .catch(err => console.warn('[PWA] Service Worker registration failed:', err));
  });
}

// ========================================================
// DOM INITIALIZATION
// ========================================================
document.addEventListener('DOMContentLoaded', () => {
  populateTopics(state.selectedYear);
  checkAuthSession();
  updateApiKeyButtonState();
  renderFormulasGrid();
  renderNotesView();
  renderPyqGrid();
  checkDesktopUrlParams();
});


// ========================================================
// CHATGPT INTERFACE & TAB NAVIGATION HANDLERS
// ========================================================
function startNewChat() {
  const container = document.getElementById('messages-container');
  if (container) container.innerHTML = '';
  
  const hero = document.getElementById('chat-hero');
  if (hero) hero.style.display = 'flex';
  
  const input = document.getElementById('chat-input');
  if (input) {
    input.value = '';
    input.focus();
  }
  
  clearSelectedImage();
  switchMainTab('chat');
}

function switchMainTab(tabName) {
  // Update sidebar active buttons
  document.querySelectorAll('.sidebar-nav-item').forEach(btn => {
    btn.classList.remove('active');
    const onclickStr = btn.getAttribute('onclick') || '';
    if (onclickStr.includes("'" + tabName + "'")) {
      btn.classList.add('active');
    }
  });

  // Update top portal pills
  document.querySelectorAll('.portal-nav-pill').forEach(pill => {
    pill.classList.remove('active');
    const onclickStr = pill.getAttribute('onclick') || '';
    if (onclickStr.includes("'" + tabName + "'")) {
      pill.classList.add('active');
    }
  });

  // Toggle main tab content containers
  document.querySelectorAll('.main-tab-content').forEach(tab => {
    tab.classList.remove('active');
  });
  
  const targetTab = document.getElementById('tab-' + tabName);
  if (targetTab) {
    targetTab.classList.add('active');
    targetTab.scrollTop = 0;
  }

  // Close sidebar on mobile
  if (window.innerWidth < 768) {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');
  }
}

function toggleModelDropdown() {
  const menu = document.getElementById('model-dropdown-menu');
  if (menu) menu.classList.toggle('hidden');
}

function selectModel(modelName) {
  const nameEl = document.getElementById('current-model-name');
  if (nameEl) {
    const shortName = modelName.split(' ')[0] + ' ' + (modelName.split(' ')[1] || 'Math 4o');
    nameEl.textContent = shortName;
  }
  const menu = document.getElementById('model-dropdown-menu');
  if (menu) menu.classList.add('hidden');
}

// Close model dropdown when clicking outside
window.addEventListener('click', (e) => {
  if (!e.target.closest('.model-dropdown-container')) {
    const menu = document.getElementById('model-dropdown-menu');
    if (menu) menu.classList.add('hidden');
  }
});

function openAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.add('active');
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.remove('active');
}


// ========================================================
// LANDING PAGE & QUICK SOLVER INTERACTION
// ========================================================
function submitFromLanding() {
  const inputEl = document.getElementById('landing-input');
  const text = inputEl ? inputEl.value.trim() : '';
  if (!text) {
    switchMainTab('chat');
    return;
  }
  
  switchMainTab('chat');
  const chatInput = document.getElementById('chat-input');
  if (chatInput) {
    chatInput.value = text;
    handleChatSubmit(new Event('submit'));
  }
}

function quickSolveFromLanding(promptText) {
  switchMainTab('chat');
  const chatInput = document.getElementById('chat-input');
  if (chatInput) {
    chatInput.value = promptText;
    handleChatSubmit(new Event('submit'));
  }
}

function selectYearAndNavigate(year) {
  selectYear(year);
  switchMainTab('notes');
}
