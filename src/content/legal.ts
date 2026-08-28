import { SITE } from '../config/site';

export type LegalDocId =
  | 'privacy'
  | 'terms'
  | 'editorial'
  | 'disclaimer'
  | 'contact'
  | 'about';

export const LEGAL_PATHS: Record<LegalDocId, string> = {
  privacy: '/privacy',
  terms: '/terms',
  editorial: '/editorial-guidelines',
  disclaimer: '/disclaimer',
  contact: '/contact',
  about: '/about',
};

export const LEGAL_TITLES: Record<LegalDocId, string> = {
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
  editorial: 'Editorial Guidelines',
  disclaimer: 'Disclaimer',
  contact: 'Contact Us',
  about: 'About Us',
};

export function parseLegalPath(pathname: string): LegalDocId | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const entry = Object.entries(LEGAL_PATHS).find(([, path]) => path === clean);
  return (entry?.[0] as LegalDocId) || null;
}

type Section = { heading: string; paragraphs: string[] };

export type LegalDocument = {
  id: LegalDocId;
  title: string;
  effectiveDate: string;
  intro: string;
  sections: Section[];
  closing: string;
};

const EFFECTIVE = '10 August 2026';

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalDocument> = {
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    effectiveDate: EFFECTIVE,
    intro: `This Privacy Policy describes how ${SITE.legalName} (“we”, “us”, “our”) collects, uses, stores, and discloses information in connection with our websites, applications, and related services (collectively, the “Service”). By accessing or using the Service, you acknowledge and agree to this Policy. If you do not agree, you must discontinue use of the Service.`,
    sections: [
      {
        heading: '1. Scope and governing framework',
        paragraphs: [
          `We process information in a manner consistent with applicable law of the Republic of Kenya, including constitutional protections of privacy, freedom of expression, and freedom of the media. Those protections support independent publishing and do not, by themselves, create expanded private claims against ${SITE.legalName} for ordinary editorial, security, analytics, or platform operations.`,
          `Where privacy interests apply, they are balanced against our legitimate interests as a publisher, our obligation to secure the Service, and lawful limitations recognised under Kenyan law. Nothing in this Policy enlarges your rights beyond what applicable law already provides, and nothing in this Policy waives our rights as a media organisation.`,
        ],
      },
      {
        heading: '2. Information we collect',
        paragraphs: [
          `We may collect: (a) technical data such as IP address, device and browser type, referring URL, pages viewed, approximate location derived from IP, and timestamps; (b) engagement data such as views, reading duration, likes, and similar interaction signals used for ranking, trending, integrity, and product improvement; (c) information you voluntarily submit, including comments, messages, or credentials for authorised staff accounts; and (d) cookies and similar technologies for session management, security, and performance.`,
          `We may collect information reasonably necessary or useful to operate, protect, analyse, improve, and sustain the Service, except where a specific statute expressly prohibits such collection.`,
        ],
      },
      {
        heading: '3. How we use information',
        paragraphs: [
          `We use information to publish and distribute news; measure audience and engagement; prevent fraud, abuse, spam, and attacks; enforce our Terms of Service; prioritise content surfaces (including featured and trending placements); send operational notices; comply with legal obligations; and establish, exercise, or defend legal claims.`,
          `We may use aggregated or de-identified data for commercial, research, reporting, and promotional purposes without further notice or compensation.`,
        ],
      },
      {
        heading: '4. Sharing and service providers',
        paragraphs: [
          `We may share information with hosting providers, analytics tools, authentication and database vendors, security services, professional advisers, and other processors that help us operate the Service. We may also disclose information where we believe disclosure is required by law, court order, or regulator, or is reasonably necessary to protect ${SITE.legalName}, our personnel, users, or the public.`,
          `We do not operate a primary business of selling personal data. We reserve the right to transfer information in connection with a merger, acquisition, financing, reorganisation, or sale of assets involving ${SITE.legalName}.`,
        ],
      },
      {
        heading: '5. Retention, security, and requests',
        paragraphs: [
          `We retain information for as long as we consider necessary for journalism, security, legal defence, analytics, and operations. We apply reasonable technical and organisational measures, but we do not warrant that the Service is free from breach, interception, or unauthorised access.`,
          `Where applicable law affords access, correction, or deletion rights, you may contact us. We may refuse, limit, or delay requests that are unfounded, excessive, legally privileged, harmful to editorial independence, inconsistent with our archives, or not clearly required by law. Where permitted, we may charge a reasonable fee.`,
        ],
      },
      {
        heading: '6. Cookies and similar technologies',
        paragraphs: [
          `We and our service providers may use cookies, local storage, pixels, and similar technologies to keep sessions secure, remember preferences, measure readership, and (when advertising is enabled) deliver or limit ads. You can control cookies through your browser settings. Blocking cookies may affect login, studio tools, or other features.`,
          `Essential cookies are used to operate the Service. Analytics cookies help us understand which stories are read. Advertising cookies, when in use, help partners show ads and measure campaigns. Details of advertising partners appear in the following section.`,
        ],
      },
      {
        heading: '7. Advertising',
        paragraphs: [
          `The Service may display advertising to support independent journalism. We may work with Google AdSense and other advertising partners. Those partners may collect or receive technical information (such as IP address, cookie identifiers, browser type, and pages viewed) to provide, personalise, or measure ads, subject to their own policies.`,
          `Third-party ad networks other than Google (including formats such as pop-ups, overlays, or redirects) may be switched off during policy review or at any other time we choose. When they are off, leftover scripts or frames from those networks are not an invitation to interact with ads.`,
          `Ads are labelled as advertising where practical. Sponsored or paid-for editorial material, if any, will be identified. Advertising does not buy control over news judgement. For advertising sales, email ${SITE.contact.email}.`,
          `Google's advertising policies and technologies are described in Google's privacy and ads documentation, including how to opt out of personalised ads where Google provides that control. We are not responsible for Google's or any other partner's independent processing.`,
        ],
      },
      {
        heading: '8. Children and third-party services',
        paragraphs: [
          `The Service is intended for a general audience. We do not knowingly target children in a manner that creates duties beyond those imposed by applicable law. Third-party websites, embeds, and advertisements are governed by their own practices; we are not responsible for them.`,
        ],
      },
      {
        heading: '9. Changes to this Policy',
        paragraphs: [
          `We may update this Policy at any time by posting a revised version on the Service. Continued use after posting constitutes acceptance. The effective date shown above (or any later date we publish) controls.`,
        ],
      },
    ],
    closing: `Questions about this Policy may be directed to the site administrator through the channels published on the Service. This Policy describes our practices and reservations of rights; it is not a warranty and does not constitute legal advice to you.`,
  },

  terms: {
    id: 'terms',
    title: 'Terms of Service',
    effectiveDate: EFFECTIVE,
    intro: `These Terms of Service (“Terms”) govern access to and use of ${SITE.legalName} and the Service. By using the Service, you agree to these Terms, which are designed to protect the operational, editorial, and commercial interests of ${SITE.legalName}. If you do not agree, do not use the Service.`,
    sections: [
      {
        heading: '1. Media independence and publishing discretion',
        paragraphs: [
          `Kenyan constitutional law protects freedom of expression and freedom of the media, including the right to gather, produce, and disseminate information through electronic and other means. ${SITE.legalName} relies on that framework to select, edit, prioritise, correct, withhold, archive, or remove content in its sole discretion.`,
          `Your ability to read, share, or submit material does not oblige us to publish, host, amplify, or retain your submissions. Ranking, moderation, and removal are editorial and operational decisions reserved to us, subject only to mandatory applicable law.`,
        ],
      },
      {
        heading: '2. Licence to access the Service',
        paragraphs: [
          `We grant you a limited, personal, non-exclusive, non-transferable, revocable licence to access publicly available pages for lawful personal, non-commercial use. We may suspend, throttle, restrict, or terminate access at any time, with or without notice, for any reason or for no reason.`,
          `You may not scrape, crawl, mirror, frame, reverse engineer, bulk-download, or commercially exploit the Service or its content except with our prior written consent. Automated access that unreasonably burdens our systems is prohibited.`,
        ],
      },
      {
        heading: '3. Ownership and user submissions',
        paragraphs: [
          `Articles, branding, layouts, software, databases, trademarks, and compilations on the Service are owned by ${SITE.legalName} or its licensors. Access does not transfer ownership to you.`,
          `If you submit comments or other material, you grant ${SITE.legalName} a worldwide, perpetual, irrevocable, royalty-free, transferable licence to use, reproduce, edit, publish, translate, distribute, display, and create derivative works from that material in any media, without compensation, attribution, or further approval. You waive moral rights to the maximum extent permitted by Kenyan law.`,
        ],
      },
      {
        heading: '4. Acceptable use',
        paragraphs: [
          `You must not use the Service to commit crime; threaten violence; harass; defame; invade privacy unlawfully; infringe intellectual property; distribute malware; attempt unauthorised access; manipulate rankings, views, likes, or other engagement metrics; or post content that we judge unlawful, misleading, spammy, or inconsistent with our Editorial Guidelines.`,
          `Recognised legal limits on expression—including restrictions on propaganda for war, incitement to violence, hate speech, and advocacy of hatred—inform our enforcement approach. They do not limit our broader right to remove content we consider harmful to the Service, our audience, or our reputation.`,
        ],
      },
      {
        heading: '5. Disclaimers and limitation of liability',
        paragraphs: [
          `THE SERVICE AND ALL CONTENT ARE PROVIDED “AS IS” AND “AS AVAILABLE”. TO THE MAXIMUM EXTENT PERMITTED BY THE LAWS OF KENYA, ${SITE.legalName.toUpperCase()} DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, ACCURACY, COMPLETENESS, AND NON-INFRINGEMENT.`,
          `News reporting involves evolving facts. We do not guarantee that any article is complete, current, or error-free. Reliance on content is at your sole risk. We are not liable for decisions you make based on the Service.`,
          `TO THE MAXIMUM EXTENT PERMITTED BY LAW, ${SITE.legalName.toUpperCase()} AND ITS OWNERS, EDITORS, STAFF, CONTRACTORS, AND SUPPLIERS SHALL NOT BE LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, OR FOR LOSS OF PROFITS, DATA, GOODWILL, OR OPPORTUNITY, ARISING FROM THE SERVICE OR THESE TERMS, WHETHER IN CONTRACT, TORT, OR OTHERWISE.`,
          `OUR TOTAL AGGREGATE LIABILITY FOR ANY CLAIM RELATING TO THE SERVICE SHALL NOT EXCEED ONE THOUSAND KENYA SHILLINGS (KES 1,000), OR THE MINIMUM AMOUNT REQUIRED BY MANDATORY LAW, WHICHEVER IS LOWER.`,
        ],
      },
      {
        heading: '6. Indemnity',
        paragraphs: [
          `You agree to indemnify, defend, and hold harmless ${SITE.legalName} and its personnel from and against any claim, loss, damage, liability, cost, or expense (including reasonable legal fees) arising out of your use of the Service, your submissions, or your breach of these Terms.`,
        ],
      },
      {
        heading: '7. Governing law and disputes',
        paragraphs: [
          `These Terms are governed by the laws of the Republic of Kenya. The courts of Kenya have exclusive jurisdiction, provided that we may seek injunctive or other urgent relief in any forum to protect our intellectual property, security, or reputation.`,
          `To the extent enforceable, any claim must be brought within six (6) months after the cause of action arises, after which it is permanently barred.`,
        ],
      },
      {
        heading: '8. Changes and severability',
        paragraphs: [
          `We may amend these Terms at any time by posting an updated version. Continued use constitutes acceptance. If any provision is held unenforceable, the remainder remains in effect and shall be interpreted to preserve our intended protections to the fullest lawful extent.`,
        ],
      },
    ],
    closing: `These Terms protect ${SITE.legalName} as an independent digital publisher. They are not an invitation to negotiate and do not constitute consumer advice. Use of the Service constitutes acceptance of these Terms as published.`,
  },

  editorial: {
    id: 'editorial',
    title: 'Editorial Guidelines',
    effectiveDate: EFFECTIVE,
    intro: `These Editorial Guidelines explain how ${SITE.legalName} exercises publishing judgement. They are internal standards for our newsroom and for public transparency. They do not create contractual rights for readers, sources, subjects of coverage, advertisers, or contributors unless we expressly agree in a signed writing.`,
    sections: [
      {
        heading: '1. Independence and public interest',
        paragraphs: [
          `We publish as an independent digital news service under Kenyan law that protects freedom of expression and freedom of the media, including freedom from improper State control over broadcasting, publication, and dissemination of information. Editorial independence is central to how we work.`,
          `We also observe lawful limits on expression. We may refuse or remove material that promotes war propaganda, incites violence, constitutes hate speech, or otherwise falls outside lawful publication. Such decisions are reserved to our editorial judgement.`,
        ],
      },
      {
        heading: '2. Final editorial authority',
        paragraphs: [
          `${SITE.legalName} alone decides what to commission, write, edit, headline, illustrate, prioritise, correct, update, withhold, archive, or delete. No reader, commenter, source, or external party is entitled to dictate coverage, placement, tone, or removal merely because they disagree.`,
          `We may decline stories, kill drafts, revise published pieces, or add editor’s notes without prior notice to subjects or audiences. Where we judge that news value outweighs delay, we may publish while facts are still developing.`,
        ],
      },
      {
        heading: '3. Accuracy and corrections',
        paragraphs: [
          `We aim for accuracy appropriate to digital newsroom conditions. We do not promise perfection. When we become aware of a material error we consider significant, we may correct, update, or clarify in the form we choose, including an in-place edit, note, replacement, or removal.`,
          `Correction requests must be specific and supported by evidence. We are not obliged to publish a requester’s preferred wording, apology, or reply article. Silence in response to a complaint does not imply agreement.`,
        ],
      },
      {
        heading: '4. Fairness, sources, and newsgathering',
        paragraphs: [
          `Where practical, we seek relevant perspectives. Public-interest reporting on governance, youth affairs, technology, business, politics, culture, and sport may proceed without prior consent of the subjects.`,
          `We may use anonymous or confidential sources when we judge that necessary. We are not obliged to disclose internal methods, unpublished material, or confidential source identities except as required by a competent court applying applicable law.`,
        ],
      },
      {
        heading: '5. Audience contributions',
        paragraphs: [
          `Comments and similar contributions are a privilege, not a right. We may moderate, edit, hide, or delete user content at our discretion. Engagement signals may inform ranking; attempts to manipulate them may result in removal or access restrictions.`,
          `Publication of a comment does not mean endorsement. Removal of a comment does not imply a finding of illegality.`,
        ],
      },
      {
        heading: '6. Advertising and sponsorship',
        paragraphs: [
          `Editorial decisions are not for sale. Where advertising or sponsored material appears, we may label it as we consider adequate. Sponsors do not acquire control over news judgement by purchasing placement.`,
        ],
      },
      {
        heading: '7. Complaints and takedown requests',
        paragraphs: [
          `We take seriously credible reports of unlawful content. We also resist attempts to silence lawful journalism through intimidation, reputational pressure, or speculative legal threats.`,
          `Takedown demands should identify the URL, the specific wording objected to, and the legal basis under Kenyan law. We will determine the response. Interim refusal to remove content pending review is not an admission of liability.`,
        ],
      },
      {
        heading: '8. Original writing',
        paragraphs: [
          `${SITE.legalName} publishes original newsroom copy. Staff must not scrape, copy, or lightly rewrite another publisher's article and present it as ours. Wire copy, official statements, and other people's words must be quoted, attributed, and used only as needed for the story.`,
          `Short posts that restate a public fact without context, quotes, or reporting are not our standard. Editors should expand them with verification, local context, and named sources where possible before they stay on the homepage.`,
        ],
      },
      {
        heading: '9. Images, video, and credits',
        paragraphs: [
          `Photographs, graphics, and video must be original to ${SITE.legalName}, created for us, or used under a licence we can document. Uncredited stock or screenshots from other publishers are not acceptable.`,
          `Every published still should carry a caption or photo credit (photographer, agency, or licence such as a named stock source). Alternative text should describe the image for readers who cannot see it.`,
        ],
      },
      {
        heading: '10. Updates',
        paragraphs: [
          `We may revise these Guidelines at any time. They guide our newsroom practice and do not promise fixed procedures to the public.`,
        ],
      },
    ],
    closing: `${SITE.legalName} publishes in the public interest while retaining maximum lawful control over its platform, archives, and voice. Questions may be directed to the editorial desk through the Service.`,
  },

  contact: {
    id: 'contact',
    title: 'Contact Us',
    effectiveDate: EFFECTIVE,
    intro: `Use this page to reach ${SITE.legalName}. Contact details are published for reader support, partnerships, and advertising enquiries.`,
    sections: [
      {
        heading: '1. Publisher details',
        paragraphs: [
          `Business name: ${SITE.legalName}`,
          `Location: ${SITE.contact.location}, ${SITE.contact.country}`,
          `Website: operated as ${SITE.name}.`,
        ],
      },
      {
        heading: '2. Email',
        paragraphs: [
          `Email: ${SITE.contact.email}`,
          `Use this address for all enquiries: news, corrections, advertising, partnerships, legal notices, and privacy requests. Please include your full name, organisation (if any), and a clear subject line. We aim to respond within five (5) business days. Urgent legal notices should be marked “Legal” in the subject.`,
        ],
      },
      {
        heading: '3. WhatsApp channel',
        paragraphs: [
          `Follow updates and announcements on our WhatsApp Channel: [GenZ News Tv](${SITE.contact.whatsappChannel})`,
          `The channel is for broadcast updates. It is not a guaranteed support inbox and should not be used for confidential legal correspondence.`,
        ],
      },
      {
        heading: '4. Advertising enquiries',
        paragraphs: [
          `For sponsorship, display advertising, verification, or billing questions, email ${SITE.contact.email}. Provide campaign details, preferred dates, and any documentation your platform requires.`,
          `Submitting an enquiry does not create a contract. ${SITE.legalName} may accept, decline, or condition advertising at its sole discretion, consistent with our Terms of Service and Editorial Guidelines.`,
        ],
      },
      {
        heading: '5. Privacy and data requests',
        paragraphs: [
          `For privacy-related requests under our Privacy Policy, contact ${SITE.contact.email} with sufficient detail for us to identify the request. We may verify identity and apply the limits described in that Policy.`,
        ],
      },
    ],
    closing: `This Contact Us page is maintained so readers and partners can reach ${SITE.legalName} through published channels. Prefer email for formal matters. We may update these details at any time by revising this page.`,
  },

  disclaimer: {
    id: 'disclaimer',
    title: 'Disclaimer',
    effectiveDate: EFFECTIVE,
    intro: `This Disclaimer applies to all content on ${SITE.legalName}. It should be read with our Terms of Service and Editorial Guidelines. If you do not accept it, do not use the Service.`,
    sections: [
      {
        heading: '1. News, not advice',
        paragraphs: [
          `Articles, headlines, captions, videos, and social posts are for general information. They are not legal, medical, financial, investment, or professional advice. You should not treat the Service as a substitute for qualified advice about your own situation.`,
        ],
      },
      {
        heading: '2. Facts can change',
        paragraphs: [
          `Reporting deals with developing events. We do not warrant that any story is complete, current, or free of error. We may update, correct, or withdraw material as described in our Editorial Guidelines. Reliance on the Service is at your own risk.`,
        ],
      },
      {
        heading: '3. Opinions and third parties',
        paragraphs: [
          `Named columnists, guests, sources, and commenters speak for themselves unless we say otherwise. Links to other websites, embeds, and quoted material are provided for context. We are not responsible for third-party sites or their content.`,
        ],
      },
      {
        heading: '4. Advertising',
        paragraphs: [
          `Advertisements, including any Google ads, are not endorsements of the advertiser, product, or claim. Paid or sponsored editorial items, if published, will be labelled. See our Privacy Policy for how advertising partners may process data.`,
        ],
      },
      {
        heading: '5. Limitation',
        paragraphs: [
          `To the maximum extent permitted by Kenyan law, ${SITE.legalName} is not liable for loss arising from use of, or reliance on, the Service. Further limits appear in our Terms of Service.`,
        ],
      },
    ],
    closing: `Questions about this Disclaimer may be sent through the contacts on our Contact Us page.`,
  },

  about: {
    id: 'about',
    title: 'About Us',
    effectiveDate: EFFECTIVE,
    intro: `${SITE.legalName} is an independent digital news platform telling the stories that shape GenZ life across Kenya and East Africa.`,
    sections: [
      {
        heading: '1. Who we are',
        paragraphs: [
          `${SITE.legalName} publishes news, analysis, and culture coverage for a young, connected audience. We focus on politics, technology and AI, business, entertainment, and sport, with a clear East African lens.`,
          `We are based in ${SITE.contact.location} and operate online for readers wherever they are.`,
        ],
      },
      {
        heading: '2. What we do',
        paragraphs: [
          `We produce original reporting and commentary for the web. Our newsroom decides what to cover, how to frame it, and when to publish. Platform features such as Top News and Trending help surface stories, but editorial judgement remains ours.`,
          `We may update, correct, or remove published material as described in our Editorial Guidelines and Terms of Service.`,
        ],
      },
      {
        heading: '3. Our standards',
        paragraphs: [
          `We aim for accuracy appropriate to digital publishing. We value clarity, speed where public interest requires it, and independence from improper influence.`,
          `Advertising and sponsorship may appear on the Service. Sponsors do not buy editorial control. See our Editorial Guidelines for how we treat sponsored material.`,
        ],
      },
      {
        heading: '4. Ownership and contact',
        paragraphs: [
          `${SITE.legalName} is an independent digital publisher. We are not a government outlet and we are not a wire-service reprint desk.`,
          `Reader and partnership contacts are listed on [Contact Us](/contact). Legal pages, including our [Privacy Policy](/privacy), [Terms of Service](/terms), [Editorial Guidelines](/editorial-guidelines), and [Disclaimer](/disclaimer), are linked in the site footer.`,
        ],
      },
      {
        heading: '5. Reach us',
        paragraphs: [
          `For general enquiries, advertising, or support, visit our [Contact Us](/contact) page or email ${SITE.contact.email}.`,
          `Follow updates on our WhatsApp Channel: [GenZ News Tv](${SITE.contact.whatsappChannel})`,
        ],
      },
    ],
    closing: `${SITE.legalName} exists to inform and engage the next generation of readers. This page may be updated as the organisation grows.`,
  },
};
