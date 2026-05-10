import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { userQueries } from './db.js';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-key-change-in-production';
const JWT_EXPIRY = '7d';

// Hash password
export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

// Compare password
export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

// Create JWT token
export function createToken(userId, email) {
  return jwt.sign(
    { userId, email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
}

// Verify JWT token
export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

// Register new user
export async function registerUser(email, password) {
  return new Promise((resolve) => {
    console.log('[Auth] Registering user:', email);
    
    // Check if email exists
    userQueries.findByEmail(email, async (err, user) => {
      if (err) {
        console.error('[Auth] Database error checking email:', err.message);
        resolve({ success: false, error: 'Database error' });
        return;
      }

      if (user) {
        console.log('[Auth] Email already registered:', email);
        resolve({ success: false, error: 'Email already registered' });
        return;
      }

      try {
        const hashedPassword = await hashPassword(password);
        console.log('[Auth] Password hashed, inserting user...');
        
        userQueries.create(email, hashedPassword, (err, userId) => {
          if (err) {
            console.error('[Auth] Error creating user:', err.message);
            resolve({ success: false, error: 'Registration failed: ' + err.message });
          } else {
            console.log('[Auth] ✅ User registered successfully, ID:', userId);
            const token = createToken(userId, email);
            resolve({
              success: true,
              userId: userId,
              token: token,
            });
          }
        });
      } catch (err) {
        console.error('[Auth] Password hashing error:', err.message);
        resolve({ success: false, error: 'Registration failed' });
      }
    });
  });
}

// Login user
export async function loginUser(email, password) {
  return new Promise((resolve) => {
    console.log('[Auth] Login attempt:', email);
    
    userQueries.findByEmail(email, async (err, user) => {
      if (err) {
        console.error('[Auth] Database error finding user:', err.message);
        resolve({ success: false, error: 'Database error' });
        return;
      }

      if (!user) {
        console.log('[Auth] User not found:', email);
        resolve({ success: false, error: 'User not found' });
        return;
      }

      try {
        const validPassword = await comparePassword(password, user.password);

        if (!validPassword) {
          console.log('[Auth] Invalid password for:', email);
          resolve({ success: false, error: 'Invalid password' });
          return;
        }

        console.log('[Auth] ✅ Login successful:', email);
        const token = createToken(user.id, user.email);
        resolve({
          success: true,
          userId: user.id,
          email: user.email,
          token: token,
        });
      } catch (err) {
        console.error('[Auth] Password comparison error:', err.message);
        resolve({ success: false, error: 'Login failed' });
      }
    });
  });
}

// Get user from token
export function getUserFromToken(token) {
  const decoded = verifyToken(token);
  if (!decoded) {
    console.log('[Auth] Invalid or expired token');
    return null;
  }

  return new Promise((resolve) => {
    userQueries.findById(decoded.userId, (err, user) => {
      if (err) {
        console.error('[Auth] Error finding user by ID:', err.message);
        resolve(null);
      } else {
        resolve(user || null);
      }
    });
  });
}
