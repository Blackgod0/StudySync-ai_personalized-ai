import { useState, useEffect } from "react";
import { motion, Variants } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Clock,
  Target,
  Sparkles,
  ChevronRight,
  Check,
  AlertCircle,
  GraduationCap,
  List,
  Calendar as CalendarIcon,
  Brain,
  RefreshCw,
  Plus,
  X,
} from "lucide-react";
import { format, differenceInDays, addDays, addMonths } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MainLayout } from "@/components/layout/MainLayout";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { WeeklySchedule } from "@/components/study-plan/WeeklySchedule";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";

interface StudyPlanData {
  id: string;
  subject: string;
  current_level: string;
  target_goal: string;
  weekly_hours: number;
  learning_style: string;
  challenges: string | null;
  status: string | null;
  created_at: string;
  exam_date?: string | null;
  weak_topics?: string[] | null;
  attention_span?: number | null;
  goal_type?: string | null;
  revision_frequency?: string | null;
}

const learningStyles = [
  { id: "visual", label: "Visual", description: "Images, diagrams, videos" },
  { id: "auditory", label: "Auditory", description: "Listening, discussions" },
  { id: "reading", label: "Reading/Writing", description: "Text, note-taking" },
  { id: "kinesthetic", label: "Kinesthetic", description: "Hands-on practice" },
];

const goalTypes = [
  { id: "exam_prep", label: "Exam Preparation", description: "Focus on exam strategies and practice tests", icon: GraduationCap },
  { id: "concept_building", label: "Concept Building", description: "Deep understanding of fundamentals", icon: Brain },
  { id: "revision", label: "Revision", description: "Review and consolidate knowledge", icon: RefreshCw },
];

const revisionOptions = [
  { id: "daily", label: "Daily", description: "Brief review every day" },
  { id: "weekly", label: "Weekly", description: "Major revision once a week" },
  { id: "bi_weekly", label: "Bi-weekly", description: "Revision twice a week" },
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
};

interface StudyPlanFormData {
  subject: string;
  currentLevel: string;
  targetGoal: string;
  hoursPerDay: string;
  learningStyle: string;
  challenges: string;
  // Date range for study period
  startDate: Date | undefined;
  endDate: Date | undefined;
  // Enhanced inputs
  examDate: Date | undefined;
  weakTopics: string[];
  attentionSpan: number;
  goalType: string;
  revisionFrequency: string;
}

