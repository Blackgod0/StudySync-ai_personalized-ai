-- Create table for coding practice submissions
CREATE TABLE public.coding_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  language TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  code TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT false,
  time_complexity TEXT,
  space_complexity TEXT,
  topics TEXT[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.coding_submissions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own submissions"
ON public.coding_submissions
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own submissions"
ON public.coding_submissions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own submissions"
ON public.coding_submissions
FOR DELETE
USING (auth.uid() = user_id);

-- Create indexes for performance
CREATE INDEX idx_coding_submissions_user_id ON public.coding_submissions(user_id);
CREATE INDEX idx_coding_submissions_created_at ON public.coding_submissions(created_at DESC);
CREATE INDEX idx_coding_submissions_difficulty ON public.coding_submissions(difficulty);
CREATE INDEX idx_coding_submissions_language ON public.coding_submissions(language);