/*
=== RUN IN SUPABASE SQL EDITOR ===

CREATE TABLE templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  message_type TEXT NOT NULL,   -- connection_request | premium | followup_1 | followup_2
  tone TEXT,
  body TEXT NOT NULL,           -- use [NAME] [COMPANY] [ROLE] as placeholders
  version INTEGER DEFAULT 1,
  times_used INTEGER DEFAULT 0,
  times_replied INTEGER DEFAULT 0,
  reply_rate NUMERIC GENERATED ALWAYS AS (
    CASE WHEN times_used = 0 THEN 0
    ELSE ROUND(times_replied::NUMERIC / times_used * 100, 1) END
  ) STORED,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE contacts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  headline TEXT,
  company TEXT,
  industry TEXT,
  seniority_level TEXT,         -- Founder | C-Suite | VP | Director | Manager | IC
  linkedin_url TEXT,
  email TEXT,
  message_sent TEXT,
  message_variant TEXT,         -- A or B
  template_id UUID REFERENCES templates(id),
  template_name TEXT,
  replied BOOLEAN DEFAULT FALSE,
  replied_at TIMESTAMPTZ,
  status TEXT DEFAULT 'contacted', -- contacted | followup_1 | followup_2 | connected | dead
  followup_1_sent BOOLEAN DEFAULT FALSE,
  followup_1_at TIMESTAMPTZ,
  followup_1_template_id UUID REFERENCES templates(id),
  followup_2_sent BOOLEAN DEFAULT FALSE,
  followup_2_at TIMESTAMPTZ,
  followup_2_template_id UUID REFERENCES templates(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT,
  sent_day_of_week INTEGER,
  sent_hour INTEGER
);

CREATE TABLE template_revisions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  template_id UUID REFERENCES templates(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  old_body TEXT,
  new_body TEXT,
  user_instruction TEXT,
  version INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_revisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own templates" ON templates FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own contacts" ON contacts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "own revisions" ON template_revisions FOR ALL USING (auth.uid() = user_id);

-- User profile (one row per user)
CREATE TABLE user_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  resume_text TEXT,             -- parsed text from PDF upload, not the file itself
  linkedin_url TEXT,
  goal TEXT,                    -- finding_job | startup | network | fundraising | bd
  goal_detail TEXT,             -- short free text elaboration
  elevator_pitch TEXT,          -- 2-3 sentences about who you are
  talking_points TEXT,          -- optional topics user enjoys discussing
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile" ON user_profiles FOR ALL USING (auth.uid() = user_id);
*/

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
