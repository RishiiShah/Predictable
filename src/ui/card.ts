import type { ReportData } from "../game/types";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export const DEFAULT_SITE_ADDRESS =
  typeof window !== "undefined" && window.location?.host
    ? window.location.host
    : "how-predictable.pages.dev";

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderShareCardToCanvas(
  report: ReportData,
  siteAddress: string = DEFAULT_SITE_ADDRESS,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context.");
  }

  // Paper background
  ctx.fillStyle = "#f7f3eb";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Outer card frame
  ctx.strokeStyle = "#ded9ce";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 48, 48, CARD_WIDTH - 96, CARD_HEIGHT - 96, 36);
  ctx.stroke();

  // Top cobalt banner
  ctx.fillStyle = "#3158d5";
  drawRoundedRect(ctx, 84, 84, CARD_WIDTH - 168, 320, 28);
  ctx.fill();

  // Minimalist robot emblem inside banner
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, 136, 148, 128, 100, 32);
  ctx.fill();
  ctx.fillStyle = "#3158d5";
  ctx.beginPath();
  ctx.arc(178, 192, 11, 0, Math.PI * 2);
  ctx.arc(222, 192, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3158d5";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(178, 222);
  ctx.quadraticCurveTo(200, 236, 222, 222);
  ctx.stroke();

  // Title in banner
  ctx.fillStyle = "#f2b84b";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("HOW PREDICTABLE ARE YOU?", 300, 178);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 54px system-ui, -apple-system, sans-serif";
  ctx.fillText(report.headline, 300, 248);

  ctx.fillStyle = "#dbe4ff";
  ctx.font = "600 30px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Predictability: ${report.predictabilityScore}% (${report.machineScore}/${report.totalScoredRounds} hits)`,
    300,
    306,
  );

  // Title earned pill
  ctx.fillStyle = "#17191f";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("TITLE EARNED", 88, 488);

  ctx.fillStyle = "#f2b84b";
  drawRoundedRect(ctx, 84, 514, CARD_WIDTH - 168, 108, 20);
  ctx.fill();

  ctx.fillStyle = "#17191f";
  ctx.font = "800 46px system-ui, -apple-system, sans-serif";
  ctx.fillText(report.title.name, 120, 584);

  // Observation block
  ctx.fillStyle = "#65676f";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("THE MACHINE'S READ", 88, 704);

  ctx.fillStyle = "#17191f";
  ctx.font = "600 42px system-ui, -apple-system, sans-serif";
  const obsLines = wrapText(ctx, report.leadObservation, CARD_WIDTH - 176);
  let y = 768;
  for (const line of obsLines.slice(0, 5)) {
    ctx.fillText(line, 88, y);
    y += 58;
  }

  // Footer separator + site address
  ctx.strokeStyle = "#ded9ce";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(84, 1180);
  ctx.lineTo(CARD_WIDTH - 84, 1180);
  ctx.stroke();

  ctx.fillStyle = "#65676f";
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("Six choices. Twelve face-offs.", 88, 1244);

  ctx.fillStyle = "#3158d5";
  ctx.font = "700 30px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(siteAddress, CARD_WIDTH - 88, 1244);
  ctx.textAlign = "left";

  return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to export canvas as PNG."));
      }
    }, "image/png");
  });
}

export function formatShareSummaryText(
  report: ReportData,
  challengeUrl: string,
): string {
  return [
    `How Predictable Are You? — ${report.headline}`,
    `Title earned: ${report.title.name}`,
    `Predictability: ${report.predictabilityScore}% (${report.machineScore}/${report.totalScoredRounds})`,
    report.leadObservation,
    `Try the same deck: ${challengeUrl}`,
  ].join("\n");
}
