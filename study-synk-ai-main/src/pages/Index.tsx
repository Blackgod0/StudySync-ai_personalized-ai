import { motion, Variants } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Sparkles,
  BookOpen,
  LayoutDashboard,
  FileQuestion,
  Brain,
  Target,
  TrendingUp,
  Zap,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MainLayout } from "@/components/layout/MainLayout";

const features = [
  {
    icon: Brain,
    title: "AI-Powered Analysis",
    description:
      "Understand your learning style, strengths, and areas for improvement with advanced AI analysis.",
  },
  {
    icon: Target,
    title: "Personalized Study Plans",
    description:
      "Get custom study plans that adapt to your pace and learning preferences.",
  },
  {
    icon: TrendingUp,
    title: "Track Your Progress",
    description:
      "Monitor your learning journey with detailed analytics and insights.",
  },
  {
    icon: Zap,
    title: "Smart Test Generation",
    description:
      "Generate practice tests tailored to your study topics and difficulty level.",
  },
];

const quickLinks = [
  {
    path: "/study-plan",
    icon: BookOpen,
    title: "Create Study Plan",
    description: "Start your personalized learning journey",
  },
  {
    path: "/dashboard",
    icon: LayoutDashboard,
    title: "View Dashboard",
    description: "Track your progress and insights",
  },
  {
    path: "/test-generation",
    icon: FileQuestion,
    title: "Generate Tests",
    description: "Practice with AI-generated quizzes",
  },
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

export default function Index() {
  return (
    <MainLayout>
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden">
        {/* Background Effects */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl animate-float" style={{ animationDelay: "-1.5s" }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-primary/10 rounded-full animate-spin-slow" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] border border-accent/10 rounded-full animate-spin-slow" style={{ animationDirection: "reverse" }} />
        </div>

        <div className="container mx-auto px-4 relative z-10">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto px-4"
          >
            {/* Badge */}
           

            {/* Heading */}
            <motion.h1
              variants={itemVariants}
              className="font-heading text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold mb-4 sm:mb-6 lg:mb-8 leading-tight"
            >
              Learn Smarter with{" "}
              <span className="gradient-text">StudySync AI</span>
            </motion.h1>

            {/* Subheading */}
            <motion.p
              variants={itemVariants}
              className="text-base sm:text-lg md:text-xl lg:text-2xl text-muted-foreground mb-6 sm:mb-8 lg:mb-10 max-w-xl sm:max-w-2xl lg:max-w-3xl mx-auto text-balance px-4"
            >
              Unlock your full potential with personalized study plans, adaptive
              content, and AI-generated practice tests tailored to your unique
              learning style.
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              variants={itemVariants}
              className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 lg:gap-6"
            >
              <Link to="/study-plan">
                <Button variant="gradient" size="xl" className="gap-2 text-base sm:text-lg lg:text-xl px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5">
                  Get Started
                  <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6" />
                </Button>
              </Link>
              <Link to="/dashboard">
                <Button variant="glass" size="xl" className="text-base sm:text-lg lg:text-xl px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5">
                  View Dashboard
                </Button>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">
              Why Choose StudySync?
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Experience the future of education with our AI-driven learning
              platform
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {features.map((feature, index) => (
              <motion.div key={index} variants={itemVariants}>
                <Card variant="glow" className="h-full">
                  <CardContent className="p-6">
                    <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center mb-4">
                      <feature.icon className="w-6 h-6 text-primary-foreground" />
                    </div>
                    <h3 className="font-heading text-lg font-semibold mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Quick Links Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">
              Get Started Now
            </h2>
            <p className="text-muted-foreground text-lg">
              Choose where you want to begin your learning journey
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto"
          >
            {quickLinks.map((link, index) => (
              <motion.div key={index} variants={itemVariants}>
                <Link to={link.path}>
                  <Card variant="interactive" className="h-full group">
                    <CardContent className="p-6 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-secondary group-hover:gradient-primary transition-all duration-300 flex items-center justify-center mx-auto mb-4">
                        <link.icon className="w-8 h-8 text-muted-foreground group-hover:text-primary-foreground transition-colors" />
                      </div>
                      <h3 className="font-heading text-lg font-semibold mb-2">
                        {link.title}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        {link.description}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
    </MainLayout>
  );
}
