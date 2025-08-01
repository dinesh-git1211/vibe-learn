// Input validation and sanitization utilities
export const sanitizeInput = (input: string): string => {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential XSS characters
    .substring(0, 100); // Limit length
};

export const validateSessionName = (name: string): { isValid: boolean; error?: string } => {
  const sanitized = sanitizeInput(name);
  
  if (!sanitized || sanitized.length < 2) {
    return { isValid: false, error: 'Session name must be at least 2 characters long' };
  }
  
  if (sanitized.length > 50) {
    return { isValid: false, error: 'Session name must be less than 50 characters' };
  }
  
  if (!/^[a-zA-Z0-9\s\-_]+$/.test(sanitized)) {
    return { isValid: false, error: 'Session name can only contain letters, numbers, spaces, hyphens, and underscores' };
  }
  
  return { isValid: true };
};

export const validateStudentName = (name: string): { isValid: boolean; error?: string } => {
  const sanitized = sanitizeInput(name);
  
  if (!sanitized || sanitized.length < 1) {
    return { isValid: false, error: 'Student name is required' };
  }
  
  if (sanitized.length > 30) {
    return { isValid: false, error: 'Student name must be less than 30 characters' };
  }
  
  if (!/^[a-zA-Z\s\-']+$/.test(sanitized)) {
    return { isValid: false, error: 'Student name can only contain letters, spaces, hyphens, and apostrophes' };
  }
  
  return { isValid: true };
};

export const validateEmail = (email: string): { isValid: boolean; error?: string } => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  if (!email || !emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address' };
  }
  
  return { isValid: true };
};

export const validatePassword = (password: string): { isValid: boolean; error?: string } => {
  if (!password || password.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters long' };
  }
  
  if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
    return { isValid: false, error: 'Password must contain at least one lowercase letter, one uppercase letter, and one number' };
  }
  
  return { isValid: true };
};