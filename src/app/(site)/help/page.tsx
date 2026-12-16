import { ChevronDown } from "lucide-react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { CreateCardLink } from "../../../components/layout/site-brand";
import { SiteDocument } from "../../../components/layout/site-document";
import { describePage } from "../../page-metadata";

export const metadata = describePage("/help", "Help & Guide", "Follow the illustrated EFCC guide to build a card, remove a portrait background, crop and place the image, and export a PNG.");

const steps = [
  {
    id: "choose-a-card", label: "Card", title: "1. Choose a card type, template, and frame", image: "01cardtype&frame",
    alt: "The Compatible frames gallery shows four gold frames. The selected blue-and-yellow frame surrounds an empty green card.",
    content: <p>Open <strong>Card Configuration</strong> (<strong>Card</strong> on mobile). Choose <strong>Epic</strong>, <strong>Big Time</strong>, <strong>Show Time</strong>, or <strong>Highlight</strong>. Select a template. Then choose a frame under <strong>Compatible frames</strong>. If a template change affects your draft, review the changes before you apply them.</p>,
  },
  {
    id: "player-details", label: "Player", title: "2. Enter player details", image: "02playerinfo",
    alt: "The position menu highlights CF. The card preview shows Ronaldo Nazario with an overall rating of 112.",
    content: <p>Open <strong>Player Information</strong> (<strong>Player</strong> on mobile). Enter the player name. Enter a whole-number overall rating from 90 to 112. Select a position, such as <strong>CF</strong> for center forward. For a <strong>Big Time</strong> card, enter a date before export.</p>,
  },
  {
    id: "team-mark", label: "Team", title: "3. Add a club crest or national flag", image: "03teamlogo",
    alt: "The Club / National Team panel shows Inter selected. Its crest appears below the position on the card.",
    content: <p>In <strong>Club / National Team</strong> (<strong>Team</strong> on mobile), select <strong>Browse teams</strong>. Choose <strong>Club</strong> or <strong>National team</strong>. Pick a suggestion or search by name. Use <strong>Clear selection</strong> to remove the crest or flag. <Link href="/credits">See asset availability</Link>.</p>,
  },
  {
    id: "portrait", label: "Upload portraits", title: "4. Upload and select a portrait", image: "04imageaddation",
    alt: "Player Images lists three layers. The selected photo still has its background, and a pencil button sits beside its handles.",
    content: <>
      <p>In <strong>Player Images</strong> (<strong>Images</strong> on mobile), use <strong>Choose or drop images</strong>. Upload still PNG, JPEG, or WebP files up to 10 MB each. The template sets the layer limit.</p>
      <p>Select a layer in the list or on the card. Use the arrows beside the layer to change its stacking order. Select the pencil button on the card or in the layer list to open <strong>Edit Player Image</strong>.</p>
    </>,
  },
  {
    id: "remove-background", label: "Remove background", title: "5. Remove the background and refine the edges", image: "05bgremoval",
    alt: "Edit Player Image shows the After result on a checkerboard, beside the Before, After, and Reset AI Mask controls.",
    content: <>
      <p>In <strong>AI Background Removal</strong>, select <strong>Remove Background</strong>. The first use downloads the model and runtime files from EFCC. Your browser processes the portrait locally.</p>
      <p>Compare the result with <strong>Before</strong> and <strong>After</strong>. Use <strong>Eraser</strong> on leftover background and <strong>Restore Brush</strong> on parts of the portrait you want back. <strong>Reset AI Mask</strong> clears the AI result and keeps your brush edits.</p>
    </>,
  },
  {
    id: "trim-portrait", label: "Trim and fade", title: "6. Crop, cut, or fade the portrait", image: "06imagecut",
    alt: "Circular Cut is active. A curved guide crosses the portrait, with handles and controls for radius and position.",
    content: <>
      <ul>
        <li><strong>Crop</strong> trims the portrait to a rectangle. Drag its edges or use <strong>Trim edges (%)</strong>.</li>
        <li><strong>Bottom Cut</strong> hides the area below a straight, circular, or elliptical edge. Move the guide to place the cut. For a circle, adjust <strong>Radius</strong>. For an ellipse, adjust <strong>Width</strong> and <strong>Height</strong> separately.</li>
        <li><strong>Bottom Fade</strong> makes the lower part of the portrait gradually transparent. Set <strong>Fade start</strong> and <strong>Fade end</strong> with the guides or fields.</li>
        <li><strong>Flip Horizontal</strong> mirrors the portrait.</li>
      </ul>
      <p>Zoom in to see fine edges. Turn on <strong>Pan preview</strong> to move the zoomed image, then turn it off to resume editing. <strong>Fit to view</strong> restores the full view. <strong>Undo</strong> and <strong>Redo</strong> affect the current image draft.</p>
    </>,
  },
  {
    id: "position-portrait", label: "Place portrait", title: "7. Apply edits and place the portrait", image: "07imagefinal",
    alt: "The edited portrait fills the center of the card. The Transformations panel shows Position X, Position Y, Scale, and Rotation.",
    content: <>
      <p>In <strong>Edit Player Image</strong>, select <strong>Apply</strong> to save the draft as one card edit. Select <strong>Cancel</strong> to discard the draft.</p>
      <p>On the card, drag the portrait to move it. Use the corner handles to scale it and the top handle to rotate it. For precise placement, enter whole numbers under <strong>Transformations</strong>. <strong>Reset Transformation</strong> resets position, scale, and rotation and keeps the image edits.</p>
    </>,
  },
  {
    id: "adjust-and-save", label: "Text and saving", title: "8. Adjust text and save your progress", image: "08typography",
    alt: "Typography shows font size sliders and pixel fields for the player name, overall rating, and position beside the card.",
    content: <p>Open <strong>Typography</strong> (<strong>Text</strong> on mobile). Use the sliders or pixel fields to adjust the available font sizes. Use <strong>Reset all font sizes</strong> to restore the template defaults. Wait for <strong>Saved locally</strong> before closing the tab.</p>,
  },
  {
    id: "export", label: "Export", title: "9. Download or share your card", image: "09export",
    alt: "The Export card dialog shows 3× selected for a 1440 × 2040 PNG, with a filename field and Download PNG button.",
    content: <p>Select <strong>Export</strong>. Complete any missing details listed in the dialog. Choose <strong>1×</strong>, <strong>2×</strong>, or <strong>3×</strong> and review the output dimensions. Enter a filename, then select <strong>Download PNG</strong>. If direct file sharing is available, select <strong>Prepare to share</strong>, then <strong>Share PNG</strong>.</p>,
  },
] as const;

