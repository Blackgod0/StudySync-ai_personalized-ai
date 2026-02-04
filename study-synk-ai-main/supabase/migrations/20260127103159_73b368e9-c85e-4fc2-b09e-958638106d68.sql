-- Add start and end date columns to study_plans table
ALTER TABLE public.study_plans 
ADD COLUMN IF NOT EXISTS start_date date,
ADD COLUMN IF NOT EXISTS end_date date,
ADD COLUMN IF NOT EXISTS daily_hours numeric DEFAULT 2;