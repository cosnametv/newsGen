-- Remove dummy/test seed articles shipped in 002_seed_test_data.sql.
-- Comments and daily view rows cascade.

delete from public.articles
where slug in (
  '/article/Explore-Google-models-12HFJF',
  '/article/Kenyan-GenZ-Tech-Leaders-Launch-AI-Hub-98X2P4',
  '/article/National-Youth-Dialogue-GenZ-Demands-77A09K',
  '/article/Creative-Economy-Boom-Kenyan-Creators-44M91L',
  '/article/Green-Tech-Revolution-Youth-Solar-88Q31Z',
  '/article/Harambee-Stars-Qualify-Youth-Squad-11K990'
)
or title in (
  'Explore Google models',
  'Kenyan GenZ Tech Leaders Launch AI Innovation Hub in Nairobi',
  'National Youth Dialogue: GenZ Demands Transparency and Digital Governance',
  'Creative Economy Boom: How Kenyan Digital Creators are Monetizing GenZ Pop Culture',
  'Green Tech Revolution: Youth-Led Solar Startups Powering Rural Schools',
  'Harambee Stars Qualify for Africa Cup: Youth Squad Shines'
);
