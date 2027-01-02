// Bộ sinh số ngẫu nhiên có seed (PRNG) để kết quả mô phỏng & rút thẻ có thể tái lập khi demo OBS

export function hashSeed(input) {
  const str = String(input ?? 'statlens-2026');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Quy đổi trọng số hợp lệ: số hữu hạn >= 0, còn lại mặc định 1
function normalizedWeight(item) {
  const value = Number(item?.weight);
  return Number.isFinite(value) ? Math.max(0, value) : 1;
}

// Chọn phần tử ngẫu nhiên theo trọng số weight (không hoàn lại)
export function pickWeightedUnique(pool, count, rng = Math.random) {
  const remaining = [...pool];
  const picked = [];
  const limit = Math.min(count, remaining.length);

  for (let k = 0; k < limit; k++) {
    const totalWeight = remaining.reduce((sum, item) => sum + normalizedWeight(item), 0);
    if (totalWeight <= 0) break;
    let r = rng() * totalWeight;
    let chosenIdx = -1;
    for (let i = 0; i < remaining.length; i++) {
      r -= normalizedWeight(remaining[i]);
      if (r < 0) {
        chosenIdx = i;
        break;
      }
    }
    // Dự phòng khi rng() trả về đúng 1 hoặc sai số dấu phẩy động: chọn phần tử có trọng số dương cuối cùng
    if (chosenIdx === -1) {
      for (let i = remaining.length - 1; i >= 0; i--) {
        if (normalizedWeight(remaining[i]) > 0) {
          chosenIdx = i;
          break;
        }
      }
    }
    if (chosenIdx === -1) break;
    picked.push(remaining[chosenIdx]);
    remaining.splice(chosenIdx, 1);
  }
  return picked;
}
