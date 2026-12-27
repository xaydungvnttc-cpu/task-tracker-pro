/** Bỏ dấu, chữ thường để tìm kiếm: "Đổ bê tông" → "do be tong" */
export const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
