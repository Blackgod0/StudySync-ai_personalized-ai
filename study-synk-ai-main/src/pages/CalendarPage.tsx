import { useState, useEffect, useCallback } from "react";
import { motion, Variants } from "framer-motion";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
  parseISO,
} from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Bell,
  CheckCircle2,
  Circle,
  Trash2,
  Flag,
  Clock,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MainLayout } from "@/components/layout/MainLayout";
import { useToast } from "@/hooks/use-toast";
import { useNotifications } from "@/hooks/use-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { TodoDialog, TodoFormData } from "@/components/calendar/TodoDialog";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { cn } from "@/lib/utils";

interface Todo {
  id: string;
  title: string;
  description: string | null;
  due_date: string;
  due_time: string | null;
  reminder_time: string | null;
  is_completed: boolean;
  priority: "low" | "medium" | "high";
  category: string | null;
}

interface StudySchedule {
  id: string;
  study_plan_id: string;
  day_number: number;
  day_date: string;
  topic: string;
  description: string | null;
  duration_minutes: number;
  is_completed: boolean;
  study_plan?: {
    subject: string;
  };
}

interface CalendarItem {
  id: string;
  title: string;
  description: string | null;
  date: string;
  time: string | null;
  is_completed: boolean;
  type: "todo" | "study";
  priority?: "low" | "medium" | "high";
  category?: string | null;
  duration_minutes?: number;
  subject?: string;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

const priorityColors = {
  low: "text-green-500",
  medium: "text-yellow-500",
  high: "text-red-500",
};

const priorityBg = {
  low: "bg-green-500/10",
  medium: "bg-yellow-500/10",
  high: "bg-red-500/10",
};

export default function CalendarPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { permission, requestPermission, scheduleNotification, isSupported } =
    useNotifications();

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [todos, setTodos] = useState<Todo[]>([]);
  const [studySchedules, setStudySchedules] = useState<StudySchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [scheduledReminders, setScheduledReminders] = useState<Map<string, NodeJS.Timeout>>(
    new Map()
  );

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });

  const startDay = startOfMonth(currentMonth).getDay();
  const paddedDays = [...Array(startDay).fill(null), ...days];

  const fetchData = useCallback(async () => {
    if (!user) return;

    try {
      const [todosResult, schedulesResult] = await Promise.all([
        supabase
          .from("todos")
          .select("*")
          .eq("user_id", user.id)
          .order("due_date", { ascending: true })
          .order("due_time", { ascending: true }),
        supabase
          .from("study_schedules")
          .select(`
            *,
            study_plan:study_plans(subject)
          `)
          .eq("user_id", user.id)
          .order("day_date", { ascending: true }),
      ]);

      if (todosResult.error) throw todosResult.error;
      if (schedulesResult.error) throw schedulesResult.error;

      setTodos((todosResult.data as Todo[]) || []);
      setStudySchedules((schedulesResult.data as StudySchedule[]) || []);
    } catch (error: any) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (permission !== "granted") return;

    scheduledReminders.forEach((timeoutId) => clearTimeout(timeoutId));
    const newReminders = new Map<string, NodeJS.Timeout>();

    todos.forEach((todo) => {
      if (todo.reminder_time && !todo.is_completed) {
        const reminderDate = parseISO(todo.reminder_time);
        const timeoutId = scheduleNotification(
          `📚 Reminder: ${todo.title}`,
          todo.description || "Task due soon!",
          reminderDate
        );
        if (timeoutId) {
          newReminders.set(todo.id, timeoutId);
        }
      }
    });

    setScheduledReminders(newReminders);

    return () => {
      newReminders.forEach((timeoutId) => clearTimeout(timeoutId));
    };
  }, [todos, permission, scheduleNotification]);

  const handleEnableNotifications = async () => {
    const granted = await requestPermission();
    if (granted) {
      toast({
        title: "Notifications Enabled",
        description: "You'll receive reminders for your tasks.",
      });
    } else {
      toast({
        title: "Notifications Blocked",
        description: "Please enable notifications in your browser settings.",
        variant: "destructive",
      });
    }
  };

  const handleSaveTodo = async (formData: TodoFormData) => {
    if (!user) return;

    try {
      let reminderTime: string | null = null;
      if (formData.reminder_enabled && formData.due_time) {
        const dueDateTime = new Date(formData.due_date);
        const [hours, minutes] = formData.due_time.split(":").map(Number);
        dueDateTime.setHours(hours, minutes, 0, 0);
        const reminderDate = new Date(
          dueDateTime.getTime() - formData.reminder_minutes * 60 * 1000
        );
        reminderTime = reminderDate.toISOString();
      }

      const { error } = await supabase.from("todos").insert({
        user_id: user.id,
        title: formData.title,
        description: formData.description || null,
        due_date: format(formData.due_date, "yyyy-MM-dd"),
        due_time: formData.due_time || null,
        reminder_time: reminderTime,
        priority: formData.priority,
        category: formData.category,
      });

      if (error) throw error;

      toast({ title: "Task Added", description: "Your task has been saved." });
      fetchData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleToggleComplete = async (item: CalendarItem) => {
    try {
      if (item.type === "todo") {
        const { error } = await supabase
          .from("todos")
          .update({ is_completed: !item.is_completed })
          .eq("id", item.id);

        if (error) throw error;

        setTodos((prev) =>
          prev.map((t) =>
            t.id === item.id ? { ...t, is_completed: !t.is_completed } : t
          )
        );
      } else {
        const { error } = await supabase
          .from("study_schedules")
          .update({ is_completed: !item.is_completed })
          .eq("id", item.id);

        if (error) throw error;

        setStudySchedules((prev) =>
          prev.map((s) =>
            s.id === item.id ? { ...s, is_completed: !s.is_completed } : s
          )
        );
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteTodo = async (todoId: string) => {
    try {
      const { error } = await supabase.from("todos").delete().eq("id", todoId);

      if (error) throw error;

      setTodos((prev) => prev.filter((t) => t.id !== todoId));
      toast({ title: "Task Deleted" });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getCalendarItemsForDate = (date: Date): CalendarItem[] => {
    const todoItems: CalendarItem[] = todos
      .filter((todo) => isSameDay(parseISO(todo.due_date), date))
      .map((todo) => ({
        id: todo.id,
        title: todo.title,
        description: todo.description,
        date: todo.due_date,
        time: todo.due_time,
        is_completed: todo.is_completed,
        type: "todo" as const,
        priority: todo.priority,
        category: todo.category,
      }));

    const scheduleItems: CalendarItem[] = studySchedules
      .filter((schedule) => isSameDay(parseISO(schedule.day_date), date))
      .map((schedule) => ({
        id: schedule.id,
        title: schedule.topic,
        description: schedule.description,
        date: schedule.day_date,
        time: null,
        is_completed: schedule.is_completed,
        type: "study" as const,
        duration_minutes: schedule.duration_minutes,
        subject: schedule.study_plan?.subject,
      }));

    return [...scheduleItems, ...todoItems];
  };

  const getAllItemsForDate = (date: Date) => {
    const todoCount = todos.filter((t) => isSameDay(parseISO(t.due_date), date)).length;
    const scheduleCount = studySchedules.filter((s) => isSameDay(parseISO(s.day_date), date)).length;
    return { todoCount, scheduleCount, total: todoCount + scheduleCount };
  };

  const selectedDateItems = getCalendarItemsForDate(selectedDate);

  // Calculate upcoming items for the panel
  const allUpcomingItems = [
    ...todos
      .filter((t) => !t.is_completed && parseISO(t.due_date) >= new Date())
      .map((t) => ({
        id: t.id,
        title: t.title,
        date: t.due_date,
        time: t.due_time,
        type: "todo" as const,
        priority: t.priority,
      })),
    ...studySchedules
      .filter((s) => !s.is_completed && parseISO(s.day_date) >= new Date())
      .map((s) => ({
        id: s.id,
        title: s.topic,
        date: s.day_date,
        time: null,
        type: "study" as const,
        subject: s.study_plan?.subject,
        duration_minutes: s.duration_minutes,
      })),
  ].sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

  if (isLoading) {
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
          className="max-w-6xl mx-auto"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-6">
              <CalendarDays className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="font-heading text-4xl font-bold mb-4">Calendar</h1>
            <p className="text-muted-foreground text-lg">
              Manage your tasks and study schedule in one place
            </p>
          </motion.div>

          {/* Notification Banner */}
          {isSupported && permission !== "granted" && (
            <motion.div variants={itemVariants} className="mb-6">
              <Card variant="glass" className="border-primary/50">
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-primary" />
                    <div>
                      <p className="font-medium">Enable Notifications</p>
                      <p className="text-sm text-muted-foreground">
                        Get reminded about your tasks on time
                      </p>
                    </div>
                  </div>
                  <Button variant="gradient" size="sm" onClick={handleEnableNotifications}>
                    Enable
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}

          <motion.div variants={itemVariants} className="grid lg:grid-cols-3 gap-6">
            {/* Calendar */}
            <div className="lg:col-span-2">
              <Card variant="elevated">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="font-heading text-xl">
                      {format(currentMonth, "MMMM yyyy")}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCurrentMonth(new Date());
                          setSelectedDate(new Date());
                        }}
                      >
                        Today
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Day headers */}
                  <div className="grid grid-cols-7 gap-1 mb-2">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                      <div
                        key={day}
                        className="text-center text-xs font-medium text-muted-foreground py-2"
                      >
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Calendar grid */}
                  <div className="grid grid-cols-7 gap-1">
                    {paddedDays.map((day, index) => {
                      if (!day) {
                        return <div key={`empty-${index}`} className="aspect-square" />;
                      }

                      const { todoCount, scheduleCount, total } = getAllItemsForDate(day);

                        return (
                        <button
                          key={day.toISOString()}
                          onClick={() => setSelectedDate(day)}
                          className={cn(
                            "aspect-square p-1 rounded-lg transition-all relative",
                            !isSameMonth(day, currentMonth) && "opacity-40",
                            // Scheduled dates get accent background
                            scheduleCount > 0 && !isSameDay(day, selectedDate) && "bg-accent/40 border border-accent/60",
                            todoCount > 0 && scheduleCount === 0 && !isSameDay(day, selectedDate) && "bg-cyan-500/20 border border-cyan-500/40",
                            isSameDay(day, selectedDate) && "ring-2 ring-primary bg-primary/20",
                            isToday(day) && !isSameDay(day, selectedDate) && !scheduleCount && !todoCount && "bg-secondary",
                            "hover:bg-secondary/80"
                          )}
                        >
                          <span
                            className={cn(
                              "text-sm font-medium",
                              isToday(day) && "text-primary font-bold",
                              scheduleCount > 0 && "text-accent-foreground",
                              todoCount > 0 && scheduleCount === 0 && "text-cyan-400"
                            )}
                          >
                            {format(day, "d")}
                          </span>
                          {total > 0 && (
                            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                              {scheduleCount > 0 && (
                                <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                              )}
                              {todoCount > 0 && (
                                <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                      <span>Study Schedule</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-accent" />
                      <span>Tasks</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Selected Day Items */}
            <div>
              <Card variant="glow" className="sticky top-24">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {format(selectedDate, "EEEE")}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground">
                        {format(selectedDate, "MMMM d, yyyy")}
                      </p>
                    </div>
                    <Button
                      variant="gradient"
                      size="icon"
                      onClick={() => setDialogOpen(true)}
                    >
                      <Plus className="w-5 h-5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 max-h-[60vh] overflow-y-auto">
                  {selectedDateItems.length === 0 ? (
                    <div className="text-center py-8">
                      <CalendarDays className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                      <p className="text-muted-foreground text-sm">No items for this day</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => setDialogOpen(true)}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Task
                      </Button>
                    </div>
                  ) : (
                    selectedDateItems.map((item) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={cn(
                          "p-3 rounded-lg border transition-all",
                          item.is_completed
                            ? "bg-muted/50 border-border"
                            : item.type === "study"
                            ? "bg-primary/10 border-primary/30"
                            : item.priority
                            ? priorityBg[item.priority]
                            : "bg-secondary/50",
                          "border-border"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            onClick={() => handleToggleComplete(item)}
                            className="mt-0.5 flex-shrink-0"
                          >
                            {item.is_completed ? (
                              <CheckCircle2 className="w-5 h-5 text-accent" />
                            ) : item.type === "study" ? (
                              <BookOpen className="w-5 h-5 text-primary" />
                            ) : (
                              <Circle className={cn("w-5 h-5", item.priority ? priorityColors[item.priority] : "text-muted-foreground")} />
                            )}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {item.type === "study" && (
                                <Badge variant="secondary" className="text-xs px-1.5 py-0 bg-primary/20 text-primary">
                                  Study
                                </Badge>
                              )}
                              {item.subject && (
                                <span className="text-xs text-primary font-medium">{item.subject}</span>
                              )}
                            </div>
                            <p
                              className={cn(
                                "font-medium text-sm",
                                item.is_completed && "line-through text-muted-foreground"
                              )}
                            >
                              {item.title}
                            </p>
                            {item.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                {item.description}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-2">
                              {item.time && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Clock className="w-3 h-3" />
                                  <span>{item.time.slice(0, 5)}</span>
                                </div>
                              )}
                              {item.duration_minutes && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Clock className="w-3 h-3" />
                                  <span>{item.duration_minutes} min</span>
                                </div>
                              )}
                              {item.category && (
                                <Badge variant="secondary" className="text-xs px-1.5 py-0">
                                  {item.category}
                                </Badge>
                              )}
                            </div>
                          </div>
                          {item.type === "todo" && (
                            <button
                              onClick={() => handleDeleteTodo(item.id)}
                              className="text-muted-foreground hover:text-destructive transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </motion.div>

          {/* Upcoming Items */}
          <motion.div variants={itemVariants} className="mt-6">
            <Card variant="glass">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  Upcoming
                </CardTitle>
              </CardHeader>
              <CardContent>
                {allUpcomingItems.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">
                    No upcoming items. Add tasks or create a study plan to get started!
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {allUpcomingItems.slice(0, 9).map((item) => (
                      <div
                        key={`${item.type}-${item.id}`}
                        className={cn(
                          "p-3 rounded-lg border cursor-pointer transition-all hover:shadow-md",
                          item.type === "study"
                            ? "bg-primary/10 border-primary/30"
                            : item.priority
                            ? priorityBg[item.priority]
                            : "bg-secondary/50"
                        )}
                        onClick={() => setSelectedDate(parseISO(item.date))}
                      >
                        <div className="flex items-start gap-2">
                          {item.type === "study" ? (
                            <BookOpen className="w-4 h-4 mt-0.5 text-primary" />
                          ) : (
                            <Flag className={cn("w-4 h-4 mt-0.5", item.priority ? priorityColors[item.priority] : "text-muted-foreground")} />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {item.type === "study" && (
                                <Badge variant="secondary" className="text-xs px-1 py-0 bg-primary/20 text-primary">
                                  Study
                                </Badge>
                              )}
                            </div>
                            <p className="font-medium text-sm truncate">{item.title}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {format(parseISO(item.date), "EEE, MMM d")}
                              {item.time && ` at ${item.time.slice(0, 5)}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      </div>

      <TodoDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSave={handleSaveTodo}
        initialDate={selectedDate}
      />
    </MainLayout>
  );
}
