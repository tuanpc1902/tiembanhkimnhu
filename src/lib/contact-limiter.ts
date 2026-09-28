import { createRateLimiter } from '@/lib/auth/rate-limit';

/** Contact form: at most 5 messages per address per hour (in memory, resets on restart). */
export const contactLimiter = createRateLimiter({ max: 5, windowMs: 60 * 60 * 1000 });
