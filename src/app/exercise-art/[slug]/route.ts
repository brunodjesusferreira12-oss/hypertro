import { NextResponse, type NextRequest } from "next/server";

type Palette = { accent: string; glow: string };

const musclePalette: Record<string, Palette> = {
  Peito: { accent: "#7de047", glow: "#173b22" },
  Costas: { accent: "#35a8ff", glow: "#102f4d" },
  Pernas: { accent: "#9b5cff", glow: "#2b174c" },
  Ombros: { accent: "#ff9b35", glow: "#472912" },
  Biceps: { accent: "#38c6c6", glow: "#133d3d" },
  Bíceps: { accent: "#38c6c6", glow: "#133d3d" },
  Triceps: { accent: "#ff5ea8", glow: "#4d1833" },
  Tríceps: { accent: "#ff5ea8", glow: "#4d1833" },
  Abdomen: { accent: "#e8f451", glow: "#3d4117" },
  Abdômen: { accent: "#e8f451", glow: "#3d4117" },
  Gluteos: { accent: "#7de047", glow: "#173b22" },
  Glúteos: { accent: "#7de047", glow: "#173b22" },
  Cardio: { accent: "#ff5d5d", glow: "#4a1b1b" },
  Funcional: { accent: "#7de047", glow: "#173b22" }
};

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function titleFromSlug(slug: string) {
  return slug
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function baseFigure(p: Palette) {
  return `
    <circle cx="450" cy="184" r="28" fill="${p.accent}"/>
    <path d="M450 214 V312" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M450 248 L374 292" stroke="${p.accent}" stroke-width="18" stroke-linecap="round"/>
    <path d="M450 248 L526 292" stroke="${p.accent}" stroke-width="18" stroke-linecap="round"/>
    <path d="M450 312 L392 412" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M450 312 L508 412" stroke="white" stroke-width="20" stroke-linecap="round"/>
  `;
}

function arrow(x1: number, y1: number, x2: number, y2: number, p: Palette) {
  return `
    <path d="M${x1} ${y1} C${(x1 + x2) / 2} ${y1 - 42}, ${(x1 + x2) / 2} ${y2 - 42}, ${x2} ${y2}" stroke="${p.accent}" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.9"/>
    <path d="M${x2 - 18} ${y2 - 8} L${x2} ${y2} L${x2 - 8} ${y2 - 18}" stroke="${p.accent}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  `;
}

function renderBenchPress(p: Palette) {
  return `
    <path d="M202 410 H686" stroke="white" stroke-opacity="0.45" stroke-width="18" stroke-linecap="round"/>
    <path d="M270 410 L230 500 M620 410 L660 500" stroke="white" stroke-opacity="0.28" stroke-width="12" stroke-linecap="round"/>
    <circle cx="368" cy="330" r="24" fill="${p.accent}"/>
    <path d="M392 340 L520 388" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M520 388 L612 388" stroke="white" stroke-width="18" stroke-linecap="round"/>
    <path d="M438 356 L392 252 M488 374 L530 252" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <path d="M300 252 H620" stroke="white" stroke-width="12" stroke-linecap="round"/>
    <circle cx="276" cy="252" r="32" stroke="${p.accent}" stroke-width="14"/>
    <circle cx="644" cy="252" r="32" stroke="${p.accent}" stroke-width="14"/>
    ${arrow(454, 246, 454, 310, p)}
  `;
}

function renderFly(p: Palette) {
  return `
    <path d="M234 414 H666" stroke="white" stroke-opacity="0.45" stroke-width="18" stroke-linecap="round"/>
    <circle cx="440" cy="330" r="24" fill="${p.accent}"/>
    <path d="M464 340 L548 392" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M548 392 H620" stroke="white" stroke-width="18" stroke-linecap="round"/>
    <path d="M456 356 C360 250 312 242 258 286" stroke="${p.accent}" stroke-width="16" stroke-linecap="round" fill="none"/>
    <path d="M486 370 C596 250 650 242 704 286" stroke="${p.accent}" stroke-width="16" stroke-linecap="round" fill="none"/>
    <circle cx="246" cy="294" r="18" fill="white"/>
    <circle cx="716" cy="294" r="18" fill="white"/>
    ${arrow(312, 278, 392, 326, p)}
    ${arrow(650, 278, 570, 326, p)}
  `;
}

function renderCableCross(p: Palette) {
  return `
    <path d="M190 120 V500 M710 120 V500" stroke="white" stroke-opacity="0.28" stroke-width="16"/>
    <circle cx="450" cy="216" r="28" fill="${p.accent}"/>
    <path d="M450 246 V344" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M450 284 L346 384 M450 284 L554 384" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
    <path d="M346 384 L190 168 M554 384 L710 168" stroke="white" stroke-opacity="0.45" stroke-width="7"/>
    <path d="M450 344 L398 454 M450 344 L502 454" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(338, 358, 424, 386, p)}
    ${arrow(562, 358, 476, 386, p)}
  `;
}

function renderSquat(p: Palette) {
  return `
    <path d="M300 190 H600" stroke="white" stroke-width="13" stroke-linecap="round"/>
    <circle cx="450" cy="178" r="26" fill="${p.accent}"/>
    <path d="M450 208 L416 300" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M416 300 L344 362 L286 362" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M416 300 L492 362 L574 362" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M394 232 L324 190 M486 232 L576 190" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <path d="M280 470 H620" stroke="white" stroke-opacity="0.18" stroke-width="12" stroke-linecap="round"/>
    ${arrow(668, 220, 668, 350, p)}
  `;
}

function renderLegPress(p: Palette) {
  return `
    <path d="M250 430 H470 L644 230" stroke="white" stroke-opacity="0.35" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M640 188 L724 260" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <circle cx="338" cy="310" r="26" fill="${p.accent}"/>
    <path d="M362 322 L470 386" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M470 386 L570 292 M490 402 L594 310" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M570 292 L638 232 M594 310 L662 252" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    ${arrow(600, 290, 670, 222, p)}
  `;
}

function renderLegExtension(p: Palette) {
  return `
    <rect x="278" y="286" width="190" height="28" rx="14" fill="white" opacity="0.28"/>
    <path d="M322 314 V452 M452 314 V452" stroke="white" stroke-opacity="0.22" stroke-width="12"/>
    <circle cx="396" cy="220" r="26" fill="${p.accent}"/>
    <path d="M410 244 L470 306" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M470 306 H568 M568 306 L656 306" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <circle cx="678" cy="306" r="22" stroke="${p.accent}" stroke-width="12"/>
    ${arrow(584, 382, 666, 306, p)}
  `;
}

function renderLegCurl(p: Palette) {
  return `
    <rect x="248" y="292" width="260" height="28" rx="14" fill="white" opacity="0.28"/>
    <path d="M300 320 V452 M490 320 V452" stroke="white" stroke-opacity="0.22" stroke-width="12"/>
    <circle cx="332" cy="230" r="24" fill="${p.accent}"/>
    <path d="M356 242 L474 304" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M474 304 L604 304" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M604 304 L604 388" stroke="${p.accent}" stroke-width="18" stroke-linecap="round"/>
    <circle cx="604" cy="416" r="22" stroke="${p.accent}" stroke-width="12"/>
    ${arrow(654, 398, 604, 332, p)}
  `;
}

function renderLunge(p: Palette) {
  return `
    <circle cx="426" cy="158" r="27" fill="${p.accent}"/>
    <path d="M426 188 L400 292" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M400 292 L306 382 L224 382" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M400 292 L508 386 L656 386" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M390 226 L310 282 M442 226 L526 282" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <circle cx="298" cy="292" r="20" fill="white"/>
    <circle cx="538" cy="292" r="20" fill="white"/>
    <path d="M200 468 H700" stroke="white" stroke-opacity="0.18" stroke-width="12" stroke-linecap="round"/>
    ${arrow(710, 240, 710, 350, p)}
  `;
}

function renderPull(p: Palette) {
  return `
    <path d="M278 128 H622" stroke="white" stroke-width="16" stroke-linecap="round"/>
    <circle cx="450" cy="238" r="28" fill="${p.accent}"/>
    <path d="M450 268 V372" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M450 286 L330 142 M450 286 L570 142" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <path d="M450 372 L392 472 M450 372 L508 472" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(676, 310, 676, 190, p)}
  `;
}

function renderPulley(p: Palette) {
  return `
    <path d="M450 104 V176 M300 176 H600" stroke="white" stroke-opacity="0.45" stroke-width="12" stroke-linecap="round"/>
    <path d="M450 176 L372 304 M450 176 L528 304" stroke="white" stroke-opacity="0.45" stroke-width="7"/>
    <circle cx="450" cy="330" r="28" fill="${p.accent}"/>
    <path d="M450 360 V452" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M372 304 L414 372 M528 304 L486 372" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <path d="M450 452 L382 492 M450 452 L518 492" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(660, 220, 660, 332, p)}
  `;
}

function renderRow(p: Palette) {
  return `
    <circle cx="330" cy="236" r="26" fill="${p.accent}"/>
    <path d="M354 248 L502 318" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M502 318 L640 318" stroke="white" stroke-width="18" stroke-linecap="round"/>
    <path d="M430 286 L364 374 M500 318 L476 426" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M502 318 L620 238" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <circle cx="652" cy="220" r="22" stroke="${p.accent}" stroke-width="10"/>
    ${arrow(642, 244, 552, 306, p)}
  `;
}

function renderDeadlift(p: Palette) {
  return `
    <path d="M248 398 H652" stroke="white" stroke-width="13" stroke-linecap="round"/>
    <circle cx="220" cy="398" r="34" stroke="${p.accent}" stroke-width="13"/>
    <circle cx="680" cy="398" r="34" stroke="${p.accent}" stroke-width="13"/>
    <circle cx="448" cy="176" r="26" fill="${p.accent}"/>
    <path d="M448 206 L408 322" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M408 322 L348 398 M408 322 L518 398" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M420 260 L354 398 M438 266 L526 398" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    ${arrow(720, 372, 720, 254, p)}
  `;
}

function renderShoulderPress(p: Palette) {
  return `
    <circle cx="450" cy="224" r="28" fill="${p.accent}"/>
    <path d="M450 254 V376" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M450 286 L364 166 M450 286 L536 166" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
    <circle cx="350" cy="148" r="22" fill="white"/>
    <circle cx="550" cy="148" r="22" fill="white"/>
    <path d="M450 376 L394 476 M450 376 L506 476" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(650, 296, 650, 160, p)}
  `;
}

function renderRaise(p: Palette, front = false) {
  if (front) {
    return `
      <circle cx="450" cy="196" r="28" fill="${p.accent}"/>
      <path d="M450 226 V360" stroke="white" stroke-width="20" stroke-linecap="round"/>
      <path d="M450 268 L560 218" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
      <circle cx="582" cy="208" r="20" fill="white"/>
      <path d="M450 360 L394 470 M450 360 L506 470" stroke="white" stroke-width="20" stroke-linecap="round"/>
      ${arrow(588, 326, 574, 220, p)}
    `;
  }
  return `
    <circle cx="450" cy="196" r="28" fill="${p.accent}"/>
    <path d="M450 226 V360" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M450 264 L330 264 M450 264 L570 264" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
    <circle cx="306" cy="264" r="20" fill="white"/>
    <circle cx="594" cy="264" r="20" fill="white"/>
    <path d="M450 360 L394 470 M450 360 L506 470" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(316, 340, 316, 268, p)}
    ${arrow(584, 340, 584, 268, p)}
  `;
}

function renderCurl(p: Palette) {
  return `
    <circle cx="450" cy="190" r="28" fill="${p.accent}"/>
    <path d="M450 220 V360" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M430 266 L360 360 M470 266 L540 360" stroke="white" stroke-width="16" stroke-linecap="round"/>
    <path d="M360 360 L392 292 M540 360 L508 292" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
    <circle cx="394" cy="278" r="18" fill="white"/>
    <circle cx="506" cy="278" r="18" fill="white"/>
    <path d="M450 360 L392 470 M450 360 L508 470" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(326, 358, 386, 286, p)}
    ${arrow(574, 358, 514, 286, p)}
  `;
}

function renderTriceps(p: Palette, overhead = false) {
  if (overhead) {
    return `
      <circle cx="450" cy="214" r="28" fill="${p.accent}"/>
      <path d="M450 244 V374" stroke="white" stroke-width="20" stroke-linecap="round"/>
      <path d="M426 272 L450 154 L474 272" stroke="${p.accent}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="450" cy="132" r="22" fill="white"/>
      <path d="M450 374 L394 474 M450 374 L506 474" stroke="white" stroke-width="20" stroke-linecap="round"/>
      ${arrow(546, 238, 484, 156, p)}
    `;
  }
  return `
    <path d="M450 120 V194 M354 120 H546" stroke="white" stroke-opacity="0.35" stroke-width="10" stroke-linecap="round"/>
    <circle cx="450" cy="236" r="28" fill="${p.accent}"/>
    <path d="M450 266 V382" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M410 284 L372 342 L372 430 M490 284 L528 342 L528 430" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
    <path d="M372 430 H528" stroke="white" stroke-width="10" stroke-linecap="round"/>
    <path d="M450 382 L394 482 M450 382 L506 482" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(604, 332, 604, 424, p)}
  `;
}

function renderAbs(p: Palette, plank = false) {
  if (plank) {
    return `
      <circle cx="304" cy="326" r="25" fill="${p.accent}"/>
      <path d="M330 330 L530 330" stroke="white" stroke-width="22" stroke-linecap="round"/>
      <path d="M530 330 L648 366" stroke="white" stroke-width="20" stroke-linecap="round"/>
      <path d="M390 330 L330 410 M548 334 L520 410" stroke="${p.accent}" stroke-width="17" stroke-linecap="round"/>
      <path d="M240 430 H700" stroke="white" stroke-opacity="0.18" stroke-width="12" stroke-linecap="round"/>
      <path d="M382 286 H542" stroke="${p.accent}" stroke-width="9" stroke-linecap="round" opacity="0.8"/>
    `;
  }
  return `
    <circle cx="320" cy="330" r="25" fill="${p.accent}"/>
    <path d="M344 334 C430 282 530 292 608 354" stroke="white" stroke-width="22" stroke-linecap="round" fill="none"/>
    <path d="M430 310 L360 410 M554 334 L640 430" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M452 318 L520 214 M498 326 L584 246" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    ${arrow(628, 234, 524, 296, p)}
  `;
}

function renderHipThrust(p: Palette) {
  return `
    <rect x="238" y="330" width="160" height="28" rx="14" fill="white" opacity="0.28"/>
    <circle cx="380" cy="292" r="25" fill="${p.accent}"/>
    <path d="M404 304 L548 360" stroke="white" stroke-width="22" stroke-linecap="round"/>
    <path d="M548 360 L656 430 M548 360 L438 430" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M426 330 H604" stroke="${p.accent}" stroke-width="14" stroke-linecap="round"/>
    <circle cx="396" cy="330" r="24" stroke="${p.accent}" stroke-width="10"/>
    <circle cx="634" cy="330" r="24" stroke="${p.accent}" stroke-width="10"/>
    ${arrow(610, 432, 562, 352, p)}
  `;
}

function renderCardio(p: Palette, bike = false) {
  if (bike) {
    return `
      <circle cx="318" cy="420" r="58" stroke="${p.accent}" stroke-width="15"/>
      <circle cx="582" cy="420" r="58" stroke="${p.accent}" stroke-width="15"/>
      <path d="M318 420 H450 L384 322 H528 L582 420" stroke="white" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="440" cy="236" r="25" fill="${p.accent}"/>
      <path d="M458 254 L506 326 L446 420" stroke="white" stroke-width="18" stroke-linecap="round"/>
      <path d="M500 324 L574 302" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
      ${arrow(646, 310, 700, 310, p)}
    `;
  }
  return `
    <path d="M242 444 H664" stroke="white" stroke-opacity="0.25" stroke-width="16" stroke-linecap="round"/>
    <circle cx="420" cy="190" r="26" fill="${p.accent}"/>
    <path d="M430 216 L482 310" stroke="white" stroke-width="20" stroke-linecap="round"/>
    <path d="M482 310 L608 250 M462 282 L340 250" stroke="${p.accent}" stroke-width="16" stroke-linecap="round"/>
    <path d="M482 310 L394 432 M482 310 L594 432" stroke="white" stroke-width="20" stroke-linecap="round"/>
    ${arrow(658, 302, 730, 302, p)}
  `;
}

function renderExercise(slug: string, p: Palette) {
  const s = normalize(slug);
  if (s.includes("supino") || s.includes("banco") && s.includes("triceps")) return renderBenchPress(p);
  if (s.includes("crossover")) return renderCableCross(p);
  if (s.includes("crucifixo") || s.includes("voador") || s.includes("fly")) return renderFly(p);
  if (s.includes("leg-press")) return renderLegPress(p);
  if (s.includes("extensora")) return renderLegExtension(p);
  if (s.includes("flexora") || s.includes("posterior-de-pernas") || s.includes("posterior-de-coxa")) return renderLegCurl(p);
  if (s.includes("afundo") || s.includes("passada") || s.includes("bulgaro")) return renderLunge(p);
  if (s.includes("agachamento") || s.includes("wall-sit")) return renderSquat(p);
  if (s.includes("barra-fixa") || s.includes("suspensao")) return renderPull(p);
  if (s.includes("puxada") || s.includes("pulley")) return renderPulley(p);
  if (s.includes("remada") || s.includes("serrote")) return renderRow(p);
  if (s.includes("terra") || s.includes("stiff") || s.includes("good-morning")) return renderDeadlift(p);
  if (s.includes("desenvolvimento")) return renderShoulderPress(p);
  if (s.includes("elevacao-frontal")) return renderRaise(p, true);
  if (s.includes("elevacao-lateral") || s.includes("encolhimento") || s.includes("rotacao")) return renderRaise(p);
  if (s.includes("rosca")) return renderCurl(p);
  if (s.includes("triceps-frances")) return renderTriceps(p, true);
  if (s.includes("triceps") || s.includes("paralelas")) return renderTriceps(p);
  if (s.includes("prancha") || s.includes("mountain") || s.includes("superman")) return renderAbs(p, true);
  if (s.includes("abs") || s.includes("abdominal") || s.includes("giro-russo") || s.includes("elevacao-de-pernas")) return renderAbs(p);
  if (s.includes("hip-thrust") || s.includes("elevacao-pelvica") || s.includes("glute")) return renderHipThrust(p);
  if (s.includes("bicicleta") || s.includes("bike")) return renderCardio(p, true);
  if (s.includes("corrida") || s.includes("esteira") || s.includes("burpee") || s.includes("polichinelo")) return renderCardio(p);
  return baseFigure(p);
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const muscle = url.searchParams.get("muscle") || "Funcional";
  const type = url.searchParams.get("type") || "strength";
  const slug = decodeURIComponent(url.pathname.split("/").pop() || "hypertro");
  const title = url.searchParams.get("title") || titleFromSlug(slug);
  const showLabel = url.searchParams.get("label") !== "0";
  const key = type === "cardio" ? "Cardio" : type === "functional" ? "Funcional" : muscle;
  const palette = musclePalette[key] || musclePalette.Funcional;
  const safeTitle = escapeXml(title);
  const safeMuscle = escapeXml(muscle);
  const figure = renderExercise(slug, palette);

  const svg = `<svg width="900" height="620" viewBox="0 0 900 620" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="900" height="620" rx="48" fill="#05090c"/>
  <circle cx="720" cy="120" r="260" fill="${palette.glow}" opacity="0.74"/>
  <circle cx="160" cy="540" r="240" fill="${palette.accent}" opacity="0.12"/>
  <path d="M80 92 C240 20 548 18 816 130" stroke="white" stroke-opacity="0.06" stroke-width="36" stroke-linecap="round"/>
  <rect x="96" y="92" width="708" height="434" rx="40" fill="url(#panel)" stroke="white" stroke-opacity="0.12"/>
  <g>${figure}</g>
  ${
    showLabel
      ? `<text x="104" y="560" fill="white" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="40" font-weight="900">${safeTitle}</text>
  <text x="104" y="596" fill="${palette.accent}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" font-weight="800">${safeMuscle} • execução ilustrada</text>`
      : ""
  }
  <defs>
    <linearGradient id="panel" x1="96" y1="92" x2="804" y2="526" gradientUnits="userSpaceOnUse">
      <stop stop-color="#152029" stop-opacity="0.92"/>
      <stop offset="1" stop-color="#071016" stop-opacity="0.86"/>
    </linearGradient>
  </defs>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable"
    }
  });
}
