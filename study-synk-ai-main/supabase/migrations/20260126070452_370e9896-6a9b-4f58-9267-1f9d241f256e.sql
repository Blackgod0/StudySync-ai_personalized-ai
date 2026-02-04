-- Create custom test cases table
CREATE TABLE public.custom_test_cases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  challenge_title TEXT NOT NULL,
  input TEXT NOT NULL,
  expected_output TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.custom_test_cases ENABLE ROW LEVEL SECURITY;

-- Users can view their own test cases
CREATE POLICY "Users can view their own test cases"
ON public.custom_test_cases
FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own test cases
CREATE POLICY "Users can create their own test cases"
ON public.custom_test_cases
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own test cases
CREATE POLICY "Users can update their own test cases"
ON public.custom_test_cases
FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own test cases
CREATE POLICY "Users can delete their own test cases"
ON public.custom_test_cases
FOR DELETE
USING (auth.uid() = user_id);

-- Index for faster lookups
CREATE INDEX idx_custom_test_cases_user_challenge ON public.custom_test_cases(user_id, challenge_title);