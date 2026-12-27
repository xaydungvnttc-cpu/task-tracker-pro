const vi = (n: number, digits = 0) => n.toLocaleString("vi-VN", { maximumFractionDigits: digits });

/** 12.500.000 đ */
export const formatMoney = (n: number) => `${vi(n)} đ`;
/** Gọn cho ô số và biểu đồ: 59,3 tr · 185 tỷ */
export const shortMoney = (n: number) => (Math.abs(n) >= 1e9 ? `${vi(n / 1e9, 1)} tỷ` : Math.abs(n) >= 1e6 ? `${vi(n / 1e6, 1)} tr` : vi(n));
export const formatHours = (n: number) => vi(n, 1);
