/**
 * Seed test articles into Supabase.
 * Usage: npx tsx scripts/seed-test-data.ts
 */
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const url = process.env.SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const SEED_SLUGS = [
  '/article/Explore-Google-models-12HFJF',
  '/article/Kenyan-GenZ-Tech-Leaders-Launch-AI-Hub-98X2P4',
  '/article/National-Youth-Dialogue-GenZ-Demands-77A09K',
  '/article/Creative-Economy-Boom-Kenyan-Creators-44M91L',
  '/article/Green-Tech-Revolution-Youth-Solar-88Q31Z',
  '/article/Harambee-Stars-Qualify-Youth-Squad-11K990',
];

function avatar(name: string) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name
  )}&background=dc2626&color=fff&size=128&bold=true`;
}

function minutesAgo(mins: number) {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

const articles = [
  {
    title: 'Explore Google models',
    subtitle:
      'From Gemini 3.6 Flash to Multimodal Live API: A Deep Dive into Next-Gen Artificial Intelligence Capabilities for Builders',
    slug: SEED_SLUGS[0],
    category: 'Tech & AI',
    author: {
      name: 'Kevine Omondi',
      avatar: avatar('Kevine Omondi'),
      role: 'Tech Lead & AI Editor',
    },
    published_at: minutesAgo(10),
    read_time: '4 min read',
    image_url:
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=1200',
    image_caption:
      'Google AI Studio models unlocking high-speed reasoning and real-time multimodal intelligence.',
    content: `Google has unveiled its newest generation of frontier AI models, offering unprecedented speed, cost efficiency, and multimodal capabilities across text, vision, audio, and code.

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

Whether you are crafting real-time video summarizers or full-stack web applications, Google models provide the foundation for scalable, secure, and user-centered intelligence.`,
    summary_bullets: [
      'Gemini 3.6 Flash provides sub-second reasoning and multimodal capabilities.',
      'Native Google Search and Maps grounding built directly into API responses.',
      'Kenyan developers leveraging Gemini for localized healthcare, finance, and journalism solutions.',
    ],
    views: 14820,
    likes: 890,
    is_trending: true,
    is_breaking: true,
    is_featured: true,
    tags: ['GoogleModels', 'GeminiAI', 'TechKenya', 'SiliconSavannah', 'AIStudio'],
    comments: [
      {
        author: 'Amina_Dev',
        body: 'The latency improvements in Gemini 3.6 Flash are game-changing for our voice app in Nairobi!',
        likes: 18,
        created_at: minutesAgo(5),
      },
      {
        author: 'Brian_N',
        body: 'GenZ TV getting the latest tech updates first! Awesome article.',
        likes: 7,
        created_at: minutesAgo(2),
      },
    ],
  },
  {
    title: 'Kenyan GenZ Tech Leaders Launch AI Innovation Hub in Nairobi',
    subtitle:
      'Youth-driven tech collective secures seed backing to empower over 5,000 young developers across East Africa.',
    slug: SEED_SLUGS[1],
    category: 'Tech & AI',
    author: {
      name: 'Stacy Wambui',
      avatar: avatar('Stacy Wambui'),
      role: 'Innovation Reporter',
    },
    published_at: minutesAgo(60),
    read_time: '3 min read',
    image_url:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=1200',
    image_caption:
      'Young tech enthusiasts collaborating at the newly launched GenZ Innovation Lab in Kilimani.',
    content: `A collective of young Kenyan software engineers and designers under the age of 25 officially opened the 'GenZ AI Lab' in Kilimani, Nairobi today.

The space aims to provide free high-speed internet, cloud computing credits, and direct mentorship for student founders building open-source AI tools and civic-tech solutions.

### Bridging the Youth Employment Gap Through Code

With over 65% of Kenya's population under 30, digital tools are proving to be the ultimate equalizer. The hub features hardware tinkering stations, live stream media pods, and incubation cohorts focused on mobile-first applications.

