import { ChevronDown } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CreateCardLink } from "../../../components/layout/site-brand";
import { SiteDocument } from "../../../components/layout/site-document";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/help", "Help & Guide", "Follow the illustrated EFCC editor guide to create, save, and export a custom football player card.");

const steps = [
  {
    id: "choose-a-card", label: "Card", title: "1. Choose a card type, template, and frame", image: "card-selection",
    alt: "The Compatible frames gallery shows four choices for a Big Time template. The checked gold frame appears in the live preview.",
    content: <p>In <strong>Card Configuration</strong> (<strong>Card</strong> on mobile), pick <strong>Epic</strong>, <strong>Big Time</strong>, <strong>Show Time</strong>, or <strong>Highlight</strong>. Choose a template, then pick a frame under <strong>Compatible frames</strong>. If a different template requires changes to your draft, review those changes before applying them.</p>,
  },
  {
    id: "player-details", label: "Player", title: "2. Enter player details", image: "player-info",
    alt: "Player Information and the live preview show C. Ronaldo as a centre forward rated 112, with the Big Time date set to 5 May 2009.",
    content: <p>Open <strong>Player Information</strong> (<strong>Player</strong> on mobile) and enter a name, choose a position, and set a whole-number overall rating from 90 to 112. For a <strong>Big Time</strong> card, also enter a date. You can save a draft without those details, then complete them before export.</p>,
  },
  {
    id: "team-mark", label: "Team", title: "3. Pick a team mark", image: "team-selection",
    alt: "The Club tab lists suggested teams and marks Manchester United as selected. Its crest appears in the card preview.",
    content: <p>From <strong>Club / National Team</strong> (<strong>Team</strong> on mobile), select <strong>Browse teams</strong> and choose <strong>Club</strong> or <strong>National team</strong>. Pick a suggestion or search the catalog to see up to five matches. In the search box, Up and Down move through matches and Enter selects one. Use <strong>Clear selection</strong> to remove the current team mark. <Link href="/credits">See asset availability</Link></p>,
  },
  {
    id: "portrait", label: "Portraits", title: "4. Upload and position portraits", image: "image-editing",
    alt: "Player Images lists two Ronaldo portraits. The front layer is selected, with resize and rotation handles visible in the preview.",
    content: <>
      <p>Use <strong>Choose or drop images</strong> in <strong>Player Images</strong> (<strong>Images</strong> on mobile). Add still PNG, JPEG, or WebP images up to 10 MB each. Check the template’s layer limit in the panel.</p>
      <ul>
        <li>Select a layer and drag it into place, or use the position fields. Use the handles to scale and rotate the visible image.</li>
        <li>Use <strong>Reset Transformation</strong> to reset position, scale, and rotation. The portrait keeps its image edits.</li>
        <li>Use the arrow buttons in the layer list to change the stacking order. Use the trash button to remove a portrait.</li>
      </ul>
      <h4>Edit a portrait</h4>
      <p>Select the pencil button on the portrait or beside its layer to open <strong>Edit Player Image</strong>.</p>
      <ul>
        <li>Use <strong>Crop</strong> to trim the image. Use <strong>Flip Horizontal</strong> to mirror it.</li>
        <li>Use <strong>AI Background Removal</strong> to remove a background in your browser. Use <strong>Eraser</strong> and <strong>Restore Brush</strong> to refine the result.</li>
        <li>Use <strong>Bottom Cut</strong> for a straight or curved edge. Use <strong>Bottom Fade</strong> for a gradual transition.</li>
        <li>Use <strong>Pan preview</strong> to move the zoomed view. Use <strong>Undo</strong> or <strong>Redo</strong> to revisit draft edits.</li>
        <li>Select <strong>Apply</strong> to keep all edits as one change. Select <strong>Cancel</strong> to discard the draft.</li>
      </ul>
      <p><strong>Reset All</strong> inside the image editor restores the original portrait and keeps its card transformation. Apply the reset to save it.</p>
    </>,
  },
  {
    id: "adjust-and-save", label: "Text and saving", title: "5. Adjust text and save your progress", image: "typography",
    alt: "Typography sliders for player name, overall rating, position, and date beside the finished Big Time card.",
    content: <p>Open <strong>Typography</strong> (<strong>Text</strong> on mobile) and use the sliders or pixel fields to adjust the text sizes your template supports. <strong>Reset all font sizes</strong> restores the template’s defaults. Use <strong>Undo</strong> or <strong>Redo</strong> in the editor header to revisit recent edits. Wait for <strong>Saved locally</strong> before closing the tab.</p>,
  },
  {
    id: "export", label: "Export", title: "6. Download or share your card", image: "image-export",
    alt: "The Export card dialog shows 2× selected for a 960 × 1376 PNG, a filename field, and the Download PNG button.",
    content: <p>Choose <strong>Export</strong> and complete any requirements listed in the dialog. Select <strong>1×</strong>, <strong>2×</strong>, or <strong>3×</strong> and check the resulting dimensions. Set the filename and select <strong>Download PNG</strong>. When direct file sharing is available, choose <strong>Prepare to share</strong> and then <strong>Share PNG</strong>. You can also share the downloaded file manually.</p>,
  },
] as const;

