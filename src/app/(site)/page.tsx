import { BookOpen, Download, Flag, Layers, ShieldCheck, SlidersHorizontal, Undo2, WandSparkles } from "lucide-react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { CreateCardLink } from "../../components/layout/site-brand";
import { CARD_TYPE_RULES, EXPORT_SCALES, type CardType } from "../../domain/cards/card-rules.mts";
import { worldNationalFlags } from "../../domain/cards/world-national-flags.mts";
import { describePage, siteDescription, siteName, siteUrl, siteVersion } from "../page-metadata";

export const metadata = describePage("/", "eFootball Card Creator", siteDescription);

const webApplication = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteName,
  description: siteDescription,
  softwareVersion: siteVersion,
  url: siteUrl?.href,
  applicationCategory: "DesignApplication",
  operatingSystem: "Desktop and mobile with a supported web browser",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0 },
};

const cardTypes: Record<CardType, string> = {
  epic: "Arrange portrait layers in a design with bold borders.",
  "big-time": "Mark a memorable match or moment with a date on the card.",
  "show-time": "Put one portrait at the center of a Show Time design.",
  highlight: "Use a single portrait and a simpler layout.",
};

const highlights = [
  { icon: WandSparkles, title: "Portrait editing", body: "Use AI Background Removal, crop, cut, or fade a portrait. Your browser keeps the original PNG, JPEG, or WebP." },
  { icon: Flag, title: "Find your team", body: `Browse ${worldNationalFlags.length} national flags and the club crests available in your build.` },
  { icon: Download, title: "High-resolution export", body: `Download a PNG at up to ${EXPORT_SCALES.at(-1)}× the template size. Share from supported browsers.` },
];

const features = [
  { icon: SlidersHorizontal, title: "Set the player details", body: "Add a name, position, and rating. Adjust text size and see the changes in the card preview." },
  { icon: Layers, title: "Arrange portraits", body: "Move, resize, or rotate each portrait. On templates with multiple image layers, choose which portrait sits in front." },
  { icon: Undo2, title: "Keep your progress", body: "Undo and redo edits during your session. Auto Save keeps the current card in your browser." },
];

const steps = [
  "Choose a card type, template and frame.",
  "Enter the player’s details.",
  "Choose a national flag or available club crest.",
  "Add a portrait and select the pencil button to edit it.",
  "Download the finished card as a PNG.",
];

const heroCards = [
  { player: "Zinedine Zidane", file: "zidane", position: "left", height: 2040 },
  { player: "Ronaldinho", file: "ronaldinho", position: "right", height: 2040 },
  { player: "Cristiano Ronaldo", file: "ronaldo", position: "center", height: 2064 },
] as const;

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
            <h1><span>Build your</span>{" "}<em>football card.</em></h1>
            <p>Pick an eFootball-inspired template and make it yours with a portrait, player details, and a club crest or national flag.</p>
            <div className="site-hero-actions">
              <CreateCardLink />
              <Link href="/help" prefetch={false} className="site-button site-button-hero"><BookOpen aria-hidden="true" size={18} /> View guide</Link>
            </div>
            <p className="site-hero-note"><ShieldCheck aria-hidden="true" size={16} /> Free to use · No account required</p>
          </div>
          <div className="site-hero-art">
            {heroCards.map(({ player, file, position, height }) => {
              const center = position === "center";
              const { props } = getImageProps({
                src: `/hero/${file}.png`, alt: `${player} player card`, width: 1440, height,
                className: `site-hero-card site-hero-card-${position}`,
                sizes: center ? "(max-width: 44rem) 37vw, (max-width: 79rem) 21vw, 260px"
                  : "(max-width: 44rem) 31vw, (max-width: 79rem) 18vw, 220px",
                loading: center ? "eager" : "lazy", fetchPriority: center ? "high" : "low",
              });
              if (center) preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes, fetchPriority: "high" });
              // eslint-disable-next-line @next/next/no-img-element -- Next supplies the optimized sources without a client component.
              return <img key={file} {...props} />;
            })}
          </div>
        </div>
      </section>
      <section className="site-highlight-section" aria-label="Editor highlights">
        <ul className="site-container site-highlights" role="list">
          {highlights.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Icon aria-hidden="true" size={21} />
              <div><h2>{title}</h2><p>{body}</p></div>
            </li>
          ))}
        </ul>
      </section>
      <section className="site-container site-section" aria-labelledby="card-types">
        <header className="site-section-heading">
          <h2 id="card-types">Choose a card style</h2>
          <p>Each type has its own templates and compatible frames.</p>
        </header>
        <div className="site-types">
          {typeEntries.map((id) => (
            <article key={id} data-style={id}>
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
          <h2 id="workflow">How it works</h2>
          <Link href="/help" prefetch={false} className="site-text-link"><BookOpen aria-hidden="true" size={16} /> Read the illustrated guide</Link>
        </div>
        <ol>{steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
      <section className="site-container site-final" aria-labelledby="ready-to-create">
        <div className="site-final-panel">
          <h2 id="ready-to-create">Start your card</h2>
          <CreateCardLink />
        </div>
      </section>
    </>
  );
}
