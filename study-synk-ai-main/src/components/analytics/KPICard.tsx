import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface KPICardProps {
  icon: React.ReactNode;
  value: string | number;
  label: string;
  trend?: number;
  trendLabel?: string;
  aiStatus?: "improving" | "stable" | "needs_attention" | "on_track";
  suffix?: string;
  delay?: number;
}

export function KPICard({
  icon,
  value,
  label,
  trend,
  trendLabel,
  aiStatus,
  suffix = "",
  delay = 0,
}: KPICardProps) {
  const getTrendIcon = () => {
    if (trend === undefined) return null;
    if (trend > 2) return <ArrowUpRight className="w-3.5 h-3.5 text-accent" />;
    if (trend < -2) return <ArrowDownRight className="w-3.5 h-3.5 text-destructive" />;
    return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
  };

  const getTrendColor = () => {
    if (trend === undefined) return "text-muted-foreground";
    if (trend > 2) return "text-accent";
    if (trend < -2) return "text-destructive";
    return "text-muted-foreground";
  };

  const getAIStatusBadge = () => {
    if (!aiStatus) return null;
    const statusConfig = {
      improving: { label: "Improving", className: "bg-accent/20 text-accent border-accent/30" },
      stable: { label: "Stable", className: "bg-primary/20 text-primary border-primary/30" },
      needs_attention: { label: "Needs Attention", className: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
      on_track: { label: "On Track", className: "bg-accent/20 text-accent border-accent/30" },
    };
    const config = statusConfig[aiStatus];
    return (
      <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", config.className)}>
        {config.label}
      </Badge>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
    >
      <Card variant="elevated" className="group hover:border-primary/30 transition-colors">
        <CardContent className="p-4">
          {/* Header with icon and AI status */}
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
              {icon}
            </div>
            {getAIStatusBadge()}
          </div>

          {/* Main value */}
          <motion.p
            className="text-2xl font-bold mb-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + 0.2 }}
          >
            {value}{suffix}
          </motion.p>

          {/* Label */}
          <p className="text-xs text-muted-foreground mb-2">{label}</p>

          {/* Trend indicator */}
          {(trend !== undefined || trendLabel) && (
            <div className={cn("flex items-center gap-1.5 text-xs", getTrendColor())}>
              {getTrendIcon()}
              {trend !== undefined && (
                <span className="font-medium">
                  {trend > 0 ? "+" : ""}{trend.toFixed(1)}%
                </span>
              )}
              {trendLabel && (
                <span className="text-muted-foreground">{trendLabel}</span>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