const questions = [
  ["Is EFCC free?", "Yes. You can create and download cards for free."],
  ["Do I need an account?", "No. Open the editor and start creating."],
  ["Which card types are supported?", "Epic, Big Time, Show Time, and Highlight."],
  ["Which image formats are accepted?", "The editor accepts still PNG, JPEG, and WebP images. Existing transparency is preserved."],
  ["How do I remove a background?", "Open Edit Player Image and select Remove Background under AI Background Removal. The first run downloads the model and runtime from EFCC. The browser processes the portrait locally."],
  ["How do I edit a fully transparent portrait?", "Open Edit Image from the layer list. Use Restore Brush or reset the effect that hid the image. Apply the changes to restore it on the card."],
  ["Why are some frames unavailable?", "Each template offers a compatible set of frames designed for its card style and layout."],
  ["Why does Big Time require a date?", "The date is part of the Big Time design. You can leave it empty while editing and fill it in before export."],
  ["Where is my project saved?", "Your current project and its portraits are stored in this browser’s IndexedDB. Return using the same browser profile and website address. Clearing this site’s data removes the saved project."],
  ["Can I use EFCC on mobile?", "Yes. The preview sits above the Card, Player, Team, Images, and Text tabs on smaller screens."],
  ["How do I export a high-resolution card?", "Open Export and choose 2× or 3× to multiply the template’s width and height before downloading."],
  ["Why might some club crests be unavailable?", "The bundled crest pack covers selected clubs. Builds with that pack disabled offer fictional club fixtures and national flags."],
  ["Is EFCC affiliated with Konami?", "EFCC is an independent fan project with no affiliation, endorsement, or sponsorship from Konami."],
] as const;

export default function HelpPage() {
  return (
    <SiteDocument title="Help & Guide" intro="Create your first card, from choosing a template to exporting the finished PNG. Open any screenshot to see it at full size.">
      <div className="site-guide">
        <nav className="site-guide-nav" aria-label="Guide sections">
          {steps.map(({ id, label }) => <a key={id} href={`#${id}`}>{label}</a>)}
          <a href="#faq">FAQ</a>
        </nav>
        <section className="site-steps" aria-labelledby="guide-title">
          <h2 id="guide-title">Build your first card</h2>
          {steps.map(({ id, title, image, alt, content }, index) => (
            <section key={id} id={id} className="site-step">
              <div>
                <h3>{title}</h3>
                {content}
              </div>
              <a href={`/help/${image}.webp`} className="site-guide-image">
                <Image
                  src={`/help/${image}.webp`}
                  alt={alt}
                  width={1920}
                  height={1080}
                  quality={90}
                  loading={index === 0 ? "eager" : "lazy"}
                  sizes="(max-width: 44rem) calc(100vw - 2rem), (max-width: 79rem) calc(55vw - 2.42rem), 41.03rem"
                />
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
