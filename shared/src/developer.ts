import { z } from 'zod';
import { emailSchema } from './auth';

export const DEVELOPER_PROFILE_KEY = 'primary';

export const DEVELOPER_PROFILE_DEFAULTS = {
  name: 'Derrick Kwizera',
  role: 'Software Development · Graphic Design · Branding · Digital Innovation',
  company: 'DERRICK DIGITAL SOLUTIONS',
  tagline: 'Turning ideas into digital reality.',
  bio: 'Derrick Digital Solutions is a technology and creative solutions team dedicated to transforming ideas into modern, attractive and functional digital products. We bring together software development, creative design, technology and innovation to help individuals, businesses, schools, organizations and entrepreneurs build a strong digital presence. Our goal is to deliver solutions that combine professional design, reliable technology, creativity and excellent user experiences.',
  email: 'derrickkwizera771@gmail.com',
  phone: '0723142765',
  whatsapp: '250723142765',
  location: 'Rwanda',
  website: '',
  team: [
    {
      name: 'Derrick',
      role: 'Full-Stack Developer',
      summary:
        'A technology enthusiast and full-stack developer passionate about building complete digital solutions, from beautiful frontend interfaces to powerful backend systems.',
      focus: [
        'Frontend development',
        'Backend development',
        'Database design',
        'API development',
        'Authentication & security',
        'AI-powered solutions',
      ],
    },
    {
      name: 'Ndatimana Dodoce',
      role: 'Full-Stack Developer',
      summary:
        'Focused on visual communication, creative concepts, attractive designs and professional digital branding.',
      focus: ['Visual communication', 'Creative concepts', 'Branding', 'Digital design'],
    },
    {
      name: 'Gentille',
      role: 'Full-Stack Developer',
      summary:
        'Focused on creative design, visual presentation, branding and attractive digital experiences.',
      focus: ['Creative design', 'Visual presentation', 'Branding', 'Digital experiences'],
    },
  ],
  portfolio: [
    {
      title: 'Global Scorex',
      description:
        'A global sports platform designed to bring sports fans closer to live action through scores, fixtures, standings, statistics and sports information.',
    },
    {
      title: 'ANLM NEXUS',
      description:
        'A digital child management concept designed for Africa New Life Ministries, initially focusing on Bugesera — child registration, sponsorship, academics, mentors, attendance and reporting.',
    },
    {
      title: 'Rise of Knowledge (ROK)',
      description:
        'An educational entertainment and quiz brand focused on knowledge, creativity, competition and interactive presentations.',
    },
    {
      title: 'Business management systems',
      description:
        'Custom digital systems that help businesses organize operations, manage information, monitor performance and improve productivity.',
    },
    {
      title: 'School management solutions',
      description:
        'Digital concepts for managing students, academic information, attendance, teachers and school administration.',
    },
    {
      title: 'Creative branding & design',
      description:
        'Professional visual identity, advertising materials, promotional graphics and branding concepts for individuals, businesses and events.',
    },
  ],
  serviceGroups: [
    {
      title: 'Software & Technology',
      items: [
        'Full-stack web development',
        'Business management systems',
        'School management systems',
        'Custom web applications',
        'Database development',
        'API integrations',
        'Sports platforms',
        'Administrative dashboards',
        'AI-powered applications',
      ],
    },
    {
      title: 'Creative & Graphic Design',
      items: [
        'Professional logo design',
        'Business branding',
        'Advertising posters',
        'Event posters',
        'Social media graphics',
        'Flyers and brochures',
        'Business cards',
        'Presentation design',
      ],
    },
    {
      title: 'Website & Digital Experiences',
      items: [
        'Business websites',
        'Personal portfolios',
        'E-commerce websites',
        'Landing pages',
        'Responsive mobile-friendly websites',
        'UI/UX design',
        'Website redesign',
      ],
    },
    {
      title: 'Consultation',
      items: [
        'Digital project planning',
        'Technology consultation',
        'Business digital transformation',
        'Software project consultation',
      ],
    },
  ],
  process: [
    'Contact our team',
    'Tell us about your idea',
    'Discuss your requirements',
    'Receive a project proposal and quotation',
    'Approve the project',
    'We design, develop, test and deliver your solution',
  ],
  whyUs: [
    'A combination of technical and creative talent',
    'Modern and attractive designs',
    'Responsive and mobile-friendly solutions',
    'Customized software built around client needs',
    'Attention to detail',
    'Professional communication',
    'Solutions designed for real-world challenges',
  ],
  whatsappNumbers: ['250723142765', '250739121880', '250721805904'],
  additionalPhones: ['+250 787 428 660'],
  additionalEmails: ['dodocendatimana@gmail.com', 'jeangentilleishimwe@gmail.com'],
} as const;

/** Normalizes local Rwandan numbers (07…) into international WhatsApp format. */
export function normalizeWhatsapp(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `250${digits.slice(1)}`;
  return digits;
}

const optionalText = (max: number) => z.string().trim().max(max);

const teamMemberSchema = z.object({
  name: z.string().trim().min(2, 'Team member name is required').max(80),
  role: z.string().trim().min(2, 'Team member role is required').max(80),
  summary: optionalText(400).default(''),
  focus: z.array(z.string().trim().min(2).max(60)).max(12).default([]),
});

const portfolioItemSchema = z.object({
  title: z.string().trim().min(2, 'Project title is required').max(120),
  description: optionalText(500).default(''),
});

const serviceGroupSchema = z.object({
  title: z.string().trim().min(2, 'Service category is required').max(80),
  items: z.array(z.string().trim().min(2).max(100)).min(1).max(15),
});

const whatsappNumberSchema = z
  .string()
  .trim()
  .min(9, 'Enter a WhatsApp number with country code')
  .max(30)
  .transform(normalizeWhatsapp)
  .refine((value) => /^\d{8,15}$/.test(value), 'Enter a valid WhatsApp number');

export const updateDeveloperProfileSchema = z.object({
  name: z.string().trim().min(2, 'Your name is required').max(120),
  role: z.string().trim().min(2, 'Your title is required').max(140),
  company: z.string().trim().min(2, 'Your business name is required').max(160),
  tagline: optionalText(220),
  bio: optionalText(2000),
  email: emailSchema,
  phone: z.string().trim().min(7, 'Enter a phone number').max(30),
  whatsapp: whatsappNumberSchema,
  location: optionalText(140),
  website: z
    .union([z.literal(''), z.string().trim().url('Enter a valid website URL').max(300)])
    .optional(),
  team: z.array(teamMemberSchema).max(6, 'List up to 6 team members').default([]),
  portfolio: z.array(portfolioItemSchema).max(10, 'List up to 10 projects').default([]),
  serviceGroups: z.array(serviceGroupSchema).max(6, 'List up to 6 service categories').default([]),
  process: z
    .array(z.string().trim().min(3).max(160))
    .max(10, 'List up to 10 process steps')
    .default([]),
  whyUs: z
    .array(z.string().trim().min(3).max(160))
    .max(10, 'List up to 10 reasons')
    .default([]),
  whatsappNumbers: z.array(whatsappNumberSchema).max(5, 'List up to 5 numbers').default([]),
  additionalPhones: z
    .array(z.string().trim().min(7, 'Enter a phone number').max(30))
    .max(5, 'List up to 5 phone numbers')
    .default([]),
  additionalEmails: z
    .array(emailSchema)
    .max(5, 'List up to 5 email addresses')
    .default([]),
});
export type UpdateDeveloperProfileInput = z.infer<typeof updateDeveloperProfileSchema>;
