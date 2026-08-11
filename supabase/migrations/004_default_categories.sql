-- Default nav categories: Home (app) + Politics, Business, Tech & AI, Sports, Global
update public.site_settings
set categories = array[
  'Politics',
  'Business',
  'Tech & AI',
  'Sports',
  'Global'
]
where id = 'default';
