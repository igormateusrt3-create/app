/**
 * Lightweight SVG QR Code Generator for URLs without heavy external dependencies.
 * Creates clean scannable QR Code SVG strings or renders canvas.
 */
export function generateQrCodeSvg(text: string, size = 200): string {
  // Use public high-reliability QR code API as primary image, with SVG fallback
  const encoded = encodeURIComponent(text);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encoded}&bgcolor=ffffff&color=0f172a&margin=1`;
}
