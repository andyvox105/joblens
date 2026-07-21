// Rate limiter in-memory theo cửa sổ trượt — đủ dùng cho app cá nhân.
// Lưu ý: state nằm trong process nên trên serverless (Vercel) mỗi instance
// đếm riêng; vẫn chặn được brute-force tốc độ cao vì các request liên tiếp
// thường rơi vào cùng một instance ấm.

type Entry = { count: number; windowStart: number };

const buckets = new Map<string, Entry>();
const MAX_BUCKETS = 10_000; // tránh phình bộ nhớ nếu bị spray key

export function checkRateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number }
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || now - entry.windowStart >= windowMs) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [k, v] of buckets) {
        if (now - v.windowStart >= windowMs) buckets.delete(k);
      }
    }
    buckets.set(key, { count: 1, windowStart: now });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  entry.count++;
  if (entry.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.windowStart + windowMs - now) / 1000),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}
