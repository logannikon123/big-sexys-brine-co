-- The public Behind the Jars page (/gallery) now shows the photos in Admin >
-- Gallery. Until now it showed 9 photos built into the site's code, so this
-- copies those 9 into the gallery list first, at the top and in the same
-- order, so the page loses nothing on the day it switches over. The photos
-- already in the list keep their order and follow after them.
--
-- Data only: no change to tables or rules. Safe to run twice: a photo whose
-- link is already in the list isn't added again.

UPDATE public.gallery_images AS g
SET sort_order = 9 + ranked.position
FROM (
  SELECT id, row_number() OVER (ORDER BY sort_order, id) - 1 AS position
  FROM public.gallery_images
  WHERE url NOT LIKE '/images/gallery/%'
) AS ranked
WHERE g.id = ranked.id;

INSERT INTO public.gallery_images (url, alt, sort_order)
SELECT built_in.url, built_in.alt, built_in.sort_order
FROM (VALUES
  ('/images/gallery/jesse-with-jars.jpg', 'Jesse with a lineup of fresh jars', 0),
  ('/images/gallery/jesse-escabeche.jpg', 'Jesse with escabeche and pepper jars', 1),
  ('/images/gallery/kitchen-prep.jpg', 'Kitchen prep: fresh ingredients ready for brining', 2),
  ('/images/gallery/pouring-brine.jpg', 'Pouring hot brine over fresh escabeche', 3),
  ('/images/gallery/radish-process.jpg', 'Hands-on radish brining process', 4),
  ('/images/gallery/radish-closeup.jpg', 'Fresh radish slices with peppers before sealing', 5),
  ('/images/gallery/jar-lineup.jpg', 'Colorful lineup of pepper and garlic jars', 6),
  ('/images/gallery/mixed-peppers-closeup.jpg', 'Mixed peppers close-up: serrano, fresno, habanero', 7),
  ('/images/gallery/onions-garlic-overhead.jpg', 'Overhead shot of onion and garlic jars', 8)
) AS built_in (url, alt, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.gallery_images existing WHERE existing.url = built_in.url
);
