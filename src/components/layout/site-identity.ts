export const developerProfile = "https://github.com/makarmee";

export const mainLinks = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
] as const;

export const footerLinks = [
  ...mainLinks.slice(1),
  { href: "/credits", label: "Credits & Licenses" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Use" },
] as const;

export const unofficialProject = "EFCC is an independent fan project. It has no affiliation with, endorsement from, or sponsorship by Konami.";
