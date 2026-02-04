-- Add reminder_time column to study_schedules
ALTER TABLE public.study_schedules 
ADD COLUMN IF NOT EXISTS reminder_time timestamp with time zone;

-- Add reminder_sent to track if reminder was already sent
ALTER TABLE public.study_schedules 
ADD COLUMN IF NOT EXISTS reminder_sent boolean DEFAULT false;

-- Add email_reminder_enabled to profiles for user preference
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS email_reminder_enabled boolean DEFAULT true;

-- Add browser_reminder_enabled to profiles for user preference
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS browser_reminder_enabled boolean DEFAULT true;

-- Add reminder_minutes_before to profiles (how many minutes before to remind)
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS reminder_minutes_before integer DEFAULT 15;