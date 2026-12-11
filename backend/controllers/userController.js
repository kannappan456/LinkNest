import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Shapes a user document into the standard public response object.
 * Password hash is NEVER included.
 */
function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

/**
 * GET /api/users/profile
 * Returns the authenticated user's profile data.
 */
export const getProfile = asyncHandler(async (req, res) => {
  // req.user is already attached by authMiddleware (without password)
  res.status(200).json({
    success: true,
    user: formatUser(req.user),
  });
});

/**
 * PUT /api/users/profile
 * Updates name and/or email for the authenticated user.
 *
 * Body: { name?, email? }
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  // Load full document (without password) to mutate and save
  const user = await User.findById(req.user._id);
  if (!user) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  // ── Name update ──────────────────────────────────────────────────
  if (name !== undefined) {
    const trimmedName = String(name).trim();
    if (trimmedName.length < 2) {
      const err = new Error('Name must be at least 2 characters.');
      err.statusCode = 400;
      throw err;
    }
    if (trimmedName.length > 60) {
      const err = new Error('Name cannot exceed 60 characters.');
      err.statusCode = 400;
      throw err;
    }
    user.name = trimmedName;
  }

  // ── Email update ─────────────────────────────────────────────────
  if (email !== undefined) {
    const trimmedEmail = String(email).trim().toLowerCase();
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(trimmedEmail)) {
      const err = new Error('Please provide a valid email address.');
      err.statusCode = 400;
      throw err;
    }

    // Check uniqueness against OTHER users only
    if (trimmedEmail !== user.email) {
      const existing = await User.findOne({ email: trimmedEmail });
      if (existing) {
        const err = new Error('An account with that email address already exists.');
        err.statusCode = 400;
        throw err;
      }
      user.email = trimmedEmail;
    }
  }

  // isModified('password') is false → pre-save hook will NOT re-hash
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: formatUser(user),
  });
});

/**
 * PUT /api/users/change-password
 * Changes the authenticated user's password after verifying the current one.
 *
 * Body: { currentPassword, newPassword, confirmPassword }
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;

  if (!currentPassword || !newPassword || !confirmPassword) {
    const err = new Error('Please provide currentPassword, newPassword, and confirmPassword.');
    err.statusCode = 400;
    throw err;
  }

  if (newPassword.length < 8) {
    const err = new Error('New password must be at least 8 characters long.');
    err.statusCode = 400;
    throw err;
  }

  if (newPassword !== confirmPassword) {
    const err = new Error('New password and confirmation do not match.');
    err.statusCode = 400;
    throw err;
  }

  // Reload with password hash so we can verify it
  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }

  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    const err = new Error('Current password is incorrect.');
    err.statusCode = 401;
    throw err;
  }

  // Assign plain-text; the pre-save hook hashes it via bcryptjs
  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password changed successfully.',
  });
});
