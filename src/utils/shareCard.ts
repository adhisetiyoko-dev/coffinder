import type { CoffeeLog, ShareRatio, ShareTemplate } from '../types/coffee';
import { formatDateId, formatRupiah } from './stats';

export interface ShareCardRenderOptions {
  log: CoffeeLog;
  template: ShareTemplate;
  ratio: ShareRatio;
  showPrice: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Tambahkan sisa kata ke baris terakhir dan potong rapi jika perlu
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (ctx.measureText(`${clipped}...`).width > maxWidth && clipped.length > 1) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(clipped.length < rest.length ? `${clipped.trim()}...` : rest);
        return lines;
      }
    }
  }

  lines.push(current);
  return lines.slice(0, maxLines);
}

async function loadPhoto(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function drawFallbackCoffeeBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#2B1D16');
  grad.addColorStop(0.55, '#1D1410');
  grad.addColorStop(1, '#120C09');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Aksen cincin cangkir kopi geometris halus
  ctx.save();
  ctx.strokeStyle = 'rgba(227, 178, 128, 0.09)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.24, w * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(227, 178, 128, 0.05)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.24, w * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w * 0.2, h * 0.76, w * 0.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const scale = Math.max(w / imgW, h / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const offsetX = (w - drawW) / 2;
  const offsetY = (h - drawH) / 2;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  rating: number,
  x: number,
  y: number,
  size: number,
  filledColor: string,
  emptyColor: string
) {
  ctx.save();
  ctx.font = `700 ${size}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'top';
  let cursorX = x;
  for (let i = 1; i <= 5; i += 1) {
    ctx.fillStyle = i <= rating ? filledColor : emptyColor;
    ctx.fillText('★', cursorX, y);
    cursorX += size * 1.05;
  }
  ctx.restore();
}

export async function renderShareCardCanvas(
  canvas: HTMLCanvasElement,
  options: ShareCardRenderOptions
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 1080;
  const height = options.ratio === '9:16' ? 1920 : 1080;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { log, template, ratio, showPrice } = options;
  const isTall = ratio === '9:16';

  // 1. Latar foto atau gradien espresso (tanpa koordinat!)
  if (log.photoDataUrl) {
    const img = await loadPhoto(log.photoDataUrl);
    if (img) {
      drawCoverImage(ctx, img, width, height);
    } else {
      drawFallbackCoffeeBackdrop(ctx, width, height);
    }
  } else {
    drawFallbackCoffeeBackdrop(ctx, width, height);
  }

  const dateText = formatDateId(log.date);
  const priceText = showPrice ? formatRupiah(log.price) : '';

  if (template === 'minimal') {
    // Scrim gelap halus di atas dan bawah agar tipografi Strava-style kontras
    const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.28);
    topScrim.addColorStop(0, 'rgba(18, 12, 9, 0.65)');
    topScrim.addColorStop(1, 'rgba(18, 12, 9, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, width, height * 0.28);

    const bottomScrim = ctx.createLinearGradient(0, height * 0.42, 0, height);
    bottomScrim.addColorStop(0, 'rgba(18, 12, 9, 0)');
    bottomScrim.addColorStop(0.55, 'rgba(18, 12, 9, 0.72)');
    bottomScrim.addColorStop(1, 'rgba(18, 12, 9, 0.92)');
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, height * 0.42, width, height * 0.58);

    const pad = 76;

    // Header brand & tanggal
    ctx.fillStyle = '#FAF8F5';
    ctx.font = '700 34px "Bricolage Grotesque", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('Coffinder', pad, isTall ? 92 : 68);

    ctx.fillStyle = 'rgba(250, 248, 245, 0.78)';
    ctx.font = '500 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(dateText, width - pad, isTall ? 96 : 72);
    ctx.textAlign = 'left';

    // Konten bawah ala Strava activity overlay
    const baseBottom = isTall ? height - 120 : height - 86;

    // Rating
    drawStars(ctx, log.rating, pad, baseBottom - 44, 34, '#E87A35', 'rgba(255,255,255,0.28)');

    // Harga jika ditampilkan
    if (showPrice) {
      ctx.fillStyle = '#F5DFC8';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(priceText, width - pad, baseBottom - 42);
      ctx.textAlign = 'left';
    }

    // Garis pemisah tipis
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(pad, baseBottom - 78, width - pad * 2, 2);

    // Catatan (opsional)
    let cursorY = baseBottom - 108;
    if (log.notes.trim()) {
      ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
      const noteLines = wrapTextLines(ctx, `"${log.notes.trim()}"`, width - pad * 2, 2);
      cursorY -= noteLines.length * 42;
      ctx.fillStyle = 'rgba(250, 248, 245, 0.85)';
      ctx.textBaseline = 'top';
      noteLines.forEach((line, idx) => {
        ctx.fillText(line, pad, cursorY + idx * 42);
      });
      cursorY -= 32;
    }

    // Minuman
    ctx.fillStyle = '#F5B889';
    ctx.font = '600 40px "Plus Jakarta Sans", sans-serif';
    const drinkLines = wrapTextLines(ctx, log.drink, width - pad * 2, 2);
    cursorY -= drinkLines.length * 52;
    drinkLines.forEach((line, idx) => {
      ctx.fillText(line, pad, cursorY + idx * 52);
    });

    // Nama Kafe (judul utama)
    cursorY -= 22;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 68px "Bricolage Grotesque", sans-serif';
    const cafeLines = wrapTextLines(ctx, log.cafeName, width - pad * 2, 2);
    cursorY -= cafeLines.length * 78;
    cafeLines.forEach((line, idx) => {
      ctx.fillText(line, pad, cursorY + idx * 78);
    });
  } else if (template === 'struk') {
    // Sedikit gelap di latar agar struk kertas terlihat jelas
    ctx.fillStyle = 'rgba(18, 12, 9, 0.38)';
    ctx.fillRect(0, 0, width, height);

    const cardW = isTall ? 780 : 760;
    const cardH = isTall ? 920 : 760;
    const cardX = (width - cardW) / 2;
    const cardY = isTall ? (height - cardH) / 2 : (height - cardH) / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = '#FAF6EE';
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.restore();

    const innerPad = 56;
    const leftX = cardX + innerPad;
    const rightX = cardX + cardW - innerPad;
    const innerW = cardW - innerPad * 2;
    let y = cardY + 58;

    ctx.fillStyle = '#1C1613';
    ctx.font = '700 40px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('COFFINDER', width / 2, y);
    y += 50;

    ctx.fillStyle = '#6E6259';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('STRUK CATATAN NGOPI', width / 2, y);
    y += 44;

    // Garis putus-putus
    ctx.strokeStyle = '#D5CCC0';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(leftX, y);
    ctx.lineTo(rightX, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 38;

    // Tanggal & Rating
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6E6259';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('TANGGAL', leftX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1C1613';
    ctx.fillText(dateText, rightX, y);
    y += 48;

    // Kafe
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6E6259';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('KAFE', leftX, y);
    y += 32;

    ctx.fillStyle = '#1C1613';
    ctx.font = '700 38px "Bricolage Grotesque", sans-serif';
    const cafeLines = wrapTextLines(ctx, log.cafeName, innerW, 2);
    cafeLines.forEach((line) => {
      ctx.fillText(line, leftX, y);
      y += 46;
    });
    y += 18;

    // Minuman
    ctx.fillStyle = '#6E6259';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText('PESANAN', leftX, y);
    y += 32;

    ctx.fillStyle = '#B44B10';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    const drinkLines = wrapTextLines(ctx, log.drink, innerW, 2);
    drinkLines.forEach((line) => {
      ctx.fillText(line, leftX, y);
      y += 44;
    });
    y += 14;

    // Catatan
    if (log.notes.trim()) {
      ctx.fillStyle = '#5C5048';
      ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
      const noteLines = wrapTextLines(ctx, log.notes.trim(), innerW, 2);
      noteLines.forEach((line) => {
        ctx.fillText(line, leftX, y);
        y += 34;
      });
      y += 14;
    }

    // Garis putus-putus sebelum total
    const footerAnchor = cardY + cardH - 180;
    ctx.strokeStyle = '#D5CCC0';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(leftX, footerAnchor);
    ctx.lineTo(rightX, footerAnchor);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rating + Harga
    let footY = footerAnchor + 30;
    drawStars(ctx, log.rating, leftX, footY, 30, '#C85A17', '#D5CCC0');

    if (showPrice) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1C1613';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText(priceText, rightX, footY - 2);
      ctx.textAlign = 'left';
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6E6259';
      ctx.font = '500 24px "JetBrains Mono", monospace';
      ctx.fillText('NIKMATI HARIMU', rightX, footY + 4);
      ctx.textAlign = 'left';
    }

    // Barcode dekoratif khas struk di bagian paling bawah
    const barY = cardY + cardH - 86;
    const barPattern = [4, 2, 6, 3, 2, 8, 3, 2, 5, 2, 4, 7, 2, 3, 6, 2, 4, 3, 7, 2, 5, 3, 2, 6, 4];
    let bx = leftX;
    ctx.fillStyle = '#2B231E';
    let idx = 0;
    while (bx < rightX - 10) {
      const bw = barPattern[idx % barPattern.length];
      if (idx % 2 === 0) {
        ctx.fillRect(bx, barY, bw, 36);
      }
      bx += bw + 4;
      idx += 1;
    }
  } else {
    // Templat 'stiker' — stiker Strava-style bertepi bersih di atas foto
    const bottomGrad = ctx.createLinearGradient(0, height * 0.65, 0, height);
    bottomGrad.addColorStop(0, 'rgba(18, 12, 9, 0)');
    bottomGrad.addColorStop(1, 'rgba(18, 12, 9, 0.6)');
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(0, height * 0.65, width, height * 0.35);

    const pad = 72;

    // Stiker merek di pojok kiri atas (sedikit miring)
    ctx.save();
    ctx.translate(pad + 125, isTall ? 130 : 100);
    ctx.rotate(-0.04);
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#1C1613';
    drawRoundedRect(ctx, -125, -36, 250, 72, 16);
    ctx.fill();
    ctx.fillStyle = '#FAF8F5';
    ctx.font = '700 32px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('COFFINDER', 0, 2);
    ctx.restore();

    // Stiker tanggal di kanan atas
    ctx.save();
    ctx.translate(width - pad - 115, isTall ? 135 : 105);
    ctx.rotate(0.03);
    ctx.shadowColor = 'rgba(0,0,0,0.24)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#FAF8F5';
    drawRoundedRect(ctx, -115, -30, 230, 60, 14);
    ctx.fill();
    ctx.fillStyle = '#1C1613';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dateText, 0, 1);
    ctx.restore();

    // Stiker utama di bagian bawah
    const boxW = width - pad * 2;
    const boxY = isTall ? height - 470 : height - 410;

    // Stiker minuman oranye crema miring di atas kotak utama
    ctx.save();
    ctx.translate(pad + 260, boxY - 12);
    ctx.rotate(-0.025);
    ctx.shadowColor = 'rgba(0,0,0,0.26)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#C85A17';
    drawRoundedRect(ctx, -260, -38, 520, 76, 18);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const drinkChip = wrapTextLines(ctx, log.drink, 470, 1)[0] || log.drink;
    ctx.fillText(drinkChip, -234, 1);
    ctx.restore();

    // Kotak stiker utama (kafe, rating, harga, catatan)
    ctx.save();
    ctx.translate(width / 2, boxY + 175);
    ctx.rotate(0.012);
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#FAF8F5';
    drawRoundedRect(ctx, -boxW / 2, -145, boxW, 290, 28);
    ctx.fill();
    ctx.restore();

    const innerLeft = pad + 44;
    const innerTop = boxY + 62;
    const innerWidth = boxW - 88;

    ctx.fillStyle = '#1C1613';
    ctx.font = '700 50px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const cafeLines = wrapTextLines(ctx, log.cafeName, innerWidth, 2);
    cafeLines.forEach((line, idx) => {
      ctx.fillText(line, innerLeft, innerTop + idx * 56);
    });

    if (log.notes.trim() && cafeLines.length === 1) {
      ctx.fillStyle = '#6E6259';
      ctx.font = '400 26px "Plus Jakarta Sans", sans-serif';
      const noteLine = wrapTextLines(ctx, log.notes.trim(), innerWidth, 1)[0];
      if (noteLine) {
        ctx.fillText(noteLine, innerLeft, innerTop + 68);
      }
    }

    const rowY = boxY + 236;
    drawStars(ctx, log.rating, innerLeft, rowY, 32, '#C85A17', '#DCD3C7');

    if (showPrice) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1C1613';
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText(priceText, width - pad - 44, rowY - 2);
      ctx.textAlign = 'left';
    }
  }
}

export async function shareOrDownloadCard(
  canvas: HTMLCanvasElement,
  cafeName: string,
  ratio: ShareRatio,
  mode: 'share' | 'download'
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1)
  );

  if (!blob) {
    throw new Error('Gagal membuat gambar Kartu Ngopi.');
  }

  const slug = cafeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'kafe';
  const ratioSlug = ratio === '9:16' ? 'story' : 'square';
  const filename = `coffinder-${slug}-${ratioSlug}.png`;

  if (mode === 'share' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: 'image/png' });
    const shareData: ShareData = {
      files: [file],
      title: `Catatan Ngopi di ${cafeName}`,
      text: `Lagi ngopi di ${cafeName} — dicatat di Coffinder`,
    };

    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share(shareData);
        return 'shared';
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Jatuh ke unduhan otomatis jika Web Share gagal
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return 'downloaded';
}
