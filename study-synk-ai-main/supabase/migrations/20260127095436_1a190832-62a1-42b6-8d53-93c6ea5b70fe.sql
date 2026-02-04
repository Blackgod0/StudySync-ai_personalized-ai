-- Add enhanced study plan fields
ALTER TABLE public.study_plans
ADD COLUMN IF NOT EXISTS exam_date DATE,
ADD COLUMN IF NOT EXISTS weak_topics TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS attention_span INTEGER DEFAULT 45,
ADD COLUMN IF NOT EXISTS goal_type TEXT DEFAULT 'concept_building',
ADD COLUMN IF NOT EXISTS preferred_language TEXT DEFAULT 'en',
ADD COLUMN IF NOT EXISTS revision_frequency TEXT DEFAULT 'weekly';

-- Add comments for documentation
COMMENT ON COLUMN public.study_plans.exam_date IS 'Optional exam/deadline date for the study plan';
COMMENT ON COLUMN public.study_plans.weak_topics IS 'List of topics the student finds difficult';
COMMENT ON COLUMN public.study_plans.attention_span IS 'Student attention span in minutes (default 45)';
COMMENT ON COLUMN public.study_plans.goal_type IS 'exam_prep, concept_building, or revision';
COMMENT ON COLUMN public.study_plans.preferred_language IS 'Preferred language code';
COMMENT ON COLUMN public.study_plans.revision_frequency IS 'daily, weekly, or bi_weekly';

-- Add segment tracking and resource links to study_schedules
ALTER TABLE public.study_schedules
ADD COLUMN IF NOT EXISTS segment_type TEXT DEFAULT 'learning',
ADD COLUMN IF NOT EXISTS priority_weight INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS resource_links JSONB DEFAULT '[]';

-- Add comments
COMMENT ON COLUMN public.study_schedules.segment_type IS 'learning, practice, or revision';
COMMENT ON COLUMN public.study_schedules.priority_weight IS 'Topic priority weight (1-5)';
COMMENT ON COLUMN public.study_schedules.resource_links IS 'Array of {title, url, type} objects';

-- Create table for performance-based suggestions (adaptive replanning)
CREATE TABLE IF NOT EXISTS public.plan_suggestions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  study_plan_id UUID NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  suggestion_type TEXT NOT NULL, -- 'increase_time', 'decrease_time', 'add_revision', 'change_difficulty'
  reason TEXT NOT NULL,
  details JSONB DEFAULT '{}',
  is_applied BOOLEAN DEFAULT FALSE,
  is_dismissed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on plan_suggestions
ALTER TABLE public.plan_suggestions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for plan_suggestions
CREATE POLICY "Users can view their own suggestions"
ON public.plan_suggestions FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own suggestions"
ON public.plan_suggestions FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own suggestions"
ON public.plan_suggestions FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own suggestions"
ON public.plan_suggestions FOR DELETE
USING (auth.uid() = user_id);