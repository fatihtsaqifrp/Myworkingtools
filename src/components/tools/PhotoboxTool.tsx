import { BackButton } from '../common/BackButton';
import { useEffect, useRef, useState } from 'react';
import { Camera, Download, FlipHorizontal2, ImagePlus, Sparkles, Timer, Video, X, Users, Copy } from 'lucide-react';
import { createFlippedCamera, readCameraFlip, rememberCameraFlip } from '../../utils/camera-orientation';
import type { SeasonalTheme } from '../layout/SeasonalEffects';

type Layout = { id: string; name: string; count: number; columns: number; aspect: string; previewAspect?: string; note: string };
type PhotoSlot = { x: number; y: number; width: number; height: number; aboveTemplate?: boolean };
type FrameStyle = { id: string; name: string; paper: string; trim: string; mark: string; season: 'christmas' | 'newyear' | 'classic'; overlay?: string; template?: string; templateAspect?: string; layoutId?: string; slots?: PhotoSlot[]; hint?: string };
type ShotRecording = { stop: () => void; cancel: () => void };
type SharedCapture = { photo: string; clip: Blob | null };
type RenderedVideo = { url: string; filename: string; extension: 'mp4' | 'webm' };
type SharedRole = 'host' | 'guest';
type SharedShot = { id: string; count: number; previousPhotoCount: number; captures: Partial<Record<SharedRole, SharedCapture>>; timeout: number };
const LAYOUTS: Layout[] = [
  { id: 'sylvanian3', name: 'Sylvanian 1 × 3', count: 3, columns: 1, aspect: '1 / 1', previewAspect: '1 / 3', note: 'Three square storybook moments' },
  { id: 'guest1', name: 'Sylvanian peach · 1 × 3', count: 3, columns: 1, aspect: '1 / 1', previewAspect: '1 / 3', note: 'Three square storybook windows' },
  { id: 'guest2', name: 'Sylvanian friends · 2 × 3', count: 6, columns: 2, aspect: '8 / 9', previewAspect: '3 / 4', note: 'Six character-framed moments' },
  { id: 'guest3', name: 'Magic forest · 1 × 2', count: 2, columns: 1, aspect: '8 / 9', previewAspect: '3 / 4', note: 'Two enchanted forest moments' },
  { id: 'dinosaur4', name: 'Dino adventure · 1 × 4', count: 4, columns: 1, aspect: '10 / 7', previewAspect: '9 / 16', note: 'Four dinosaur snapshots' },
  { id: 'retro3', name: 'Retro arcade · 1 × 3', count: 3, columns: 1, aspect: '8 / 5', previewAspect: '9 / 16', note: 'Three pixel-art player frames' },
  { id: 'guest4', name: 'Ribbon party · 1 × 2', count: 2, columns: 1, aspect: '1 / 1', previewAspect: '9 / 16', note: 'Two square photo windows' },
  { id: 'guest5', name: 'Birthday lace · 1 × 4', count: 4, columns: 1, aspect: '16 / 9', previewAspect: '9 / 16', note: 'Four birthday photo windows' },
  { id: 'guest6', name: 'Winter village · 2 × 2', count: 4, columns: 2, aspect: '1 / 1', previewAspect: '9 / 16', note: 'Four snowy square moments' },
  { id: 'youth4', name: 'Youth Photo · 1 × 4', count: 4, columns: 1, aspect: '3 / 2', previewAspect: '9 / 16', note: 'Four happy day snapshots' },
  { id: 'film6', name: 'Indie Archive · 3 × 2', count: 6, columns: 3, aspect: '16 / 9', previewAspect: '16 / 9', note: 'Six frames on a vintage contact sheet' },
  { id: 'film35six', name: '35mm Archive · 3 × 2', count: 6, columns: 3, aspect: '10 / 7', previewAspect: '16 / 9', note: 'Six moments in a 35mm film grid' },
  { id: 'meow4', name: 'Kawaii Meow · 1 × 4', count: 4, columns: 1, aspect: '3 / 2', previewAspect: '9 / 16', note: 'Four cute cat themed photos' },
  { id: 'newyear3', name: 'New Year · 1 × 3', count: 3, columns: 1, aspect: '10 / 7', previewAspect: '9 / 16', note: 'Three wide celebration windows' },
  { id: 'blank3', name: 'Pastel memories · 1 × 3', count: 3, columns: 1, aspect: '1 / 1', previewAspect: '9 / 16', note: 'Three square keepsake photos' },
  { id: 'happy4', name: 'Happy day · 1 × 4', count: 4, columns: 1, aspect: '5 / 4', previewAspect: '9 / 16', note: 'Four framed birthday moments' },
  { id: 'minimal3', name: 'Minimal memories · 1 × 3', count: 3, columns: 1, aspect: '1 / 1', previewAspect: '9 / 16', note: 'Three square minimalist windows' },
  { id: 'xmasclassic4', name: 'Christmas classic · 1 × 4', count: 4, columns: 1, aspect: '1 / 1', previewAspect: '9 / 16', note: 'Four square holiday snapshots' },
  { id: 'xmasfriends4', name: 'Christmas friends · 1 × 4', count: 4, columns: 1, aspect: '16 / 9', previewAspect: '9 / 16', note: 'Four wide holiday snapshots' },
  { id: 'strip3', name: 'Strip 1 × 3', count: 3, columns: 1, aspect: '2 / 3', note: 'Classic photo strip' },
  { id: 'strip4', name: 'Strip 1 × 4', count: 4, columns: 1, aspect: '2 / 3', note: 'Long memories' },
  { id: 'grid22', name: 'Classic 2 × 2', count: 4, columns: 2, aspect: '1 / 1', note: 'Four little moments' },
  { id: 'grid23', name: 'Multi-pose 2 × 3', count: 6, columns: 2, aspect: '2 / 3', note: 'Six poses, one story' },
  { id: 'polaroid', name: 'Polaroid single', count: 1, columns: 1, aspect: '4 / 5', note: 'One frame to keep' },
  { id: 'double', name: 'Polaroid double', count: 2, columns: 2, aspect: '1 / 1', note: 'A pair of keepsakes' },
];
const FILTERS = [
  { id: 'none', label: 'Original', css: 'none' },
  { id: 'vintage', label: '80s cozy', css: 'sepia(.22) saturate(.85) hue-rotate(-8deg)' },
  { id: 'bw', label: 'B&W', css: 'grayscale(1)' },
  { id: 'sepia', label: 'Sepia', css: 'sepia(.75)' },
  { id: 'warm', label: 'Warm', css: 'sepia(.18) saturate(1.3)' },
  { id: 'kodak', label: 'Kodak Gold', css: 'sepia(.14) saturate(1.35) contrast(1.08) brightness(1.02)' },
  { id: 'portra', label: 'Portra soft', css: 'sepia(.12) saturate(.88) contrast(.9) brightness(1.07)' },
  { id: 'faded', label: 'Faded film', css: 'saturate(.75) contrast(.8) brightness(1.09)' },
  { id: 'cool', label: 'Cool chrome', css: 'saturate(.82) hue-rotate(15deg) contrast(1.1)' },
  { id: 'dreamy', label: 'Dreamy', css: 'sepia(.08) saturate(1.15) brightness(1.08) contrast(.92)' },
];
const FRAMES: FrameStyle[] = [
  { id: 'plain', name: 'Plain white · no margin', paper: '#ffffff', trim: '#ffffff', mark: '', season: 'classic', hint: 'Putih polos, tanpa bingkai atau jarak antar foto' },
  { id: 'sylvanian-meadow', name: 'Sylvanian Meadow · 3 pose', paper: '#dca58f', trim: '#dca58f', mark: '🐰', season: 'classic', template: '/templates/frames/sylvanian-meadow.png', layoutId: 'sylvanian3', hint: 'Otomatis memakai grid 1 × 3 persegi', slots: [{ x: 88 / 591, y: 99 / 1772, width: 415 / 591, height: 415 / 1772 }, { x: 88 / 591, y: 611 / 1772, width: 415 / 591, height: 415 / 1772 }, { x: 88 / 591, y: 1122 / 1772, width: 415 / 591, height: 415 / 1772 }] },
  { id: 'sylvanian', name: 'Sylvanian friends · full frame', paper: '#fff7f8', trim: '#d98fae', mark: 'ᕱ⑅ᕱ', season: 'classic', overlay: '/templates/frames/sylvanian-friends.png', layoutId: 'polaroid', hint: 'Bingkai utuh untuk satu foto portrait' },
  { id: 'guest-template-1', name: 'Sylvanian peach · storybook', paper: '#dca58f', trim: '#dca58f', mark: '🐰', season: 'classic', template: '/templates/frames/guest-template-1.png', templateAspect: '591 / 1772', layoutId: 'guest1', hint: '3 foto persegi · bingkai peach', slots: [{ x: 88 / 591, y: 99 / 1772, width: 415 / 591, height: 415 / 1772 }, { x: 88 / 591, y: 611 / 1772, width: 415 / 591, height: 414 / 1772 }, { x: 88 / 591, y: 1122 / 1772, width: 415 / 591, height: 415 / 1772 }] },
  { id: 'guest-template-2', name: 'Sylvanian friends · six poses', paper: '#b9c6de', trim: '#8394b4', mark: '🐰', season: 'classic', template: '/templates/frames/guest-template-2.png', templateAspect: '3 / 4', layoutId: 'guest2', hint: '6 foto · kolase 2 × 3', slots: [{ x: 150 / 1080, y: 132 / 1440, width: 266 / 1080, height: 297 / 1440 }, { x: 635 / 1080, y: 119 / 1440, width: 266 / 1080, height: 310 / 1440 }, { x: 160 / 1080, y: 594 / 1440, width: 265 / 1080, height: 298 / 1440 }, { x: 645 / 1080, y: 582 / 1440, width: 265 / 1080, height: 310 / 1440 }, { x: 151 / 1080, y: 1052 / 1440, width: 265 / 1080, height: 291 / 1440 }, { x: 645 / 1080, y: 1033 / 1440, width: 265 / 1080, height: 310 / 1440 }] },
  { id: 'guest-template-3', name: 'Magic forest · storybook', paper: '#f2e99a', trim: '#df86a6', mark: '⭐', season: 'classic', template: '/templates/frames/guest-template-3.png', templateAspect: '3 / 4', layoutId: 'guest3', hint: '2 foto portrait · buku sihir dan teman Sylvanian', slots: [{ x: 314 / 1080, y: 78 / 1440, width: 454 / 1080, height: 512 / 1440 }, { x: 315 / 1080, y: 747 / 1440, width: 452 / 1080, height: 512 / 1440 }] },
  { id: 'guest-template-4', name: 'Ribbon party · 2 portraits', paper: '#f5dce5', trim: '#cb86a8', mark: '💎', season: 'classic', template: '/templates/frames/guest-template-4.png', templateAspect: '9 / 16', layoutId: 'guest4', hint: '2 foto · bingkai pesta dan pita', slots: [{ x: 370 / 1080, y: 533 / 1920, width: 416 / 1080, height: 398 / 1920 }, { x: 371 / 1080, y: 1149 / 1920, width: 415 / 1080, height: 398 / 1920 }] },
  { id: 'guest-template-5', name: 'Birthday lace · four shots', paper: '#dfb29f', trim: '#d5ae77', mark: '🕯️', season: 'classic', template: '/templates/frames/guest-template-5.png', templateAspect: '9 / 16', layoutId: 'guest5', hint: '4 foto · renda dan lilin ulang tahun', slots: [{ x: 326 / 1080, y: 351 / 1920, width: 437 / 1080, height: 245 / 1920 }, { x: 269 / 1080, y: 597 / 1920, width: 547 / 1080, height: 370 / 1920 }, { x: 219 / 1080, y: 960 / 1920, width: 642 / 1080, height: 419 / 1920 }, { x: 116 / 1080, y: 1370 / 1920, width: 856 / 1080, height: 550 / 1920 }] },
  { id: 'guest-template-6', name: 'Winter village · 2 × 2', paper: '#15151c', trim: '#f4ead4', mark: '✦', season: 'christmas', template: '/templates/frames/guest-template-6.png', templateAspect: '9 / 16', layoutId: 'guest6', hint: '4 foto · desa Natal bersalju', slots: [{ x: 86 / 1080, y: 412 / 1920, width: 424 / 1080, height: 405 / 1920 }, { x: 590 / 1080, y: 412 / 1920, width: 424 / 1080, height: 405 / 1920 }, { x: 86 / 1080, y: 987 / 1920, width: 424 / 1080, height: 406 / 1920 }, { x: 590 / 1080, y: 987 / 1920, width: 424 / 1080, height: 406 / 1920 }] },
  { id: 'youth-photo-happy-day', name: 'Youth Photo · Happy Day', paper: '#e5e9f1', trim: '#d986bc', mark: '♡', season: 'classic', template: '/templates/frames/youth-photo-happy-day.webp', templateAspect: '509 / 1435', layoutId: 'youth4', hint: '4 foto · latar putih luar sudah dibuang', slots: [{ x: 84 / 509, y: 195 / 1435, width: 345 / 509, height: 240 / 1435 }, { x: 84 / 509, y: 476 / 1435, width: 345 / 509, height: 241 / 1435 }, { x: 84 / 509, y: 758 / 1435, width: 345 / 509, height: 240 / 1435 }, { x: 84 / 509, y: 1040 / 1435, width: 345 / 509, height: 240 / 1435 }] },
  { id: 'indie-archive-6-grid', name: 'Indie Archive · Contact Sheet', paper: '#111214', trim: '#d6d3d1', mark: '35mm', season: 'classic', template: '/templates/frames/indie-archive-6-grid.webp', templateAspect: '16 / 9', layoutId: 'film6', hint: '6 foto landscape · grid film 3 × 2', slots: [{ x: 82 / 1376, y: 158 / 768, width: 369 / 1376, height: 204 / 768 }, { x: 493 / 1376, y: 158 / 768, width: 369 / 1376, height: 204 / 768 }, { x: 918 / 1376, y: 158 / 768, width: 369 / 1376, height: 204 / 768 }, { x: 82 / 1376, y: 463 / 768, width: 369 / 1376, height: 204 / 768 }, { x: 493 / 1376, y: 463 / 768, width: 369 / 1376, height: 204 / 768 }, { x: 918 / 1376, y: 463 / 768, width: 369 / 1376, height: 204 / 768 }] },
  { id: 'indie-35mm-6-grid', name: 'Indie Archive · 35mm', paper: '#111214', trim: '#d6d3d1', mark: '35mm', season: 'classic', template: '/templates/frames/indie-35mm-6-grid.webp', templateAspect: '2752 / 1536', layoutId: 'film35six', hint: '6 foto landscape · negatif film 3 × 2', slots: [{ x: 250 / 2752, y: 212 / 1536, width: 690 / 2752, height: 476 / 1536 }, { x: 1025 / 2752, y: 212 / 1536, width: 688 / 2752, height: 476 / 1536 }, { x: 1822 / 2752, y: 212 / 1536, width: 690 / 2752, height: 476 / 1536 }, { x: 250 / 2752, y: 840 / 1536, width: 690 / 2752, height: 476 / 1536 }, { x: 1025 / 2752, y: 840 / 1536, width: 688 / 2752, height: 476 / 1536 }, { x: 1822 / 2752, y: 840 / 1536, width: 690 / 2752, height: 476 / 1536 }] },
  { id: 'kawaii-meow-4-strip', name: 'Kawaii Meow · Cat Strip', paper: '#fff1dc', trim: '#d87496', mark: '🐱', season: 'classic', template: '/templates/frames/kawaii-meow-4-strip.webp', templateAspect: '1536 / 2752', layoutId: 'meow4', hint: '4 foto · strip kucing pastel', slots: [{ x: 456 / 1536, y: 362 / 2752, width: 623 / 1536, height: 418 / 2752 }, { x: 456 / 1536, y: 925 / 2752, width: 623 / 1536, height: 405 / 2752 }, { x: 456 / 1536, y: 1490 / 2752, width: 623 / 1536, height: 405 / 2752 }, { x: 456 / 1536, y: 2046 / 2752, width: 623 / 1536, height: 407 / 2752 }] },
  { id: 'dinosaur-adventure-strip', name: 'Dino adventure · four photos', paper: '#dce4d5', trim: '#22252b', mark: '🦕', season: 'classic', template: '/templates/frames/dinosaur-adventure-strip.webp', templateAspect: '1536 / 2752', layoutId: 'dinosaur4', hint: '4 foto landscape · bingkai dinosaurus', slots: [{ x: 413 / 1536, y: 338 / 2752, width: 710 / 1536, height: 491 / 2752 }, { x: 413 / 1536, y: 866 / 2752, width: 710 / 1536, height: 491 / 2752 }, { x: 413 / 1536, y: 1395 / 2752, width: 710 / 1536, height: 490 / 2752 }, { x: 413 / 1536, y: 1923 / 2752, width: 710 / 1536, height: 490 / 2752 }] },
  { id: 'retro-arcade-strip', name: 'Retro arcade · player one', paper: '#080d3b', trim: '#ec43b7', mark: '🕹️', season: 'classic', template: '/templates/frames/retro-arcade-strip.webp', templateAspect: '1536 / 2752', layoutId: 'retro3', hint: '3 foto landscape · bingkai arcade pixel', slots: [{ x: 347 / 1536, y: 422 / 2752, width: 842 / 1536, height: 531 / 2752 }, { x: 347 / 1536, y: 1114 / 2752, width: 842 / 1536, height: 532 / 2752 }, { x: 347 / 1536, y: 1813 / 2752, width: 842 / 1536, height: 534 / 2752 }] },
  { id: 'newyear-photostrip', name: 'Happy New Year · 3 photos', paper: '#fff4e8', trim: '#b76a9d', mark: '🎉', season: 'newyear', template: '/templates/frames/newyear-photostrip.webp', templateAspect: '1536 / 2752', layoutId: 'newyear3', hint: '3 foto landscape · perayaan Tahun Baru', slots: [{ x: 396 / 1536, y: 454 / 2752, width: 744 / 1536, height: 524 / 2752 }, { x: 396 / 1536, y: 1116 / 2752, width: 744 / 1536, height: 523 / 2752 }, { x: 396 / 1536, y: 1776 / 2752, width: 744 / 1536, height: 523 / 2752 }] },
  { id: 'pastel-memories-strip', name: 'Pastel memories · smile', paper: '#d5e8ff', trim: '#9b78ba', mark: '♡', season: 'classic', template: '/templates/frames/pastel-memories-strip.webp', templateAspect: '1536 / 2752', layoutId: 'blank3', hint: '3 foto persegi · bingkai pastel', slots: [{ x: 451 / 1536, y: 373 / 2752, width: 634 / 1536, height: 633 / 2752 }, { x: 451 / 1536, y: 1060 / 2752, width: 634 / 1536, height: 632 / 2752 }, { x: 451 / 1536, y: 1747 / 2752, width: 634 / 1536, height: 632 / 2752 }] },
  { id: 'happy-day-strip', name: 'Happy day · four moments', paper: '#fff1e9', trim: '#d887a5', mark: '🐻', season: 'classic', template: '/templates/frames/happy-day-strip.webp', templateAspect: '1536 / 2752', layoutId: 'happy4', hint: '4 foto · bingkai Happy Day', slots: [{ x: 503 / 1536, y: 308 / 2752, width: 536 / 1536, height: 429 / 2752 }, { x: 502 / 1536, y: 873 / 2752, width: 536 / 1536, height: 425 / 2752 }, { x: 502 / 1536, y: 1433 / 2752, width: 538 / 1536, height: 423 / 2752 }, { x: 502 / 1536, y: 1992 / 2752, width: 537 / 1536, height: 420 / 2752 }] },
  { id: 'minimal-memories-strip', name: 'Minimal memories · 3 photos', paper: '#f8f2fb', trim: '#a88ba9', mark: '✦', season: 'classic', template: '/templates/frames/minimal-memories-strip.webp', templateAspect: '1536 / 2752', layoutId: 'minimal3', hint: '3 foto persegi · gaya minimalis', slots: [{ x: 452 / 1536, y: 340 / 2752, width: 632 / 1536, height: 647 / 2752 }, { x: 452 / 1536, y: 1052 / 2752, width: 632 / 1536, height: 643 / 2752 }, { x: 452 / 1536, y: 1759 / 2752, width: 632 / 1536, height: 647 / 2752 }] },
  { id: 'christmas-classic-strip', name: 'Merry Christmas · evergreen', paper: '#18543b', trim: '#e9c98e', mark: '✦', season: 'christmas', template: '/templates/frames/christmas-classic-strip.webp', templateAspect: '1536 / 2752', layoutId: 'xmasclassic4', hint: '4 foto persegi · bingkai Natal klasik', slots: [{ x: 541 / 1536, y: 438 / 2752, width: 453 / 1536, height: 422 / 2752 }, { x: 541 / 1536, y: 959 / 2752, width: 453 / 1536, height: 424 / 2752 }, { x: 541 / 1536, y: 1481 / 2752, width: 453 / 1536, height: 424 / 2752 }, { x: 542 / 1536, y: 2004 / 2752, width: 452 / 1536, height: 423 / 2752 }] },
  { id: 'christmas-friends-strip', name: 'Christmas friends · four photos', paper: '#f8e9f0', trim: '#b96f7c', mark: '✦', season: 'christmas', template: '/templates/frames/christmas-friends-strip.webp', templateAspect: '1536 / 2752', layoutId: 'xmasfriends4', hint: '4 foto landscape · teman-teman Natal', slots: [{ x: 342 / 1536, y: 388 / 2752, width: 855 / 1536, height: 457 / 2752 }, { x: 334 / 1536, y: 905 / 2752, width: 866 / 1536, height: 457 / 2752 }, { x: 336 / 1536, y: 1424 / 2752, width: 874 / 1536, height: 457 / 2752 }, { x: 335 / 1536, y: 1942 / 2752, width: 875 / 1536, height: 411 / 2752 }] },
  { id: 'winter', name: 'Winter rose', paper: '#f8f1e5', trim: '#a95554', mark: '✦', season: 'christmas' },
  { id: 'cherry', name: 'Cherry soda', paper: '#fff0ed', trim: '#d83b58', mark: '♥', season: 'christmas' },
  { id: 'rose', name: 'Rose garden', paper: '#f8e7e9', trim: '#ad647b', mark: '❀', season: 'christmas' },
  { id: 'sage', name: 'Sage botanical', paper: '#eaf0e5', trim: '#58755d', mark: '❧', season: 'christmas' },
  { id: 'candy', name: 'Candy stripe', paper: '#fff0f4', trim: '#cb5575', mark: '✿', season: 'christmas' },
  { id: 'gingerbread', name: 'Gingerbread', paper: '#f8e7cf', trim: '#8e5435', mark: '✦', season: 'christmas' },
  { id: 'holly', name: 'Holly berry', paper: '#edf4e9', trim: '#17633c', mark: '✦', season: 'christmas' },
  { id: 'santa', name: 'Santa party', paper: '#fff0ef', trim: '#b91c1c', mark: '✦', season: 'christmas' },
  { id: 'snowflake', name: 'Snowflake', paper: '#edf8ff', trim: '#5692b8', mark: '❄', season: 'christmas' },
  { id: 'disco', name: 'Disco 80s', paper: '#f3e5f0', trim: '#9b4c94', mark: '✦', season: 'newyear' },
  { id: 'checker', name: 'Picnic check', paper: '#fff5e8', trim: '#b65350', mark: '▦', season: 'newyear' },
  { id: 'midnight', name: 'Midnight blue', paper: '#e8eaf2', trim: '#424c75', mark: '☾', season: 'newyear' },
  { id: 'chrome', name: 'Silver star', paper: '#eef0f1', trim: '#64717a', mark: '✧', season: 'newyear' },
  { id: 'champagne', name: 'Champagne toast', paper: '#fff5d8', trim: '#ad8122', mark: '🥂', season: 'newyear' },
  { id: 'fireworks', name: 'Fireworks', paper: '#e9eaf5', trim: '#51459a', mark: '🎆', season: 'newyear' },
  { id: 'countdown', name: 'Midnight countdown', paper: '#e8edf5', trim: '#24365b', mark: '12', season: 'newyear' },
  { id: 'confetti', name: 'Gold confetti', paper: '#fff8e7', trim: '#b08316', mark: '✨', season: 'newyear' },
  { id: 'lavender', name: 'Lavender dream', paper: '#f0eafa', trim: '#8066a8', mark: '✿', season: 'classic' },
  { id: 'lemon', name: 'Lemon cream', paper: '#fff6d9', trim: '#b68a28', mark: '✳', season: 'classic' },
  { id: 'sky', name: 'Baby blue', paper: '#e8f3f7', trim: '#5687a2', mark: '☁', season: 'classic' },
  { id: 'peach', name: 'Peachy', paper: '#fff0e4', trim: '#c77b57', mark: '♡', season: 'classic' },
  { id: 'kraft', name: 'Kraft paper', paper: '#ead6b8', trim: '#70513e', mark: '✎', season: 'classic' },
  { id: 'tropical', name: 'Tropical', paper: '#e8f2e8', trim: '#377c6a', mark: '❋', season: 'classic' },
  { id: 'minimal', name: 'Minimal cream', paper: '#faf8f2', trim: '#867a68', mark: '·', season: 'classic' },
];

