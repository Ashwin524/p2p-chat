// ========== DOM ELEMENTS ==========
const roomsList = document.getElementById('roomsList');
const newRoomModal = document.getElementById('newRoomModal');
const newRoomForm = document.getElementById('newRoomForm');

// ========== STATE ==========
let currentUserId = null;
let currentToken = null;
let rooms = [];

// ========== UTILITY FUNCTIONS ==========

function showCopyFeedback(message) {
  const feedback = document.createElement('div');
  feedback.className = 'copy-feedback';
  feedback.textContent = message;
  document.body.appendChild(feedback);
  
  setTimeout(() => feedback.remove(), 3000);
}

function checkAuth() {
  const token = localStorage.getItem('auth_token');
  const userId = localStorage.getItem('user_id');
  
  if (!token || !userId) {
    window.location.href = '/';
    return false;
  }
  
  currentToken = token;
  currentUserId = userId;
  return true;
}

function logout() {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('user_id');
  localStorage.removeItem('user_email');
  window.location.href = '/';
}

// ========== ROOM MANAGEMENT ==========

async function loadRooms() {
  try {
    const response = await fetch('/api/rooms', {
      headers: { 'Authorization': `Bearer ${currentToken}` },
    });

    if (!response.ok) {
      throw new Error('Failed to load rooms');
    }

    const data = await response.json();
    rooms = data.rooms;
    renderRooms();
  } catch (err) {
    console.error('Error loading rooms:', err);
    roomsList.innerHTML = '<p style="color: white; text-align: center;">Failed to load rooms</p>';
  }
}

function renderRooms() {
  if (rooms.length === 0) {
    roomsList.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: white;">
        <p style="font-size: 1.25rem; margin-bottom: 1rem;">No rooms yet</p>
        <p style="color: #9ca3af; margin-bottom: 1.5rem;">Create a room to start chatting</p>
        <button class="btn btn-primary" onclick="openNewRoomModal()" style="width: auto; padding: 0.75rem 2rem;">Create Your First Room</button>
      </div>
    `;
    return;
  }

  roomsList.innerHTML = rooms.map(room => `
    <div class="room-card">
      <div class="room-info">
        <div class="room-label">${escapeHtml(room.label)}</div>
        <div class="room-token">/r/${room.token}</div>
        <div class="room-status status-${room.status}">
          <span class="room-status-indicator"></span>
          <span>
            ${room.status === 'empty' ? 'Empty' : 
              room.status === 'waiting' ? 'Waiting' : 
              room.status === 'live' ? 'Live' : 'Cleared'}
          </span>
        </div>
      </div>
      <div class="room-actions">
        <button class="btn btn-primary" onclick="copyRoomLink('${room.token}')">Copy Link</button>
        <button class="btn btn-secondary" onclick="openRoom('${room.token}')">Open</button>
        <button class="btn btn-danger" onclick="deleteRoom(${room.id})">Delete</button>
      </div>
    </div>
  `).join('');
}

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

function copyRoomLink(token) {
  const url = `${window.location.origin}/r/${token}`;
  navigator.clipboard.writeText(url).then(() => {
    showCopyFeedback('Room link copied to clipboard!');
  }).catch(() => {
    showCopyFeedback('Failed to copy link');
  });
}

function openRoom(token) {
  window.location.href = `/r/${token}`;
}

async function deleteRoom(roomId) {
  if (!confirm('Are you sure you want to delete this room?')) {
    return;
  }

  try {
    const response = await fetch(`/api/rooms/${roomId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${currentToken}` },
    });

    if (response.ok) {
      loadRooms();
      showCopyFeedback('Room deleted');
    } else {
      showCopyFeedback('Failed to delete room');
    }
  } catch (err) {
    console.error('Error deleting room:', err);
    showCopyFeedback('An error occurred');
  }
}

// ========== MODAL FUNCTIONS ==========

function openNewRoomModal() {
  newRoomModal.classList.add('active');
}

function closeNewRoomModal() {
  newRoomModal.classList.remove('active');
  newRoomForm.reset();
}

async function createNewRoom(e) {
  e.preventDefault();
  
  const label = document.getElementById('roomLabel').value.trim();
  
  if (!label) {
    showCopyFeedback('Please enter a room name');
    return;
  }

  try {
    const response = await fetch('/api/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`,
      },
      body: JSON.stringify({ label }),
    });

    if (response.ok) {
      closeNewRoomModal();
      loadRooms();
      showCopyFeedback('Room created! You can now share the link.');
    } else {
      showCopyFeedback('Failed to create room');
    }
  } catch (err) {
    console.error('Error creating room:', err);
    showCopyFeedback('An error occurred');
  }
}

// ========== EVENT LISTENERS ==========
newRoomForm.addEventListener('submit', createNewRoom);

// Close modal on outside click
newRoomModal.addEventListener('click', (e) => {
  if (e.target === newRoomModal) {
    closeNewRoomModal();
  }
});

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
  if (checkAuth()) {
    loadRooms();
    // Refresh rooms every 5 seconds
    setInterval(loadRooms, 5000);
  }
});
