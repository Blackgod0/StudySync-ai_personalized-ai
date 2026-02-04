import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, ArrowRight, X, BookOpen, Brain, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface WelcomeModalProps {
  open: boolean;
  onStartTour: () => void;
  onSkip: () => void;
}

const features = [
  {
    icon: Brain,
    title: "AI-Powered Learning",
    description: "Personalized study plans that adapt to your style",
  },
  {
    icon: BookOpen,
    title: "Smart Study Plans",
    description: "Organized content tailored to your goals",
  },
  {
    icon: Target,
    title: "Practice Tests",
    description: "Test your knowledge and track progress",
  },
];

export function WelcomeModal({ open, onStartTour, onSkip }: WelcomeModalProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onSkip()}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden border-border/50 bg-card">
        {/* Gradient header */}
        <div className="gradient-primary p-8 pb-12 relative">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="flex items-center justify-center mb-4"
          >
            <div className="w-16 h-16 rounded-2xl bg-background/20 backdrop-blur-sm flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
          </motion.div>
          <DialogHeader className="text-center">
            <DialogTitle className="text-2xl font-heading text-white">
              Welcome to StudySync AI! 🎉
            </DialogTitle>
            <DialogDescription className="text-white/80 text-base mt-2">
              Your intelligent learning companion is ready to help you succeed.
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Features */}
        <div className="p-6 pt-0 -mt-4">
          <div className="bg-background rounded-xl p-4 space-y-3">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + index * 0.1 }}
                className="flex items-start gap-3 p-3 rounded-lg hover:bg-secondary/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center shrink-0">
                  <feature.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="font-medium text-foreground">{feature.title}</h4>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="p-6 pt-0 flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            onClick={onSkip}
            className="flex-1 order-2 sm:order-1"
          >
            Skip for now
          </Button>
          <Button
            variant="gradient"
            onClick={onStartTour}
            className="flex-1 order-1 sm:order-2 gap-2"
          >
            Take a Quick Tour
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
