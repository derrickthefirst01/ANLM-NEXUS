import { Schema, model, type Types } from 'mongoose';

export interface DeveloperTeamMemberLean {
  name: string;
  role: string;
  summary: string;
  focus: string[];
}

export interface DeveloperPortfolioItemLean {
  title: string;
  description: string;
}

export interface DeveloperServiceGroupLean {
  title: string;
  items: string[];
}

export interface DeveloperProfileLean {
  _id: Types.ObjectId;
  key: string;
  name: string;
  role: string;
  company: string;
  tagline: string;
  bio: string;
  email: string;
  phone: string;
  whatsapp: string;
  location?: string | null;
  website?: string | null;
  team: DeveloperTeamMemberLean[];
  portfolio: DeveloperPortfolioItemLean[];
  serviceGroups: DeveloperServiceGroupLean[];
  process: string[];
  whyUs: string[];
  whatsappNumbers: string[];
  additionalPhones: string[];
  additionalEmails: string[];
  avatarFileName?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const teamMemberSchema = new Schema<DeveloperTeamMemberLean>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    summary: { type: String, default: '', trim: true, maxlength: 400 },
    focus: { type: [String], default: [] },
  },
  { _id: false },
);

const portfolioItemSchema = new Schema<DeveloperPortfolioItemLean>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { _id: false },
);

const serviceGroupSchema = new Schema<DeveloperServiceGroupLean>(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    items: { type: [String], default: [] },
  },
  { _id: false },
);

const developerProfileSchema = new Schema<DeveloperProfileLean>(
  {
    key: { type: String, required: true, unique: true, default: 'primary' },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 140 },
    company: { type: String, required: true, trim: true, maxlength: 160 },
    tagline: { type: String, default: '', trim: true, maxlength: 220 },
    bio: { type: String, default: '', trim: true, maxlength: 2000 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    whatsapp: { type: String, required: true, trim: true, maxlength: 20 },
    location: { type: String, default: null, trim: true, maxlength: 140 },
    website: { type: String, default: null, trim: true, maxlength: 300 },
    team: { type: [teamMemberSchema], default: [] },
    portfolio: { type: [portfolioItemSchema], default: [] },
    serviceGroups: { type: [serviceGroupSchema], default: [] },
    process: { type: [String], default: [] },
    whyUs: { type: [String], default: [] },
    whatsappNumbers: { type: [String], default: [] },
    additionalPhones: { type: [String], default: [] },
    additionalEmails: { type: [String], default: [] },
    avatarFileName: { type: String, default: null },
  },
  { timestamps: true },
);

export const DeveloperProfileModel = model<DeveloperProfileLean>(
  'DeveloperProfile',
  developerProfileSchema,
);
