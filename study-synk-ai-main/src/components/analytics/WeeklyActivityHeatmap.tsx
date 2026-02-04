import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Sparkles } from "lucide-react";
import { format, parseISO, eachDayOfInterval, subDays, getDay } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface WeeklyActivityHeatmapProps {
  testResults: any[];
  codingSubmissions: any[];
  studyProgress: any[];
}

export function WeeklyActivityHeatmap({
  testResults,
  codingSubmissions,
  studyProgress,
}: WeeklyActivityHeatmapProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  // Generate last 12 weeks of data
  const endDate = new Date();
  const startDate = subDays(endDate, 84); // 12 weeks
  const dateRange = eachDayOfInterval({ start: startDate, end: endDate });

  // Calculate activity for each day
  const activityMap: Record<string, number> = {};

  dateRange.forEach((date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    let activity = 0;

    // Tests
    activity += testResults.filter(
      (t) => format(parseISO(t.created_at), "yyyy-MM-dd") === dateStr
    ).length * 2;

    // Coding
    activity += codingSubmissions.filter(
      (s) => format(parseISO(s.created_at), "yyyy-MM-dd") === dateStr
    ).length * 1.5;

    // Study progress
    const dayStudy = studyProgress.find((p) => p.date === dateStr);
    if (dayStudy) {
      activity += Number(dayStudy.hours_studied || 0) * 0.5;
    }

    activityMap[dateStr] = activity;
  });

  // Find max activity for scaling
  const maxActivity = Math.max(...Object.values(activityMap), 1);

  // Group by week
  const weeks: { date: Date; dateStr: string; activity: number; dayOfWeek: number }[][] = [];
  let currentWeek: { date: Date; dateStr: string; activity: number; dayOfWeek: number }[] = [];

  dateRange.forEach((date) => {
    const dayOfWeek = getDay(date);
    const dateStr = format(date, "yyyy-MM-dd");

    if (dayOfWeek === 0 && currentWeek.length > 0) {
      weeks.push(currentWeek);
      currentWeek = [];
    }

    currentWeek.push({
      date,
      dateStr,
      activity: activityMap[dateStr] || 0,
      dayOfWeek,
    });
  });

  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  const getActivityColor = (activity: number) => {
    if (activity === 0) return "bg-secondary/60";
    const intensity = activity / maxActivity;
    if (intensity < 0.25) return "bg-primary/30";
    if (intensity < 0.5) return "bg-primary/50";
    if (intensity < 0.75) return "bg-primary/70";
    return "bg-gradient-to-br from-primary to-accent";
  };

  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Calculate most active day of week
  const dayActivity = dayLabels.map((_, dayIndex) => {
    let total = 0;
    weeks.forEach(week => {
      const day = week.find(d => d.dayOfWeek === dayIndex);
      if (day) total += day.activity;
    });
    return total;
  });
  const mostActiveDay = dayLabels[dayActivity.indexOf(Math.max(...dayActivity))];

  // Get detailed info for a day
  const getDayDetails = (dateStr: string) => {
    const tests = testResults.filter(
      t => format(parseISO(t.created_at), "yyyy-MM-dd") === dateStr
    ).length;
    const coding = codingSubmissions.filter(
      s => format(parseISO(s.created_at), "yyyy-MM-dd") === dateStr
    ).length;
    const study = studyProgress.find(p => p.date === dateStr);
    const hours = study ? Number(study.hours_studied || 0) : 0;
    
    return { tests, coding, hours };
  };

  return (
    <Card variant="elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-primary" />
            Activity Heatmap
          </CardTitle>
          <Badge variant="secondary" className="flex items-center gap-1 text-xs">
            <Sparkles className="w-3 h-3" />
            Most active on {mostActiveDay}s
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <TooltipProvider delayDuration={100}>
          <div className="flex gap-2">
            {/* Day labels */}
            <div className="flex flex-col gap-1 text-xs text-muted-foreground pr-2">
              {dayLabels.map((label, i) => (
                <div key={label} className="h-4 flex items-center">
                  {i % 2 === 1 && label}
                </div>
              ))}
            </div>

            {/* Heatmap grid */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col gap-1">
                  {dayLabels.map((_, dayIndex) => {
                    const day = week.find((d) => d.dayOfWeek === dayIndex);
                    if (!day) {
                      return <div key={dayIndex} className="w-4 h-4" />;
                    }
                    
                    const details = getDayDetails(day.dateStr);
                    
                    return (
                      <Tooltip key={dayIndex}>
                        <TooltipTrigger asChild>
                          <motion.div
                            whileHover={{ scale: 1.3 }}
                            onMouseEnter={() => setHoveredDay(day.dateStr)}
                            onMouseLeave={() => setHoveredDay(null)}
                            className={cn(
                              "w-4 h-4 rounded-sm cursor-pointer transition-all",
                              getActivityColor(day.activity),
                              hoveredDay === day.dateStr && "ring-2 ring-primary ring-offset-1 ring-offset-background"
                            )}
                          />
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-xs">
                          <p className="font-semibold">{format(day.date, "MMM d, yyyy")}</p>
                          <div className="mt-1 space-y-0.5 text-muted-foreground">
                            {details.tests > 0 && <p>📝 {details.tests} test{details.tests > 1 ? "s" : ""}</p>}
                            {details.coding > 0 && <p>💻 {details.coding} problem{details.coding > 1 ? "s" : ""}</p>}
                            {details.hours > 0 && <p>⏱️ {details.hours.toFixed(1)}h studied</p>}
                            {details.tests === 0 && details.coding === 0 && details.hours === 0 && (
                              <p>No activity</p>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </TooltipProvider>

        {/* Legend */}
        <div className="flex items-center justify-between mt-4">
          <p className="text-xs text-muted-foreground">
            12 weeks of activity
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Less</span>
            <div className="w-3 h-3 rounded-sm bg-secondary/60" />
            <div className="w-3 h-3 rounded-sm bg-primary/30" />
            <div className="w-3 h-3 rounded-sm bg-primary/50" />
            <div className="w-3 h-3 rounded-sm bg-primary/70" />
            <div className="w-3 h-3 rounded-sm bg-gradient-to-br from-primary to-accent" />
            <span>More</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
