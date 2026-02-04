import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  User,
  Settings,
  BookOpen,
  Clock,
  Save,
  ArrowLeft,
  CheckCircle2,
  Brain,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MainLayout } from "@/components/layout/MainLayout";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { ReminderSettings } from "@/components/reminders/ReminderSettings";
import { LearningStyleQuiz } from "@/components/onboarding/LearningStyleQuiz";
import { useLearningPreferences, LearningStyle, SkillLevel } from "@/hooks/use-learning-preferences";

interface ProfileData {
  display_name: string | null;
  learning_style: string | null;
  weekly_hours_goal: number | null;
}

const learningStyles = [
  { value: "visual", label: "Visual", description: "Learn best with diagrams, flowcharts, and step-by-step visual breakdowns" },
  { value: "textual", label: "Textual", description: "Prefer structured text, bullet points, and logical explanations" },
  { value: "mixed", label: "Mixed", description: "A combination of visual aids and detailed written explanations" },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export default function ProfileSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { preferences, savePreferences } = useLearningPreferences();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [learningStyle, setLearningStyle] = useState("mixed");
  const [weeklyHours, setWeeklyHours] = useState([10]);
  const [hasChanges, setHasChanges] = useState(false);
  const [originalData, setOriginalData] = useState<ProfileData | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);

  useEffect(() => {
    if (user) {
      fetchProfile();
    }
  }, [user]);

  // Track changes
  useEffect(() => {
    if (originalData) {
      const changed =
        displayName !== (originalData.display_name || "") ||
        learningStyle !== (originalData.learning_style || "reading") ||
        weeklyHours[0] !== (originalData.weekly_hours_goal || 10);
      setHasChanges(changed);
    }
  }, [displayName, learningStyle, weeklyHours, originalData]);

  const fetchProfile = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, learning_style, weekly_hours_goal")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setDisplayName(data.display_name || user.user_metadata?.display_name || "");
        setLearningStyle(data.learning_style || "mixed");
        setWeeklyHours([data.weekly_hours_goal || 10]);
        setOriginalData(data);
      } else {
        // Use auth metadata if no profile exists
        setDisplayName(user.user_metadata?.display_name || "");
        setOriginalData({
          display_name: user.user_metadata?.display_name || null,
          learning_style: null,
          weekly_hours_goal: 10,
        });
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
      toast({
        title: "Error loading profile",
        description: "Could not load your profile settings.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim() || null,
          learning_style: learningStyle,
          weekly_hours_goal: weeklyHours[0],
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) throw error;

      // Update original data to reflect saved state
      setOriginalData({
        display_name: displayName.trim() || null,
        learning_style: learningStyle,
        weekly_hours_goal: weeklyHours[0],
      });

      toast({
        title: "Settings saved!",
        description: "Your profile has been updated successfully.",
      });
    } catch (error) {
      console.error("Error saving profile:", error);
      toast({
        title: "Failed to save",
        description: "Could not save your profile settings. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="container mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
          <LoadingSpinner size="lg" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-12">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="max-w-2xl mx-auto"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="mb-8">
            <Button
              variant="ghost"
              onClick={() => navigate(-1)}
              className="mb-4 gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center">
                <Settings className="w-8 h-8 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-heading text-3xl font-bold">Profile Settings</h1>
                <p className="text-muted-foreground">
                  Customize your learning preferences
                </p>
              </div>
            </div>
          </motion.div>

          {/* Display Name */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  Display Name
                </CardTitle>
                <CardDescription>
                  This is how you'll appear in the app
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  placeholder="Enter your display name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                />
                <p className="text-xs text-muted-foreground mt-2">
                  {displayName.length}/50 characters
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Learning Style for Coding Hints */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="mb-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Brain className="w-5 h-5 text-primary" />
                      Coding Hint Preferences
                    </CardTitle>
                    <CardDescription>
                      How AI hints are personalized for you
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowQuiz(true)}
                    className="gap-2"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retake Quiz
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="p-4 rounded-lg bg-secondary/50 border border-border mb-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Badge variant="secondary" className="capitalize">
                      {preferences.learningStyle} Learner
                    </Badge>
                    <Badge variant="outline" className="capitalize">
                      {preferences.skillLevel} Level
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {preferences.learningStyle === "visual"
                      ? "AI hints will include step-by-step visual breakdowns and flow explanations."
                      : preferences.learningStyle === "textual"
                      ? "AI hints will use structured reasoning, bullet points, and logical progression."
                      : "AI hints will mix visual descriptions with logical reasoning."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* General Learning Style */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-primary" />
                  General Learning Style
                </CardTitle>
                <CardDescription>
                  Help us personalize your study experience
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={learningStyle}
                  onValueChange={setLearningStyle}
                  className="space-y-3"
                >
                  {learningStyles.map((style) => (
                    <div key={style.value}>
                      <RadioGroupItem
                        value={style.value}
                        id={style.value}
                        className="peer sr-only"
                      />
                      <Label
                        htmlFor={style.value}
                        className="flex items-start gap-4 rounded-lg border-2 border-border bg-secondary/30 p-4 hover:bg-secondary/50 cursor-pointer peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 transition-all"
                      >
                        <div className="flex-shrink-0 mt-0.5">
                          <div className="w-5 h-5 rounded-full border-2 border-muted-foreground peer-data-[state=checked]:border-primary flex items-center justify-center">
                            {learningStyle === style.value && (
                              <CheckCircle2 className="w-4 h-4 text-primary" />
                            )}
                          </div>
                        </div>
                        <div>
                          <p className="font-medium">{style.label}</p>
                          <p className="text-sm text-muted-foreground">
                            {style.description}
                          </p>
                        </div>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </CardContent>
            </Card>
          </motion.div>

          {/* Weekly Study Goal */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="mb-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  Weekly Study Goal
                </CardTitle>
                <CardDescription>
                  Set your target study hours per week
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="text-center">
                    <span className="text-5xl font-bold gradient-text">
                      {weeklyHours[0]}
                    </span>
                    <span className="text-xl text-muted-foreground ml-2">
                      hours/week
                    </span>
                  </div>
                  <Slider
                    value={weeklyHours}
                    onValueChange={setWeeklyHours}
                    min={1}
                    max={40}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>1 hour</span>
                    <span>40 hours</span>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/50 border border-border">
                    <p className="text-sm text-muted-foreground">
                      💡 <strong>Tip:</strong> Start with a realistic goal.{" "}
                      {weeklyHours[0] <= 5
                        ? "Even a few hours a week builds strong habits!"
                        : weeklyHours[0] <= 15
                        ? "That's about " + Math.round(weeklyHours[0] / 7 * 10) / 10 + " hours per day - very achievable!"
                        : weeklyHours[0] <= 25
                        ? "Ambitious! Make sure to take regular breaks."
                        : "Intensive study schedule - remember to prioritize rest too!"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Reminder Settings */}
          <motion.div variants={itemVariants} className="mb-8">
            <ReminderSettings />
          </motion.div>

          {/* Save Button */}
          <motion.div variants={itemVariants} className="flex justify-end gap-4">
            <Button
              variant="outline"
              onClick={() => navigate("/dashboard")}
            >
              Cancel
            </Button>
            <Button
              variant="gradient"
              onClick={handleSave}
              disabled={isSaving || !hasChanges}
              className="gap-2 min-w-32"
            >
              {isSaving ? (
                "Saving..."
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Changes
                </>
              )}
            </Button>
          </motion.div>

          {hasChanges && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center text-sm text-muted-foreground mt-4"
            >
              You have unsaved changes
            </motion.p>
          )}
        </motion.div>
      </div>

      {/* Learning Style Quiz Modal */}
      <LearningStyleQuiz
        open={showQuiz}
        onComplete={(style, level) => {
          savePreferences({ learningStyle: style, skillLevel: level });
          setShowQuiz(false);
          // Also update the learning style in profile form
          setLearningStyle(style);
          toast({
            title: "Preferences Updated! 🎉",
            description: `Your learning style is now set to ${style} (${level} level).`,
          });
        }}
        onSkip={() => setShowQuiz(false)}
      />
    </MainLayout>
  );
}
