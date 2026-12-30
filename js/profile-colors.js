// Shared avatar-color palette -- used by auth-header.js (the header
// avatar's colored ring) and account.js (the customization picker) so
// both agree on the same value -> colour mapping.
window.FRC_AVATAR_COLORS = [
  { value: "blue", color: "oklch(0.521 0.168 261.7)" },
  { value: "red", color: "oklch(0.567 0.174 31.3)" },
  { value: "orange", color: "oklch(0.572 0.1375 54)" },
  { value: "amber", color: "oklch(0.549 0.1098 84.5)" },
  { value: "green", color: "oklch(0.537 0.1096 163)" },
  { value: "teal", color: "oklch(0.525 0.0857 213.2)" },
  { value: "purple", color: "oklch(0.525 0.181 290.1)" },
  { value: "pink", color: "oklch(0.56 0.19 349.4)" },
];

window.FRC_AVATAR_COLOR_CSS = {};
window.FRC_AVATAR_COLORS.forEach(function (c) { window.FRC_AVATAR_COLOR_CSS[c.value] = c.color; });
