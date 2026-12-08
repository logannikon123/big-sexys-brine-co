import { Container } from "@/components/layout/Container";
import { Badge } from "@/components/ui/badge";
import { GalleryGrid } from "@/components/gallery/GalleryGrid";
import type { Metadata } from "next";
import { getGalleryPhotos } from "@/lib/data";

export const metadata: Metadata = {
  title: "Behind the Jars",
  description:
    "The real deal — behind-the-scenes photos from Big Sexy's Brine Co. Markets, kitchen prep, process shots, and the jars that started it all.",
  openGraph: {
    title: "Behind the Jars | Big Sexy's Brine Co.",
    description: "Behind-the-scenes photos from Big Sexy's Brine Co. Markets, kitchen prep, and the jars themselves.",
    images: [{ url: "/images/gallery/jar-lineup.jpg" }],
  },
};

export default async function GalleryPage() {
  const photos = await getGalleryPhotos();

  return (
    <section className="pt-28 pb-24">
      <Container>
        <div className="text-center mb-12">
          <Badge className="bg-brand-gold/10 text-brand-gold border-brand-gold/20 mb-4">
            The Real Deal
          </Badge>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold text-brand-cream">
            Behind the Jars
          </h1>
          <p className="mt-4 text-brand-cream/60 max-w-2xl mx-auto text-lg">
            The markets, the mess, the late-night kitchen sessions — this is
            what it actually looks like to build a brine company from scratch.
          </p>
        </div>

        {photos.length > 0 ? (
          <GalleryGrid images={photos.map((p) => ({ src: p.url, alt: p.alt }))} />
        ) : (
          <p className="text-center text-brand-cream/60">New photos are on the way.</p>
        )}

        <div className="mt-16 bg-card border border-brand-brown/20 rounded-xl p-8 sm:p-12 text-center">
          <h2 className="font-display text-2xl font-bold text-brand-cream mb-3">
            This Is Just the Beginning
          </h2>
          <p className="text-brand-cream/60 max-w-xl mx-auto">
            Every market, every batch, every late night in the kitchen — we&apos;re
            documenting it all. Follow along on Instagram for the freshest shots.
          </p>
          <a
            href="https://www.instagram.com/bigsexysbrineco"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 mt-6 text-brand-orange hover:text-brand-gold font-semibold transition-colors"
          >
            Follow @bigsexysbrineco
          </a>
        </div>
      </Container>
    </section>
  );
}
