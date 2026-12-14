import liloStitchFrameB from "../assets/images/frames/lilo_stitch_frames/lilo_stitch_frame_b.png";
import xmasFrameB from "../assets/images/frames/xmas_party_frames/finance_sect_xmas_party_strip.png";
//! Photo Strip Preview Constants Start

// Frame overlay options
export const frameOptions = [
  {
    id: null,
    name: "No Frame",
    supportedLayouts: ["a", "b", "c", "d"],
    imagePath: null,
  },
  {
    id: "lilo_stitch",
    name: "Lilo & Stitch",
    supportedLayouts: ["b"], // Only layout B is supported
    imagePath: liloStitchFrameB,
  },
  {
    id: "christmas_party",
    name: "Christmas Party",
    supportedLayouts: ["b"], // Only layout B is supported
    imagePath: xmasFrameB,
  },
];

// Pastel color palette options
export const colorOptions = [
  { color: "#ffffff", name: "White" },
  { color: "#FFB6C1", name: "Pastel Pink" },
  { color: "#ADD8E6", name: "Pastel Blue" },
  { color: "#BDFCC9", name: "Pastel Green" },
  { color: "#FFDAB9", name: "Peach" },
  { color: "#E6E6FA", name: "Lavender" },
];

// Photo filter options for photostrip photos
export const filterOptions = [
  {
    id: "original",
    name: "Original",
    subtitle: "No Filter",
    className: "photo-filter-original",
    cssVar: "--photo-filter-original",
  },
  {
    id: "noir",
    name: "Noir",
    subtitle: "Dark Room B&W",
    className: "photo-filter-noir",
    cssVar: "--photo-filter-noir",
  },
  {
    id: "natural-glow",
    name: "Natural Glow",
    subtitle: "Warm Portra Film",
    className: "photo-filter-natural-glow",
    cssVar: "--photo-filter-natural-glow",
  },
  {
    id: "studio-soft",
    name: "Studio Soft",
    subtitle: "Glam Beauty B&W",
    className: "photo-filter-studio-soft",
    cssVar: "--photo-filter-studio-soft",
  },
  {
    id: "kodak-gold",
    name: "Kodak Gold",
    subtitle: "90s Soft Matte",
    className: "photo-filter-kodak-gold",
    cssVar: "--photo-filter-kodak-gold",
  },
  {
    id: "ccd",
    name: "CCD",
    subtitle: "Y2K Chrome",
    className: "photo-filter-ccd",
    cssVar: "--photo-filter-ccd",
  },
];

//! Photo Strip Preview Constants End