"We don't wait for permission to build the future," said 21-year-old co-founder Ryan Mwangi during the launch address. "GenZ is taking ownership of economic opportunities through software engineering, AI automation, and digital media."`,
    summary_bullets: [
      'New Kilimani AI lab provides free internet and compute resources to youth founders.',
      'Focus areas include open-source civic tech, digital media, and AI workflows.',
      'Aims to train 5,000 young developers over the next 12 months.',
    ],
    views: 8940,
    likes: 640,
    is_trending: true,
    is_breaking: false,
    is_featured: false,
    tags: ['GenZTech', 'NairobiHub', 'YouthInSTEM', 'SiliconSavannah'],
    comments: [
      {
        author: 'NairobiCoder',
        body: 'This is the exact energy we need. Dropping by the Kilimani lab tomorrow!',
        likes: 12,
        created_at: minutesAgo(30),
      },
    ],
  },
  {
    title: 'National Youth Dialogue: GenZ Demands Transparency and Digital Governance',
    subtitle:
      'Town hall meeting highlights digital petitioning, open budget monitoring, and public participation reform.',
    slug: SEED_SLUGS[2],
    category: 'Politics',
    author: {
      name: 'Emmanuel Kiprono',
      avatar: avatar('Emmanuel Kiprono'),
      role: 'Political Affairs Analyst',
    },
    published_at: minutesAgo(120),
    read_time: '5 min read',
    image_url:
      'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?auto=format&fit=crop&q=80&w=1200',
    image_caption:
      'Delegates gathering at the Bomas of Kenya for the National Youth Governance Forum.',
    content: `Youth delegates from all 47 counties convened at the Bomas of Kenya for a televised town hall session calling for full legislative transparency, real-time digital budget trackers, and active inclusion in policy making.

### Key Resolutions Passed

1. **Mandatory Digital Town Halls**: Demanding government bills be published in simplified, interactive digital formats prior to parliamentary voting.
2. **Open Data Portals**: Free API access to public expenditure records and county allocation metrics.
3. **Youth Enterprise Fund Audit**: Modernizing loan access via instant mobile money verification.

