import { BookOpen, Download, Flag, ImagePlus, LayoutTemplate, Layers, ShieldCheck, SlidersHorizontal, Undo2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CreateCardLink } from "../../components/layout/site-brand";
import { CARD_TYPE_RULES, EXPORT_SCALES, type CardType } from "../../domain/cards/card-rules.mts";
import { worldNationalFlags } from "../../domain/cards/world-national-flags.mts";
import { describePage, siteName, siteUrl } from "../page-metadata";

const description = "Create custom football player cards with EFCC. Choose a template and frame, add a portrait and team mark, and export a high-resolution PNG for free.";
export const metadata = describePage("/", "eFootball Card Creator", description);

const webApplication = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteName,
  description,
  url: siteUrl?.href,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any operating system with a modern web browser",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0 },
};

const cardTypes: Record<CardType, string> = {
  epic: "Build a layered portrait composition for a standout player.",
  "big-time": "Commemorate a specific match or moment with a date on the card.",
  "show-time": "Give a single portrait the full spotlight.",
  highlight: "Create a single-portrait card with a clean, focused composition.",
};

const features = [
  { icon: LayoutTemplate, title: "Templates and frames", body: "Choose a card style and pair it with a compatible frame." },
  { icon: SlidersHorizontal, title: "Player details", body: "Set the player name, rating and position. Adjust text sizes in the preview." },
  { icon: ImagePlus, title: "Portrait controls", body: "Move, scale, crop, rotate or flip transparent PNGs. Layer portraits where supported." },
  { icon: Flag, title: "Team marks", body: "Search for a national flag or choose a club crest available in your build." },
  { icon: Undo2, title: "Undo and local saving", body: "Undo or redo edits in the session. Auto Save keeps your current project in this browser." },
  { icon: Download, title: "High-resolution PNG", body: "Download at 1×, 2× or 3×. Share directly on supported browsers." },
];

const steps = [
  "Choose a card type, template and frame.",
  "Enter the player’s details.",
  "Upload a transparent player PNG.",
  "Select a national flag or club crest.",
  "Download the finished card.",
];

export default function HomePage() {
  const typeEntries = Object.keys(cardTypes) as CardType[];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(webApplication).replace(/</g, "\\u003c"),
      }} />
      <section className="site-hero bg-(--hero-surface) text-(color:--hero-foreground)">
        <div className="site-container site-hero-inner">
          <div className="site-hero-copy">
            <p className="site-kicker"><Layers aria-hidden="true" size={16} /> EFCC <span>eFootball Card Creator</span></p>
            <h1><span>Your player.</span><span>Your card.</span><em>Your rules.</em></h1>
            <p>Create custom eFootball-inspired player cards in a free browser editor. Bring a portrait and make the card yours.</p>
            <div className="site-hero-actions">
              <CreateCardLink>Create your card</CreateCardLink>
              <Link href="/help" className="site-button site-button-hero"><BookOpen aria-hidden="true" size={18} /> How it works</Link>
            </div>
            <p className="site-hero-note"><ShieldCheck aria-hidden="true" size={16} /> Free to use · No account required</p>
          </div>
          <div className="site-hero-art">
            <Image className="site-hero-card site-hero-card-left" src="/hero/zidane.png"
              width={1440} height={2040} sizes="(max-width: 44rem) 31vw, (max-width: 79rem) 18vw, 220px"
              loading="eager" alt="Zinedine Zidane player card" />
            <Image className="site-hero-card site-hero-card-right" src="/hero/ronaldinho.png"
              width={1440} height={2040} sizes="(max-width: 44rem) 31vw, (max-width: 79rem) 18vw, 220px"
              loading="eager" alt="Ronaldinho player card" />
            <Image className="site-hero-card site-hero-card-center" src="/hero/ronaldo.png"
              width={1440} height={2064} sizes="(max-width: 44rem) 37vw, (max-width: 79rem) 21vw, 260px"
              loading="eager" fetchPriority="high" alt="Cristiano Ronaldo player card" />
          </div>
        </div>
      </section>
      <section className="site-statband" aria-label="EFCC in numbers">
        <dl className="site-container site-stats">
          <div><dt>Card types</dt><dd>{typeEntries.length}</dd></div>
          <div><dt>National flag choices</dt><dd>{worldNationalFlags.length}</dd></div>
          <div><dt>Maximum PNG scale</dt><dd>{EXPORT_SCALES.at(-1)}×</dd></div>
        </dl>
      </section>
      <section className="site-container site-section" aria-labelledby="card-types">
        <header className="site-section-heading">
          <h2 id="card-types">Pick your card type</h2>
          <p>Choose a format for the player, the performance or the moment.</p>
        </header>
        <div className="site-types">
          {typeEntries.map((id) => (
            <article key={id} data-style={id}>
              <div className="site-type-symbol" aria-hidden="true"><Layers size={25} strokeWidth={1.6} /></div>
              <h3>{CARD_TYPE_RULES[id].name}</h3>
              <p>{cardTypes[id]}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="site-feature-section" aria-labelledby="features">
        <div className="site-container site-section">
          <header className="site-section-heading">
            <h2 id="features">Build it your way</h2>
            <p>Use the same editor on desktop and mobile, right in your browser.</p>
          </header>
          <div className="site-features">
            {features.map(({ icon: Icon, title, body }) => (
              <article key={title}><Icon aria-hidden="true" size={23} /><div><h3>{title}</h3><p>{body}</p></div></article>
            ))}
          </div>
        </div>
      </section>
      <section className="site-container site-section site-workflow" aria-labelledby="workflow">
        <div className="site-section-heading">
          <h2 id="workflow">From portrait to card</h2>
          <p>Five steps take you from a blank card to a finished PNG.</p>
          <Link href="/help" className="site-text-link"><BookOpen aria-hidden="true" size={16} /> Read the illustrated guide</Link>
        </div>
        <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
      <section className="site-container site-final" aria-labelledby="ready-to-create">
        <div className="site-final-panel">
          <div><h2 id="ready-to-create">Ready to make a card?</h2><p>Pick a style, add your player, and export your design.</p></div>
          <CreateCardLink>Create your card</CreateCardLink>
        </div>
      </section>
    </>
  );
}
