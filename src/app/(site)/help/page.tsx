import { ChevronDown } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CreateCardLink } from "../../../components/layout/site-brand";
import { SiteDocument } from "../../../components/layout/site-document";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/help", "Help & Guide", "Follow the illustrated EFCC editor guide to create, save, and export a custom football player card.");

const steps = [
  {
    id: "choose-a-card", label: "Card", title: "1. Choose a card type, template, and frame", image: "card",
    alt: "Card Configuration with Epic selected, template and frame thumbnails, and the card preview beside them.",
    content: <p>In <strong>Card Configuration</strong> (<strong>Card</strong> on mobile), pick <strong>Epic</strong>, <strong>Big Time</strong>, <strong>Show Time</strong>, or <strong>Highlight</strong>. Pick a template, then a frame from its compatible options. If a different template requires changes to your draft, review those changes before applying them.</p>,
  },
  {
    id: "player-details", label: "Player", title: "2. Enter player details", image: "player",
    alt: "Player Information showing Casey Vale, an overall rating of 105, and centre forward beside the card preview.",
    content: <p>Open <strong>Player Information</strong> (<strong>Player</strong> on mobile) and enter a name, choose a position, and set a whole-number overall rating from 90 to 112. For a <strong>Big Time</strong> card, also enter a date. You can save a draft without those details, then complete them before export.</p>,
  },
  {
    id: "team-mark", label: "Team", title: "3. Pick a team mark", image: "team",
    alt: "Browse teams open with the Club option selected and fictional club results listed.",
    content: <p>From <strong>Club / National Team</strong> (<strong>Team</strong> on mobile), select <strong>Browse teams</strong>. Choose <strong>Club</strong> or <strong>National team</strong>, search, and choose a result. In the search box, Up and Down move through matches and Enter selects one. Available crests depend on the build. <Link href="/credits">See asset availability</Link></p>,
  },
  {
    id: "portrait", label: "Portraits", title: "4. Upload and position portraits", image: "images",
    alt: "Player Images with a portrait layer selected, supporting controls in the sidebar, and transform handles on the card.",
    content: <>
      <p>Use <strong>Choose or drop PNGs</strong> in <strong>Player Images</strong> (<strong>Images</strong> on mobile) to add transparent PNG files. Check the template’s layer limit in the panel.</p>
      <ul>
        <li>Select a layer, drag it into place, or use the numeric position controls. Use the corner and rotation handles to scale and rotate it.</li>
        <li>Open <strong>Crop image</strong> to trim the visible area, or use <strong>Flip horizontal</strong> to mirror it.</li>
        <li>When the template supports more than one layer, use the layer list to reorder or remove portraits.</li>
      </ul>
    </>,
  },
  {
    id: "adjust-and-save", label: "Text and saving", title: "5. Adjust text and save your progress", image: "text",
    alt: "Typography controls for player text sizes with the finished card visible beside them.",
    content: <p>Open <strong>Typography</strong> (<strong>Text</strong> on mobile) to adjust the text sizes your template supports. Use <strong>Undo</strong> or <strong>Redo</strong> in the editor header to review recent edits. <strong>Reset All</strong> asks for confirmation before clearing the card. The editor saves automatically in this browser. Check the save status below the header before closing the tab.</p>,
  },
  {
    id: "export", label: "Export", title: "6. Download or share your card", image: "export",
    alt: "Export dialog with the PNG filename field, 1x, 2x, and 3x choices, and the Download PNG button.",
    content: <p>Choose <strong>Export</strong>, complete any missing requirements shown in the dialog, and set your filename and resolution. Choose <strong>1×</strong>, <strong>2×</strong>, or <strong>3×</strong>, then select <strong>Download PNG</strong>. On browsers with native file sharing, use <strong>Prepare to share</strong> and then <strong>Share PNG</strong>.</p>,
  },
] as const;

const questions = [
  ["Is EFCC free?", "Yes. You can create and download cards for free."],
  ["Do I need an account?", "No. Open the editor and start creating."],
  ["Which card types are supported?", "Epic, Big Time, Show Time, and Highlight."],
  ["Which image formats are accepted?", "The editor accepts PNG portraits with transparency."],
  ["Why must my player image be transparent?", "Transparent pixels let the card artwork show through around the player. Remove the photo background and export a PNG with transparency before uploading."],
  ["Why are some frames unavailable?", "Each template offers a compatible set of frames designed for its card style and layout."],
  ["Why does Big Time require a date?", "The date is part of the Big Time design. You can leave it empty while editing and fill it in before export."],
  ["Where is my project saved?", "Your current project and its portraits are stored in this browser’s IndexedDB. Return using the same browser profile and website address. Clearing this site’s data removes the saved project."],
  ["Can I use EFCC on mobile?", "Yes. The preview sits above the Card, Player, Team, Images, and Text tabs on smaller screens."],
  ["How do I export a high-resolution card?", "Open Export and choose 2× or 3× to multiply the template’s width and height before downloading."],
  ["Why might some club crests be unavailable?", "The real club crest pack is restricted to local evaluation. The standard build offers the available club fixtures and national flags."],
  ["Is EFCC affiliated with Konami?", "EFCC is an independent fan project with no affiliation, endorsement, or sponsorship from Konami."],
] as const;

export default function HelpPage() {
  return (
    <SiteDocument title="Help & Guide" intro="Create your first card, from choosing a template to exporting the finished PNG.">
      <div className="site-guide">
        <nav className="site-guide-nav" aria-label="Guide sections">
          {steps.map(({ id, label }) => <a key={id} href={`#${id}`}>{label}</a>)}
          <a href="#faq">FAQ</a>
        </nav>
        <section className="site-steps" aria-labelledby="guide-title">
          <h2 id="guide-title">Build your first card</h2>
          {steps.map(({ id, title, image, alt, content }) => (
            <section key={id} id={id} className="site-step">
              <div>
                <h3>{title}</h3>
                {content}
              </div>
              <a href={`/site/guide/${image}.webp`} className="site-guide-image">
                <Image src={`/site/guide/${image}.webp`} alt={alt} width={1280} height={850} sizes="(max-width: 704px) calc(100vw - 32px), 600px" />
                <span className="sr-only">Open full-size screenshot</span>
              </a>
            </section>
          ))}
        </section>
        <section id="faq" className="site-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Frequently asked questions</h2>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
        <div><CreateCardLink /></div>
      </div>
    </SiteDocument>
  );
}
