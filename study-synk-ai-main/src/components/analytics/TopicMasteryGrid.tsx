import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, TrendingUp, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow, parseISO } from "date-fns";

interface TopicMasteryGridProps {
  codingSkills: any[];
}

const masteryColors: Record<string, { bg: string; text: string; border: string }> = {
  expert: { bg: "bg-accent/20", text: "text-accent", border: "border-accent/50" },
  proficient: { bg: "bg-primary/20", text: "text-primary", border: "border-primary/50" },
  practicing: { bg: "bg-primary/10", text: "text-primary/80", border: "border-primary/30" },
  learning: { bg: "bg-muted", text: "text-muted-foreground", border: "border-muted-foreground/30" },
  beginner: { bg: "bg-secondary", text: "text-muted-foreground", border: "border-border" },
};

export function TopicMasteryGrid({ codingSkills }: TopicMasteryGridProps) {
  if (codingSkills.length === 0) {
    return (
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            Topic Mastery
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-48 text-muted-foreground">
          Complete coding challenges to track topic mastery
        </CardContent>
      </Card>
    );
  }

  // Group by mastery level
  const grouped = codingSkills.reduce((acc, skill) => {
    const level = skill.mastery_level;
    if (!acc[level]) acc[level] = [];
    acc[level].push(skill);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <Card variant="elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          Topic Mastery
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {codingSkills
            .sort((a, b) => {
              const order = ["expert", "proficient", "practicing", "learning", "beginner"];
              return order.indexOf(a.mastery_level) - order.indexOf(b.mastery_level);
            })
            .map((skill, index) => {
              const colors = masteryColors[skill.mastery_level] || masteryColors.beginner;
              return (
                <motion.div
                  key={skill.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={cn(
                    "p-4 rounded-lg border",
                    colors.bg,
                    colors.border
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="font-medium text-sm truncate flex-1">{skill.topic}</h4>
                    <Badge variant="outline" className={cn("text-xs capitalize ml-2", colors.text)}>
                      {skill.mastery_level}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      {skill.average_score.toFixed(0)}% avg
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {skill.total_attempts} tries
                    </span>
                  </div>
                  {skill.last_practiced_at && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Last practiced {formatDistanceToNow(parseISO(skill.last_practiced_at), { addSuffix: true })}
                    </p>
                  )}
                </motion.div>
              );
            })}
        </div>
      </CardContent>
    </Card>
  );
}
