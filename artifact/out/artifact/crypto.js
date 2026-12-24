// Thay node:crypto khi luật chơi chạy trong trình duyệt (importmap trỏ node:crypto vào đây).
export function randomInt(min, max) {
  if (max === undefined) [min, max] = [0, min];
  return min + Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * (max - min));
}
export const randomUUID = () => crypto.randomUUID();