export default function StudyPlan() {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [existingPlans, setExistingPlans] = useState<StudyPlanData[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [activeTab, setActiveTab] = useState("create");
  const [selectedPlan, setSelectedPlan] = useState<StudyPlanData | null>(null);
  const [weakTopicInput, setWeakTopicInput] = useState("");
  const [formData, setFormData] = useState<StudyPlanFormData>({
    subject: "",
    currentLevel: "",
    targetGoal: "",
    hoursPerDay: "2",
    learningStyle: "",
    challenges: "",
    // Date range for study period
    startDate: undefined,
    endDate: undefined,
    // Enhanced inputs
    examDate: undefined,
    weakTopics: [],
    attentionSpan: 45,
    goalType: "concept_building",
    revisionFrequency: "weekly",
  });

  useEffect(() => {
    if (user) {
      fetchExistingPlans();
    }
  }, [user]);

  // Auto-select default date range when entering step 2
  useEffect(() => {
    if (step === 2 && !formData.startDate) {
      const goal = formData.targetGoal.toLowerCase();
      const level = formData.currentLevel.toLowerCase();
      
      // Default to starting today
      const today = new Date();
      let durationDays = 14; // Default 2 weeks
      let hours = "2";
      
      if (goal.includes("certification") || goal.includes("exam") || goal.includes("test") || 
          goal.includes("deadline") || goal.includes("master") || goal.includes("expert") ||
          goal.includes("professional") || goal.includes("advanced")) {
        durationDays = 30; // 1 month for intensive
        hours = "3";
      } else if (goal.includes("basic") || goal.includes("introduction") || goal.includes("hobby") ||
                 goal.includes("explore") || goal.includes("try") || level.includes("beginner")) {
        durationDays = 7; // 1 week for light
        hours = "1";
      }
      
      setFormData(prev => ({
        ...prev,
        startDate: today,
        endDate: addDays(today, durationDays - 1),
        hoursPerDay: hours,
      }));
    }
  }, [step]);

  // Auto-detect goal type from target goal
  useEffect(() => {
    const goal = formData.targetGoal.toLowerCase();
    if (goal.includes("exam") || goal.includes("test") || goal.includes("certification") || goal.includes("competitive")) {
      setFormData(prev => ({ ...prev, goalType: "exam_prep" }));
    } else if (goal.includes("revise") || goal.includes("revision") || goal.includes("review") || goal.includes("refresh")) {
      setFormData(prev => ({ ...prev, goalType: "revision" }));
    }
  }, [formData.targetGoal]);

  // Calculate total days from date range
  const calculateTotalDays = () => {
    if (formData.startDate && formData.endDate) {
      return differenceInDays(formData.endDate, formData.startDate) + 1;
    }
    return 0;
  };

  // Calculate total hours from date range and hours per day
  const calculateTotalHours = () => {
    const totalDays = calculateTotalDays();
    const hoursPerDay = parseFloat(formData.hoursPerDay) || 0;
    return totalDays * hoursPerDay;
  };

  // Calculate weekly hours (for submission)
  const calculateWeeklyHours = () => {
    const totalDays = calculateTotalDays();
    if (totalDays === 0) return 0;
    const hoursPerDay = parseFloat(formData.hoursPerDay) || 0;
    // Average to 7 days for weekly hours
    return Math.round(hoursPerDay * 7);
  };

  const addWeakTopic = () => {
    if (weakTopicInput.trim() && !formData.weakTopics.includes(weakTopicInput.trim())) {
      setFormData(prev => ({
        ...prev,
        weakTopics: [...prev.weakTopics, weakTopicInput.trim()],
      }));
      setWeakTopicInput("");
    }
  };

  const removeWeakTopic = (topic: string) => {
    setFormData(prev => ({
      ...prev,
      weakTopics: prev.weakTopics.filter(t => t !== topic),
    }));
  };

  const fetchExistingPlans = async () => {
    try {
      const { data, error } = await supabase
        .from("study_plans")
        .select("*")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setExistingPlans((data as StudyPlanData[]) || []);
      if (data && data.length > 0) {
        setActiveTab("plans");
        setSelectedPlan(data[0] as StudyPlanData);
      }
    } catch (error: any) {
      console.error("Error fetching plans:", error);
    } finally {
      setLoadingPlans(false);
    }
  };

  const handleInputChange = (
    field: keyof StudyPlanFormData,
    value: string | number | Date | undefined
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleNext = () => {
    if (step < 4) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      const weeklyHours = calculateWeeklyHours();
      const totalDays = calculateTotalDays();
      const dailyHoursValue = parseFloat(formData.hoursPerDay) || 2;
      
      const { data, error } = await supabase.from("study_plans").insert({
        user_id: user.id,
        subject: formData.subject,
        current_level: formData.currentLevel,
        target_goal: formData.targetGoal,
        weekly_hours: weeklyHours,
        learning_style: formData.learningStyle,
        challenges: formData.challenges || null,
        exam_date: formData.examDate ? format(formData.examDate, "yyyy-MM-dd") : null,
        weak_topics: formData.weakTopics.length > 0 ? formData.weakTopics : null,
        attention_span: formData.attentionSpan,
        goal_type: formData.goalType,
        revision_frequency: formData.revisionFrequency,
        start_date: formData.startDate ? format(formData.startDate, "yyyy-MM-dd") : null,
        end_date: formData.endDate ? format(formData.endDate, "yyyy-MM-dd") : null,
        daily_hours: dailyHoursValue,
      }).select().single();

      if (error) throw error;

      // Also update user profile with learning style
      await supabase.from("profiles").update({
        learning_style: formData.learningStyle,
        weekly_hours_goal: weeklyHours,
      }).eq("user_id", user.id);

      toast({
        title: "Study Plan Created!",
        description: "Your personalized study plan has been saved.",
      });
      
      // Refresh plans and switch to the plans tab
      await fetchExistingPlans();
      setSelectedPlan(data as StudyPlanData);
      setActiveTab("plans");
      setStep(1);
      setFormData({
        subject: "",
        currentLevel: "",
        targetGoal: "",
        hoursPerDay: "2",
        learningStyle: "",
        challenges: "",
        startDate: undefined,
        endDate: undefined,
        examDate: undefined,
        weakTopics: [],
        attentionSpan: 45,
        goalType: "concept_building",
        revisionFrequency: "weekly",
      });
    } catch (error: any) {
      toast({
        title: "Error creating study plan",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isStepValid = () => {
    switch (step) {
      case 1:
        return formData.subject && formData.currentLevel && formData.targetGoal && formData.goalType;
      case 2:
        return formData.startDate && formData.endDate && 
               parseFloat(formData.hoursPerDay) > 0 && 
               formData.learningStyle;
      case 3:
        return true; // Enhanced inputs are optional
      case 4:
        return true;
      default:
        return false;
    }
  };

  if (loadingPlans) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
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
          className="max-w-4xl mx-auto"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-6">
              <BookOpen className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="font-heading text-4xl font-bold mb-4">
              Study Plans
            </h1>
            <p className="text-muted-foreground text-lg">
              Create adaptive, personalized learning paths with AI
            </p>
          </motion.div>

          {/* Tabs */}
          <motion.div variants={itemVariants}>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto">
                <TabsTrigger value="plans" className="gap-2">
                  <List className="w-4 h-4" />
                  My Plans ({existingPlans.length})
                </TabsTrigger>
                <TabsTrigger value="create" className="gap-2">
                  <Sparkles className="w-4 h-4" />
                  Create New
                </TabsTrigger>
              </TabsList>

              {/* Existing Plans Tab */}
              <TabsContent value="plans" className="space-y-6">
                {existingPlans.length === 0 ? (
                  <Card variant="glass" className="text-center py-12">
                    <CardContent>
                      <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                        <BookOpen className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <h3 className="font-heading text-lg font-semibold mb-2">
                        No Study Plans Yet
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        Create your first study plan to get started
                      </p>
                      <Button
                        variant="gradient"
                        onClick={() => setActiveTab("create")}
                        className="gap-2"
                      >
                        <Sparkles className="w-4 h-4" />
                        Create Study Plan
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid lg:grid-cols-3 gap-6">
                    {/* Plan Selector */}
                    <div className="space-y-3">
                      <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                        Your Plans
                      </h3>
                      {existingPlans.map((plan) => (
                        <Card
                          key={plan.id}
                          variant={selectedPlan?.id === plan.id ? "glow" : "interactive"}
                          className="cursor-pointer"
                          onClick={() => setSelectedPlan(plan)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-medium truncate">{plan.subject}</h4>
                              {plan.goal_type && (
                                <Badge variant="secondary" className="text-xs shrink-0">
                                  {plan.goal_type === "exam_prep" ? "Exam" : 
                                   plan.goal_type === "revision" ? "Revision" : "Learning"}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground truncate mt-1">
                              {plan.target_goal}
                            </p>
                            <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              <span>{plan.weekly_hours}h/week</span>
                              {plan.exam_date && (
                                <>
                                  <CalendarIcon className="w-3 h-3 ml-2" />
                                  <span>{format(new Date(plan.exam_date), "MMM d")}</span>
                                </>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    {/* Selected Plan Details & Schedule */}
                    <div className="lg:col-span-2">
                      {selectedPlan && (
                        <WeeklySchedule studyPlan={selectedPlan} />
                      )}
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* Create New Plan Tab */}
              <TabsContent value="create">
                {/* Progress Steps */}
                <div className="mb-8">
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3, 4].map((s) => (
                      <div key={s} className="flex items-center gap-2">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                            s < step
                              ? "gradient-primary text-primary-foreground"
                              : s === step
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {s < step ? <Check className="w-5 h-5" /> : s}
                        </div>
                        {s < 4 && (
                          <div
                            className={`w-12 h-1 rounded ${
                              s < step ? "gradient-primary" : "bg-secondary"
                            }`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between mt-2 px-2 max-w-md mx-auto text-xs sm:text-sm">
                    <span className="text-muted-foreground">Goals</span>
                    <span className="text-muted-foreground">Schedule</span>
                    <span className="text-muted-foreground">Details</span>
                    <span className="text-muted-foreground">Review</span>
                  </div>
                </div>

                {/* Form */}
                <Card variant="glow" className="max-w-2xl mx-auto">
                  <CardContent className="p-8">
                    {/* Step 1: Goals */}
                    {step === 1 && (
                      <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-6"
                      >
                        <div className="flex items-center gap-3 mb-6">
                          <Target className="w-6 h-6 text-primary" />
                          <h2 className="font-heading text-xl font-semibold">
                            Define Your Learning Goals
                          </h2>
                        </div>

                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="subject">What subject do you want to learn?</Label>
                            <Input
                              id="subject"
                              placeholder="e.g., Python Programming, Calculus, Physics"
                              value={formData.subject}
                              onChange={(e) => handleInputChange("subject", e.target.value)}
                              className="mt-2"
                            />
                          </div>

                          <div>
                            <Label htmlFor="currentLevel">What's your current level?</Label>
                            <Input
                              id="currentLevel"
                              placeholder="e.g., Beginner, Intermediate, Advanced"
                              value={formData.currentLevel}
                              onChange={(e) => handleInputChange("currentLevel", e.target.value)}
                              className="mt-2"
                            />
                          </div>

                          <div>
                            <Label htmlFor="targetGoal">What's your target goal?</Label>
                            <Input
                              id="targetGoal"
                              placeholder="e.g., Pass JEE exam, Build web apps, Master concepts"
                              value={formData.targetGoal}
                              onChange={(e) => handleInputChange("targetGoal", e.target.value)}
                              className="mt-2"
                            />
                          </div>

                          {/* Goal Type Selection */}
                          <div>
                            <Label>Goal Type</Label>
                            <div className="grid grid-cols-3 gap-3 mt-2">
                              {goalTypes.map((type) => {
                                const Icon = type.icon;
                                return (
                                  <button
                                    key={type.id}
                                    type="button"
                                    onClick={() => handleInputChange("goalType", type.id)}
                                    className={`p-4 rounded-lg border text-center transition-all ${
                                      formData.goalType === type.id
                                        ? "border-primary bg-primary/10"
                                        : "border-border bg-secondary/50 hover:border-primary/50"
                                    }`}
                                  >
                                    <Icon className="w-5 h-5 mx-auto mb-2 text-primary" />
                                    <div className="font-medium text-sm">{type.label}</div>
                                    <div className="text-xs text-muted-foreground mt-1 hidden sm:block">
                                      {type.description}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 2: Schedule & Learning Style */}
                    {step === 2 && (
                      <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-6"
                      >
                        <div className="flex items-center gap-3 mb-6">
                          <Clock className="w-6 h-6 text-primary" />
                          <h2 className="font-heading text-xl font-semibold">
                            Your Learning Preferences
                          </h2>
                        </div>

                        <div className="space-y-4">
                          {/* Smart Recommendation */}
                          {(() => {
                            const goal = formData.targetGoal.toLowerCase();
                            const level = formData.currentLevel.toLowerCase();
                            
                            let recommendation: { preset: string; reason: string } | null = null;
                            
                            if (goal.includes("certification") || goal.includes("exam") || goal.includes("test") || 
                                goal.includes("deadline") || goal.includes("master") || goal.includes("expert") ||
                                goal.includes("professional") || goal.includes("advanced")) {
                              recommendation = { preset: "Intensive", reason: "certification/exam goals benefit from intensive study" };
                            } else if (goal.includes("build") || goal.includes("create") || goal.includes("project") ||
                                       goal.includes("improve") || goal.includes("learn") || level.includes("intermediate")) {
                              recommendation = { preset: "Moderate", reason: "project-based learning works well with consistent practice" };
                            } else if (goal.includes("basic") || goal.includes("introduction") || goal.includes("hobby") ||
                                       goal.includes("explore") || goal.includes("try") || level.includes("beginner")) {
                              recommendation = { preset: "Light", reason: "starting light helps build a sustainable habit" };
                            }
                            
                            return recommendation ? (
                              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-start gap-3">
                                <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                                <div>
                                  <p className="text-sm font-medium">
                                    Recommended: <span className="text-primary">{recommendation.preset}</span> schedule
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    Based on your goal, {recommendation.reason}
                                  </p>
                                </div>
                              </div>
                            ) : null;
                          })()}

                          {/* Schedule Presets */}
                          <div>
                            <Label>Quick presets</Label>
                            <div className="grid grid-cols-3 gap-2 mt-2">
                              {[
                                { label: "Light", duration: 7, hours: "1", description: "1 week" },
                                { label: "Moderate", duration: 14, hours: "2", description: "2 weeks" },
                                { label: "Intensive", duration: 30, hours: "3", description: "1 month" },
                              ].map((preset) => {
                                const today = new Date();
                                const presetEndDate = addDays(today, preset.duration - 1);
                                const isSelected = formData.startDate && formData.endDate &&
                                  calculateTotalDays() === preset.duration &&
                                  formData.hoursPerDay === preset.hours;
                                
                                return (
                                  <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => {
                                      setFormData(prev => ({
                                        ...prev,
                                        startDate: today,
                                        endDate: presetEndDate,
                                        hoursPerDay: preset.hours,
                                      }));
                                    }}
                                    className={`p-3 rounded-lg border text-center transition-all ${
                                      isSelected
                                        ? "border-primary bg-primary/10"
                                        : "border-border bg-secondary/50 hover:border-primary/50"
                                    }`}
                                  >
                                    <div className="font-medium text-sm">{preset.label}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {preset.description} × {preset.hours}h/day
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Date Range Selector */}
                          <div className="space-y-4">
                            <div>
                              <Label>Study Period</Label>
                              <p className="text-xs text-muted-foreground mb-3">
                                Select start and end dates (max 1 month)
                              </p>
                              <div className="grid grid-cols-2 gap-3">
                                {/* Start Date */}
                                <div>
                                  <Label className="text-xs text-muted-foreground">Start Date</Label>
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <Button
                                        variant="outline"
                                        className={cn(
                                          "w-full justify-start text-left font-normal mt-1",
                                          !formData.startDate && "text-muted-foreground"
                                        )}
                                      >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {formData.startDate ? format(formData.startDate, "MMM d, yyyy") : "Pick start"}
                                      </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                      <Calendar
                                        mode="single"
                                        selected={formData.startDate}
                                        onSelect={(date) => {
                                          if (date) {
                                            setFormData(prev => {
                                              // If end date exists and is before new start, adjust it
                                              let newEndDate = prev.endDate;
                                              if (!newEndDate || newEndDate < date) {
                                                newEndDate = addDays(date, 6); // Default to 1 week
                                              }
                                              // Ensure max 1 month
                                              const maxEndDate = addMonths(date, 1);
                                              if (newEndDate > maxEndDate) {
                                                newEndDate = maxEndDate;
                                              }
                                              return { ...prev, startDate: date, endDate: newEndDate };
                                            });
                                          }
                                        }}
                                        disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                                        initialFocus
                                        className={cn("p-3 pointer-events-auto")}
                                      />
                                    </PopoverContent>
                                  </Popover>
                                </div>

                                {/* End Date */}
                                <div>
                                  <Label className="text-xs text-muted-foreground">End Date</Label>
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <Button
                                        variant="outline"
                                        className={cn(
                                          "w-full justify-start text-left font-normal mt-1",
                                          !formData.endDate && "text-muted-foreground"
                                        )}
                                      >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {formData.endDate ? format(formData.endDate, "MMM d, yyyy") : "Pick end"}
                                      </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                      <Calendar
                                        mode="single"
                                        selected={formData.endDate}
                                        onSelect={(date) => {
                                          if (date) {
                                            handleInputChange("endDate", date);
                                          }
                                        }}
                                        disabled={(date) => {
                                          if (!formData.startDate) return true;
                                          const minDate = formData.startDate;
                                          const maxDate = addMonths(formData.startDate, 1);
                                          return date < minDate || date > maxDate;
                                        }}
                                        initialFocus
                                        className={cn("p-3 pointer-events-auto")}
                                      />
                                    </PopoverContent>
                                  </Popover>
                                </div>
                              </div>
                            </div>

                            {/* Hours per day */}
                            <div>
                              <Label>Hours per day</Label>
                              <div className="flex items-center gap-3 mt-2">
                                <Input
                                  type="number"
                                  min="0.5"
                                  max="12"
                                  step="0.5"
                                  value={formData.hoursPerDay}
                                  onChange={(e) => handleInputChange("hoursPerDay", e.target.value)}
                                  className="w-24"
                                />
                                <span className="text-sm text-muted-foreground">hours</span>
                              </div>
                            </div>
                          </div>

                          {/* Visual Calendar Preview */}
                          {formData.startDate && formData.endDate && (
                            <div className="space-y-2">
                              <Label className="text-xs text-muted-foreground">Calendar Preview</Label>
                              <div className="border rounded-lg p-3 bg-secondary/30">
                                <Calendar
                                  mode="range"
                                  selected={{
                                    from: formData.startDate,
                                    to: formData.endDate,
                                  }}
                                  month={formData.startDate}
                                  numberOfMonths={calculateTotalDays() > 21 ? 2 : 1}
                                  className="pointer-events-none"
                                  classNames={{
                                    day_range_start: "bg-primary text-primary-foreground rounded-l-md",
                                    day_range_end: "bg-primary text-primary-foreground rounded-r-md",
                                    day_range_middle: "bg-primary/20 text-foreground",
                                    day_selected: "bg-primary text-primary-foreground",
                                  }}
                                />
                                <div className="flex items-center justify-between mt-3 pt-3 border-t">
                                  <div className="flex items-center gap-2 text-xs">
                                    <div className="w-3 h-3 rounded bg-primary" />
                                    <span className="text-muted-foreground">Study days</span>
                                  </div>
                                  <p className="text-sm font-medium">
                                    {calculateTotalDays()} days × {formData.hoursPerDay}h = {Math.round(calculateTotalHours())} hours
                                  </p>
                                </div>
                                <p className="text-xs text-muted-foreground text-right mt-1">
                                  {format(formData.startDate, "MMM d")} - {format(formData.endDate, "MMM d, yyyy")}
                                </p>
                              </div>
                            </div>
                          )}

                          <div>
                            <Label>Preferred learning style</Label>
                            <div className="grid grid-cols-2 gap-3 mt-2">
                              {learningStyles.map((style) => (
                                <button
                                  key={style.id}
                                  type="button"
                                  onClick={() => handleInputChange("learningStyle", style.id)}
                                  className={`p-4 rounded-lg border text-left transition-all ${
                                    formData.learningStyle === style.id
                                      ? "border-primary bg-primary/10"
                                      : "border-border bg-secondary/50 hover:border-primary/50"
                                  }`}
                                >
                                  <div className="font-medium">{style.label}</div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    {style.description}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 3: Enhanced Inputs */}
                    {step === 3 && (
                      <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-6"
                      >
                        <div className="flex items-center gap-3 mb-6">
                          <Brain className="w-6 h-6 text-primary" />
                          <h2 className="font-heading text-xl font-semibold">
                            Personalize Your Plan
                          </h2>
                        </div>

                        <div className="space-y-5">
                          {/* Exam Date */}
                          {formData.goalType === "exam_prep" && (
                            <div>
                              <Label>Exam / Deadline Date (Optional)</Label>
                              <Popover>
                                <PopoverTrigger asChild>
                                  <Button
                                    variant="outline"
                                    className={cn(
                                      "w-full justify-start text-left font-normal mt-2",
                                      !formData.examDate && "text-muted-foreground"
                                    )}
                                  >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {formData.examDate ? format(formData.examDate, "PPP") : "Pick a date"}
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                  <Calendar
                                    mode="single"
                                    selected={formData.examDate}
                                    onSelect={(date) => handleInputChange("examDate", date)}
                                    disabled={(date) => date < new Date()}
                                    initialFocus
                                    className={cn("p-3 pointer-events-auto")}
                                  />
                                </PopoverContent>
                              </Popover>
                              <p className="text-xs text-muted-foreground mt-1">
                                The AI will intensify your schedule as the exam approaches
                              </p>
                            </div>
                          )}

                          {/* Weak Topics */}
                          <div>
                            <Label>Weak Topics / Areas to Focus On</Label>
                            <div className="flex gap-2 mt-2">
                              <Input
                                placeholder="e.g., Integration, Recursion"
                                value={weakTopicInput}
                                onChange={(e) => setWeakTopicInput(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addWeakTopic())}
                              />
                              <Button type="button" variant="outline" size="icon" onClick={addWeakTopic}>
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>
                            {formData.weakTopics.length > 0 && (
                              <div className="flex flex-wrap gap-2 mt-3">
                                {formData.weakTopics.map((topic) => (
                                  <Badge key={topic} variant="secondary" className="gap-1 pr-1">
                                    {topic}
                                    <button
                                      type="button"
                                      onClick={() => removeWeakTopic(topic)}
                                      className="hover:bg-destructive/20 rounded p-0.5"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </Badge>
                                ))}
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">
                              These topics will receive higher priority in your schedule
                            </p>
                          </div>

                          {/* Attention Span */}
                          <div>
                            <Label>Your Attention Span</Label>
                            <div className="mt-3 space-y-3">
                              <Slider
                                value={[formData.attentionSpan]}
                                onValueChange={(value) => handleInputChange("attentionSpan", value[0])}
                                min={15}
                                max={90}
                                step={5}
                                className="w-full"
                              />
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>15 min</span>
                                <span className="font-medium text-foreground">{formData.attentionSpan} minutes</span>
                                <span>90 min</span>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Sessions will be structured with breaks based on your attention span
                            </p>
                          </div>

                          {/* Revision Frequency */}
                          <div>
                            <Label>Revision Frequency</Label>
                            <div className="grid grid-cols-3 gap-2 mt-2">
                              {revisionOptions.map((option) => (
                                <button
                                  key={option.id}
                                  type="button"
                                  onClick={() => handleInputChange("revisionFrequency", option.id)}
                                  className={`p-3 rounded-lg border text-center transition-all ${
                                    formData.revisionFrequency === option.id
                                      ? "border-primary bg-primary/10"
                                      : "border-border bg-secondary/50 hover:border-primary/50"
                                  }`}
                                >
                                  <div className="font-medium text-sm">{option.label}</div>
                                  <div className="text-xs text-muted-foreground mt-1 hidden sm:block">
                                    {option.description}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Challenges */}
                          <div>
                            <Label htmlFor="challenges">
                              Any challenges you face while studying? (Optional)
                            </Label>
                            <Textarea
                              id="challenges"
                              placeholder="e.g., Difficulty with abstract concepts, easily distracted..."
                              value={formData.challenges}
                              onChange={(e) => handleInputChange("challenges", e.target.value)}
                              className="mt-2 min-h-[100px]"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 4: Review */}
                    {step === 4 && (
                      <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-6"
                      >
                        <div className="flex items-center gap-3 mb-6">
                          <Check className="w-6 h-6 text-primary" />
                          <h2 className="font-heading text-xl font-semibold">
                            Review Your Plan
                          </h2>
                        </div>

                        {/* Summary */}
                        <Card variant="glass">
                          <CardHeader>
                            <CardTitle className="text-lg">Plan Summary</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Subject:</span>
                              <span className="font-medium">{formData.subject || "—"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Level:</span>
                              <span>{formData.currentLevel || "—"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Goal:</span>
                              <span className="text-right max-w-[200px]">{formData.targetGoal || "—"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Goal Type:</span>
                              <Badge variant="secondary">
                                {goalTypes.find(g => g.id === formData.goalType)?.label || "—"}
                              </Badge>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Study Period:</span>
                              <span>
                                {formData.startDate && formData.endDate 
                                  ? `${format(formData.startDate, "MMM d")} - ${format(formData.endDate, "MMM d")} (${calculateTotalDays()} days)`
                                  : "—"}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Total Hours:</span>
                              <span>{calculateTotalHours() > 0 ? `${Math.round(calculateTotalHours())}h (${formData.hoursPerDay}h/day)` : "—"}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Learning Style:</span>
                              <span className="capitalize">{formData.learningStyle || "—"}</span>
                            </div>
                            {formData.examDate && (
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Exam Date:</span>
                                <span>{format(formData.examDate, "PPP")}</span>
                              </div>
                            )}
                            {formData.weakTopics.length > 0 && (
                              <div className="flex justify-between items-start">
                                <span className="text-muted-foreground">Focus Areas:</span>
                                <div className="flex flex-wrap gap-1 justify-end max-w-[200px]">
                                  {formData.weakTopics.map((topic) => (
                                    <Badge key={topic} variant="outline" className="text-xs">
                                      {topic}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Attention Span:</span>
                              <span>{formData.attentionSpan} min</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Revision:</span>
                              <span className="capitalize">{formData.revisionFrequency.replace("_", "-")}</span>
                            </div>
                          </CardContent>
                        </Card>

                        {/* AI Features Preview */}
                        <div className="p-4 rounded-lg bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20">
                          <div className="flex items-start gap-3">
                            <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                            <div>
                              <p className="font-medium text-sm">AI-Powered Features</p>
                              <ul className="text-xs text-muted-foreground mt-2 space-y-1">
                                <li>✓ Smart time distribution based on topic priority</li>
                                <li>✓ Structured day segments (Learning → Practice → Revision)</li>
                                <li>✓ Curated resource links for each topic</li>
                                <li>✓ Performance-based suggestions after assessments</li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Navigation Buttons */}
                    <div className="flex justify-between mt-8 pt-6 border-t border-border">
                      <Button
                        variant="ghost"
                        onClick={handleBack}
                        disabled={step === 1}
                      >
                        Back
                      </Button>
                      {step < 4 ? (
                        <Button
                          variant="gradient"
                          onClick={handleNext}
                          disabled={!isStepValid()}
                          className="gap-2"
                        >
                          Continue
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="gradient"
                          onClick={handleSubmit}
                          disabled={isLoading}
                          className="gap-2"
                        >
                          {isLoading ? (
                            <>
                              <Sparkles className="w-4 h-4 animate-spin" />
                              Creating Plan...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4" />
                              Create Study Plan
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </motion.div>
        </motion.div>
      </div>
    </MainLayout>
  );
}
