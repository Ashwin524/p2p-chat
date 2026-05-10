// ========== GLOBAL STATE ==========
let socket = null;
let currentToken = null;
let currentUserId = null;
let userSide = null; // 'A' or 'B'
let isConnected = false;

// ========== DOM ELEMENTS ==========
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const statusBadge = document.getElementById('statusBadge');
const statusText = document.getElementById('statusText');

// ========== INITIALIZATION ==========

function checkAuth() {
  const token = localStorage.getItem('auth_token');
  let userId = localStorage.getItem('user_id');
  
  // Allow guests without login - generate guest ID if needed
  if (!userId) {
    userId = 'guest_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('user_id', userId);
  }
  
  currentToken = token; // Can be null for guests
  currentUserId = userId; // Can be guest ID
  
  return true; // Always allow access
}

function extractRoomToken() {
  const match = window.location.pathname.match(/\/r\/([a-z0-9]+)/i);
  return match ? match[1] : null;
}

function initializeSocket() {
  currentToken = extractRoomToken();
  
  if (!currentToken) {
    messagesContainer.innerHTML = '<p class="system-message">Invalid room</p>';
    return;
  }

  socket = io();

  socket.on('connect', () => {
    console.log('[Socket] Connected, joining room:', currentToken);
    isConnected = true;
    
    // Join the room
    socket.emit('join_room', {
      token: currentToken,
      userId: currentUserId,
    });

    // Start heartbeat to keep connection alive
    startHeartbeat();
  });

  socket.on('disconnect', () => {
    console.log('[Socket] Disconnected');
    isConnected = false;
  });

  socket.on('load_messages', (data) => {
    console.log('[Socket] Loading existing messages:', data.messages.length);
    const messages = data.messages || [];
    messagesContainer.innerHTML = '';
    messages.forEach(msg => displayMessage(msg));
    scrollToBottom();
  });

  socket.on('message', (data) => {
    console.log('[Socket] New message from', data.sender, ':', data.text);
    displayMessage({
      sender: data.sender,
      text: data.text,
      time: data.time,
    });
    scrollToBottom();
  });

  socket.on('user_joined', (data) => {
    console.log('[Socket] User event:', data.message);
    showSystemMessage(data.message);
  });

  socket.on('user_left', (data) => {
    console.log('[Socket] User left:', data.message);
    showSystemMessage(data.message);
  });

  socket.on('room_status', (data) => {
    console.log('[Socket] Room status:', data.status);
    updateRoomStatus(data.status);
  });

  socket.on('session_ended', (data) => {
    console.log('[Socket] Session ended:', data.message);
    showSystemMessage('🔴 ' + data.message);
    messageInput.disabled = true;
    messageInput.placeholder = 'Chat has ended';
    setTimeout(() => {
      showSystemMessage('The chat messages have been cleared.');
    }, 500);
  });

  socket.on('user_disconnected', (data) => {
    console.log('[Socket] User disconnected:', data.message);
    showSystemMessage('⚠️ ' + data.message);
    updateRoomStatus('empty');
  });

  socket.on('error', (data) => {
    console.error('[Socket] Error:', data.message);
    messagesContainer.innerHTML = `<p class="system-message">${data.message}</p>`;
  });
}

// ========== MESSAGE HANDLING ==========

function displayMessage(msg) {
  const messageDiv = document.createElement('div');
  const isOwn = msg.sender === 'A' || msg.sender === 'B' 
    ? (userSide === msg.sender) 
    : false;

  messageDiv.className = `message ${isOwn ? 'own' : 'other'}`;
  messageDiv.innerHTML = `
    <div class="message-content">${escapeHtml(msg.text)}</div>
    <div class="message-meta">${msg.time || new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}</div>
  `;

  messagesContainer.appendChild(messageDiv);
}

function showSystemMessage(text) {
  const systemDiv = document.createElement('div');
  systemDiv.className = 'system-message';
  systemDiv.textContent = text;
  messagesContainer.appendChild(systemDiv);
}

function sendMessage() {
  const text = messageInput.value.trim();
  
  if (!text || !isConnected) {
    return;
  }

  socket.emit('send_message', { text });
  messageInput.value = '';
  messageInput.focus();
}

function handleKeyPress(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

// ========== ROOM STATUS ==========

function updateRoomStatus(status) {
  statusBadge.className = `chat-status status-${status}`;
  
  const statusLabels = {
    'empty': '⚪ Empty',
    'waiting': '🟡 Waiting',
    'live': '🟢 Both online',
    'cleared': '🔴 Cleared',
  };
  
  statusText.textContent = statusLabels[status] || 'Unknown';
}

// ========== UTILITY FUNCTIONS ==========

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function startHeartbeat() {
  // Send heartbeat every 30 seconds
  setInterval(() => {
    if (isConnected) {
      socket.emit('heartbeat');
    }
  }, 30 * 1000);
}

function goBackToDashboard() {
  // Signal that we're leaving
  if (socket && isConnected) {
    socket.emit('leaving');
  }
  
  // Small delay to allow server to process
  setTimeout(() => {
    window.location.href = '/dashboard';
  }, 100);
}

// ========== UNLOAD HANDLER ==========

window.addEventListener('beforeunload', (e) => {
  if (socket && isConnected) {
    socket.emit('leaving');
  }
});

// ========== INITIALIZATION ==========

document.addEventListener('DOMContentLoaded', () => {
  // Allow both logged-in users and guests
  checkAuth(); // Initialize user ID
  initializeSocket();
  messageInput.focus();
});
