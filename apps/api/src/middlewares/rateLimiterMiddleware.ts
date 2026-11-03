import rateLimit from "express-rate-limit";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message:
      "Terlalu banyak permintaan dari IP ini. Silakan coba lagi setelah 15 menit.",
  },
});

export const strictAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message:
      "Batas percobaan terlampaui, silakan coba lagi beberapa saat lagi.",
  },
});