export function PhotoboxTool({ seasonalTheme = 'default' }: { seasonalTheme?: SeasonalTheme }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraSource = useRef<MediaStream | null>(null);
  const flippedCamera = useRef<Awaited<ReturnType<typeof createFlippedCamera>> | null>(null);
  const cameraOperation = useRef<AbortController | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const rtcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const sharedShotRef = useRef<SharedShot | null>(null);
  const sharedActionsRef = useRef<{ begin: () => void; countdown: (seconds: number, shotId: string, reset: boolean) => void } | null>(null);
  const roomConnectingRef = useRef(false);
  const previewRenderVersionRef = useRef(0);
  const videoRenderVersionRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const sequenceTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<ShotRecording | null>(null);
  const hostRef = useRef(false);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const conferenceVideoRef = useRef<HTMLVideoElement>(null);
  const [layoutId, setLayoutId] = useState('strip4');
  const [frameId, setFrameId] = useState('winter');
  const [filter, setFilter] = useState('vintage');
  const [sticker, setSticker] = useState('');
  const [delay, setDelay] = useState(3);
  const [photos, setPhotos] = useState<string[]>([]);
  const [liveClips, setLiveClips] = useState<Array<Blob | null>>([]);
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [recordingSlot, setRecordingSlot] = useState<number | null>(null);
  const [renderedPreview, setRenderedPreview] = useState('');
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideo | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraFlipped, setCameraFlipped] = useState(readCameraFlip);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [flashEffectEnabled, setFlashEffectEnabled] = useState(false);
  const [error, setError] = useState('');
  const [shared, setShared] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [roomStatus, setRoomStatus] = useState('Belum terhubung');
  const [isHost, setIsHost] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const [rtcConnected, setRtcConnected] = useState(false);
  const [remoteSnapshot, setRemoteSnapshot] = useState('');
  const layout = LAYOUTS.find((item) => item.id === layoutId)!;
  const [photoAspectWidth, photoAspectHeight] = layout.aspect.split('/').map((value) => Number(value.trim()));
  const photoAspect = photoAspectWidth / photoAspectHeight;
  const gridRows = Math.ceil(layout.count / layout.columns);
  const hasLivePhotos = liveClips.some(Boolean);
  const exportCellHeight = (layout.aspect === '1 / 1' ? 1 : layout.aspect === '4 / 5' ? 1.25 : 1.5) * (1200 - 136 - 24 * (layout.columns - 1)) / layout.columns;
  const exportCanvasHeight = 136 + gridRows * exportCellHeight + (gridRows - 1) * 24 + 120;
  const exportAspect = 1200 / exportCanvasHeight;
  const exportGridAspect = (1200 - 136) / (gridRows * exportCellHeight + (gridRows - 1) * 24);
  const selectedFilter = FILTERS.find((item) => item.id === filter)!.css;
  const frame = FRAMES.find((item) => item.id === frameId)!;
  const seasonalFrameFilter = seasonalTheme === 'christmas' || seasonalTheme === 'newyear';
  const visibleFrames = seasonalFrameFilter ? FRAMES.filter((item) => item.season === seasonalTheme || item.season === 'classic') : FRAMES;
  const frameGroups = [
    { id: 'templates', title: 'Template bergambar', note: 'Susunan foto dan jumlah pose sudah ditentukan.', frames: visibleFrames.filter((item) => item.template || item.overlay) },
    { id: 'christmas', title: 'Tema Natal', note: 'Warna hangat, salju, dan dekorasi Natal.', frames: visibleFrames.filter((item) => item.season === 'christmas' && !item.template && !item.overlay) },
    { id: 'newyear', title: 'Tema Tahun Baru', note: 'Kilau malam dan aksen perayaan.', frames: visibleFrames.filter((item) => item.season === 'newyear' && !item.template && !item.overlay) },
    { id: 'classic', title: 'Bingkai klasik', note: 'Warna sederhana yang bisa dipasangkan dengan grid pilihan.', frames: visibleFrames.filter((item) => item.season === 'classic' && !item.template && !item.overlay) },
  ].filter((group) => group.frames.length > 0);
  const hasFixedLayout = Boolean(frame.layoutId);
  const workflowSteps = [
    { step: 0, label: 'Pilih tema' },
    ...(!hasFixedLayout ? [{ step: 1, label: 'Pilih grid' }] : []),
    { step: 2, label: 'Ambil foto' },
    { step: 3, label: 'Kustomisasi' },
    { step: 4, label: 'Unduh hasil' },
  ];
  const slotEmojis = seasonalTheme === 'christmas' ? ['❄', '✦', '✧', '❄', '✦', '✧'] : seasonalTheme === 'newyear' ? ['🎆', '🥂', '✨', '🎊', '⭐', '🕛'] : seasonalTheme === 'islamic' || seasonalTheme === 'eid' ? ['☾', '✦', '☪', '✧', '❋', '☆'] : seasonalTheme === 'imlek' ? ['福', '🧧', '🏮', '✨', '🪭', '⭐'] : seasonalTheme === 'nyepi' ? ['☁', '☾', '✧', 'ॐ', '☆', '◌'] : seasonalTheme === 'christian' ? ['✝', '✦', '🕊', '✧', '♡', '☆'] : seasonalTheme === 'labour' ? ['✊', '✦', '★', '✧', '✊', '☆'] : seasonalTheme === 'buddhist' ? ['☸', '✦', '🪷', '✧', '☼', '☆'] : seasonalTheme === 'national' ? ['🇮🇩', '✦', '★', '✧', '🇮🇩', '☆'] : ['♡', '✦', '✿', '☁', '☆', '❀'];
  const canContinue = (step !== 2 || photos.length >= layout.count) && !isRecording;
  const framePattern = (id: string) => ({
    sylvanian: 'radial-gradient(circle at 18% 22%,#f3b7ce88 0 3px,transparent 4px),radial-gradient(circle at 78% 72%,#f3b7ce88 0 3px,transparent 4px),linear-gradient(145deg,#fff9fb,#fcecf3)',
    winter: 'radial-gradient(circle at 18% 22%,#fff 0 2px,transparent 3px),radial-gradient(circle at 78% 72%,#fff9 0 2px,transparent 3px),repeating-linear-gradient(135deg,transparent 0 12px,#a9555412 12px 14px)',
    cherry: 'radial-gradient(circle at 20% 30%,#d83b5840 0 5px,transparent 6px),radial-gradient(circle at 75% 70%,#d83b5840 0 7px,transparent 8px)',
    rose: 'radial-gradient(circle at 18% 22%,#ad647b40 0 8px,transparent 9px),radial-gradient(circle at 78% 75%,#f4b8c655 0 12px,transparent 13px)',
    sage: 'repeating-linear-gradient(45deg,transparent 0 12px,#58755d18 12px 14px)',
    candy: 'repeating-linear-gradient(135deg,#fff0f4 0 9px,#cb557522 9px 14px)',
    gingerbread: 'radial-gradient(circle at 20% 28%,#8e543533 0 8px,transparent 9px),radial-gradient(circle at 78% 70%,#c6864d55 0 10px,transparent 11px)',
    holly: 'radial-gradient(circle at 18% 28%,#d526384d 0 5px,transparent 6px),radial-gradient(circle at 78% 72%,#17633c28 0 12px,transparent 13px)',
    santa: 'radial-gradient(circle at 15% 20%,#fff 0 3px,transparent 4px),radial-gradient(circle at 80% 72%,#b91c1c33 0 9px,transparent 10px)',
    snowflake: 'radial-gradient(circle at 18% 22%,#78b8d955 0 6px,transparent 7px),radial-gradient(circle at 78% 72%,#fff 0 4px,transparent 5px)',
    disco: 'radial-gradient(circle at 20% 25%,#fff 0 2px,transparent 3px),radial-gradient(circle at 70% 70%,#d887d255 0 7px,transparent 8px),repeating-linear-gradient(45deg,transparent 0 14px,#9b4c9418 14px 16px)',
    checker: 'conic-gradient(#b6535018 25%,transparent 0 50%,#b6535018 0 75%,transparent 0) 0 0/18px 18px',
    midnight: 'radial-gradient(circle at 20% 24%,#fff 0 2px,transparent 3px),radial-gradient(circle at 76% 72%,#d4b34d77 0 5px,transparent 6px)',
    chrome: 'repeating-linear-gradient(135deg,#eef0f1 0 11px,#94a3b826 11px 14px)',
    champagne: 'radial-gradient(circle at 20% 28%,#d4a82f77 0 4px,transparent 5px),radial-gradient(circle at 80% 70%,#fff 0 5px,transparent 6px)',
    fireworks: 'radial-gradient(circle at 20% 28%,#e6b943 0 2px,transparent 3px),radial-gradient(circle at 80% 70%,#51459a66 0 7px,transparent 8px)',
    countdown: 'repeating-linear-gradient(90deg,transparent 0 18px,#24365b16 18px 20px)',
    confetti: 'radial-gradient(circle at 20% 28%,#b0831677 0 3px,transparent 4px),radial-gradient(circle at 80% 70%,#d8b94f77 0 5px,transparent 6px)',
  } as Record<string, string>)[id] || `radial-gradient(circle at 18% 24%,${frame.trim}44 0 5px,transparent 6px),repeating-linear-gradient(135deg,transparent 0 14px,${frame.trim}18 14px 16px)`;

  useEffect(() => {
    if (seasonalTheme === 'christmas') setFrameId('winter');
    if (seasonalTheme === 'newyear') setFrameId('champagne');
  }, [seasonalTheme]);

  useEffect(() => {
    sharedActionsRef.current = { begin: beginSharedSequence, countdown: runSharedCountdown };
  });
  useEffect(() => () => { if (renderedVideo) URL.revokeObjectURL(renderedVideo.url); }, [renderedVideo]);
  useEffect(() => {
    setRenderedVideo(null);
    return () => { videoRenderVersionRef.current += 1; };
  }, [photos, liveClips, layoutId, frameId, filter, sticker, flashEffectEnabled]);

  useEffect(() => () => {
    window.clearTimeout(sharedShotRef.current?.timeout);
    sharedShotRef.current = null;
    if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
    if (sequenceTimerRef.current !== null) window.clearInterval(sequenceTimerRef.current);
    mediaRecorderRef.current?.cancel();
    socketRef.current?.close();
    rtcRef.current?.close();
    cameraOperation.current?.abort();
    flippedCamera.current?.stop();
    cameraSource.current?.getTracks().forEach((track) => track.stop());
  }, []);
  useEffect(() => {
    for (const video of [videoRef.current, conferenceVideoRef.current]) {
      if (!video) continue;
      video.srcObject = streamRef.current;
      if (streamRef.current) void video.play().catch(() => undefined);
    }
  }, [cameraOn, cameraFlipped, roomCode]);
  useEffect(() => { if (remoteVideoRef.current && remoteStreamRef.current) { remoteVideoRef.current.srcObject = remoteStreamRef.current; void remoteVideoRef.current.play().catch(() => undefined); } }, [roomCode, remoteReady]);
  useEffect(() => {
    if (!shared || !roomCode || !cameraOn || rtcConnected) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current; const socket = socketRef.current;
      if (!video || video.readyState < 2 || socket?.readyState !== WebSocket.OPEN) return;
      const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 240;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      socket.send(JSON.stringify({ type: 'camera-preview', frame: canvas.toDataURL('image/jpeg', .42) }));
    }, 350);
    return () => window.clearInterval(timer);
  }, [shared, roomCode, cameraOn, rtcConnected]);
  useEffect(() => {
    const renderFrame = window.requestAnimationFrame(() => download(false));
    return () => window.cancelAnimationFrame(renderFrame);
  }, [photos, layoutId, frameId, filter, sticker, seasonalTheme, flashEffectEnabled]);

  async function updateCamera(job: (signal: AbortSignal) => Promise<void>, message: string) {
    if (cameraOperation.current) return false;
    const operation = new AbortController();
    cameraOperation.current = operation;
    setCameraBusy(true);
    setError('');
    try {
      await job(operation.signal);
      return !operation.signal.aborted;
    } catch {
      if (!operation.signal.aborted) setError(message);
      return false;
    } finally {
      cameraOperation.current = null;
      if (!operation.signal.aborted) setCameraBusy(false);
    }
  }

  function openCamera() {
    return updateCamera(async (signal) => {
      const source = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 }, aspectRatio: { ideal: 4 / 3 } },
        audio: false,
      });
      try {
        signal.throwIfAborted();
        await useCameraStream(source, cameraFlipped, signal);
        signal.throwIfAborted();
        cameraSource.current = source;
        setCameraOn(true);
      } catch (error) {
        source.getTracks().forEach((track) => track.stop());
        throw error;
      }
    }, 'Kamera tidak dapat dibuka. Periksa izin kamera. Jika perlu, nonaktifkan Balik kamera atau unggah foto.');
  }

  async function useCameraStream(source: MediaStream, flip: boolean, signal: AbortSignal) {
    const corrected = flip ? await createFlippedCamera(source, signal) : null;
    const stream = corrected?.stream ?? source;
    try {
      signal.throwIfAborted();
      const sender = rtcRef.current?.getSenders().find((item) => item.track?.kind === 'video');
      if (sender) await sender.replaceTrack(stream.getVideoTracks()[0]);
      signal.throwIfAborted();
    } catch (error) {
      corrected?.stop();
      throw error;
    }
    flippedCamera.current?.stop();
    flippedCamera.current = corrected;
    streamRef.current = stream;
  }

  function toggleCameraFlip() {
    if (cameraOperation.current || sharedShotRef.current || sequenceTimerRef.current !== null || mediaRecorderRef.current) return;
    const next = !cameraFlipped;
    const source = cameraSource.current;
    const save = () => { setCameraFlipped(next); rememberCameraFlip(next); };
    if (!source) { save(); return; }
    void updateCamera(async (signal) => {
      await useCameraStream(source, next, signal);
      signal.throwIfAborted();
      save();
    }, 'Arah kamera belum bisa diubah di browser ini.');
  }

  async function toggleCamera() {
    if (cameraOperation.current) return;
    if (cameraOn) {
      if (sequenceTimerRef.current !== null) window.clearInterval(sequenceTimerRef.current);
      sequenceTimerRef.current = null;
      setCountdown(null);
      window.clearTimeout(sharedShotRef.current?.timeout);
      sharedShotRef.current = null;
      mediaRecorderRef.current?.cancel();
      mediaRecorderRef.current = null;
      setIsRecording(false);
      setRecordingSlot(null);
      flippedCamera.current?.stop();
      flippedCamera.current = null;
      cameraSource.current?.getTracks().forEach((track) => track.stop());
      cameraSource.current = null;
      streamRef.current = null;
      setCameraOn(false);
      return;
    }
    await openCamera();
  }
  function captureLocalPhoto() {
    if (!videoRef.current || videoRef.current.readyState < 2) return;
    const video = videoRef.current;
    const sourceWidth = video.videoWidth; const sourceHeight = video.videoHeight;
    const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = Math.round(1200 / photoAspect);
    const context = canvas.getContext('2d'); if (!context) return;
    // Keep the saved crop aligned with the preview.
    const targetAspect = canvas.width / canvas.height; const sourceAspect = sourceWidth / sourceHeight;
    const cropWidth = sourceAspect > targetAspect ? sourceHeight * targetAspect : sourceWidth;
    const cropHeight = sourceAspect > targetAspect ? sourceHeight : sourceWidth / targetAspect;
    const cropX = (sourceWidth - cropWidth) / 2; const cropY = (sourceHeight - cropHeight) / 2;
    context.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .88);
  }
  function startShotRecording(index: number, onClip: (clip: Blob | null) => void, sharedRecording = false) {
    if (!streamRef.current) {
      setError('Nyalakan kamera sebelum merekam Live Photo.');
      return null;
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('Browser ini belum mendukung perekaman Live Photo.');
      return null;
    }
    try {
      const webmTypes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const types = sharedRecording ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4', ...webmTypes] : [...webmTypes, 'video/mp4'];
      const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
      const options: MediaRecorderOptions = { mimeType };
      if (sharedRecording) options.videoBitsPerSecond = 1_500_000;
      const recorder = new MediaRecorder(streamRef.current, options);
      const chunks: Blob[] = [];
      let discarded = false;
      let failed = false;
      const active: ShotRecording = {
        stop: () => { if (recorder.state !== 'inactive') recorder.stop(); },
        cancel: () => {
          discarded = true;
          if (recorder.state !== 'inactive') recorder.stop();
        },
      };
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => {
        failed = true;
        setError(`Video pose ${index + 1} gagal direkam. Coba ulangi pose tersebut.`);
      };
      recorder.onstop = () => {
        if (mediaRecorderRef.current === active) {
          mediaRecorderRef.current = null;
          setIsRecording(false);
          setRecordingSlot(null);
        }
        if (!discarded) {
          const clip = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'video/webm' });
          onClip(!failed && clip.size ? clip : null);
          if (!failed && !clip.size) {
            setError(`Video pose ${index + 1} kosong. Coba ulangi pose tersebut.`);
          }
        }
      };
      recorder.start();
      mediaRecorderRef.current = active;
      setError('');
      setIsRecording(true);
      setRecordingSlot(index);
      return active;
    } catch {
      setError('Video Live Photo gagal dimulai. Coba lagi atau gunakan browser lain.');
      return null;
    }
  }
  async function sendSharedCapture(shotId: string, photo: string, clip: Blob | null) {
    const role = hostRef.current ? 'host' : 'guest';
    let encodedClip: string | undefined;
    if (clip && clip.size <= 3 * 1024 * 1024) {
      encodedClip = await new Promise<string | undefined>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => resolve(undefined);
        reader.readAsDataURL(clip.slice(0, clip.size, clip.type.includes('mp4') ? 'video/mp4' : 'video/webm'));
      });
    }
    if (sharedShotRef.current?.id !== shotId || socketRef.current?.readyState !== WebSocket.OPEN) return;
    const message = { type: 'shared-capture', shotId, role, photo };
    let payload = JSON.stringify({ ...message, clip: encodedClip });
    // Keep each capture within the room socket's 5 MiB message limit.
    if (payload.length > 5 * 1024 * 1024) {
      encodedClip = undefined;
      payload = JSON.stringify(message);
    }
    if (clip && !encodedClip) setError('Klip terlalu besar atau gagal dikirim. Coba hitung mundur yang lebih singkat.');
    socketRef.current.send(payload);
    receiveSharedCapture(shotId, role, { photo, clip: encodedClip ? clip : null });
  }
  function receiveSharedCapture(shotId: string, role: SharedRole, capture: SharedCapture) {
    const shot = sharedShotRef.current;
    if (!shot || shot.id !== shotId || shot.captures[role]) return;
    shot.captures[role] = capture;
    const { host, guest } = shot.captures;
    if (!host || !guest) return;
    window.clearTimeout(shot.timeout);
    sharedShotRef.current = null;
    setPhotos((current) => [...current, host.photo, guest.photo].slice(-shot.count));
    setLiveClips((current) => {
      const previousClips = Array.from({ length: shot.previousPhotoCount }, (_, index) => current[index] ?? null);
      return [...previousClips, host.clip, guest.clip].slice(-shot.count);
    });
    setRetakeIndex(null);
    setRoomStatus('Foto kamu dan teman masuk ke grid bersama');
  }
  function startSequence() {
    if (!cameraOn) { void toggleCamera(); return; }
    if (cameraOperation.current || sequenceTimerRef.current !== null || sharedShotRef.current) return;
    const shotIndex = retakeIndex ?? (photos.length >= layout.count ? 0 : photos.length);
    if (photos.length >= layout.count && retakeIndex === null) {
      setPhotos([]);
      setLiveClips([]);
    }
    const recording = startShotRecording(shotIndex, (clip) => {
      setLiveClips((current) => {
        const next = [...current];
        next[shotIndex] = clip;
        return next;
      });
    });
    let remaining = delay; setCountdown(remaining);
    sequenceTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (sequenceTimerRef.current !== null) window.clearInterval(sequenceTimerRef.current);
        sequenceTimerRef.current = null;
        setCountdown(null);
        const photo = captureLocalPhoto();
        if (!photo) {
          recording?.cancel();
          setError('Kamera belum siap. Tunggu sebentar lalu coba lagi.');
          return;
        }
        recording?.stop();
        setPhotos((current) => {
          const next = [...current];
          next[shotIndex] = photo;
          return next.slice(0, layout.count);
        });
        setRetakeIndex(null);
        if (flashEffectEnabled) { setFlash(true); window.setTimeout(() => setFlash(false), 220); }
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  }
  function downloadRenderedPhoto() {
    if (!renderedPreview) { setError('Hasil foto sedang disiapkan. Coba lagi sebentar.'); return; }
    const encoded = renderedPreview.slice(renderedPreview.indexOf(',') + 1);
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `photobox-${frame.id}-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function downloadRenderedVideo() {
    const clips = Array.from({ length: layout.count }, (_, index) => liveClips[index]);
    const missingPoses = clips.flatMap((clip, index) => clip ? [] : [index + 1]);
    if (missingPoses.length) {
      setError(`Klip pose ${missingPoses.join(', ')} belum tersedia. Ambil ulang sesi agar semua pose terekam.`);
      return;
    }
    if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
      setError('Browser ini belum mendukung perekaman grid video.');
      return;
    }
    const renderVersion = videoRenderVersionRef.current;
    setIsExportingVideo(true);
    setError('');
    const urls = clips.map((clip) => URL.createObjectURL(clip!));
    const videos = urls.map((url) => {
      const video = document.createElement('video');
      video.src = url;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      return video;
    });
    let gridStream: MediaStream | undefined;
    let animationFrame = 0;
    let stopTimer = 0;
    let recorderDeadline = 0;
    let preparationTimer = 0;
    try {
      const loadImage = (src?: string) => {
        if (!src) return Promise.resolve(null);
        const image = new Image();
        return new Promise<HTMLImageElement>((resolve, reject) => {
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('Bingkai video gagal dimuat.'));
          image.src = src;
        });
      };
      const [templateImage, overlayImage] = await Promise.race([
        Promise.all([
          loadImage(frame.template),
          loadImage(frame.overlay),
          Promise.all(videos.map((video) => video.play().catch(() => {
            throw new Error('Ada klip pose yang tidak bisa diputar di browser ini.');
          }))),
        ]),
        new Promise<never>((_, reject) => {
          preparationTimer = window.setTimeout(() => reject(new Error('Klip atau bingkai belum bisa dimuat. Ketuk unduh lagi untuk mencoba ulang.')), 12_000);
        }),
      ]);
      window.clearTimeout(preparationTimer);

      const canvas = document.createElement('canvas');
      const width = 1200;
      const rows = Math.ceil(layout.count / layout.columns);
      const gap = frame.template ? 0 : frame.id === 'plain' || frame.id === 'sylvanian' ? 0 : 24;
      const margin = frame.template ? 0 : frame.id === 'plain' || frame.id === 'sylvanian' ? 0 : 68;
      const cellWidth = (width - margin * 2 - gap * (layout.columns - 1)) / layout.columns;
      const cellHeight = cellWidth / photoAspect;
      const topSpace = frame.template || frame.id === 'plain' || frame.id === 'sylvanian' ? 0 : 136;
      const bottomSpace = frame.template || frame.id === 'plain' || frame.id === 'sylvanian' ? 0 : 120;
      const height = frame.template && frame.templateAspect
        ? Math.round(width * Number(frame.templateAspect.split('/')[1].trim()) / Number(frame.templateAspect.split('/')[0].trim()))
        : Math.round(topSpace + rows * cellHeight + (rows - 1) * gap + bottomSpace);
      // Keep tall strips within common video encoder limits and use even H.264 dimensions.
      const scale = Math.min(1, 1920 / Math.max(width, height));
      canvas.width = Math.round(width * scale / 2) * 2;
      canvas.height = Math.round(height * scale / 2) * 2;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Tidak dapat menyiapkan kanvas video.');
      context.scale(canvas.width / width, canvas.height / height);
      const drawCover = (video: HTMLVideoElement, x: number, y: number, w: number, h: number) => {
        const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
        const drawWidth = video.videoWidth * scale;
        const drawHeight = video.videoHeight * scale;
        context.save();
        context.beginPath();
        context.rect(x, y, w, h);
        context.clip();
        context.filter = selectedFilter;
        context.drawImage(video, x + (w - drawWidth) / 2, y + (h - drawHeight) / 2, drawWidth, drawHeight);
        if (flashEffectEnabled) { context.fillStyle = 'rgba(255,255,255,.14)'; context.fillRect(x, y, w, h); }
        context.restore();
      };
      const paint = () => {
        context.fillStyle = frame.paper;
        context.fillRect(0, 0, width, height);
        if (frame.template && frame.slots) {
          frame.slots.forEach((slot, index) => {
            if (!slot.aboveTemplate) drawCover(videos[index], slot.x * width, slot.y * height, slot.width * width, slot.height * height);
          });
          if (templateImage) context.drawImage(templateImage, 0, 0, width, height);
          frame.slots.forEach((slot, index) => {
            if (slot.aboveTemplate) drawCover(videos[index], slot.x * width, slot.y * height, slot.width * width, slot.height * height);
            if (sticker) {
              context.font = `${Math.max(28, Math.min(slot.width * width, slot.height * height) * .18)}px sans-serif`;
              context.textAlign = 'center';
              context.textBaseline = 'middle';
              context.fillText(sticker, (slot.x + slot.width * .82) * width, (slot.y + slot.height * .18) * height);
            }
          });
        } else {
          Array.from({ length: layout.count }, (_, index) => {
            const x = margin + (index % layout.columns) * (cellWidth + gap);
            const y = topSpace + Math.floor(index / layout.columns) * (cellHeight + gap);
            drawCover(videos[index], x, y, cellWidth, cellHeight);
            if (overlayImage) context.drawImage(overlayImage, x, y, cellWidth, cellHeight);
            if (sticker) {
              context.font = `${Math.max(28, Math.min(cellWidth, cellHeight) * .18)}px sans-serif`;
              context.textAlign = 'center';
              context.textBaseline = 'middle';
              context.fillText(sticker, x + cellWidth * .82, y + cellHeight * .18);
            }
          });
          if (frame.id !== 'plain' && frame.id !== 'sylvanian') {
            context.strokeStyle = frame.trim;
            context.lineWidth = 12;
            context.strokeRect(14, 14, width - 28, height - 28);
          }
        }
        animationFrame = window.requestAnimationFrame(paint);
      };
      const mimeType = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
      gridStream = canvas.captureStream(30);
      const recorder = new MediaRecorder(gridStream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      const duration = Math.max(...videos.map((video) => Number.isFinite(video.duration) ? video.duration : 0), 3);
      const recordingTime = Math.min(duration, 15) * 1000;
      await new Promise<void>((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = () => reject(new Error('Grid video gagal direkam. Coba unduh lagi.'));
        recorder.start();
        paint();
        stopTimer = window.setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, recordingTime);
        recorderDeadline = window.setTimeout(() => reject(new Error('Perekaman grid terlalu lama. Ketuk unduh untuk mencoba lagi.')), recordingTime + 5000);
      });
      window.clearTimeout(recorderDeadline);
      window.cancelAnimationFrame(animationFrame);
      gridStream.getTracks().forEach((track) => track.stop());
      gridStream = undefined;
      const recordedBlob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      if (!recordedBlob.size) throw new Error('Rekaman grid kosong. Coba ambil ulang semua pose lalu unduh lagi.');
      let blob: Blob;
      let extension: 'mp4' | 'webm';
      if (recordedBlob.type.includes('mp4')) {
        blob = recordedBlob;
        extension = 'mp4';
      } else {
        let converter: Worker | undefined;
        let conversionTimer = 0;
        try {
          const worker = new Worker(new URL('../../workers/photobox-video.worker.ts', import.meta.url), { type: 'module' });
          converter = worker;
          const mp4Buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
            worker.onmessage = (event: MessageEvent<{ type: 'done' | 'error'; buffer?: ArrayBuffer; error?: string }>) => {
              if (event.data.type === 'done' && event.data.buffer) resolve(event.data.buffer);
              else if (event.data.type === 'error') reject(new Error(event.data.error || 'Grid video gagal dikonversi ke MP4.'));
            };
            worker.onerror = () => reject(new Error('Konversi MP4 gagal dijalankan.'));
            conversionTimer = window.setTimeout(() => reject(new Error('Konversi MP4 melewati batas waktu.')), 45_000);
            worker.postMessage({ video: recordedBlob });
          });
          blob = new Blob([mp4Buffer], { type: 'video/mp4' });
          extension = 'mp4';
        } catch (conversionError) {
          blob = recordedBlob;
          extension = 'webm';
          if (videoRenderVersionRef.current === renderVersion) {
            setError(`MP4 gagal dikonversi. Video tersedia sebagai WebM. ${conversionError instanceof Error ? conversionError.message : ''}`);
          }
        } finally {
          window.clearTimeout(conversionTimer);
          converter?.terminate();
        }
      }
      if (videoRenderVersionRef.current === renderVersion) {
        const file = { url: URL.createObjectURL(blob), filename: `photobox-grid-${Date.now()}.${extension}`, extension };
        setRenderedVideo(file);
        const link = document.createElement('a');
        link.href = file.url;
        link.download = file.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (cause) {
      if (videoRenderVersionRef.current === renderVersion) {
        setError(cause instanceof Error ? cause.message : 'Grid video gagal dibuat. Coba browser lain.');
      }
    } finally {
      window.clearTimeout(preparationTimer);
      window.clearTimeout(recorderDeadline);
      window.clearTimeout(stopTimer);
      window.cancelAnimationFrame(animationFrame);
      gridStream?.getTracks().forEach((track) => track.stop());
      setIsExportingVideo(false);
      videos.forEach((video) => { video.pause(); video.src = ''; });
      urls.forEach((url) => URL.revokeObjectURL(url));
    }
  }
  async function connectRoom(action: 'create' | 'join') {
    if (cameraOperation.current || roomConnectingRef.current || roomCode) return;
    roomConnectingRef.current = true;
    if (!streamRef.current && !await openCamera()) {
      roomConnectingRef.current = false;
      return;
    }
    let attempts = 0;
    const openSocket = () => {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws/photobox`);
    socketRef.current = socket; setRoomStatus(action === 'join' && attempts ? `Mencari room… percobaan ${attempts + 1}/5` : 'Menghubungkan…');
    let opened = false;
    const retryJoin = () => {
      if (action !== 'join' || attempts >= 4) { roomConnectingRef.current = false; return false; }
      attempts += 1; setRoomStatus(`Room belum terlihat, mencoba lagi (${attempts}/4)…`);
      retryTimerRef.current = window.setTimeout(openSocket, 900 * attempts); return true;
    };
    socket.onopen = () => { opened = true; socket.send(JSON.stringify(action === 'create' ? { type: 'create' } : { type: 'join', code: joinCode.trim().toUpperCase() })); };
    socket.onmessage = async (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'created') { roomConnectingRef.current = false; setRoomCode(message.code); hostRef.current = true; setIsHost(true); setRoomStatus('Menunggu teman bergabung'); }
      if (message.type === 'joined') { roomConnectingRef.current = false; setRoomCode(message.code); setRoomStatus('Terhubung ke sesi'); }
      if (message.type === 'error') { if (message.code === 'ROOM_UNAVAILABLE' && retryJoin()) { socket.close(); return; } roomConnectingRef.current = false; setRoomStatus(message.message); }
      if (message.type === 'shutter' && hostRef.current) sharedActionsRef.current?.begin();
      if (message.type === 'peer-left') {
        cancelSharedShot();
        setRemoteReady(false); setRtcConnected(false); setRemoteSnapshot(''); setRoomStatus('Teman terputus'); rtcRef.current?.close(); rtcRef.current = null;
      }
      if (message.type === 'camera-preview' && message.frame) setRemoteSnapshot(message.frame);
      if (message.type === 'peer-joined') {
        setRoomStatus('Teman bergabung · menyambungkan video');
        if (hostRef.current && streamRef.current) {
          const pc = createPeer(); streamRef.current.getTracks().forEach((track) => pc.addTrack(track, streamRef.current!));
          const offer = await pc.createOffer(); await pc.setLocalDescription(offer); if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'offer', description: pc.localDescription }));
        }
      }
      if (message.type === 'offer' && streamRef.current) {
        const pc = createPeer(); streamRef.current.getTracks().forEach((track) => pc.addTrack(track, streamRef.current!));
        await pc.setRemoteDescription(message.description); await flushPendingIce(pc); const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'answer', description: pc.localDescription }));
      }
      if (message.type === 'answer' && rtcRef.current) { await rtcRef.current.setRemoteDescription(message.description); await flushPendingIce(rtcRef.current); }
      if (message.type === 'ice' && message.candidate) { const pc = rtcRef.current; if (pc?.remoteDescription) await pc.addIceCandidate(message.candidate); else pendingIceRef.current.push(message.candidate); }
      if (message.type === 'shared-capture' && message.shotId === sharedShotRef.current?.id && message.role === (hostRef.current ? 'guest' : 'host')) {
        if (typeof message.photo === 'string' && message.photo.startsWith('data:image/jpeg;base64,')) {
          let clip: Blob | null = null;
          if (typeof message.clip === 'string' && /^data:video\/(?:mp4|webm);base64,/.test(message.clip)) {
            try { clip = await (await fetch(message.clip)).blob(); } catch { /* Keep the JPEG if the clip is unreadable. */ }
          }
          receiveSharedCapture(message.shotId, message.role, { photo: message.photo, clip });
        } else if (message.photo === null) {
          cancelSharedShot();
          setError('Kamera teman belum siap. Coba ambil foto lagi.');
        }
      }
      if (message.type === 'countdown' && !hostRef.current && message.shotId) sharedActionsRef.current?.countdown(message.value, message.shotId, Boolean(message.reset));
      if (message.type === 'layout') setLayoutId(message.layoutId);
      if (message.type === 'frame') setFrameId(message.frameId);
    };
    socket.onclose = () => { if (!opened && retryJoin()) return; cancelSharedShot(); if (roomConnectingRef.current && retryTimerRef.current === null) roomConnectingRef.current = false; if (!roomConnectingRef.current && roomCode) setRoomStatus('Sesi berakhir'); };
    socket.onerror = () => { if (action !== 'join') setRoomStatus('Koneksi sesi gagal. Periksa koneksi internet lalu coba lagi.'); };
    };
    setRoomStatus('Menghubungkan…'); openSocket();
  }
  async function flushPendingIce(pc: RTCPeerConnection) { const candidates = pendingIceRef.current.splice(0); for (const candidate of candidates) await pc.addIceCandidate(candidate); }
  function createPeer() {
    rtcRef.current?.close(); pendingIceRef.current = []; remoteStreamRef.current = null; setRemoteReady(false); setRtcConnected(false); setRemoteSnapshot(''); const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] }); rtcRef.current = pc;
    pc.onicecandidate = (event) => { if (event.candidate) socketRef.current?.send(JSON.stringify({ type: 'ice', candidate: event.candidate })); };
    pc.onconnectionstatechange = () => { const connected = pc.connectionState === 'connected'; setRtcConnected(connected); if (connected) setRoomStatus('Video tersambung'); else if (pc.connectionState === 'failed') setRoomStatus('Video memakai sambungan cadangan'); };
    pc.ontrack = (event) => { const incoming = event.streams[0] || new MediaStream([event.track]); remoteStreamRef.current = incoming; if (remoteVideoRef.current) { remoteVideoRef.current.srcObject = incoming; void remoteVideoRef.current.play().catch(() => undefined); } setRemoteReady(true); setRoomStatus('Video tersambung'); };
    return pc;
  }
  function sharedCountdown() {
    if (socketRef.current?.readyState !== WebSocket.OPEN) { setRoomStatus('Hubungkan ke room sebelum mengambil foto bersama.'); return; }
    if (hostRef.current) beginSharedSequence();
    else socketRef.current.send(JSON.stringify({ type: 'shutter' }));
  }
  function beginSharedSequence() {
    if (cameraOperation.current || sharedShotRef.current || sequenceTimerRef.current !== null || mediaRecorderRef.current) return;
    const shotId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const resetGrid = photos.length >= layout.count;
    socketRef.current?.send(JSON.stringify({ type: 'countdown', value: delay, shotId, reset: resetGrid }));
    runSharedCountdown(delay, shotId, resetGrid);
  }
  function cancelSharedShot() {
    const shot = sharedShotRef.current;
    if (!shot) return;
    window.clearTimeout(shot.timeout);
    sharedShotRef.current = null;
    if (sequenceTimerRef.current !== null) window.clearInterval(sequenceTimerRef.current);
    sequenceTimerRef.current = null;
    mediaRecorderRef.current?.cancel();
    setCountdown(null);
  }
  function runSharedCountdown(seconds: number, shotId: string, resetGrid: boolean) {
    if (cameraOperation.current) {
      socketRef.current?.send(JSON.stringify({ type: 'shared-capture', shotId, role: 'guest', photo: null }));
      setError('Tunggu kamera selesai diatur, lalu ulangi foto bersama.');
      return;
    }
    if (sharedShotRef.current || sequenceTimerRef.current !== null || mediaRecorderRef.current || ![3, 5, 10].includes(seconds)) return;
    if (resetGrid) { setPhotos([]); setLiveClips([]); }
    const firstSlot = resetGrid ? 0 : photos.length;
    const timeout = window.setTimeout(() => {
      cancelSharedShot();
      setError('Hasil pose dari teman belum diterima. Coba ambil foto lagi.');
    }, (seconds + 20) * 1000);
    sharedShotRef.current = { id: shotId, count: layout.count, previousPhotoCount: firstSlot, captures: {}, timeout };
    const shotIndex = Math.min(firstSlot + (hostRef.current ? 0 : 1), layout.count - 1);
    let photo: string | undefined;
    let capturedClip: Blob | null | undefined;
    const recording = startShotRecording(shotIndex, (clip) => {
      capturedClip = clip;
      if (photo) void sendSharedCapture(shotId, photo, clip);
    }, true);
    let remaining = seconds; setCountdown(remaining);
    sequenceTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (sequenceTimerRef.current !== null) window.clearInterval(sequenceTimerRef.current);
        sequenceTimerRef.current = null;
        setCountdown(null);
        photo = captureLocalPhoto();
        if (!photo) {
          cancelSharedShot();
          const socket = socketRef.current;
          if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'shared-capture', shotId, role: hostRef.current ? 'host' : 'guest', photo: null }));
          setError('Kamera belum siap saat hitung mundur selesai. Coba ambil foto lagi.');
          return;
        }
        if (recording && capturedClip === undefined) recording.stop();
        else void sendSharedCapture(shotId, photo, capturedClip ?? null);
        if (flashEffectEnabled) { setFlash(true); window.setTimeout(() => setFlash(false), 220); }
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  }
  function addUploads(files: FileList | null) {
    if (!files) return;
    Promise.all(Array.from(files).slice(0, layout.count - photos.length).map((file) => new Promise<string>((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(file); }))).then((images) => setPhotos((current) => [...current, ...images].slice(0, layout.count)));
  }
  async function renderPhotoTemplate(triggerDownload: boolean, exportPhotos: string[], renderVersion: number) {
    if (!frame.template || !frame.slots) return;
    try {
      const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error(`Tidak dapat memuat ${src}`)); image.src = src; });
      const templateImage = await loadImage(frame.template);
      const photoImages = await Promise.all(exportPhotos.map((src) => loadImage(src).catch(() => null)));
      const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = Math.round(canvas.width * templateImage.naturalHeight / templateImage.naturalWidth);
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      ctx.fillStyle = frame.paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const renderSlot = (slot: PhotoSlot, index: number) => {
        const x = slot.x * canvas.width; const y = slot.y * canvas.height; const width = slot.width * canvas.width; const height = slot.height * canvas.height;
        const image = photoImages[index];
        if (image) {
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip(); ctx.filter = selectedFilter;
          const scale = Math.max(width / image.width, height / image.height); const drawWidth = image.width * scale; const drawHeight = image.height * scale;
          ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
          if (flashEffectEnabled) { ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, y, width, height); }
          ctx.restore();
        } else {
          ctx.fillStyle = '#e5f5fb'; ctx.fillRect(x, y, width, height); ctx.fillStyle = '#6f97a5'; ctx.font = 'bold 32px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`POSE ${index + 1}`, x + width / 2, y + height / 2);
        }
      };
      frame.slots.forEach((slot, index) => { if (!slot.aboveTemplate) renderSlot(slot, index); });
      ctx.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
      frame.slots.forEach((slot, index) => { if (slot.aboveTemplate) renderSlot(slot, index); });
      if (sticker) frame.slots.forEach((slot, index) => {
        if (!exportPhotos[index]) return;
        const x = (slot.x + slot.width * .82) * canvas.width;
        const y = (slot.y + slot.height * .18) * canvas.height;
        ctx.font = `${Math.max(28, Math.min(slot.width * canvas.width, slot.height * canvas.height) * .18)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sticker, x, y);
      });
      if (renderVersion !== previewRenderVersionRef.current) return;
      const imageData = canvas.toDataURL('image/jpeg', .94); setRenderedPreview(imageData);
      if (triggerDownload) { const link = document.createElement('a'); link.download = `${frame.id}-photobox-${Date.now()}.jpg`; link.href = imageData; link.click(); }
    } catch {
      if (renderVersion === previewRenderVersionRef.current) setError('Bingkai gagal dimuat. Muat ulang halaman lalu coba lagi.');
    }
  }
  function download(triggerDownload = true) {
    const renderVersion = ++previewRenderVersionRef.current;
    const exportPhotos = photos.slice(0, layout.count);
    if (!exportPhotos.length && triggerDownload) return;
    if (frame.template) { void renderPhotoTemplate(triggerDownload, exportPhotos, renderVersion); return; }
    const plain = frame.id === 'plain';
    const fullFrame = frame.id === 'sylvanian';
    const minimalOutput = plain || fullFrame;
    const theme = minimalOutput ? 'classic' : seasonalTheme === 'default' ? frame.season : seasonalTheme;
    const isChristmas = theme === 'christmas'; const isNewYear = theme === 'newyear';
    const accent = frame.trim;
    const accentBright = isChristmas ? '#17633c' : isNewYear ? '#d4a82f' : frame.paper;
    const width = 1200; const columns = layout.columns; const rows = Math.ceil(layout.count / columns); const gap = minimalOutput ? 0 : 24; const margin = minimalOutput ? 0 : 68;
    const topSpace = minimalOutput ? 0 : 136; const bottomSpace = minimalOutput ? 0 : 120;
    const cellW = (width - margin * 2 - gap * (columns - 1)) / columns; const cellH = cellW / photoAspect;
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = topSpace + rows * cellH + (rows - 1) * gap + bottomSpace;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const roundRect = (x: number, y: number, w: number, h: number, radius: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); };
    const drawSpark = (x: number, y: number, radius: number, color: string) => {
      ctx.save(); ctx.translate(x, y); ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, radius * .12); ctx.lineCap = 'round';
      for (let ray = 0; ray < 4; ray += 1) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, -radius); ctx.lineTo(0, radius); ctx.stroke(); }
      ctx.restore();
    };
    const drawSnowflake = (x: number, y: number, radius: number) => {
      ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#78a9c1'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let ray = 0; ray < 6; ray += 1) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -radius); ctx.moveTo(0, -radius * .62); ctx.lineTo(-radius * .22, -radius * .84); ctx.moveTo(0, -radius * .62); ctx.lineTo(radius * .22, -radius * .84); ctx.stroke(); }
      ctx.restore();
    };
    ctx.fillStyle = frame.paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (isChristmas) {
      ctx.fillStyle = `${frame.trim}0d`; ctx.fillRect(0, 0, width, canvas.height);
      for (let y = 18; y < canvas.height; y += 118) for (let x = 28 + ((y / 118) % 2) * 48; x < width; x += 112) frame.id === 'holly' || frame.id === 'sage' ? drawSpark(x, y, 8, accentBright) : drawSnowflake(x, y, 15);
    } else if (isNewYear) {
      for (let i = 0; i < 84; i += 1) { const x = (i * 173 + 41) % width; const y = (i * 281 + 27) % canvas.height; drawSpark(x, y, 6 + (i % 4) * 2, i % 3 === 0 ? '#667895' : '#d0a52b'); }
      ctx.fillStyle = 'rgba(23,37,84,.045)'; ctx.fillRect(0, 0, width, canvas.height);
    }
    if (!minimalOutput) {
      ctx.strokeStyle = accent; ctx.lineWidth = 12; roundRect(14, 14, width - 28, canvas.height - 28, 34); ctx.stroke();
      ctx.strokeStyle = accentBright; ctx.lineWidth = 4; roundRect(31, 31, width - 62, canvas.height - 62, 27); ctx.stroke();
      const title = isChristmas ? 'MERRY CHRISTMAS' : isNewYear ? 'HAPPY NEW YEAR · 2027' : `${frame.mark} ${frame.name.toUpperCase()} ${frame.mark}`;
      ctx.fillStyle = accent; roundRect(margin, 38, width - margin * 2, 68, 26); ctx.fill();
      ctx.fillStyle = '#fffdf8'; ctx.font = 'bold 34px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(title, width / 2, 72);
      ctx.fillStyle = accentBright; ctx.font = 'bold 26px Georgia'; ctx.fillText(isChristmas ? '✦  SEASON OF JOY  ✦' : isNewYear ? '✦  CHEERS TO NEW BEGINNINGS  ✦' : '✦  A LITTLE MOMENT TO KEEP  ✦', width / 2, canvas.height - 56);
    }
    let loaded = 0; let overlayReady = !frame.overlay;
    const maybePaint = () => { if (renderVersion === previewRenderVersionRef.current && loaded === exportPhotos.length && overlayReady) paint(); };
    const imgs = exportPhotos.map((src) => { const img = new Image(); img.onload = () => { loaded++; maybePaint(); }; img.onerror = () => { loaded++; maybePaint(); }; img.src = src; return img; });
    const overlayImage = frame.overlay ? new Image() : null;
    if (overlayImage && frame.overlay) { overlayImage.onload = () => { overlayReady = true; maybePaint(); }; overlayImage.onerror = () => { overlayReady = true; maybePaint(); }; overlayImage.src = frame.overlay; }
    function paint() {
      if (renderVersion !== previewRenderVersionRef.current) return;
      Array.from({ length: layout.count }, (_, index) => {
        const img = imgs[index];
        const x = margin + (index % columns) * (cellW + gap); const y = topSpace + Math.floor(index / columns) * (cellH + gap);
        if (!minimalOutput) {
          ctx!.save(); ctx!.shadowColor = 'rgba(50,28,20,.24)'; ctx!.shadowBlur = 18; ctx!.shadowOffsetY = 8; ctx!.fillStyle = frame.paper; roundRect(x - 20, y - 24, cellW + 40, cellH + 52, 18); ctx!.fill(); ctx!.restore();
          ctx!.strokeStyle = accent; ctx!.lineWidth = 9; roundRect(x - 16, y - 20, cellW + 32, cellH + 44, 15); ctx!.stroke();
          ctx!.strokeStyle = accentBright; ctx!.lineWidth = 3; roundRect(x - 7, y - 11, cellW + 14, cellH + 26, 10); ctx!.stroke();
        }
        ctx!.save(); ctx!.beginPath(); ctx!.rect(x, y, cellW, cellH); ctx!.clip();
        if (img) {
          ctx!.filter = selectedFilter;
          const scale = Math.max(cellW / img.width, cellH / img.height); const iw = img.width * scale; const ih = img.height * scale;
          ctx!.drawImage(img, x + (cellW - iw) / 2, y + (cellH - ih) / 2, iw, ih);
          if (flashEffectEnabled) { ctx!.fillStyle = 'rgba(255,255,255,.14)'; ctx!.fillRect(x, y, cellW, cellH); }
        } else {
          ctx!.fillStyle = `${frame.trim}12`; ctx!.fillRect(x, y, cellW, cellH);
          if (!fullFrame) {
            if (isChristmas) drawSnowflake(x + cellW / 2, y + cellH * .43, Math.min(cellW, cellH) * .06);
            else if (isNewYear) drawSpark(x + cellW / 2, y + cellH * .43, Math.min(cellW, cellH) * .06, accentBright);
            ctx!.fillStyle = accent; ctx!.font = 'bold 22px Georgia'; ctx!.textAlign = 'center'; ctx!.textBaseline = 'middle'; ctx!.fillText(`POSE ${index + 1}`, x + cellW / 2, y + cellH * .58);
          }
        }
        ctx!.restore();
        if (overlayImage?.complete && overlayImage.naturalWidth) ctx!.drawImage(overlayImage, x, y, cellW, cellH);
        if (isChristmas) { if (frame.id === 'holly' || frame.id === 'sage') { drawSpark(x + 20, y + 22, 11, accentBright); drawSpark(x + cellW - 20, y + 22, 11, accentBright); } else { drawSnowflake(x + 20, y + 22, 12); drawSnowflake(x + cellW - 20, y + 22, 12); } }
        if (isNewYear) { drawSpark(x + 20, y + 22, 11, '#d0a52b'); drawSpark(x + cellW - 20, y + 22, 11, '#d0a52b'); }
        if (!minimalOutput) { ctx!.fillStyle = accent; ctx!.font = 'bold 17px Georgia'; ctx!.textAlign = 'center'; ctx!.textBaseline = 'middle'; ctx!.fillText(`${frame.mark}  POSE ${index + 1}  ${frame.mark}`, x + cellW / 2, y + cellH + 9); }
      });
      if (sticker) exportPhotos.forEach((_, index) => {
        const x = margin + (index % columns) * (cellW + gap) + cellW * .82;
        const y = topSpace + Math.floor(index / columns) * (cellH + gap) + cellH * .18;
        ctx!.font = `${Math.max(28, Math.min(cellW, cellH) * .18)}px sans-serif`;
        ctx!.textAlign = 'center';
        ctx!.textBaseline = 'middle';
        ctx!.fillText(sticker, x, y);
      });
      const edition = isChristmas ? 'christmas' : isNewYear ? 'new-year-2027' : 'classic';
      const imageData = canvas!.toDataURL('image/jpeg', .94); setRenderedPreview(imageData);
      if (triggerDownload) { const a = document.createElement('a'); a.download = `${edition}-photobox-${Date.now()}.jpg`; a.href = imageData; a.click(); }
    }
    maybePaint();
  }

  function renderLivePhotoCell(index: number) {
    const photo = photos[index];
    return <div className="relative h-full w-full overflow-hidden">
      {photo
        ? <img src={photo} alt={`Foto pose ${index + 1}`} className="absolute inset-0 h-full w-full object-cover" style={{ filter: selectedFilter }} />
        : <div className="absolute inset-0 grid place-items-center text-xs text-[#8b7770]">{`Pose ${index + 1}`}</div>}
      {flashEffectEnabled && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] bg-white/[.14]" />}
      {frame.overlay && <img src={frame.overlay} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill" />}
      {sticker && photo && <span className="pointer-events-none absolute right-[8%] top-[8%] text-2xl drop-shadow">{sticker}</span>}
    </div>;
  }
  function renderLivePhotoPreview() {
    const renderSlotButton = (index: number) => <button type="button" onClick={() => setRetakeIndex(index)} aria-label={`Pilih pose ${index + 1} untuk diambil ulang`} aria-pressed={retakeIndex === index} title={`Klik untuk mengambil ulang pose ${index + 1}`} className={`block h-full w-full cursor-pointer overflow-hidden border-0 p-0 text-left ${retakeIndex === index ? 'ring-4 ring-inset ring-[#a95554]' : ''}`}>{renderLivePhotoCell(index)}</button>;
    const templateSlots = frame.slots?.map((slot, index) => !slot.aboveTemplate && <div key={index} className="absolute" style={{ left: `${slot.x * 100}%`, top: `${slot.y * 100}%`, width: `${slot.width * 100}%`, height: `${slot.height * 100}%` }}>{renderSlotButton(index)}</div>);
    const overlaySlots = frame.slots?.map((slot, index) => slot.aboveTemplate && <div key={index} className="absolute z-20" style={{ left: `${slot.x * 100}%`, top: `${slot.y * 100}%`, width: `${slot.width * 100}%`, height: `${slot.height * 100}%` }}>{renderSlotButton(index)}</div>);
    return <div className="relative mx-auto w-full max-w-[440px] overflow-hidden rounded-xl shadow-lg" style={{ aspectRatio: frame.templateAspect || layout.aspect, backgroundColor: frame.paper, backgroundImage: frame.template ? undefined : framePattern(frame.id) }}>
      {frame.slots
        ? templateSlots
        : <div className="absolute inset-[8%] grid gap-2" style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${Math.ceil(layout.count / layout.columns)}, minmax(0, 1fr))` }}>{Array.from({ length: layout.count }, (_, index) => <div key={index} className={`overflow-hidden rounded-md border border-white/80 shadow-sm ${retakeIndex === index ? 'ring-4 ring-[#a95554]' : ''}`}>{renderSlotButton(index)}</div>)}</div>}
      {frame.template && <img src={frame.template} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill" />}
      {overlaySlots}
      {!frame.template && <div className="pb-grain pointer-events-none absolute inset-0 z-20" />}
    </div>;
  }

  return <div data-step={step} className={`photobox-tool photobox-theme-${seasonalTheme} overflow-hidden rounded-[28px] border border-[#e9d9c7] bg-[#fbf7ef] text-[#433733] shadow-xl shadow-[#68433b]/10`}>
    <style>{`.pb-grain:after{content:"";pointer-events:none;position:absolute;inset:0;opacity:.12;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.28'/%3E%3C/svg%3E")}`}</style>
    <header className="relative overflow-hidden border-b border-[#eadbc9] bg-gradient-to-br from-[#fff9ef] via-[#f8eee1] to-[#f4e5df] px-6 py-7 sm:px-9">
      <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full bg-[#d89a83]/15 blur-2xl" />
      <div className="relative flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.24em] text-[#a05c54]"> {seasonalTheme === 'christmas' ? '✦ MERRY CHRISTMAS · PHOTOBOOTH ✦' : seasonalTheme === 'newyear' ? '✦ NEW YEAR · 2027 EDITION ✦' : seasonalTheme === 'default' ? 'A LITTLE WINTER MAGIC' : `${seasonalTheme.toUpperCase()} · SPECIAL MOMENTS`}</p><h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#573b38] sm:text-4xl">Photobox <span className="text-[#b87568]">{seasonalTheme === 'christmas' ? '❄' : seasonalTheme === 'newyear' ? '✦' : '♡'}</span></h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#796661]">{seasonalTheme === 'christmas' ? 'Bingkai momen Natalmu dengan strip foto penuh salju dan cahaya.' : seasonalTheme === 'newyear' ? 'Rayakan cerita baru dengan strip foto penuh kilau dan confetti.' : seasonalTheme === 'default' ? 'Simpan momen kecil dalam bingkai hangat ala kamera analog.' : 'Rayakan momen spesial dengan bingkai pilihanmu.'}</p></div><span className="photobox-edition-badge rounded-full border border-[#e7cbbb] bg-white/70 px-3 py-1.5 text-xs font-medium text-[#91554f]">{seasonalTheme === 'christmas' ? 'MERRY & BRIGHT' : seasonalTheme === 'newyear' ? '🥂 CHEERS TO 2027' : seasonalTheme === 'default' ? '♡ WINTER EDITION' : '✦ SPECIAL EDITION'}</span></div>
    </header>
      <div className="flex gap-2 px-4 pt-4 sm:px-7"><button onClick={() => setShared(false)} className={`rounded-full px-4 py-2 text-xs font-semibold ${!shared ? 'bg-[#a95554] text-white' : 'border border-[#eaded1] bg-white text-[#705b55]'}`}>Solo</button><button onClick={() => setShared(true)} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${shared ? 'bg-[#a95554] text-white' : 'border border-[#eaded1] bg-white text-[#705b55]'}`}><Users size={14}/> Sesi bersama</button></div>
      {shared && <section className="mx-4 mt-4 rounded-2xl border border-[#eadbc9] bg-white/70 p-4 sm:mx-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-serif font-semibold">Sesi bersama</h2><p className="mt-1 text-xs text-[#8b7770]">{roomStatus}{roomCode ? ` · ${roomCode}` : ''}</p></div>{roomCode && <button onClick={() => void navigator.clipboard?.writeText(roomCode)} className="inline-flex items-center gap-1 rounded-lg bg-[#f7e9df] px-3 py-2 text-xs font-semibold text-[#89554d]"><Copy size={13}/> Salin kode</button>}</div><div className="mt-3 flex flex-wrap gap-2"><button onClick={() => connectRoom('create')} disabled={!!roomCode} className="rounded-lg bg-[#a95554] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Buat room</button><input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="XMAS-123456" className="w-32 rounded-lg border border-[#eaded1] bg-white px-3 py-2 text-xs uppercase"/><button onClick={() => connectRoom('join')} disabled={!!roomCode || !joinCode} className="rounded-lg border border-[#e4d4c6] bg-white px-3 py-2 text-xs font-semibold text-[#654944] disabled:opacity-50">Gabung</button></div>{roomCode && <div className="mt-3"><div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-[#806a63]"><Video size={13}/>{remoteReady ? 'Video conference · foto masuk ke grid bersama' : 'Menunggu kamera teman tersambung…'}</div><div className="grid max-w-md grid-cols-2 gap-2"><div className="relative aspect-video overflow-hidden rounded-xl border-2 border-white bg-[#e8dcd0] shadow-sm"><video ref={conferenceVideoRef} autoPlay playsInline muted className="h-full w-full object-cover" style={{ filter: selectedFilter }}/><span className="absolute bottom-1 left-1 rounded-full bg-black/50 px-2 py-0.5 text-[9px] text-white">Kamu</span></div><div className="relative aspect-video overflow-hidden rounded-xl border-2 border-white bg-[#e8dcd0] shadow-sm"><video ref={remoteVideoRef} autoPlay playsInline muted className="h-full w-full object-cover" style={{ filter: selectedFilter, display: rtcConnected ? 'block' : 'none' }}/>{!rtcConnected && remoteSnapshot && <img src={remoteSnapshot} alt="Preview kamera teman" className="h-full w-full object-cover"/>}{!rtcConnected && !remoteSnapshot && <div className="absolute inset-0 grid place-items-center text-xs text-[#806a63]">Menyambungkan video…</div>}<span className="absolute bottom-1 left-1 rounded-full bg-black/50 px-2 py-0.5 text-[9px] text-white">Teman</span></div></div><p className="mt-2 text-[10px] text-[#8b7770]">{isHost ? 'Kamu mengatur shutter. Setiap shutter menggabungkan kamera kalian menjadi satu foto di grid yang sama.' : 'Satu shutter mengambil foto dari kedua kamera; keduanya masuk ke grid yang sama.'}</p></div>}</section>}
      <nav aria-label="Tahapan Photobox" className="mx-4 mt-4 rounded-2xl border border-[#eadbc9] bg-white/70 p-4 sm:mx-7">
        <ol className={`grid grid-cols-2 gap-2 ${workflowSteps.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-5'}`}>
          {workflowSteps.map((item, index) => <li key={item.label} aria-current={step === item.step ? 'step' : undefined} className={`rounded-xl px-3 py-2 text-center text-xs font-semibold ${step === item.step ? 'bg-[#a95554] text-white' : 'bg-[#f7efe7] text-[#806a63]'}`}><span className="mr-1.5">{index + 1}.</span>{item.label}</li>)}
        </ol>
        <div className="mt-3 flex justify-between gap-2">
          <BackButton onClick={() => setStep(step === 2 && hasFixedLayout ? 0 : Math.max(0, step - 1))} disabled={step === 0 || isRecording}>Kembali</BackButton>
          {step < 4 ? <button type="button" onClick={() => setStep(step === 0 ? (hasFixedLayout ? 2 : 1) : Math.min(4, step + 1))} disabled={!canContinue} className="rounded-xl bg-[#a95554] px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">{step === 2 && photos.length < layout.count ? `Lengkapi foto (${photos.length}/${layout.count})` : 'Lanjut'}</button> : <button type="button" onClick={() => { setStep(0); setPhotos([]); setLiveClips([]); setRetakeIndex(null); setSticker(''); }} className="rounded-xl bg-[#a95554] px-5 py-2 text-sm font-semibold text-white">Sesi baru</button>}
        </div>
      </nav>
      <div data-step={step} className="photobox-workflow grid gap-6 p-4 sm:p-7 lg:grid-cols-[1.1fr_.9fr]">
      <section><div className="mb-3 flex items-center justify-between"><div><h2 className="font-serif text-lg font-semibold">Pilih layout</h2><p className="mt-0.5 text-[11px] text-[#8b7770]">Foto tetap tersimpan saat ganti grid atau bingkai ♡</p></div><span className="text-xs text-[#8b7770]">{LAYOUTS.length} grid</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{LAYOUTS.map((item) => <button key={item.id} onClick={() => { setLayoutId(item.id); if (frame.layoutId && frame.layoutId !== item.id) { const fallbackFrame = seasonalTheme === 'newyear' ? 'champagne' : 'winter'; setFrameId(fallbackFrame); if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'frame', frameId: fallbackFrame })); } if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'layout', layoutId: item.id })); }} className={`photobox-layout-card rounded-2xl border p-3 text-left transition ${layoutId === item.id ? 'photobox-layout-card-selected border-[#bd8172] bg-[#f7e9df] ring-2 ring-[#e7c9ba]/60' : 'border-[#eaded1] bg-white/70 hover:border-[#d7aa9a]'}`}><div className="mx-auto mb-3 flex w-[72px] items-center justify-center rounded-md border-2 p-1.5 shadow-sm" style={{ aspectRatio: item.previewAspect || item.aspect, backgroundColor: frame.paper, borderColor: frame.trim }}><div className="grid h-full w-full gap-1" style={{ gridTemplateColumns: `repeat(${item.columns}, 1fr)`, gridTemplateRows: `repeat(${Math.ceil(item.count / item.columns)}, 1fr)` }}>{Array.from({ length: item.count }, (_, i) => photos[i] ? <img key={i} src={photos[i]} alt={`Pratinjau foto ${i + 1}`} className="h-full w-full rounded-[3px] object-cover" style={{ filter: selectedFilter }} /> : <span key={i} className="photobox-layout-placeholder grid place-items-center rounded-[3px] text-[9px]" style={{ background: `linear-gradient(145deg, ${frame.paper}, ${frame.trim}55)`, color: frame.trim }}><span>{slotEmojis[i % slotEmojis.length]}</span><small>{frame.mark}</small></span>)}</div></div><span className="block text-xs font-semibold">{item.name}</span><span className="mt-1 block text-[10px] text-[#8b7770]">{item.note}</span></button>)}</div>
      <div className="mt-6 mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-serif text-xl font-semibold">Pilih tema bingkai</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[#8b7770]">Pilih desain dahulu. Template bergambar sudah memiliki jendela dan susunan foto tetap; bingkai polos bisa dipasangkan dengan grid pilihanmu.</p>
        </div>
        <span className="rounded-full border border-[#eaded1] bg-white/75 px-3 py-1.5 text-xs text-[#8b7770]">{visibleFrames.length} desain {seasonalTheme === 'default' ? 'tersedia' : seasonalTheme === 'christmas' ? 'Natal' : seasonalTheme === 'newyear' ? 'Tahun Baru' : 'spesial'}</span>
      </div>
      <div className="mx-auto max-w-[1600px] space-y-7">
        {frameGroups.map((group) => <section key={group.id} aria-labelledby={`photobox-frame-group-${group.id}`} className="border-t border-[#eadbc9]/80 pt-4 first:border-0 first:pt-0">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div><h3 id={`photobox-frame-group-${group.id}`} className="font-serif text-lg font-semibold text-[#573b38]">{group.title}</h3><p className="mt-0.5 text-xs text-[#8b7770]">{group.note}</p></div>
            <span className="shrink-0 rounded-full bg-[#f7efe7] px-2.5 py-1 text-[10px] font-medium text-[#8b7770]">{group.frames.length} desain</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 2xl:grid-cols-4">
            {group.frames.map((item) => {
              const fixedLayout = LAYOUTS.find((candidate) => candidate.id === item.layoutId);
              const artwork = item.template || item.overlay;
              return <button key={item.id} type="button" aria-pressed={frameId === item.id} onClick={() => { setFrameId(item.id); if (item.layoutId) { setLayoutId(item.layoutId); if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'layout', layoutId: item.layoutId })); } if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'frame', frameId: item.id })); }} className={`photobox-frame-choice group rounded-xl border p-2.5 text-left transition ${frameId === item.id ? 'ring-2 ring-[#e7c9ba]/70' : 'border-[#eaded1] bg-white/75 hover:-translate-y-0.5 hover:border-[#d7aa9a]'}`}>
                <div className={`photobox-frame-thumb relative mb-2.5 flex w-full items-center justify-center overflow-hidden rounded-lg border ${artwork ? 'photobox-frame-thumb-artwork' : ''}`} style={{ borderColor: item.trim, color: item.trim, backgroundColor: item.paper, backgroundImage: framePattern(item.id) }}>
                  {artwork ? <img src={artwork} alt={`${item.name} preview`} loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-contain" /> : <div className="photobox-frame-art-sample flex h-full w-full flex-col items-center justify-center gap-1.5"><span className="text-3xl">{item.mark}</span><span className="rounded-full border border-current/40 bg-white/50 px-2 py-0.5 text-[8px] font-semibold tracking-[.12em]">GRID FLEKSIBEL</span></div>}
                  <span className="absolute right-2 top-2 rounded-full bg-white/85 px-2 py-0.5 text-[9px] font-semibold text-[#806a63] shadow-sm">{fixedLayout ? `${fixedLayout.count} foto` : 'Bebas'}</span>
                </div>
                <span className="block truncate text-[13px] font-semibold leading-5 text-[#573b38]">{item.name}</span>
                <span className="mt-0.5 block truncate text-[10px] leading-4 text-[#9a7e72]">{item.hint || (fixedLayout ? `${fixedLayout.name} · layout bawaan` : 'Bisa dipasangkan dengan layout pilihan')}</span>
              </button>;
            })}
          </div>
        </section>)}
      </div>
      <div className="mt-6 mb-2 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Nuansa film</h2><Sparkles size={16} className="text-[#b87869]" /></div><div className="flex flex-wrap gap-2">{FILTERS.map((item) => <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-full border px-3 py-1.5 text-xs transition ${filter === item.id ? 'border-[#b97a6b] bg-[#b97a6b] text-white' : 'border-[#eaded1] bg-white/70 text-[#705b55]'}`}>{item.label}</button>)}</div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs text-[#796661]"><Timer size={15} /> Hitung mundur <select value={delay} onChange={(e) => setDelay(Number(e.target.value))} className="rounded-lg border border-[#eaded1] bg-white px-2 py-1.5 text-[#573b38]">{[3,5,10].map((n) => <option key={n}>{n}</option>)}</select> detik</label><label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#eaded1] bg-white px-3 py-2 text-xs font-medium text-[#705b55] hover:border-[#bd8172]"><ImagePlus size={15} /> Unggah foto<input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addUploads(e.target.files)} /></label></div>
      </section>
      <section><div className="mb-3 flex items-center justify-between"><h2 className="font-serif text-lg font-semibold">Studio foto</h2><span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: `${frame.trim}18`, color: frame.trim }}>{Math.min(photos.length, layout.count)} / {layout.count} foto</span></div><div className="photobox-studio-grid grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#796661]"><Camera size={14} /> Kamera · crop pas {photoAspectWidth}:{photoAspectHeight}</div>
          <div className="photobox-camera-frame relative mx-auto w-full overflow-hidden rounded-2xl border-[7px] bg-[#e8dcd0] shadow-md" style={{ aspectRatio: layout.aspect, borderColor: frame.trim, backgroundColor: frame.paper, borderWidth: frame.id === 'plain' ? 0 : undefined }}>
            <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ filter: selectedFilter, display: cameraOn ? 'block' : 'none' }} />
            {!cameraOn && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3" style={{ backgroundColor: frame.paper, color: frame.trim }}><Camera size={38} strokeWidth={1.2} /><span className="text-sm">Kamera siap mengabadikan</span><span>{frame.mark} {frame.name} {frame.mark}</span></div>}
            {frame.overlay && <img src={frame.overlay} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill" />}
            {flash && <div className="absolute inset-0 z-20 bg-white" />}
            {countdown !== null && <div className="absolute inset-0 z-20 grid place-items-center bg-black/20"><span className="font-serif text-7xl font-bold text-white drop-shadow-lg">{countdown}</span></div>}
            <div className="pb-grain pointer-events-none absolute inset-0 z-30" />
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={toggleCamera} disabled={cameraBusy || countdown !== null || isRecording} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#e4d4c6] bg-white px-3 py-2.5 text-sm font-medium text-[#654944] hover:bg-[#fffaf5] disabled:opacity-50">{cameraOn ? <X size={16} /> : <Video size={16} />}{cameraOn ? 'Matikan kamera' : 'Buka kamera'}</button>
            <button onClick={shared ? sharedCountdown : startSequence} disabled={cameraBusy || countdown !== null || isRecording} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#a95554] px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#914949] disabled:opacity-50"><Camera size={16} />{countdown !== null ? `Merekam pose ${recordingSlot === null ? '' : recordingSlot + 1}` : retakeIndex !== null ? `Ambil ulang pose ${retakeIndex + 1}` : photos.length >= layout.count ? 'Ulangi sesi' : 'Ambil foto'}</button>
          </div>
          <button type="button" onClick={toggleCameraFlip} title="Balik kiri-kanan" aria-pressed={cameraFlipped}
            disabled={cameraBusy || countdown !== null || isRecording}
            className="mr-2 mt-2 inline-flex items-center gap-2 rounded-xl border border-[#e4d4c6] bg-white px-3 py-2 text-xs font-semibold text-[#654944] aria-pressed:bg-[#f7e9df] disabled:opacity-50">
            <FlipHorizontal2 size={16} aria-hidden="true" /> Balik kamera
          </button>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#eaded1] bg-white/80 px-3 py-2 text-xs text-[#705b55]"><input type="checkbox" checked={flashEffectEnabled} onChange={(event) => setFlashEffectEnabled(event.target.checked)} className="accent-[#a95554]" /> Efek flash putih di foto dan video</label>
          {step === 2 && <p className="mt-2 text-center text-[11px] text-[#8b7770]">Klik foto pada grid untuk memilih pose yang ingin diulang.</p>}
        </div>
        <div><div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#796661]"><span className="inline-flex items-center gap-2"><Sparkles size={14} />{hasLivePhotos ? 'Preview Live Photo' : 'Preview grid photobox'}</span><span>{layout.name}</span></div>{photos.length ? renderLivePhotoPreview() : <div className="photobox-preview-stage relative flex w-full items-center justify-center overflow-hidden rounded-2xl border-[7px] shadow-md" style={{ aspectRatio: frame.templateAspect || layout.aspect, backgroundColor: frame.paper, borderColor: frame.trim, borderWidth: frame.id === 'plain' ? 0 : undefined, backgroundImage: frame.id === 'plain' ? 'none' : framePattern(frame.id) }}><span className="pointer-events-none absolute left-3 top-3 text-xl opacity-80">{frame.id !== 'plain' && (seasonalTheme === 'christmas' ? '✦' : seasonalTheme === 'newyear' ? '🎆' : frame.mark)}</span><span className="pointer-events-none absolute right-3 top-3 text-xl opacity-80">{frame.id !== 'plain' && (seasonalTheme === 'christmas' ? '✧' : seasonalTheme === 'newyear' ? '🥂' : frame.mark)}</span><span className="pointer-events-none absolute bottom-3 left-3 text-xl opacity-80">{frame.id !== 'plain' && (seasonalTheme === 'christmas' ? '❄' : seasonalTheme === 'newyear' ? '✨' : frame.mark)}</span><span className="pointer-events-none absolute bottom-3 right-3 text-xl opacity-80">{frame.id !== 'plain' && (seasonalTheme === 'christmas' ? '✦' : seasonalTheme === 'newyear' ? '🎊' : frame.mark)}</span>{renderedPreview && <img src={renderedPreview} alt="Preview hasil photobox sama persis dengan file unduhan" className="relative z-10 max-h-[96%] max-w-[94%] object-contain shadow-lg" />}</div>}<p className="mt-1.5 text-[10px] text-[#927b72]">{photos.length ? 'Klik salah satu foto untuk mengulang pose tersebut.' : 'Preview grid akan terisi setelah foto pertama diambil.'}</p></div>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-[#a23e3e]">{error}</p>}</section>
    </div>
    <section hidden={step !== 3} aria-label="Kustomisasi hasil" className="mx-4 mb-5 rounded-2xl border border-[#eadbc9] bg-white/70 p-4 sm:mx-7">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-serif text-lg font-semibold">Sentuhan akhir</h2><p className="mt-1 text-xs text-[#8b7770]">Pilih nuansa film dan stiker; lanjut secara manual kapan saja.</p></div><Sparkles size={18} className="text-[#b87869]" /></div>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setSticker('')} aria-pressed={!sticker} className={`rounded-full border px-3 py-2 text-xs ${!sticker ? 'border-[#b97a6b] bg-[#b97a6b] text-white' : 'border-[#eaded1] bg-white text-[#705b55]'}`}>Tanpa stiker</button>{slotEmojis.map((item) => <button key={item} type="button" onClick={() => setSticker(item)} aria-pressed={sticker === item} className={`rounded-full border px-3 py-2 text-lg ${sticker === item ? 'border-[#b97a6b] bg-[#f7e9df]' : 'border-[#eaded1] bg-white'}`}>{item}</button>)}</div>
      <p className="mt-3 text-[11px] leading-5 text-[#8b7770]">Kustomisasi tidak memakai timer; tekan Lanjut saat sudah siap. Filter dan stiker ikut dirender ke JPEG.</p>
      {hasLivePhotos ? renderLivePhotoPreview() : renderedPreview && <img src={renderedPreview} alt="Pratinjau hasil kustomisasi" className="mx-auto mt-4 max-h-[34rem] max-w-full rounded-xl object-contain shadow-md" />}
    </section>
    <section hidden={step !== 4} aria-label="Unduh hasil Photobox" className="mx-4 mb-5 rounded-2xl border border-[#eadbc9] bg-white/70 p-4 sm:mx-7">
      <h2 className="text-center font-serif text-2xl font-semibold">Hasilmu siap</h2>
      <div className="mx-auto mt-5 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
        <button type="button" disabled={!renderedPreview} onClick={downloadRenderedPhoto} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#a95554] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Download size={17} /> Unduh grid JPEG</button>
        {renderedVideo
          ? <a href={renderedVideo.url} download={renderedVideo.filename} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#a95554] bg-white px-5 py-3 text-sm font-semibold text-[#914949]"><Download size={17} /> Unduh grid {renderedVideo.extension === 'mp4' ? 'MP4' : 'WebM'}</a>
          : <button type="button" disabled={isExportingVideo} onClick={() => void downloadRenderedVideo()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#a95554] bg-white px-5 py-3 text-sm font-semibold text-[#914949] disabled:opacity-50"><Download size={17} /> {isExportingVideo ? 'Membuat MP4…' : 'Unduh grid MP4'}</button>}
      </div>
      <p role="status" className="text-center text-xs text-[#8b7770] empty:hidden [&:not(:empty)]:mt-2">{isExportingVideo ? 'Video sedang dibuat. Tetap buka halaman ini sampai selesai.' : renderedVideo ? 'Video siap. Ketuk tombol unduh lagi jika file belum tersimpan.' : ''}</p>
      {error && <p role="alert" className="mt-3 text-center text-xs text-[#a23e3e]">{error}</p>}
      {renderedVideo ? <video key={renderedVideo.url} src={renderedVideo.url} autoPlay loop muted playsInline controls aria-label="Pratinjau video grid photobox" className="mx-auto mt-4 max-h-[70vh] max-w-full rounded-xl object-contain shadow-lg" /> : hasLivePhotos ? <div className="mx-auto mt-4 max-h-[70vh] overflow-auto">{renderLivePhotoPreview()}</div> : renderedPreview && <img src={renderedPreview} alt="Hasil akhir Photobox" className="mx-auto mt-4 max-h-[38rem] max-w-full rounded-xl object-contain shadow-lg" />}
    </section>
    <footer className="flex flex-wrap items-center justify-center gap-2 border-t border-[#eadbc9] bg-[#f8f0e6] px-4 py-3 text-xs text-[#947b70]"><Sparkles size={13} /> made for the moments you want to keep <span>♡</span></footer>
  </div>;
}
