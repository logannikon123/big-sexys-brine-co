import { Container } from "@/components/layout/Container";
import { ProductGrid } from "@/components/products/ProductGrid";
import { getProducts, getProductCategories } from "@/lib/data";
import { Badge } from "@/components/ui/badge";
import type { Metadata } from "next";

// Admin saves and orders clear this page at once (by tag), so the daily
// rebuild is only a backstop. Between changes, Vercel's CDN serves it.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: "The Lineup",
  description:
    "15 handcrafted varieties of bold, pickled goodness. From spicy to sweet heat, garlic obsessions to traditional escabeche — find your new favorite jar.",
  openGraph: {
    title: "The Lineup | Big Sexy's Brine Co.",
    description: "15 handcrafted varieties of bold, pickled goodness. Find your new favorite jar.",
    images: [{ url: "/images/gallery/jar-lineup.jpg" }],
  },
};

export default async function ProductsPage() {
  const products = await getProducts();
  const categories = await getProductCategories();

  return (
    <section className="pt-28 pb-24">
      <Container>
        <div className="text-center mb-12">
          <Badge className="bg-brand-orange/10 text-brand-orange border-brand-orange/20 mb-4">
            15 Varieties &amp; Counting
          </Badge>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold text-brand-cream">
            The Lineup
          </h1>
          <p className="mt-4 text-brand-cream/60 max-w-2xl mx-auto text-lg">
            From our signature spicy dills to garlic that&apos;ll change your life —
            every jar is small-batch, handmade, and packed with more flavor than
            it has any right to be.
          </p>
        </div>
        <ProductGrid products={products} categories={categories} />
      </Container>
    </section>
  );
}
