import { useEffect, useRef, useCallback, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { format, differenceInMinutes, addMinutes } from "date-fns";

interface StudySchedule {
  id: string;
  topic: string;
  day_date: string;
  duration_minutes: number;
  reminder_time: string | null;
  reminder_sent: boolean | null;
  study_plan_id: string;
}

interface ReminderSettings {
  emailReminderEnabled: boolean;
  browserReminderEnabled: boolean;
  reminderMinutesBefore: number;
}

export function useStudyReminders() {
  const { user } = useAuth();
  const { toast } = useToast();
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>("default");
  const [settings, setSettings] = useState<ReminderSettings>({
    emailReminderEnabled: true,
    browserReminderEnabled: true,
    reminderMinutesBefore: 15,
  });

  // Check notification permission on mount
  useEffect(() => {
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // Request notification permission
  const requestNotificationPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      toast({
        title: "Notifications not supported",
        description: "Your browser doesn't support notifications.",
        variant: "destructive",
      });
      return false;
    }

    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    
    if (permission === "granted") {
      toast({
        title: "Notifications enabled!",
        description: "You'll receive reminders for your study sessions.",
      });
      return true;
    } else {
      toast({
        title: "Notifications blocked",
        description: "Please enable notifications in your browser settings.",
        variant: "destructive",
      });
      return false;
    }
  }, [toast]);

  // Load user settings
  useEffect(() => {
    if (!user) return;

    const loadSettings = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("email_reminder_enabled, browser_reminder_enabled, reminder_minutes_before")
        .eq("user_id", user.id)
        .maybeSingle();

      if (data && !error) {
        setSettings({
          emailReminderEnabled: data.email_reminder_enabled ?? true,
          browserReminderEnabled: data.browser_reminder_enabled ?? true,
          reminderMinutesBefore: data.reminder_minutes_before ?? 15,
        });
      }
    };

    loadSettings();
  }, [user]);

  // Update settings
  const updateSettings = useCallback(async (newSettings: Partial<ReminderSettings>) => {
    if (!user) return;

    const updates: Record<string, unknown> = {};
    if (newSettings.emailReminderEnabled !== undefined) {
      updates.email_reminder_enabled = newSettings.emailReminderEnabled;
    }
    if (newSettings.browserReminderEnabled !== undefined) {
      updates.browser_reminder_enabled = newSettings.browserReminderEnabled;
    }
    if (newSettings.reminderMinutesBefore !== undefined) {
      updates.reminder_minutes_before = newSettings.reminderMinutesBefore;
    }

    const { error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("user_id", user.id);

    if (!error) {
      setSettings(prev => ({ ...prev, ...newSettings }));
      toast({
        title: "Settings saved",
        description: "Your reminder preferences have been updated.",
      });
    }
  }, [user, toast]);

  // Show browser notification
  const showNotification = useCallback((schedule: StudySchedule) => {
    if (notificationPermission !== "granted" || !settings.browserReminderEnabled) return;

    const notification = new Notification("📚 Study Reminder", {
      body: `Time to study: ${schedule.topic}\nDuration: ${schedule.duration_minutes} minutes`,
      icon: "/favicon.ico",
      tag: schedule.id,
      requireInteraction: true,
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };

    // Also play a sound
    const audio = new Audio("/notification-sound.mp3");
    audio.volume = 0.5;
    audio.play().catch(() => {
      // Sound might be blocked, use speech synthesis as fallback
      if ("speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(`Study reminder: ${schedule.topic}`);
        utterance.volume = 0.7;
        utterance.rate = 0.9;
        speechSynthesis.speak(utterance);
      }
    });
  }, [notificationPermission, settings.browserReminderEnabled]);

  // Send email reminder via edge function
  const sendEmailReminder = useCallback(async (schedule: StudySchedule, userEmail: string) => {
    if (!settings.emailReminderEnabled) return;

    try {
      await supabase.functions.invoke("send-study-reminder", {
        body: {
          email: userEmail,
          topic: schedule.topic,
          date: schedule.day_date,
          duration: schedule.duration_minutes,
        },
      });
    } catch (error) {
      console.error("Failed to send email reminder:", error);
    }
  }, [settings.emailReminderEnabled]);

  // Mark reminder as sent
  const markReminderSent = useCallback(async (scheduleId: string) => {
    await supabase
      .from("study_schedules")
      .update({ reminder_sent: true })
      .eq("id", scheduleId);
  }, []);

  // Check for upcoming reminders
  const checkReminders = useCallback(async () => {
    if (!user) return;

    const now = new Date();
    const checkWindowStart = now;
    const checkWindowEnd = addMinutes(now, settings.reminderMinutesBefore + 5);

    // Fetch schedules with reminder times in the check window
    const { data: schedules, error } = await supabase
      .from("study_schedules")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_completed", false)
      .eq("reminder_sent", false)
      .not("reminder_time", "is", null)
      .gte("reminder_time", checkWindowStart.toISOString())
      .lte("reminder_time", checkWindowEnd.toISOString());

    if (error || !schedules) return;

    for (const schedule of schedules) {
      if (!schedule.reminder_time) continue;
      
      const reminderTime = new Date(schedule.reminder_time);
      const minutesUntil = differenceInMinutes(reminderTime, now);

      // Trigger if within 1 minute of reminder time
      if (minutesUntil <= 1 && minutesUntil >= -1) {
        showNotification(schedule as StudySchedule);
        
        // Send email reminder
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (authUser?.email) {
          await sendEmailReminder(schedule as StudySchedule, authUser.email);
        }

        // Mark as sent
        await markReminderSent(schedule.id);
      }
    }
  }, [user, settings.reminderMinutesBefore, showNotification, sendEmailReminder, markReminderSent]);

  // Set up reminder time for a schedule
  const setReminderTime = useCallback(async (scheduleId: string, dayDate: string, startHour: number = 9) => {
    if (!user) return;

    // Create reminder time based on day date and default start hour
    const reminderDate = new Date(`${dayDate}T${String(startHour).padStart(2, "0")}:00:00`);
    const reminderTime = addMinutes(reminderDate, -settings.reminderMinutesBefore);

    const { error } = await supabase
      .from("study_schedules")
      .update({ 
        reminder_time: reminderTime.toISOString(),
        reminder_sent: false,
      })
      .eq("id", scheduleId)
      .eq("user_id", user.id);

    if (!error) {
      toast({
        title: "Reminder set!",
        description: `You'll be notified ${settings.reminderMinutesBefore} minutes before.`,
      });
    }

    return !error;
  }, [user, settings.reminderMinutesBefore, toast]);

  // Clear reminder for a schedule
  const clearReminder = useCallback(async (scheduleId: string) => {
    if (!user) return;

    const { error } = await supabase
      .from("study_schedules")
      .update({ reminder_time: null, reminder_sent: false })
      .eq("id", scheduleId)
      .eq("user_id", user.id);

    if (!error) {
      toast({
        title: "Reminder cleared",
        description: "The reminder has been removed.",
      });
    }
  }, [user, toast]);

  // Start checking for reminders
  useEffect(() => {
    if (!user || !settings.browserReminderEnabled) return;

    // Check immediately
    checkReminders();

    // Check every minute
    checkIntervalRef.current = setInterval(checkReminders, 60 * 1000);

    return () => {
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [user, settings.browserReminderEnabled, checkReminders]);

  return {
    notificationPermission,
    requestNotificationPermission,
    settings,
    updateSettings,
    setReminderTime,
    clearReminder,
  };
}