const questions = [
  ["Is EFCC free? Do I need an account?", "EFCC is free and requires no account."],
  ["Where are the editor controls on mobile?", "The Card, Player, Team, Images, and Text tabs sit below the card preview. In the full-screen image editor, swipe the tool row to see more tools. Preview and action controls stay at the bottom."],
  ["How do I recover a fully transparent portrait?", "Open the image editor with the pencil button in the layer list. Use Restore Brush or reset the effect that hid the image. Select Apply to return the portrait to the card."],
  ["Where is my project saved?", "EFCC saves your current project and portraits in this browser. Return to the same website address in the same browser profile. Clearing the site data removes the saved project."],
  ["Which reset clears the whole card?", "Reset card clears the current draft. The screenshots show its earlier label, Reset All. In Edit Player Image, Reset All clears the portrait edits and keeps its position, scale, and rotation."],
  ["What are the Undo and Redo shortcuts?", "Use Ctrl+Z or Cmd+Z to undo. Use Ctrl+Shift+Z or Cmd+Shift+Z to redo. With Edit Player Image open, the shortcuts affect the draft. Inside text fields, use your browser’s text editing shortcuts."],
  ["Why are some club crests unavailable?", "The bundled crest pack covers selected clubs. Builds without that pack offer fictional club crests and national flags."],
  ["Is EFCC affiliated with Konami?", "EFCC is an independent fan project with no affiliation, endorsement, or sponsorship from Konami."],
] as const;

export default function HelpPage() {
  return (
    <SiteDocument title="Help & Guide" intro="Choose a card, edit the portrait, and export a PNG. Open any screenshot to view the full-size original.">
      <div className="site-guide">
        <nav className="site-guide-nav" aria-label="Guide sections">
          {steps.map(({ id, label }) => <a key={id} href={`#${id}`}>{label}</a>)}
          <a href="#faq">FAQ</a>
        </nav>
        <section className="site-steps" aria-labelledby="guide-title">
          <h2 id="guide-title">Build your first card</h2>
          {steps.map(({ id, title, image, alt, content }) => {
            const path = `/help/${encodeURIComponent(image)}`;
            const { props } = getImageProps({
              src: `${path}.webp`, alt, width: 1920, height: 1080, quality: 90, loading: "lazy",
              sizes: "(max-width: 44rem) calc(100vw - 2rem), (max-width: 79rem) calc(55vw - 2.42rem), 41.03rem",
            });
            return (
              <section key={id} id={id} className="site-step">
                <div>
                  <h3>{title}</h3>
                  {content}
                </div>
                <a href={`${path}.png`} className="site-guide-image">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Next supplies the optimized sources without a client component. */}
                  <img {...props} alt={props.alt} />
                  <span className="sr-only">Open full-size screenshot</span>
                </a>
              </section>
            );
          })}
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
