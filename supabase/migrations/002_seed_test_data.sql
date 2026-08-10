-- GenZ TV News — test seed data
-- Run in Supabase SQL Editor after 001_init.sql
-- Safe to re-run: clears previous seed rows by slug, then re-inserts.

-- Keep settings useful for admin dropdowns
update public.site_settings
set
  authors = array[
    'Kevine Omondi',
    'Stacy Wambui',
    'Emmanuel Kiprono',
    'Njeri Chege',
    'Victor Ochieng',
    'Dennis Oduor',
    'GenZ TV Editorial'
  ],
  default_author = 'Kevine Omondi',
  categories = array[
    'Politics',
    'Tech & AI',
    'Business',
    'Entertainment',
    'Sports'
  ]
where id = 'default';

-- Remove prior seed articles (comments cascade)
delete from public.articles
where slug in (
  '/article/Explore-Google-models-12HFJF',
  '/article/Kenyan-GenZ-Tech-Leaders-Launch-AI-Hub-98X2P4',
  '/article/National-Youth-Dialogue-GenZ-Demands-77A09K',
  '/article/Creative-Economy-Boom-Kenyan-Creators-44M91L',
  '/article/Green-Tech-Revolution-Youth-Solar-88Q31Z',
  '/article/Harambee-Stars-Qualify-Youth-Squad-11K990'
);

-- Only one featured hero
update public.articles set is_featured = false where is_featured = true;

