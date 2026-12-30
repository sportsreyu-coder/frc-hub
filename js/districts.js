// Shared by account.js and auth-modal.js (the district dropdown when
// creating a team), so the list isn't hardcoded twice.
//
// FIRST creates/renames districts occasionally, so this list may drift
// out of date -- "other" is always offered as a fallback rather than
// blocking a team whose district isn't listed here yet.
window.FRC_DISTRICTS = [
  { value: "chesapeake", label: "FIRST Chesapeake District" },
  { value: "michigan", label: "FIRST In Michigan" },
  { value: "indiana", label: "FIRST Indiana Robotics" },
  { value: "israel", label: "FIRST Israel District" },
  { value: "mid-atlantic", label: "FIRST Mid-Atlantic District" },
  { value: "new-england", label: "FIRST New England District" },
  { value: "north-carolina", label: "FIRST North Carolina District" },
  { value: "ontario", label: "FIRST Ontario District" },
  { value: "pacific-northwest", label: "FIRST Pacific Northwest District" },
  { value: "south-carolina", label: "FIRST South Carolina District" },
  { value: "peachtree", label: "Peachtree District (Georgia)" },
  { value: "none", label: "Not in a district (regional-only)" },
  { value: "other", label: "Other / not listed here" },
];
