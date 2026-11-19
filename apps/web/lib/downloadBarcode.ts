const L_CODES = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];
const G_CODES = [
  "0100111",
  "0110011",
  "0011011",
  "0100001",
  "0011101",
  "0111001",
  "0000101",
  "0010001",
  "0001001",
  "0010111",
];
const R_CODES = [
  "1110010",
  "1100110",
  "1101100",
  "1000010",
  "1011100",
  "1001110",
  "1010000",
  "1000100",
  "1001000",
  "1110100",
];
const PARITY_MAP = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

function encodeEan13(code: string): string {
  const digits = code.replace(/\D/g, "").padEnd(13, "0").slice(0, 13);
  const first = Number(digits[0]);
  const parity = PARITY_MAP[first];

  let bits = "101";
  for (let i = 1; i <= 6; i++) {
    const d = Number(digits[i]);
    bits += parity[i - 1] === "L" ? L_CODES[d] : G_CODES[d];
  }
  bits += "01010";
  for (let i = 7; i <= 12; i++) {
    const d = Number(digits[i]);
    bits += R_CODES[d];
  }
  bits += "101";
  return bits;
}

export function downloadProductBarcodePng(params: {
  productName: string;
  sku: string;
  barcode: string;
}) {
  const { productName, sku, barcode } = params;
  const cleanCode = barcode.replace(/\D/g, "");
  const bits = encodeEan13(cleanCode);

  const scale = 3;
  const paddingX = 36;
  const topLabelHeight = 46;
  const barHeight = 110;
  const bottomTextHeight = 36;
  const width = bits.length * scale + paddingX * 2;
  const height = topLabelHeight + barHeight + bottomTextHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#111827";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(productName.slice(0, 32), width / 2, 22);

  ctx.fillStyle = "#6b7280";
  ctx.font = "11px monospace";
  ctx.fillText(`SKU: ${sku}`, width / 2, 38);

  ctx.fillStyle = "#000000";
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") {
      const isGuard = i < 3 || (i >= 45 && i < 50) || i >= bits.length - 3;
      ctx.fillRect(
        paddingX + i * scale,
        topLabelHeight,
        scale,
        isGuard ? barHeight + 10 : barHeight,
      );
    }
  }

  ctx.fillStyle = "#111827";
  ctx.font = "bold 15px monospace";
  ctx.fillText(cleanCode, width / 2, topLabelHeight + barHeight + 26);

  const link = document.createElement("a");
  link.download = `barcode-${sku}-${cleanCode}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