Parliamentary representatives present pledged to introduce a private member's bill incorporating the digital governance framework before the current legislative session ends.`,
    summary_bullets: [
      'Youth representatives from 47 counties meet at Bomas of Kenya.',
      'Calls for digital budget tracking and open public data APIs.',
      'Bipartisan caucus pledges support for new Digital Governance Bill.',
    ],
    views: 12400,
    likes: 1020,
    is_trending: true,
    is_breaking: false,
    is_featured: false,
    tags: ['YouthGovernance', 'KenyaPolitics', 'DigitalTransparency', 'Bomas2026'],
    comments: [],
  },
  {
    title:
      'Creative Economy Boom: How Kenyan Digital Creators are Monetizing GenZ Pop Culture',
    subtitle:
      'Short-form media production, live podcasting, and digital fashion brands drive $45M industry growth.',
    slug: SEED_SLUGS[3],
    category: 'Entertainment',
    author: {
      name: 'Njeri Chege',
      avatar: avatar('Njeri Chege'),
      role: 'Culture & Lifestyle Writer',
    },
    published_at: minutesAgo(180),
    read_time: '4 min read',
    image_url:
      'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&q=80&w=1200',
    image_caption:
      'Inside a state-of-the-art podcast and video production studio in Westlands, Nairobi.',
    content: `From viral dance challenges to analytical socio-political video essays, Kenyan GenZ creators are reshaping East Africa's media landscape.

The rise of independent studios in Westlands and Kilimani has turned casual content creation into multi-million shilling media houses with global distribution deals.

### Live Podcasting Takes Center Stage

GenZ TV News toured three major Nairobi studios where audio and 4K multi-cam setups record daily episodes reaching over 3 million monthly viewers across mobile platforms. Brands are rapidly shifting advertising spend toward these authentic youth voices.`,
    summary_bullets: [
      'Digital creator economy expands 35% year-on-year in Kenya.',
      'Independent video podcasts becoming primary news sources for young audiences.',
      'Direct brand sponsorships and digital subscriptions power creator revenues.',
    ],
    views: 6520,
    likes: 410,
    is_trending: false,
    is_breaking: false,
    is_featured: false,
    tags: ['GenZCulture', 'NairobiCreators', 'Podcasting', 'CreativeEconomy'],
    comments: [],
  },
  {
    title: 'Green Tech Revolution: Youth-Led Solar Startups Powering Rural Schools',
    subtitle:
      'Off-grid clean energy microgrids designed by university engineers bring electricity to 120 schools.',
    slug: SEED_SLUGS[4],
    category: 'Business',
    author: {
      name: 'Victor Ochieng',
      avatar: avatar('Victor Ochieng'),
      role: 'Energy & Climate Editor',
    },
    published_at: minutesAgo(300),
    read_time: '3 min read',
    image_url:
      'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&q=80&w=1200',
    image_caption:
      'Solar array installation completed at a primary school in Turkana County.',
    content: `A university spinoff founded by four renewable energy graduates from JKUAT has successfully deployed 120 smart solar microgrids across Turkana and Kajiado counties.

The systems feature IoT remote monitoring panels that track battery health and energy distribution via mobile networks, ensuring uninterrupted power for classroom digital tablets and evening study sessions.`,
    summary_bullets: [
      'JKUAT alumni startup installs 120 smart solar microgrids.',
      'IoT sensors monitor system battery health and grid usage in real time.',
      'Over 24,000 students benefit from clean electric power.',
    ],
    views: 4310,
    likes: 310,
    is_trending: false,
    is_breaking: false,
    is_featured: false,
    tags: ['CleanEnergy', 'SolarKenya', 'GreenTech', 'YouthInnovation'],
    comments: [],
  },
  {
    title: 'Harambee Stars Qualify for Africa Cup: Youth Squad Shines',
    subtitle:
      'Dramatic 2-1 victory over regional rivals seals ticket to continental finals with 19-year-old striker scoring winner.',
    slug: SEED_SLUGS[5],
    category: 'Sports',
    author: {
      name: 'Dennis Oduor',
      avatar: avatar('Dennis Oduor'),
      role: 'Chief Sports Correspondent',
    },
    published_at: minutesAgo(360),
    read_time: '3 min read',
    image_url:
      'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&q=80&w=1200',
    image_caption:
      'Packed Kasarani Stadium erupts in celebration following the dramatic late winning goal.',
    content: `Kasarani Stadium was a sea of red and green as Kenya's national football team clinched a historic qualification for the upcoming Africa Cup of Nations.

The youthful squad, featuring six players under the age of 21, displayed tactical discipline and relentless energy to overturn a 1-0 deficit in the final 15 minutes.`,
    summary_bullets: [
      'Kenya qualifies for AFCON with dramatic 2-1 home win at Kasarani.',
      '19-year-old striker nets 88th-minute decisive goal.',
      'Youngest national team lineup in Kenya football history.',
    ],
    views: 18900,
    likes: 1840,
    is_trending: true,
    is_breaking: true,
    is_featured: false,
    tags: ['HarambeeStars', 'AFCON2026', 'KenyanFootball', 'KasaraniMagic'],
    comments: [],
  },
];

async function main() {
  console.log('Updating site settings...');
  const { error: settingsError } = await db.from('site_settings').upsert({
    id: 'default',
    authors: [
      'Kevine Omondi',
      'Stacy Wambui',
      'Emmanuel Kiprono',
      'Njeri Chege',
      'Victor Ochieng',
      'Dennis Oduor',
      'GenZ TV Editorial',
    ],
    default_author: 'Kevine Omondi',
    categories: ['Politics', 'Tech & AI', 'Business', 'Entertainment', 'Sports'],
  });
  if (settingsError) throw settingsError;

  console.log('Clearing previous seed articles...');
  await db.from('articles').update({ is_featured: false }).eq('is_featured', true);
  const { error: deleteError } = await db
    .from('articles')
    .delete()
    .in('slug', SEED_SLUGS);
  if (deleteError) throw deleteError;

  console.log(`Inserting ${articles.length} articles...`);
  for (const article of articles) {
    const { comments, ...row } = article;
    const { data, error } = await db
      .from('articles')
      .insert(row)
      .select('id, title')
      .single();
    if (error) throw error;

    if (comments.length > 0) {
      const { error: commentError } = await db.from('comments').insert(
        comments.map((c) => ({
          article_id: data.id,
          author: c.author,
          body: c.body,
          likes: c.likes,
          created_at: c.created_at,
        }))
      );
      if (commentError) throw commentError;
    }
    console.log(`  ✓ ${data.title}`);
  }

  console.log('Seed complete.');
}

main().catch((err) => {
  console.error('Seed failed:', err.message || err);
  process.exit(1);
});
