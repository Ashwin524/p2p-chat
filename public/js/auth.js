// ========== AUTH STATE ==========
let isLoginMode = true;

// ========== DOM ELEMENTS ==========
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginSubmit = document.getElementById('loginSubmit');
const registerSubmit = document.getElementById('registerSubmit');
const loginError = document.getElementById('loginError');
const registerError = document.getElementById('registerError');

// ========== FUNCTIONS ==========

function toggleForm() {
  isLoginMode = !isLoginMode;
  
  if (isLoginMode) {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    loginError.classList.add('hidden');
  } else {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    registerError.classList.add('hidden');
  }
}

function showLoginError(message) {
  loginError.textContent = message;
  loginError.classList.remove('hidden');
  setTimeout(() => {
    loginError.classList.add('hidden');
  }, 5000);
}

function showRegisterError(message) {
  registerError.textContent = message;
  registerError.classList.remove('hidden');
  setTimeout(() => {
    registerError.classList.add('hidden');
  }, 5000);
}

async function handleLogin(e) {
  e.preventDefault();
  
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  
  if (!email || !password) {
    showLoginError('Please fill in all fields');
    return;
  }

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (data.success) {
      // Store token
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('user_id', data.userId);
      localStorage.setItem('user_email', data.email);
      
      // Redirect to dashboard
      window.location.href = '/dashboard';
    } else {
      showLoginError(data.error || 'Login failed');
    }
  } catch (err) {
    showLoginError('An error occurred. Please try again.');
    console.error(err);
  }
}

async function handleRegister(e) {
  e.preventDefault();
  
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;
  const confirmPassword = document.getElementById('registerPasswordConfirm').value;
  
  if (!email || !password || !confirmPassword) {
    showRegisterError('Please fill in all fields');
    return;
  }

  if (password !== confirmPassword) {
    showRegisterError('Passwords do not match');
    return;
  }

  if (password.length < 6) {
    showRegisterError('Password must be at least 6 characters');
    return;
  }

  try {
    const response = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (data.success) {
      // Store token
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('user_id', data.userId);
      localStorage.setItem('user_email', email);
      
      // Redirect to dashboard
      window.location.href = '/dashboard';
    } else {
      showRegisterError(data.error || 'Registration failed');
    }
  } catch (err) {
    showRegisterError('An error occurred. Please try again.');
    console.error(err);
  }
}

// ========== EVENT LISTENERS ==========
loginSubmit.addEventListener('submit', handleLogin);
registerSubmit.addEventListener('submit', handleRegister);

// ========== CHECK IF ALREADY LOGGED IN ==========
function checkAuth() {
  const token = localStorage.getItem('auth_token');
  if (token) {
    window.location.href = '/dashboard';
  }
}

// Run on page load
document.addEventListener('DOMContentLoaded', checkAuth);