with inserted as (
  insert into public.articles (
    title,
    subtitle,
    slug,
    category,
    author,
    published_at,
    read_time,
    image_url,
    image_caption,
    content,
    summary_bullets,
    views,
    likes,
    is_trending,
    is_breaking,
    is_featured,
    tags
  )
  values
  (
    'Explore Google models',
    'From Gemini 3.6 Flash to Multimodal Live API: A Deep Dive into Next-Gen Artificial Intelligence Capabilities for Builders',
    '/article/Explore-Google-models-12HFJF',
    'Tech & AI',
    '{"name":"Kevine Omondi","avatar":"https://ui-avatars.com/api/?name=Kevine%20Omondi&background=dc2626&color=fff&size=128&bold=true","role":"Tech Lead & AI Editor"}'::jsonb,
    now() - interval '10 minutes',
    '4 min read',
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=1200',
    'Google AI Studio models unlocking high-speed reasoning and real-time multimodal intelligence.',
    $c$Google has unveiled its newest generation of frontier AI models, offering unprecedented speed, cost efficiency, and multimodal capabilities across text, vision, audio, and code.

### The Breakthrough in Gemini 3.6 Flash & Live API

The latest Gemini 3.6 Flash architecture introduces sub-second response latencies with native reasoning capabilities (ThinkingLevel controls). Developers across East Africa and globally can now build ambient AI assistants, real-time speech translation interfaces, and high-performance agentic pipelines directly in Google AI Studio.

Key highlights from the release:
- **Ultra-low latency inference**: Optimized for live web streaming, voice agents, and high-throughput production applications.
- **Enhanced Multimodal Understanding**: Native processing of high-resolution video streams, document layouts, complex codebases, and audio files.
- **Search & Maps Grounding**: Direct integration with real-time web facts and spatial geolocation data for contextually aware answers.
- **Developer Accessibility**: Zero-setup keys via AI Studio with built-in export to Cloud Run and GitHub workflows.

### Empowering Kenyan & African Developers

With Silicon Savannah witnessing a massive surge in AI startup funding, local developers in Nairobi are leveraging Gemini API routes to construct localized healthcare diagnostic bots, agricultural climate advisors, and GenZ interactive digital journalism platforms.

> "The speed of model iteration allows young developers to turn natural language prompts into production-ready web apps in minutes rather than months." Kevine Omondi, GenZ TV Tech Editor.

Whether you are crafting real-time video summarizers or full-stack web applications, Google models provide the foundation for scalable, secure, and user-centered intelligence.$c$,
    array[
      'Gemini 3.6 Flash provides sub-second reasoning and multimodal capabilities.',
      'Native Google Search and Maps grounding built directly into API responses.',
      'Kenyan developers leveraging Gemini for localized healthcare, finance, and journalism solutions.'
    ],
    14820,
    890,
    true,
    true,
    true,
    array['GoogleModels', 'GeminiAI', 'TechKenya', 'SiliconSavannah', 'AIStudio']
  ),
  (
    'Kenyan GenZ Tech Leaders Launch AI Innovation Hub in Nairobi',
    'Youth-driven tech collective secures seed backing to empower over 5,000 young developers across East Africa.',
    '/article/Kenyan-GenZ-Tech-Leaders-Launch-AI-Hub-98X2P4',
    'Tech & AI',
    '{"name":"Stacy Wambui","avatar":"https://ui-avatars.com/api/?name=Stacy%20Wambui&background=dc2626&color=fff&size=128&bold=true","role":"Innovation Reporter"}'::jsonb,
    now() - interval '1 hour',
    '3 min read',
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=1200',
    'Young tech enthusiasts collaborating at the newly launched GenZ Innovation Lab in Kilimani.',
    $c$A collective of young Kenyan software engineers and designers under the age of 25 officially opened the 'GenZ AI Lab' in Kilimani, Nairobi today.

The space aims to provide free high-speed internet, cloud computing credits, and direct mentorship for student founders building open-source AI tools and civic-tech solutions.

### Bridging the Youth Employment Gap Through Code

With over 65% of Kenya's population under 30, digital tools are proving to be the ultimate equalizer. The hub features hardware tinkering stations, live stream media pods, and incubation cohorts focused on mobile-first applications.

"We don't wait for permission to build the future," said 21-year-old co-founder Ryan Mwangi during the launch address. "GenZ is taking ownership of economic opportunities through software engineering, AI automation, and digital media."$c$,
    array[
      'New Kilimani AI lab provides free internet and compute resources to youth founders.',
      'Focus areas include open-source civic tech, digital media, and AI workflows.',
      'Aims to train 5,000 young developers over the next 12 months.'
    ],
    8940,
    640,
    true,
    false,
    false,
    array['GenZTech', 'NairobiHub', 'YouthInSTEM', 'SiliconSavannah']
  ),
  (
    'National Youth Dialogue: GenZ Demands Transparency and Digital Governance',
    'Town hall meeting highlights digital petitioning, open budget monitoring, and public participation reform.',
    '/article/National-Youth-Dialogue-GenZ-Demands-77A09K',
    'Politics',
    '{"name":"Emmanuel Kiprono","avatar":"https://ui-avatars.com/api/?name=Emmanuel%20Kiprono&background=dc2626&color=fff&size=128&bold=true","role":"Political Affairs Analyst"}'::jsonb,
    now() - interval '2 hours',
    '5 min read',
    'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?auto=format&fit=crop&q=80&w=1200',
    'Delegates gathering at the Bomas of Kenya for the National Youth Governance Forum.',
    $c$Youth delegates from all 47 counties convened at the Bomas of Kenya for a televised town hall session calling for full legislative transparency, real-time digital budget trackers, and active inclusion in policy making.

### Key Resolutions Passed

1. **Mandatory Digital Town Halls**: Demanding government bills be published in simplified, interactive digital formats prior to parliamentary voting.
2. **Open Data Portals**: Free API access to public expenditure records and county allocation metrics.
3. **Youth Enterprise Fund Audit**: Modernizing loan access via instant mobile money verification.

Parliamentary representatives present pledged to introduce a private member's bill incorporating the digital governance framework before the current legislative session ends.$c$,
    array[
      'Youth representatives from 47 counties meet at Bomas of Kenya.',
      'Calls for digital budget tracking and open public data APIs.',
      'Bipartisan caucus pledges support for new Digital Governance Bill.'
    ],
    12400,
    1020,
    true,
    false,
    false,
    array['YouthGovernance', 'KenyaPolitics', 'DigitalTransparency', 'Bomas2026']
  ),
  (
    'Creative Economy Boom: How Kenyan Digital Creators are Monetizing GenZ Pop Culture',
    'Short-form media production, live podcasting, and digital fashion brands drive $45M industry growth.',
    '/article/Creative-Economy-Boom-Kenyan-Creators-44M91L',
    'Entertainment',
    '{"name":"Njeri Chege","avatar":"https://ui-avatars.com/api/?name=Njeri%20Chege&background=dc2626&color=fff&size=128&bold=true","role":"Culture & Lifestyle Writer"}'::jsonb,
    now() - interval '3 hours',
    '4 min read',
    'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&q=80&w=1200',
    'Inside a state-of-the-art podcast and video production studio in Westlands, Nairobi.',
    $c$From viral dance challenges to analytical socio-political video essays, Kenyan GenZ creators are reshaping East Africa's media landscape.

The rise of independent studios in Westlands and Kilimani has turned casual content creation into multi-million shilling media houses with global distribution deals.

### Live Podcasting Takes Center Stage

GenZ TV News toured three major Nairobi studios where audio and 4K multi-cam setups record daily episodes reaching over 3 million monthly viewers across mobile platforms. Brands are rapidly shifting advertising spend toward these authentic youth voices.$c$,
    array[
      'Digital creator economy expands 35% year-on-year in Kenya.',
      'Independent video podcasts becoming primary news sources for young audiences.',
      'Direct brand sponsorships and digital subscriptions power creator revenues.'
    ],
    6520,
    410,
    false,
    false,
    false,
    array['GenZCulture', 'NairobiCreators', 'Podcasting', 'CreativeEconomy']
  ),
  (
    'Green Tech Revolution: Youth-Led Solar Startups Powering Rural Schools',
    'Off-grid clean energy microgrids designed by university engineers bring electricity to 120 schools.',
    '/article/Green-Tech-Revolution-Youth-Solar-88Q31Z',
    'Business',
    '{"name":"Victor Ochieng","avatar":"https://ui-avatars.com/api/?name=Victor%20Ochieng&background=dc2626&color=fff&size=128&bold=true","role":"Energy & Climate Editor"}'::jsonb,
    now() - interval '5 hours',
    '3 min read',
    'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&q=80&w=1200',
    'Solar array installation completed at a primary school in Turkana County.',
    $c$A university spinoff founded by four renewable energy graduates from JKUAT has successfully deployed 120 smart solar microgrids across Turkana and Kajiado counties.

The systems feature IoT remote monitoring panels that track battery health and energy distribution via mobile networks, ensuring uninterrupted power for classroom digital tablets and evening study sessions.$c$,
    array[
      'JKUAT alumni startup installs 120 smart solar microgrids.',
      'IoT sensors monitor system battery health and grid usage in real time.',
      'Over 24,000 students benefit from clean electric power.'
    ],
    4310,
    310,
    false,
    false,
    false,
    array['CleanEnergy', 'SolarKenya', 'GreenTech', 'YouthInnovation']
  ),
  (
    'Harambee Stars Qualify for Africa Cup: Youth Squad Shines',
    'Dramatic 2-1 victory over regional rivals seals ticket to continental finals with 19-year-old striker scoring winner.',
    '/article/Harambee-Stars-Qualify-Youth-Squad-11K990',
    'Sports',
    '{"name":"Dennis Oduor","avatar":"https://ui-avatars.com/api/?name=Dennis%20Oduor&background=dc2626&color=fff&size=128&bold=true","role":"Chief Sports Correspondent"}'::jsonb,
    now() - interval '6 hours',
    '3 min read',
    'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&q=80&w=1200',
    'Packed Kasarani Stadium erupts in celebration following the dramatic late winning goal.',
    $c$Kasarani Stadium was a sea of red and green as Kenya's national football team clinched a historic qualification for the upcoming Africa Cup of Nations.

The youthful squad, featuring six players under the age of 21, displayed tactical discipline and relentless energy to overturn a 1-0 deficit in the final 15 minutes.$c$,
    array[
      'Kenya qualifies for AFCON with dramatic 2-1 home win at Kasarani.',
      '19-year-old striker nets 88th-minute decisive goal.',
      'Youngest national team lineup in Kenya football history.'
    ],
    18900,
    1840,
    true,
    true,
    false,
    array['HarambeeStars', 'AFCON2026', 'KenyanFootball', 'KasaraniMagic']
  )
  returning id, slug
)
insert into public.comments (article_id, author, body, likes, created_at)
select i.id, c.author, c.body, c.likes, c.created_at
from inserted i
join (
  values
    (
      '/article/Explore-Google-models-12HFJF',
      'Amina_Dev',
      'The latency improvements in Gemini 3.6 Flash are game-changing for our voice app in Nairobi!',
      18,
      now() - interval '5 minutes'
    ),
    (
      '/article/Explore-Google-models-12HFJF',
      'Brian_N',
      'GenZ TV getting the latest tech updates first! Awesome article.',
      7,
      now() - interval '2 minutes'
    ),
    (
      '/article/Kenyan-GenZ-Tech-Leaders-Launch-AI-Hub-98X2P4',
      'NairobiCoder',
      'This is the exact energy we need. Dropping by the Kilimani lab tomorrow!',
      12,
      now() - interval '30 minutes'
    )
) as c(slug, author, body, likes, created_at)
  on c.slug = i.slug;
